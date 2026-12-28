package br.com.metralha.controller;

import br.com.metralha.dto.EventDtos.EventResponse;
import br.com.metralha.dto.EventDtos.PurchaseTicketsRequest;
import br.com.metralha.dto.EventDtos.TicketResponse;
import br.com.metralha.dto.EventDtos.TransferTicketRequest;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.EventService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    public List<EventResponse> listEvents() {
        return eventService.listPublicEvents();
    }

    @PostMapping("/{eventId}/tickets")
    @ResponseStatus(HttpStatus.CREATED)
    public List<TicketResponse> purchaseTickets(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long eventId,
            @Valid @RequestBody PurchaseTicketsRequest body
    ) {
        return eventService.purchaseTickets(current, eventId, body);
    }

    @GetMapping("/my-tickets")
    public List<TicketResponse> myTickets(@AuthenticationPrincipal AuthenticatedUser current) {
        return eventService.listMyTickets(current.id());
    }

    @PostMapping("/tickets/{ticketId}/transfer")
    public TicketResponse transferTicket(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long ticketId,
            @Valid @RequestBody TransferTicketRequest body
    ) {
        return eventService.transferTicket(current.id(), ticketId, body);
    }
}
