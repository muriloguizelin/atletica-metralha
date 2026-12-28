package br.com.metralha.service;

import br.com.metralha.domain.entity.Sport;
import br.com.metralha.domain.entity.SportEnrollment;
import br.com.metralha.domain.entity.TrainingAttendance;
import br.com.metralha.domain.entity.TrainingSession;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.EnrollmentStatus;
import br.com.metralha.dto.SportDtos.AthleteEnrollmentResponse;
import br.com.metralha.dto.SportDtos.AttendanceItemResponse;
import br.com.metralha.dto.SportDtos.AttendanceMarkRequest;
import br.com.metralha.dto.SportDtos.CreateTrainingRequest;
import br.com.metralha.dto.SportDtos.EnrollSportRequest;
import br.com.metralha.dto.SportDtos.SaveSportRequest;
import br.com.metralha.dto.SportDtos.SportResponse;
import br.com.metralha.dto.SportDtos.TrainingSessionResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.SportEnrollmentRepository;
import br.com.metralha.repository.SportRepository;
import br.com.metralha.repository.TrainingAttendanceRepository;
import br.com.metralha.repository.TrainingSessionRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SportService {

    private final SportRepository sportRepository;
    private final SportEnrollmentRepository enrollmentRepository;
    private final TrainingSessionRepository sessionRepository;
    private final TrainingAttendanceRepository attendanceRepository;
    private final UserRepository userRepository;
    private final BoardAccessService boardAccessService;

    public SportService(
            SportRepository sportRepository,
            SportEnrollmentRepository enrollmentRepository,
            TrainingSessionRepository sessionRepository,
            TrainingAttendanceRepository attendanceRepository,
            UserRepository userRepository,
            BoardAccessService boardAccessService
    ) {
        this.sportRepository = sportRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.sessionRepository = sessionRepository;
        this.attendanceRepository = attendanceRepository;
        this.userRepository = userRepository;
        this.boardAccessService = boardAccessService;
    }

    @Transactional(readOnly = true)
    public List<SportResponse> listPublicSports() {
        return sportRepository.findByActiveTrueOrderByCategoryAscNameAsc().stream()
                .map(this::toSportResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SportResponse> listAllSportsAdmin() {
        return sportRepository.findAllByOrderByCategoryAscNameAsc().stream()
                .map(this::toSportResponse)
                .toList();
    }

    @Transactional
    public SportResponse createSport(SaveSportRequest request) {
        Sport sport = new Sport();
        sport.setSlug(generateUniqueSlug(request.name()));
        sport.setName(request.name().trim());
        sport.setCategory(request.category());
        sport.setGender(request.gender());
        sport.setScheduleInfo(trimOrNull(request.scheduleInfo()));
        sport.setDirectorName(trimOrNull(request.directorName()));
        sport.setActive(request.active());
        return toSportResponse(sportRepository.save(sport));
    }

    @Transactional
    public SportResponse updateSport(Long sportId, SaveSportRequest request) {
        Sport sport = sportRepository.findById(sportId)
                .orElseThrow(() -> new ResourceNotFoundException("Modalidade não encontrada."));
        sport.setName(request.name().trim());
        sport.setCategory(request.category());
        sport.setGender(request.gender());
        sport.setScheduleInfo(trimOrNull(request.scheduleInfo()));
        sport.setDirectorName(trimOrNull(request.directorName()));
        sport.setActive(request.active());
        return toSportResponse(sportRepository.save(sport));
    }

    @Transactional(readOnly = true)
    public List<AthleteEnrollmentResponse> listUserEnrollments(Long userId) {
        return enrollmentRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toEnrollmentResponse)
                .toList();
    }

    @Transactional
    public AthleteEnrollmentResponse enrollAthlete(Long userId, Long sportId, EnrollSportRequest request) {
        Sport sport = sportRepository.findById(sportId)
                .orElseThrow(() -> new ResourceNotFoundException("Modalidade não encontrada."));
        if (!sport.isActive()) {
            throw new BusinessException("Esta modalidade não está recebendo inscrições no momento.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

        // Idempotente: atualiza a inscrição se o aluno já estiver inscrito nesta modalidade
        SportEnrollment enrollment = enrollmentRepository.findBySportIdAndUserId(sportId, userId)
                .orElseGet(() -> {
                    SportEnrollment created = new SportEnrollment();
                    created.setSport(sport);
                    created.setUser(user);
                    created.setStatus(EnrollmentStatus.PENDING);
                    return created;
                });

        enrollment.setPhotoIdUrl(request.photoIdUrl().trim());
        enrollment.setEnrollmentProofUrl(request.enrollmentProofUrl().trim());
        enrollment.setNotes(trimOrNull(request.notes()));
        if (enrollment.getStatus() == EnrollmentStatus.REJECTED) {
            enrollment.setStatus(EnrollmentStatus.PENDING);
        }

        return toEnrollmentResponse(enrollmentRepository.save(enrollment));
    }

    @Transactional(readOnly = true)
    public List<AthleteEnrollmentResponse> listSportAthletes(Long sportId) {
        if (!sportRepository.existsById(sportId)) {
            throw new ResourceNotFoundException("Modalidade não encontrada.");
        }
        return enrollmentRepository.findBySportIdOrderByCreatedAtDesc(sportId).stream()
                .map(this::toEnrollmentResponse)
                .toList();
    }

    @Transactional
    public AthleteEnrollmentResponse updateEnrollmentStatus(Long enrollmentId, EnrollmentStatus status) {
        SportEnrollment enrollment = enrollmentRepository.findById(enrollmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Inscrição de atleta não encontrada."));
        enrollment.setStatus(status);
        return toEnrollmentResponse(enrollmentRepository.save(enrollment));
    }

    @Transactional(readOnly = true)
    public List<TrainingSessionResponse> listSportTrainings(Long sportId) {
        if (!sportRepository.existsById(sportId)) {
            throw new ResourceNotFoundException("Modalidade não encontrada.");
        }
        List<SportEnrollment> athletes = enrollmentRepository.findBySportIdOrderByCreatedAtDesc(sportId);
        return sessionRepository.findBySportIdOrderBySessionDateDescIdDesc(sportId).stream()
                .map(session -> toSessionResponse(session, athletes))
                .toList();
    }

    @Transactional
    public TrainingSessionResponse createTraining(Long sportId, AuthenticatedUser actor, CreateTrainingRequest request) {
        Sport sport = sportRepository.findById(sportId)
                .orElseThrow(() -> new ResourceNotFoundException("Modalidade não encontrada."));

        TrainingSession session = new TrainingSession();
        session.setSport(sport);
        session.setSessionDate(request.sessionDate());
        session.setTitle(request.title().trim());
        session.setCreatedById(actor.id());
        session.setCreatedByName(actor.name());
        TrainingSession saved = sessionRepository.save(session);

        if (request.attendances() != null && !request.attendances().isEmpty()) {
            upsertAttendances(saved, request.attendances());
        }

        List<SportEnrollment> athletes = enrollmentRepository.findBySportIdOrderByCreatedAtDesc(sportId);
        return toSessionResponse(saved, athletes);
    }

    @Transactional
    public TrainingSessionResponse saveAttendance(Long sessionId, List<AttendanceMarkRequest> marks) {
        TrainingSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Treino não encontrado."));

        upsertAttendances(session, marks);
        List<SportEnrollment> athletes = enrollmentRepository.findBySportIdOrderByCreatedAtDesc(session.getSport().getId());
        return toSessionResponse(session, athletes);
    }

    @Transactional(readOnly = true)
    public boolean canAccessDocument(AuthenticatedUser actor, String filename) {
        if (actor == null || filename == null || filename.isBlank()) {
            return false;
        }
        User user = userRepository.findById(actor.id()).orElse(null);
        if (user == null) {
            return false;
        }
        if (boardAccessService.resolvePermissions(user).contains(BoardPermission.SPORTS)) {
            return true;
        }
        return enrollmentRepository.existsByUserIdAndPhotoIdUrlContainingOrUserIdAndEnrollmentProofUrlContaining(
                user.getId(), filename, user.getId(), filename
        );
    }

    @Transactional(readOnly = true)
    public String exportAthletesCsv(Long sportId) {
        Sport sport = sportRepository.findById(sportId)
                .orElseThrow(() -> new ResourceNotFoundException("Modalidade não encontrada."));
        List<AthleteEnrollmentResponse> athletes = listSportAthletes(sportId);
        StringBuilder sb = new StringBuilder();
        sb.append("modalidade,atleta,email,cpf,rg,ra,whatsapp,status,presencas,treinos,frequencia_pct,observacoes\n");
        for (AthleteEnrollmentResponse a : athletes) {
            sb.append(csv(sport.getName())).append(',')
                    .append(csv(a.athleteName())).append(',')
                    .append(csv(a.athleteEmail())).append(',')
                    .append(csv(a.athleteCpf())).append(',')
                    .append(csv(a.athleteRg())).append(',')
                    .append(csv(a.athleteRa())).append(',')
                    .append(csv(a.athletePhone())).append(',')
                    .append(csv(a.status().name())).append(',')
                    .append(a.presences()).append(',')
                    .append(a.totalSessions()).append(',')
                    .append(a.attendancePercent()).append("%,")
                    .append(csv(a.notes())).append('\n');
        }
        return sb.toString();
    }

    private void upsertAttendances(TrainingSession session, List<AttendanceMarkRequest> marks) {
        Long sportId = session.getSport().getId();
        for (AttendanceMarkRequest mark : marks) {
            SportEnrollment enrollment = enrollmentRepository.findById(mark.enrollmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Atleta não encontrado: " + mark.enrollmentId()));
            if (!enrollment.getSport().getId().equals(sportId)) {
                throw new BusinessException("Atleta não pertence a esta modalidade.", HttpStatus.BAD_REQUEST);
            }
            TrainingAttendance attendance = attendanceRepository
                    .findBySessionIdAndEnrollmentId(session.getId(), enrollment.getId())
                    .orElseGet(() -> {
                        TrainingAttendance created = new TrainingAttendance();
                        created.setSession(session);
                        created.setEnrollment(enrollment);
                        return created;
                    });
            attendance.setPresent(mark.present());
            attendanceRepository.save(attendance);
        }
    }

    private SportResponse toSportResponse(Sport s) {
        return new SportResponse(
                s.getId(),
                s.getSlug(),
                s.getName(),
                s.getCategory(),
                s.getGender(),
                s.getScheduleInfo(),
                s.getDirectorName(),
                s.isActive(),
                enrollmentRepository.countBySportId(s.getId()),
                sessionRepository.countBySportId(s.getId())
        );
    }

    private AthleteEnrollmentResponse toEnrollmentResponse(SportEnrollment e) {
        long totalSessions = sessionRepository.countBySportId(e.getSport().getId());
        long presences = attendanceRepository.countByEnrollmentIdAndPresentTrue(e.getId());
        int pct = totalSessions > 0 ? (int) Math.round((presences * 100.0) / totalSessions) : 0;

        User u = e.getUser();
        return new AthleteEnrollmentResponse(
                e.getId(),
                e.getSport().getId(),
                e.getSport().getName(),
                u.getId(),
                u.getName(),
                u.getEmail(),
                u.getCpf(),
                u.getRg(),
                u.getRa(),
                u.getPhone(),
                e.getStatus(),
                e.getPhotoIdUrl(),
                e.getEnrollmentProofUrl(),
                e.getNotes(),
                presences,
                totalSessions,
                pct,
                e.getCreatedAt()
        );
    }

    private TrainingSessionResponse toSessionResponse(TrainingSession session, List<SportEnrollment> athletes) {
        Map<Long, Boolean> attendanceMap = attendanceRepository.findBySessionId(session.getId()).stream()
                .collect(Collectors.toMap(a -> a.getEnrollment().getId(), TrainingAttendance::isPresent, (a, b) -> b));

        List<AttendanceItemResponse> items = athletes.stream()
                .map(a -> new AttendanceItemResponse(
                        a.getId(),
                        a.getUser().getName(),
                        Boolean.TRUE.equals(attendanceMap.get(a.getId()))
                ))
                .toList();

        long presentCount = items.stream().filter(AttendanceItemResponse::present).count();
        return new TrainingSessionResponse(
                session.getId(),
                session.getSport().getId(),
                session.getSessionDate(),
                session.getTitle(),
                session.getCreatedByName(),
                presentCount,
                items,
                session.getCreatedAt()
        );
    }

    private String generateUniqueSlug(String name) {
        String base = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        String slug = base.isBlank() ? "modalidade" : base;
        int suffix = 2;
        while (sportRepository.existsBySlug(slug)) {
            slug = base + "-" + suffix++;
        }
        return slug;
    }

    private String trimOrNull(String val) {
        return val == null || val.isBlank() ? null : val.trim();
    }

    private String csv(String value) {
        if (value == null) return "\"\"";
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }
}
