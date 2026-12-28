package br.com.metralha.repository;

import br.com.metralha.domain.entity.TrainingSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TrainingSessionRepository extends JpaRepository<TrainingSession, Long> {
    List<TrainingSession> findBySportIdOrderBySessionDateDescIdDesc(Long sportId);
    long countBySportId(Long sportId);
}
