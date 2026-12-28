package br.com.metralha.repository;

import br.com.metralha.domain.entity.EventTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EventTicketRepository extends JpaRepository<EventTicket, Long> {
    @Query("SELECT t FROM EventTicket t JOIN FETCH t.event JOIN FETCH t.batch LEFT JOIN FETCH t.promoter WHERE t.buyer.id = :buyerId ORDER BY t.createdAt DESC")
    List<EventTicket> findByBuyerIdWithDetails(@Param("buyerId") Long buyerId);

    @Query("SELECT t FROM EventTicket t JOIN FETCH t.event JOIN FETCH t.batch LEFT JOIN FETCH t.promoter WHERE t.event.id = :eventId ORDER BY t.createdAt DESC")
    List<EventTicket> findByEventIdWithDetails(@Param("eventId") Long eventId);

    @Query("SELECT t FROM EventTicket t JOIN FETCH t.event JOIN FETCH t.batch LEFT JOIN FETCH t.promoter WHERE t.qrToken = :token")
    Optional<EventTicket> findByQrTokenWithDetails(@Param("token") String token);

    @Query("SELECT t FROM EventTicket t JOIN FETCH t.event JOIN FETCH t.batch LEFT JOIN FETCH t.promoter WHERE t.id = :id")
    Optional<EventTicket> findByIdWithDetails(@Param("id") Long id);

    List<EventTicket> findByPromoterId(Long promoterId);
}
