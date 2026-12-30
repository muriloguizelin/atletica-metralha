package br.com.metralha.repository;

import br.com.metralha.domain.entity.Installment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface InstallmentRepository extends JpaRepository<Installment, Long> {
    @Query("SELECT i FROM Installment i JOIN FETCH i.plan p LEFT JOIN FETCH p.user ORDER BY i.dueDate ASC, i.id ASC")
    List<Installment> findAllWithPlanAndUser();

    @Query("SELECT i FROM Installment i JOIN FETCH i.plan p LEFT JOIN FETCH p.user WHERE i.id = :id")
    Optional<Installment> findByIdWithPlanAndUser(Long id);

    Optional<Installment> findByReceiptUrl(String receiptUrl);
}
