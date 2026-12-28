package br.com.metralha.repository;

import br.com.metralha.domain.entity.IdempotencyRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Optional;

public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecord, Long> {
    Optional<IdempotencyRecord> findByIdemKeyAndEndpointAndUserId(String idemKey, String endpoint, Long userId);
    void deleteByExpiresAtBefore(Instant now);
}
