package br.com.metralha.repository;

import br.com.metralha.domain.entity.Event;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EventRepository extends JpaRepository<Event, Long> {
    List<Event> findByActiveTrueOrderByEventDateAsc();
    List<Event> findAllByOrderByEventDateDesc();
    boolean existsBySlug(String slug);
}
