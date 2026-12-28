package br.com.metralha.repository;

import br.com.metralha.domain.entity.Promoter;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PromoterRepository extends JpaRepository<Promoter, Long> {
    Optional<Promoter> findByCodeIgnoreCaseAndActiveTrue(String code);
    boolean existsByCodeIgnoreCase(String code);
    List<Promoter> findAllByOrderByNameAsc();
}
