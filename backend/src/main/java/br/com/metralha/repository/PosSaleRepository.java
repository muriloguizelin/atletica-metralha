package br.com.metralha.repository;

import br.com.metralha.domain.entity.PosSale;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PosSaleRepository extends JpaRepository<PosSale, Long> {
    List<PosSale> findByShiftIdOrderByCreatedAtDesc(Long shiftId);
}
