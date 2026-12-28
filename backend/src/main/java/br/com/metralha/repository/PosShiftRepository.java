package br.com.metralha.repository;

import br.com.metralha.domain.entity.PosShift;
import br.com.metralha.domain.enums.PosShiftStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PosShiftRepository extends JpaRepository<PosShift, Long> {
    Optional<PosShift> findFirstByStatusOrderByOpenedAtDesc(PosShiftStatus status);
    List<PosShift> findAllByOrderByOpenedAtDesc();
}
