package br.com.metralha.service;

import br.com.metralha.domain.entity.IdempotencyRecord;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.repository.IdempotencyRecordRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.function.Supplier;

@Service
public class IdempotencyService {

    private static final long TTL_HOURS = 24;

    private final IdempotencyRecordRepository repository;
    private final ObjectMapper objectMapper;

    public IdempotencyService(IdempotencyRecordRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public <T> T execute(
            String rawKey,
            Long userId,
            String endpoint,
            Object requestPayload,
            Class<T> responseType,
            Supplier<T> action
    ) {
        if (rawKey == null || rawKey.isBlank() || userId == null) {
            return action.get();
        }

        String key = rawKey.trim();
        if (key.length() > 128) {
            throw new BusinessException("Chave Idempotency-Key excede o limite de 128 caracteres.", HttpStatus.BAD_REQUEST);
        }

        String requestHash = hashPayload(requestPayload);
        Optional<IdempotencyRecord> existing = repository.findByIdemKeyAndEndpointAndUserId(key, endpoint, userId);

        if (existing.isPresent()) {
            IdempotencyRecord record = existing.get();
            if (!record.getRequestHash().equals(requestHash)) {
                throw new BusinessException(
                        "Idempotency-Key já utilizada com dados diferentes.",
                        HttpStatus.CONFLICT
                );
            }
            return deserialize(record.getResponseBody(), responseType);
        }

        T result = action.get();

        IdempotencyRecord record = new IdempotencyRecord();
        record.setIdemKey(key);
        record.setUserId(userId);
        record.setEndpoint(endpoint);
        record.setRequestHash(requestHash);
        record.setResponseBody(serialize(result));
        record.setExpiresAt(Instant.now().plus(TTL_HOURS, ChronoUnit.HOURS));
        repository.save(record);

        return result;
    }

    private String hashPayload(Object payload) {
        try {
            String json = objectMapper.writeValueAsString(payload);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(json.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao calcular hash de idempotência", ex);
        }
    }

    private String serialize(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao serializar resposta idempotente", ex);
        }
    }

    private <T> T deserialize(String json, Class<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao desserializar resposta idempotente", ex);
        }
    }
}
