package br.com.metralha.repository;

import br.com.metralha.domain.entity.InstallmentPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InstallmentPlanRepository extends JpaRepository<InstallmentPlan, Long> {
    List<InstallmentPlan> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<InstallmentPlan> findAllByOrderByCreatedAtDesc();
}
