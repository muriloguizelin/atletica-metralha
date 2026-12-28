package br.com.metralha.repository;

import br.com.metralha.domain.entity.CashEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CashEntryRepository extends JpaRepository<CashEntry, Long> {
    List<CashEntry> findAllByOrderByEntryDateDescIdDesc();
}
