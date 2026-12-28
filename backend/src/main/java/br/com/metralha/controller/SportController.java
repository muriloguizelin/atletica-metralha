package br.com.metralha.controller;

import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.EnrollmentStatus;
import br.com.metralha.dto.SportDtos.AthleteEnrollmentResponse;
import br.com.metralha.dto.SportDtos.CreateTrainingRequest;
import br.com.metralha.dto.SportDtos.EnrollSportRequest;
import br.com.metralha.dto.SportDtos.SaveAttendanceRequest;
import br.com.metralha.dto.SportDtos.SaveSportRequest;
import br.com.metralha.dto.SportDtos.SportResponse;
import br.com.metralha.dto.SportDtos.TrainingSessionResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.AuditLogService;
import br.com.metralha.service.BoardAccessService;
import br.com.metralha.service.SportService;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
public class SportController {

    private static final long MAX_DOC_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/webp"
    );

    private final Path docsDir;
    private final SportService sportService;
    private final BoardAccessService boardAccessService;
    private final AuditLogService auditLogService;

    public SportController(
            SportService sportService,
            BoardAccessService boardAccessService,
            AuditLogService auditLogService
    ) throws IOException {
        this.sportService = sportService;
        this.boardAccessService = boardAccessService;
        this.auditLogService = auditLogService;
        this.docsDir = Paths.get("/app/uploads/docs").toAbsolutePath().normalize();
        Files.createDirectories(this.docsDir);
    }

    // ===== Público / Área do Aluno =====

    @GetMapping("/api/sports")
    public List<SportResponse> listPublicSports() {
        return sportService.listPublicSports();
    }

    @GetMapping("/api/sports/my-enrollments")
    public List<AthleteEnrollmentResponse> myEnrollments(@AuthenticationPrincipal AuthenticatedUser current) {
        return sportService.listUserEnrollments(current.id());
    }

    @PostMapping("/api/sports/{sportId}/enroll")
    public AthleteEnrollmentResponse enroll(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sportId,
            @Valid @RequestBody EnrollSportRequest request
    ) {
        return sportService.enrollAthlete(current.id(), sportId, request);
    }

    @PostMapping(value = "/api/sports/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> uploadDocument(
            @AuthenticationPrincipal AuthenticatedUser current,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Selecione um arquivo (PDF, JPG, PNG ou WEBP).");
        }
        if (file.getSize() > MAX_DOC_BYTES) {
            throw new BusinessException("O documento deve ter no máximo 10 MB.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
            throw new BusinessException("Formato não permitido. Envie PDF, JPG, PNG ou WEBP.");
        }

        String ext = switch (contentType.toLowerCase()) {
            case "application/pdf" -> ".pdf";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
        String filename = "doc-" + current.id() + "-" + UUID.randomUUID() + ext;
        Path target = docsDir.resolve(filename).normalize();
        Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);

        return Map.of("url", "/api/sports/documents/" + filename);
    }

    @GetMapping("/api/sports/documents/{filename:.+}")
    public ResponseEntity<Resource> servePrivateDocument(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable String filename
    ) throws IOException {
        if (filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new BusinessException("Nome de arquivo inválido.", HttpStatus.BAD_REQUEST);
        }
        if (!sportService.canAccessDocument(current, filename)) {
            throw new BusinessException("Você não tem permissão para visualizar este documento.", HttpStatus.FORBIDDEN);
        }
        Path file = docsDir.resolve(filename).normalize();
        if (!Files.exists(file)) {
            return ResponseEntity.notFound().build();
        }
        Resource resource = new UrlResource(file.toUri());
        String detectedType = Files.probeContentType(file);
        MediaType mediaType = detectedType != null ? MediaType.parseMediaType(detectedType) : MediaType.APPLICATION_OCTET_STREAM;
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(resource);
    }

    // ===== Portal da Diretoria (BoardPermission.SPORTS) =====

    @GetMapping("/api/admin/sports")
    public List<SportResponse> listAllAdmin(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        return sportService.listAllSportsAdmin();
    }

    @PostMapping("/api/admin/sports")
    @ResponseStatus(HttpStatus.CREATED)
    public SportResponse createSport(
            @AuthenticationPrincipal AuthenticatedUser current,
            @Valid @RequestBody SaveSportRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        SportResponse created = sportService.createSport(request);
        auditLogService.record(
                current,
                "SPORT_CREATED",
                "SPORT",
                String.valueOf(created.id()),
                "Cadastrou a modalidade \"" + created.name() + "\" (" + created.category() + ")"
        );
        return created;
    }

    @PutMapping("/api/admin/sports/{sportId}")
    public SportResponse updateSport(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sportId,
            @Valid @RequestBody SaveSportRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        SportResponse updated = sportService.updateSport(sportId, request);
        auditLogService.record(
                current,
                "SPORT_UPDATED",
                "SPORT",
                String.valueOf(sportId),
                "Atualizou a modalidade \"" + updated.name() + "\""
        );
        return updated;
    }

    @GetMapping("/api/admin/sports/{sportId}/athletes")
    public List<AthleteEnrollmentResponse> listSportAthletes(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sportId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        return sportService.listSportAthletes(sportId);
    }

    @PatchMapping("/api/admin/sports/enrollments/{enrollmentId}/status")
    public AthleteEnrollmentResponse updateAthleteStatus(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long enrollmentId,
            @RequestParam EnrollmentStatus status
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        AthleteEnrollmentResponse updated = sportService.updateEnrollmentStatus(enrollmentId, status);
        auditLogService.record(
                current,
                "ATHLETE_STATUS_UPDATED",
                "SPORT_ENROLLMENT",
                String.valueOf(enrollmentId),
                "Alterou status do atleta " + updated.athleteName() + " em \"" + updated.sportName() + "\" para " + status.name()
        );
        return updated;
    }

    @GetMapping(value = "/api/admin/sports/{sportId}/athletes/export.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportAthletesCsv(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sportId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        String csv = sportService.exportAthletesCsv(sportId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"atletas-modalidade-" + sportId + ".csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/api/admin/sports/{sportId}/trainings")
    public List<TrainingSessionResponse> listTrainings(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sportId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        return sportService.listSportTrainings(sportId);
    }

    @PostMapping("/api/admin/sports/{sportId}/trainings")
    @ResponseStatus(HttpStatus.CREATED)
    public TrainingSessionResponse createTraining(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sportId,
            @Valid @RequestBody CreateTrainingRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        TrainingSessionResponse created = sportService.createTraining(sportId, current, request);
        auditLogService.record(
                current,
                "TRAINING_CREATED",
                "TRAINING_SESSION",
                String.valueOf(created.id()),
                "Registrou treino \"" + created.title() + "\" (" + created.sessionDate() + ") com " + created.presentCount() + " presente(s)"
        );
        return created;
    }

    @PutMapping("/api/admin/sports/trainings/{sessionId}/attendance")
    public TrainingSessionResponse saveAttendance(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long sessionId,
            @Valid @RequestBody SaveAttendanceRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SPORTS);
        TrainingSessionResponse updated = sportService.saveAttendance(sessionId, request.attendances());
        auditLogService.record(
                current,
                "TRAINING_ATTENDANCE_SAVED",
                "TRAINING_SESSION",
                String.valueOf(sessionId),
                "Salvou chamada do treino \"" + updated.title() + "\" (" + updated.presentCount() + " presente(s))"
        );
        return updated;
    }
}
