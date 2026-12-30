package br.com.metralha.repository;

import br.com.metralha.domain.entity.InstallmentPlan;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface InstallmentPlanRepository extends JpaRepository<InstallmentPlan, Long> {
    List<InstallmentPlan> findByUserIdOrderByCreatedAtDesc(Long userId);

    @Query("SELECT DISTINCT p FROM InstallmentPlan p LEFT JOIN FETCH p.user LEFT JOIN FETCH p.installments ORDER BY p.createdAt DESC")
    List<InstallmentPlan> findAllWithUserAndInstallments();

    @Query("SELECT p FROM InstallmentPlan p LEFT JOIN FETCH p.user LEFT JOIN FETCH p.installments WHERE p.publicToken = :publicToken")
    Optional<InstallmentPlan> findByPublicTokenWithDetails(String publicToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM InstallmentPlan p WHERE p.publicToken = :publicToken")
    Optional<InstallmentPlan> findByPublicTokenForUpdate(String publicToken);
}
