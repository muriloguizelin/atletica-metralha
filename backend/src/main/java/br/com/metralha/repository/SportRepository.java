package br.com.metralha.repository;

import br.com.metralha.domain.entity.Sport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SportRepository extends JpaRepository<Sport, Long> {
    List<Sport> findByActiveTrueOrderByCategoryAscNameAsc();
    List<Sport> findAllByOrderByCategoryAscNameAsc();
    boolean existsBySlug(String slug);
}
