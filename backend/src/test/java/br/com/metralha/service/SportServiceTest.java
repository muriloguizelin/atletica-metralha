package br.com.metralha.service;

import br.com.metralha.domain.entity.Sport;
import br.com.metralha.domain.entity.SportEnrollment;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.EnrollmentStatus;
import br.com.metralha.domain.enums.SportCategory;
import br.com.metralha.domain.enums.SportGender;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.dto.SportDtos.AthleteEnrollmentResponse;
import br.com.metralha.dto.SportDtos.EnrollSportRequest;
import br.com.metralha.repository.SportEnrollmentRepository;
import br.com.metralha.repository.SportRepository;
import br.com.metralha.repository.TrainingAttendanceRepository;
import br.com.metralha.repository.TrainingSessionRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.EnumSet;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SportServiceTest {

    @Mock private SportRepository sportRepository;
    @Mock private SportEnrollmentRepository enrollmentRepository;
    @Mock private TrainingSessionRepository sessionRepository;
    @Mock private TrainingAttendanceRepository attendanceRepository;
    @Mock private UserRepository userRepository;
    @Mock private BoardAccessService boardAccessService;

    private SportService sportService;

    @BeforeEach
    void setUp() {
        sportService = new SportService(
                sportRepository,
                enrollmentRepository,
                sessionRepository,
                attendanceRepository,
                userRepository,
                boardAccessService
        );
    }

    @Test
    void shouldUpsertEnrollmentIdempotentlyAndCalculateAttendancePercent() {
        Sport futsal = new Sport();
        futsal.setName("Futsal Masculino");
        futsal.setCategory(SportCategory.COLLECTIVE);
        futsal.setGender(SportGender.MASCULINO);
        futsal.setActive(true);

        User student = new User();
        student.setName("Atleta Teste");
        student.setEmail("atleta@ufmt.br");

        SportEnrollment existing = new SportEnrollment();
        existing.setSport(futsal);
        existing.setUser(student);
        existing.setStatus(EnrollmentStatus.APPROVED);

        when(sportRepository.findById(1L)).thenReturn(Optional.of(futsal));
        when(userRepository.findById(10L)).thenReturn(Optional.of(student));
        when(enrollmentRepository.findBySportIdAndUserId(1L, 10L)).thenReturn(Optional.of(existing));
        when(enrollmentRepository.save(any(SportEnrollment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(sessionRepository.countBySportId(any())).thenReturn(4L);
        when(attendanceRepository.countByEnrollmentIdAndPresentTrue(any())).thenReturn(3L);

        AthleteEnrollmentResponse res = sportService.enrollAthlete(
                10L,
                1L,
                new EnrollSportRequest("/api/sports/documents/rg.pdf", "/api/sports/documents/mat.pdf", "Ala")
        );

        assertThat(res.presences()).isEqualTo(3);
        assertThat(res.totalSessions()).isEqualTo(4);
        assertThat(res.attendancePercent()).isEqualTo(75);
        assertThat(res.photoIdUrl()).isEqualTo("/api/sports/documents/rg.pdf");
    }

    @Test
    void shouldRestrictPrivateDocumentAccessToOwnerOrSportsDirector() {
        User director = new User();
        director.setRole(UserRole.ADMIN);
        AuthenticatedUser dirAuth = new AuthenticatedUser(1L, "esportes@ufmt.br", "Dir", UserRole.ADMIN);
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));
        when(boardAccessService.resolvePermissions(director)).thenReturn(EnumSet.of(BoardPermission.SPORTS));

        assertThat(sportService.canAccessDocument(dirAuth, "doc-99-rg.pdf")).isTrue();

        User stranger = new User();
        stranger.setRole(UserRole.STUDENT);
        AuthenticatedUser strangerAuth = new AuthenticatedUser(2L, "outro@ufmt.br", "Outro", UserRole.STUDENT);
        when(userRepository.findById(2L)).thenReturn(Optional.of(stranger));
        when(boardAccessService.resolvePermissions(stranger)).thenReturn(EnumSet.noneOf(BoardPermission.class));
        when(enrollmentRepository.existsByUserIdAndPhotoIdUrlContainingOrUserIdAndEnrollmentProofUrlContaining(
                any(), any(), any(), any()
        )).thenReturn(false);

        assertThat(sportService.canAccessDocument(strangerAuth, "doc-99-rg.pdf")).isFalse();
    }
}
