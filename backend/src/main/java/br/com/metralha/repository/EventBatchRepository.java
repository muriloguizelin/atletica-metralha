package br.com.metralha.repository;

import br.com.metralha.domain.entity.EventBatch;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface EventBatchRepository extends JpaRepository<EventBatch, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM EventBatch b JOIN FETCH b.event WHERE b.id = :id")
    Optional<EventBatch> findByIdForUpdate(@Param("id") Long id);
}
