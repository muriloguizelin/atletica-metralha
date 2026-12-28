package br.com.metralha.controller;

import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.dto.EventDtos.*;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.BoardAccessService;
import br.com.metralha.service.EventService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/events")
public class AdminEventController {

    private final EventService eventService;
    private final BoardAccessService boardAccessService;

    public AdminEventController(EventService eventService, BoardAccessService boardAccessService) {
        this.eventService = eventService;
        this.boardAccessService = boardAccessService;
    }

    @GetMapping
    public List<EventResponse> listEvents(@AuthenticationPrincipal AuthenticatedUser actor) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.listAllEventsAdmin();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse createEvent(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CreateEventRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.createEvent(actor, body);
    }

    @PutMapping("/{eventId}")
    public EventResponse updateEvent(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long eventId,
            @Valid @RequestBody CreateEventRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.updateEvent(actor, eventId, body);
    }

    @PostMapping("/{eventId}/batches")
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse addBatch(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long eventId,
            @Valid @RequestBody CreateBatchRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.addBatch(actor, eventId, body);
    }

    @PutMapping("/batches/{batchId}")
    public EventResponse updateBatch(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long batchId,
            @Valid @RequestBody CreateBatchRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.updateBatch(actor, batchId, body);
    }

    @GetMapping("/{eventId}/tickets")
    public List<TicketResponse> listEventTickets(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long eventId
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.listEventTicketsAdmin(eventId);
    }

    @PostMapping("/checkin")
    public CheckInResponse checkIn(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CheckInRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.checkInByQr(actor, body);
    }

    @GetMapping("/promoters")
    public List<PromoterReportResponse> listPromoters(@AuthenticationPrincipal AuthenticatedUser actor) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.listPromotersReport();
    }

    @PostMapping("/promoters")
    @ResponseStatus(HttpStatus.CREATED)
    public PromoterReportResponse createPromoter(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CreatePromoterRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.createPromoter(actor, body);
    }

    @PatchMapping("/promoters/{promoterId}/toggle")
    public PromoterReportResponse togglePromoter(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long promoterId
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.EVENTS);
        return eventService.togglePromoter(actor, promoterId);
    }
}
