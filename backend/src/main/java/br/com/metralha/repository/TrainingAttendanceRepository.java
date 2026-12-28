package br.com.metralha.repository;

import br.com.metralha.domain.entity.TrainingAttendance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TrainingAttendanceRepository extends JpaRepository<TrainingAttendance, Long> {
    List<TrainingAttendance> findBySessionId(Long sessionId);
    Optional<TrainingAttendance> findBySessionIdAndEnrollmentId(Long sessionId, Long enrollmentId);
    long countByEnrollmentIdAndPresentTrue(Long enrollmentId);
}
