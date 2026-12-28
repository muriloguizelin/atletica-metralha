package br.com.metralha.service;

import br.com.metralha.domain.entity.Event;
import br.com.metralha.domain.entity.EventBatch;
import br.com.metralha.domain.entity.EventTicket;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.TicketStatus;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.dto.EventDtos.CheckInRequest;
import br.com.metralha.dto.EventDtos.CheckInResponse;
import br.com.metralha.dto.EventDtos.TicketResponse;
import br.com.metralha.dto.EventDtos.TransferTicketRequest;
import br.com.metralha.repository.CashEntryRepository;
import br.com.metralha.repository.EventBatchRepository;
import br.com.metralha.repository.EventRepository;
import br.com.metralha.repository.EventTicketRepository;
import br.com.metralha.repository.MembershipRepository;
import br.com.metralha.repository.PromoterRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventServiceTest {

    @Mock private EventRepository eventRepository;
    @Mock private EventBatchRepository batchRepository;
    @Mock private EventTicketRepository ticketRepository;
    @Mock private PromoterRepository promoterRepository;
    @Mock private UserRepository userRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private CashEntryRepository cashEntryRepository;
    @Mock private AuditLogService auditLogService;

    private EventService eventService;

    @BeforeEach
    void setUp() {
        eventService = new EventService(
                eventRepository, batchRepository, ticketRepository, promoterRepository,
                userRepository, membershipRepository, cashEntryRepository, auditLogService
        );
    }

    @Test
    void checkInAllowsFirstEntryAndBlocksDuplicateQrCode() {
        Event event = new Event();
        ReflectionTestUtils.setField(event, "id", 1L);
        event.setTitle("Cervejada 2026");
        event.setVenue("Chácara");
        event.setEventDate(Instant.now().plusSeconds(86400));

        EventBatch batch = new EventBatch();
        batch.setName("1º Lote");

        User buyer = new User();
        ReflectionTestUtils.setField(buyer, "id", 2L);

        EventTicket ticket = new EventTicket();
        ReflectionTestUtils.setField(ticket, "id", 77L);
        ticket.setEvent(event);
        ticket.setBatch(batch);
        ticket.setBuyer(buyer);
        ticket.setHolderName("Maria Silva");
        ticket.setQrToken("MTR-VALID12345678");
        ticket.setUnitPriceCents(5500);
        ticket.setStatus(TicketStatus.ACTIVE);

        when(ticketRepository.findByQrTokenWithDetails("MTR-VALID12345678")).thenReturn(Optional.of(ticket));
        when(ticketRepository.save(any(EventTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthenticatedUser staff = new AuthenticatedUser(1L, "ev@metralha.br", "Portaria", UserRole.ADMIN);

        CheckInResponse first = eventService.checkInByQr(staff, new CheckInRequest("MTR-VALID12345678"));
        assertThat(first.valid()).isTrue();
        assertThat(first.alreadyUsed()).isFalse();
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.CHECKED_IN);

        CheckInResponse second = eventService.checkInByQr(staff, new CheckInRequest("MTR-VALID12345678"));
        assertThat(second.valid()).isFalse();
        assertThat(second.alreadyUsed()).isTrue();
    }

    @Test
    void transferTicketRotatesQrTokenToInvalidatePreviousScreenshot() {
        Event event = new Event();
        ReflectionTestUtils.setField(event, "id", 1L);
        event.setTitle("Cervejada 2026");
        event.setVenue("Chácara");
        event.setEventDate(Instant.now().plusSeconds(86400));

        EventBatch batch = new EventBatch();
        batch.setName("1º Lote");

        User buyer = new User();
        ReflectionTestUtils.setField(buyer, "id", 10L);

        EventTicket ticket = new EventTicket();
        ReflectionTestUtils.setField(ticket, "id", 88L);
        ticket.setEvent(event);
        ticket.setBatch(batch);
        ticket.setBuyer(buyer);
        ticket.setHolderName("Dono Original");
        ticket.setQrToken("MTR-OLDTOKEN12345");
        ticket.setUnitPriceCents(5500);
        ticket.setStatus(TicketStatus.ACTIVE);

        when(ticketRepository.findByIdWithDetails(88L)).thenReturn(Optional.of(ticket));
        when(ticketRepository.save(any(EventTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        TicketResponse transferred = eventService.transferTicket(
                10L, 88L, new TransferTicketRequest("Novo Titular", "529.982.247-25", "novo@ufmt.br")
        );

        assertThat(transferred.holderName()).isEqualTo("Novo Titular");
        assertThat(transferred.qrToken()).isNotEqualTo("MTR-OLDTOKEN12345");
        assertThat(transferred.qrToken()).startsWith("MTR-");
        assertThat(transferred.transferredAt()).isNotNull();
    }
}
