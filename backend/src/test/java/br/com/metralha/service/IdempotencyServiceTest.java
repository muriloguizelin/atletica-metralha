package br.com.metralha.service;

import br.com.metralha.domain.entity.IdempotencyRecord;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.repository.IdempotencyRecordRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IdempotencyServiceTest {

    @Mock
    private IdempotencyRecordRepository repository;

    private IdempotencyService service;
    private ObjectMapper objectMapper;

    record SampleResponse(String orderCode, int totalCents) {}

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        service = new IdempotencyService(repository, objectMapper);
    }

    @Test
    void shouldExecuteAndStoreOnFirstCall() {
        when(repository.findByIdemKeyAndEndpointAndUserId("key-1", "POST:/api/orders", 10L))
                .thenReturn(Optional.empty());

        AtomicInteger calls = new AtomicInteger(0);
        SampleResponse res = service.execute(
                "key-1",
                10L,
                "POST:/api/orders",
                Map.of("item", 1),
                SampleResponse.class,
                () -> {
                    calls.incrementAndGet();
                    return new SampleResponse("MTR-0001", 8900);
                }
        );

        assertThat(calls.get()).isEqualTo(1);
        assertThat(res.orderCode()).isEqualTo("MTR-0001");
        verify(repository).save(any(IdempotencyRecord.class));
    }

    @Test
    void shouldReturnCachedResponseOnReplayWithoutReexecutingAction() {
        Map<String, Object> payload = Map.of("item", 1);
        AtomicInteger calls = new AtomicInteger(0);

        // First compute hash using a real first call capture
        final IdempotencyRecord[] saved = new IdempotencyRecord[1];
        when(repository.findByIdemKeyAndEndpointAndUserId("key-2", "POST:/api/orders", 10L))
                .thenAnswer(inv -> Optional.ofNullable(saved[0]));
        when(repository.save(any(IdempotencyRecord.class))).thenAnswer(inv -> {
            saved[0] = inv.getArgument(0);
            return saved[0];
        });

        SampleResponse first = service.execute("key-2", 10L, "POST:/api/orders", payload, SampleResponse.class, () -> {
            calls.incrementAndGet();
            return new SampleResponse("MTR-0002", 5000);
        });
        SampleResponse replay = service.execute("key-2", 10L, "POST:/api/orders", payload, SampleResponse.class, () -> {
            calls.incrementAndGet();
            return new SampleResponse("MTR-DIFFERENT", 9999);
        });

        assertThat(calls.get()).isEqualTo(1);
        assertThat(replay).isEqualTo(first);
    }

    @Test
    void shouldRejectSameKeyWithDifferentPayloadWith409() {
        IdempotencyRecord existing = new IdempotencyRecord();
        existing.setIdemKey("key-3");
        existing.setUserId(10L);
        existing.setEndpoint("POST:/api/orders");
        existing.setRequestHash("different-hash");
        existing.setResponseBody("{\"orderCode\":\"MTR-0003\",\"totalCents\":5000}");
        existing.setExpiresAt(Instant.now().plusSeconds(3600));

        when(repository.findByIdemKeyAndEndpointAndUserId("key-3", "POST:/api/orders", 10L))
                .thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.execute(
                "key-3", 10L, "POST:/api/orders", Map.of("item", 99), SampleResponse.class,
                () -> new SampleResponse("X", 100)
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(repository, never()).save(any());
    }
}
