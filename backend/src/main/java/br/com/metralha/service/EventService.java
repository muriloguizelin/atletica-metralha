package br.com.metralha.service;

import br.com.metralha.domain.entity.CashEntry;
import br.com.metralha.domain.entity.Event;
import br.com.metralha.domain.entity.EventBatch;
import br.com.metralha.domain.entity.EventTicket;
import br.com.metralha.domain.entity.Promoter;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.CashEntryType;
import br.com.metralha.domain.enums.CostCenter;
import br.com.metralha.domain.enums.MembershipStatus;
import br.com.metralha.domain.enums.PaymentMethod;
import br.com.metralha.domain.enums.TicketStatus;
import br.com.metralha.dto.EventDtos.*;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.CashEntryRepository;
import br.com.metralha.repository.EventBatchRepository;
import br.com.metralha.repository.EventRepository;
import br.com.metralha.repository.EventTicketRepository;
import br.com.metralha.repository.MembershipRepository;
import br.com.metralha.repository.PromoterRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final EventBatchRepository batchRepository;
    private final EventTicketRepository ticketRepository;
    private final PromoterRepository promoterRepository;
    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final CashEntryRepository cashEntryRepository;
    private final AuditLogService auditLogService;

    public EventService(
            EventRepository eventRepository,
            EventBatchRepository batchRepository,
            EventTicketRepository ticketRepository,
            PromoterRepository promoterRepository,
            UserRepository userRepository,
            MembershipRepository membershipRepository,
            CashEntryRepository cashEntryRepository,
            AuditLogService auditLogService
    ) {
        this.eventRepository = eventRepository;
        this.batchRepository = batchRepository;
        this.ticketRepository = ticketRepository;
        this.promoterRepository = promoterRepository;
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.cashEntryRepository = cashEntryRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<EventResponse> listPublicEvents() {
        return eventRepository.findByActiveTrueOrderByEventDateAsc().stream()
                .map(this::toEventResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EventResponse> listAllEventsAdmin() {
        return eventRepository.findAllByOrderByEventDateDesc().stream()
                .map(this::toEventResponse)
                .toList();
    }

    @Transactional
    public EventResponse createEvent(AuthenticatedUser actor, CreateEventRequest req) {
        Event event = new Event();
        event.setSlug(generateUniqueSlug(req.title()));
        event.setTitle(req.title().trim());
        event.setDescription(trimOrNull(req.description()));
        event.setVenue(req.venue().trim());
        event.setEventDate(req.eventDate());
        event.setBannerUrl(trimOrNull(req.bannerUrl()) != null ? req.bannerUrl().trim() : "/logo-metralha.png");
        event.setActive(req.active() == null || req.active());

        Event saved = eventRepository.save(event);
        auditLogService.record(actor, "EVENT_CREATED", "Event", String.valueOf(saved.getId()), "Evento criado: " + saved.getTitle());
        return toEventResponse(saved);
    }

    @Transactional
    public EventResponse updateEvent(AuthenticatedUser actor, Long eventId, CreateEventRequest req) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Evento não encontrado."));
        event.setTitle(req.title().trim());
        event.setDescription(trimOrNull(req.description()));
        event.setVenue(req.venue().trim());
        event.setEventDate(req.eventDate());
        if (req.bannerUrl() != null && !req.bannerUrl().isBlank()) {
            event.setBannerUrl(req.bannerUrl().trim());
        }
        if (req.active() != null) {
            event.setActive(req.active());
        }
        Event saved = eventRepository.save(event);
        auditLogService.record(actor, "EVENT_UPDATED", "Event", String.valueOf(saved.getId()), "Evento atualizado: " + saved.getTitle());
        return toEventResponse(saved);
    }

    @Transactional
    public EventResponse updateBatch(AuthenticatedUser actor, Long batchId, CreateBatchRequest req) {
        EventBatch batch = batchRepository.findById(batchId)
                .orElseThrow(() -> new ResourceNotFoundException("Lote não encontrado."));
        if (req.quantityTotal() < batch.getQuantitySold()) {
            throw new BusinessException(
                    "A quantidade total não pode ser menor que o total já vendido (" + batch.getQuantitySold() + ").",
                    HttpStatus.BAD_REQUEST
            );
        }
        batch.setName(req.name().trim());
        batch.setBatchOrder(req.batchOrder());
        batch.setPriceCents(req.priceCents());
        batch.setMemberPriceCents(req.memberPriceCents());
        batch.setQuantityTotal(req.quantityTotal());
        boolean isCombo = Boolean.TRUE.equals(req.combo());
        batch.setCombo(isCombo);
        batch.setComboSize(isCombo ? (req.comboSize() != null ? req.comboSize() : 2) : 1);
        batchRepository.save(batch);
        auditLogService.record(actor, "EVENT_BATCH_UPDATED", "EventBatch", String.valueOf(batch.getId()),
                "Lote \"" + batch.getName() + "\" atualizado no evento " + batch.getEvent().getTitle());
        return toEventResponse(batch.getEvent());
    }

    @Transactional
    public EventResponse addBatch(AuthenticatedUser actor, Long eventId, CreateBatchRequest req) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Evento não encontrado."));

        EventBatch batch = new EventBatch();
        batch.setEvent(event);
        batch.setName(req.name().trim());
        batch.setBatchOrder(req.batchOrder());
        batch.setPriceCents(req.priceCents());
        batch.setMemberPriceCents(req.memberPriceCents());
        batch.setQuantityTotal(req.quantityTotal());
        batch.setQuantitySold(0);
        boolean isCombo = Boolean.TRUE.equals(req.combo());
        batch.setCombo(isCombo);
        batch.setComboSize(isCombo ? (req.comboSize() != null ? req.comboSize() : 2) : 1);
        batch.setActive(true);

        event.getBatches().add(batch);
        eventRepository.save(event);
        auditLogService.record(actor, "EVENT_BATCH_CREATED", "Event", String.valueOf(event.getId()),
                "Lote \"" + batch.getName() + "\" adicionado ao evento " + event.getTitle());
        return toEventResponse(event);
    }

    @Transactional
    public List<TicketResponse> purchaseTickets(AuthenticatedUser buyerAuth, Long eventId, PurchaseTicketsRequest req) {
        User buyer = userRepository.findById(buyerAuth.id())
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
        EventBatch batch = batchRepository.findByIdForUpdate(req.batchId())
                .orElseThrow(() -> new ResourceNotFoundException("Lote de ingressos não encontrado."));

        if (!batch.getEvent().getId().equals(eventId) || !batch.getEvent().isActive() || !batch.isActive()) {
            throw new BusinessException("Este lote não está disponível para venda.", HttpStatus.BAD_REQUEST);
        }

        // Virada automática de lote: impede comprar lote futuro se ainda existe lote anterior disponível
        if (!batch.isCombo()) {
            EventBatch currentRegular = findCurrentRegularBatch(batch.getEvent());
            if (currentRegular == null || !currentRegular.getId().equals(batch.getId())) {
                throw new BusinessException("Este lote não é o lote vigente no momento. Selecione o lote ativo.", HttpStatus.CONFLICT);
            }
        }

        if (batch.getAvailable() < req.quantity()) {
            throw new BusinessException("Quantidade indisponível neste lote. Restam: " + batch.getAvailable(), HttpStatus.CONFLICT);
        }

        Promoter promoter = null;
        if (req.promoterCode() != null && !req.promoterCode().isBlank()) {
            promoter = promoterRepository.findByCodeIgnoreCaseAndActiveTrue(req.promoterCode().trim())
                    .orElseThrow(() -> new BusinessException("Código de promoter inválido ou inativo.", HttpStatus.BAD_REQUEST));
        }

        boolean isActiveMember = membershipRepository
                .findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(buyer.getId(), MembershipStatus.ACTIVE, Instant.now())
                .isPresent();

        int batchUnitPrice = isActiveMember ? batch.getMemberPriceCents() : batch.getPriceCents();
        int totalChargeCents = batchUnitPrice * req.quantity();
        int ticketsToGenerate = req.quantity() * batch.getComboSize();
        int perTicketPriceCents = ticketsToGenerate > 0 ? totalChargeCents / ticketsToGenerate : batchUnitPrice;

        batch.setQuantitySold(batch.getQuantitySold() + req.quantity());
        batchRepository.save(batch);

        List<EventTicket> issued = new ArrayList<>();
        for (int i = 0; i < ticketsToGenerate; i++) {
            EventTicket ticket = new EventTicket();
            ticket.setEvent(batch.getEvent());
            ticket.setBatch(batch);
            ticket.setBuyer(buyer);
            ticket.setPromoter(promoter);
            ticket.setHolderName(req.holderName().trim());
            ticket.setHolderCpf(trimOrNull(req.holderCpf()));
            ticket.setHolderEmail(trimOrNull(req.holderEmail()) != null ? req.holderEmail().trim() : buyer.getEmail());
            ticket.setQrToken(generateQrToken());
            ticket.setUnitPriceCents(perTicketPriceCents);
            ticket.setStatus(TicketStatus.ACTIVE);
            issued.add(ticketRepository.save(ticket));
        }

        // Registra automaticamente no Livro-Caixa (Centro de Custo: EVENTOS)
        if (totalChargeCents > 0) {
            CashEntry entry = new CashEntry();
            entry.setEntryType(CashEntryType.INCOME);
            entry.setCostCenter(CostCenter.EVENTOS);
            entry.setPaymentMethod(PaymentMethod.PIX);
            entry.setGrossCents(totalChargeCents);
            entry.setFeeCents(0);
            entry.setNetCents(totalChargeCents);
            entry.setDescription("Ingressos " + batch.getEvent().getTitle() + " — " + req.quantity() + "x " + batch.getName()
                    + (promoter != null ? " (Promoter: " + promoter.getCode() + ")" : ""));
            entry.setEntryDate(LocalDate.now());
            entry.setReferenceCode("EVT-" + batch.getEvent().getId());
            entry.setCreatedBy(buyer);
            cashEntryRepository.save(entry);
        }

        return issued.stream().map(this::toTicketResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> listMyTickets(Long userId) {
        return ticketRepository.findByBuyerIdWithDetails(userId).stream()
                .map(this::toTicketResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> listEventTicketsAdmin(Long eventId) {
        return ticketRepository.findByEventIdWithDetails(eventId).stream()
                .map(this::toTicketResponse)
                .toList();
    }

    @Transactional
    public TicketResponse transferTicket(Long userId, Long ticketId, TransferTicketRequest req) {
        EventTicket ticket = ticketRepository.findByIdWithDetails(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ingresso não encontrado."));
        if (!ticket.getBuyer().getId().equals(userId)) {
            throw new BusinessException("Apenas o comprador original pode transferir este ingresso.", HttpStatus.FORBIDDEN);
        }
        if (ticket.getStatus() != TicketStatus.ACTIVE) {
            throw new BusinessException("Somente ingressos ativos (não utilizados) podem ser transferidos.", HttpStatus.BAD_REQUEST);
        }

        ticket.setHolderName(req.newHolderName().trim());
        ticket.setHolderCpf(trimOrNull(req.newHolderCpf()));
        ticket.setHolderEmail(trimOrNull(req.newHolderEmail()));
        ticket.setTransferredAt(Instant.now());
        // Regenera o QR Token para invalidar qualquer print antigo
        ticket.setQrToken(generateQrToken());

        return toTicketResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public CheckInResponse checkInByQr(AuthenticatedUser actor, CheckInRequest req) {
        String token = req.qrToken().trim();
        EventTicket ticket = ticketRepository.findByQrTokenWithDetails(token).orElse(null);
        if (ticket == null) {
            return new CheckInResponse(false, false, "QR Code não encontrado no sistema.", null);
        }
        if (ticket.getStatus() == TicketStatus.CANCELLED) {
            return new CheckInResponse(false, false, "Ingresso cancelado — entrada bloqueada.", toTicketResponse(ticket));
        }
        if (ticket.getStatus() == TicketStatus.CHECKED_IN) {
            return new CheckInResponse(
                    false,
                    true,
                    "QR Code JÁ UTILIZADO! Entrada bloqueada para evitar duplicidade.",
                    toTicketResponse(ticket)
            );
        }

        User operator = userRepository.findById(actor.id()).orElse(null);
        ticket.setStatus(TicketStatus.CHECKED_IN);
        ticket.setCheckedInAt(Instant.now());
        ticket.setCheckedInBy(operator);
        EventTicket saved = ticketRepository.save(ticket);

        auditLogService.record(
                actor,
                "EVENT_TICKET_CHECKIN",
                "EventTicket",
                String.valueOf(saved.getId()),
                "Check-in realizado: " + saved.getHolderName() + " (" + saved.getEvent().getTitle() + ")"
        );
        return new CheckInResponse(true, false, "Entrada liberada! Bem-vindo(a), " + saved.getHolderName() + ".", toTicketResponse(saved));
    }

    // ==================== PROMOTERS ====================

    @Transactional(readOnly = true)
    public List<PromoterReportResponse> listPromotersReport() {
        return promoterRepository.findAllByOrderByNameAsc().stream()
                .map(this::toPromoterReport)
                .toList();
    }

    @Transactional
    public PromoterReportResponse createPromoter(AuthenticatedUser actor, CreatePromoterRequest req) {
        String cleanCode = req.code().trim().toUpperCase().replaceAll("[^A-Z0-9_-]", "");
        if (cleanCode.length() < 3) {
            throw new BusinessException("Código do promoter deve ter pelo menos 3 caracteres alfanuméricos.", HttpStatus.BAD_REQUEST);
        }
        if (promoterRepository.existsByCodeIgnoreCase(cleanCode)) {
            throw new BusinessException("Já existe um promoter com o código " + cleanCode + ".", HttpStatus.CONFLICT);
        }
        Promoter promoter = new Promoter();
        promoter.setName(req.name().trim());
        promoter.setCode(cleanCode);
        promoter.setEmail(trimOrNull(req.email()));
        promoter.setPhone(trimOrNull(req.phone()));
        promoter.setCommissionPercent(req.commissionPercent());
        promoter.setActive(true);
        Promoter saved = promoterRepository.save(promoter);

        auditLogService.record(actor, "PROMOTER_CREATED", "Promoter", String.valueOf(saved.getId()),
                "Promoter cadastrado: " + saved.getName() + " (" + saved.getCode() + ", " + saved.getCommissionPercent() + "%)");
        return toPromoterReport(saved);
    }

    @Transactional
    public PromoterReportResponse togglePromoter(AuthenticatedUser actor, Long promoterId) {
        Promoter promoter = promoterRepository.findById(promoterId)
                .orElseThrow(() -> new ResourceNotFoundException("Promoter não encontrado."));
        promoter.setActive(!promoter.isActive());
        Promoter saved = promoterRepository.save(promoter);
        auditLogService.record(actor, "PROMOTER_TOGGLED", "Promoter", String.valueOf(saved.getId()),
                "Promoter " + saved.getCode() + (saved.isActive() ? " ativado" : " desativado"));
        return toPromoterReport(saved);
    }

    // ==================== HELPERS ====================

    private EventBatch findCurrentRegularBatch(Event event) {
        return event.getBatches().stream()
                .filter(b -> b.isActive() && !b.isCombo() && b.getAvailable() > 0)
                .min((a, b) -> Integer.compare(a.getBatchOrder(), b.getBatchOrder()))
                .orElse(null);
    }

    private EventResponse toEventResponse(Event event) {
        EventBatch currentRegular = findCurrentRegularBatch(event);
        Long currentRegularId = currentRegular != null ? currentRegular.getId() : null;

        List<EventBatchResponse> batchResponses = event.getBatches().stream()
                .map(b -> {
                    boolean currentForSale = b.isActive() && b.getAvailable() > 0
                            && (b.isCombo() || b.getId().equals(currentRegularId));
                    return new EventBatchResponse(
                            b.getId(),
                            b.getName(),
                            b.getBatchOrder(),
                            b.getPriceCents(),
                            b.getMemberPriceCents(),
                            b.getQuantityTotal(),
                            b.getQuantitySold(),
                            b.getAvailable(),
                            b.isCombo(),
                            b.getComboSize(),
                            b.isActive(),
                            currentForSale
                    );
                })
                .toList();

        List<EventTicket> tickets = ticketRepository.findByEventIdWithDetails(event.getId());
        int totalSold = (int) tickets.stream().filter(t -> t.getStatus() != TicketStatus.CANCELLED).count();
        int checkedIn = (int) tickets.stream().filter(t -> t.getStatus() == TicketStatus.CHECKED_IN).count();

        return new EventResponse(
                event.getId(),
                event.getSlug(),
                event.getTitle(),
                event.getDescription(),
                event.getVenue(),
                event.getEventDate(),
                event.getBannerUrl(),
                event.isActive(),
                totalSold,
                checkedIn,
                batchResponses
        );
    }

    private TicketResponse toTicketResponse(EventTicket t) {
        return new TicketResponse(
                t.getId(),
                t.getEvent().getId(),
                t.getEvent().getTitle(),
                t.getEvent().getVenue(),
                t.getEvent().getEventDate(),
                t.getBatch().getName(),
                t.getHolderName(),
                t.getHolderCpf(),
                t.getHolderEmail(),
                t.getQrToken(),
                t.getUnitPriceCents(),
                t.getStatus(),
                t.getPromoter() != null ? t.getPromoter().getCode() : null,
                t.getCheckedInAt(),
                t.getCheckedInBy() != null ? t.getCheckedInBy().getName() : null,
                t.getTransferredAt(),
                t.getCreatedAt()
        );
    }

    private PromoterReportResponse toPromoterReport(Promoter p) {
        List<EventTicket> tickets = ticketRepository.findByPromoterId(p.getId()).stream()
                .filter(t -> t.getStatus() != TicketStatus.CANCELLED)
                .toList();
        int gross = tickets.stream().mapToInt(EventTicket::getUnitPriceCents).sum();
        int commission = Math.round(gross * (p.getCommissionPercent() / 100.0f));
        return new PromoterReportResponse(
                p.getId(),
                p.getName(),
                p.getCode(),
                p.getEmail(),
                p.getPhone(),
                p.getCommissionPercent(),
                p.isActive(),
                tickets.size(),
                gross,
                commission,
                "/eventos?promo=" + p.getCode()
        );
    }

    private String generateQrToken() {
        return "MTR-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase();
    }

    private String generateUniqueSlug(String title) {
        String normalized = Normalizer.normalize(title, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        String base = normalized.isBlank() ? "evento" : normalized;
        String candidate = base;
        int n = 2;
        while (eventRepository.existsBySlug(candidate)) {
            candidate = base + "-" + n++;
        }
        return candidate;
    }

    private String trimOrNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
