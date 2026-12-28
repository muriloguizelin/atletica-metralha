package br.com.metralha.dto;

import br.com.metralha.domain.enums.EnrollmentStatus;
import br.com.metralha.domain.enums.SportCategory;
import br.com.metralha.domain.enums.SportGender;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class SportDtos {

    private SportDtos() {
    }

    public record SportResponse(
            Long id,
            String slug,
            String name,
            SportCategory category,
            SportGender gender,
            String scheduleInfo,
            String directorName,
            boolean active,
            long athletesCount,
            long trainingsCount
    ) {
    }

    public record SaveSportRequest(
            @NotBlank(message = "Informe o nome da modalidade")
            String name,

            @NotNull(message = "Informe a categoria (INDIVIDUAL ou COLLECTIVE)")
            SportCategory category,

            @NotNull(message = "Informe o naipe (MASCULINO, FEMININO ou MISTO)")
            SportGender gender,

            String scheduleInfo,
            String directorName,
            boolean active
    ) {
    }

    public record EnrollSportRequest(
            @NotBlank(message = "Envie o documento oficial com foto (RG ou CNH)")
            String photoIdUrl,

            @NotBlank(message = "Envie o atestado de matrícula atualizado")
            String enrollmentProofUrl,

            String notes
    ) {
    }

    public record AthleteEnrollmentResponse(
            Long id,
            Long sportId,
            String sportName,
            Long userId,
            String athleteName,
            String athleteEmail,
            String athleteCpf,
            String athleteRg,
            String athleteRa,
            String athletePhone,
            EnrollmentStatus status,
            String photoIdUrl,
            String enrollmentProofUrl,
            String notes,
            long presences,
            long totalSessions,
            int attendancePercent,
            Instant createdAt
    ) {
    }

    public record AttendanceMarkRequest(
            @NotNull Long enrollmentId,
            boolean present
    ) {
    }

    public record CreateTrainingRequest(
            @NotNull(message = "Informe a data do treino")
            LocalDate sessionDate,

            @NotBlank(message = "Informe o título do treino")
            String title,

            @Valid
            List<AttendanceMarkRequest> attendances
    ) {
    }

    public record SaveAttendanceRequest(
            @NotNull
            @Valid
            List<AttendanceMarkRequest> attendances
    ) {
    }

    public record AttendanceItemResponse(
            Long enrollmentId,
            String athleteName,
            boolean present
    ) {
    }

    public record TrainingSessionResponse(
            Long id,
            Long sportId,
            LocalDate sessionDate,
            String title,
            String createdByName,
            long presentCount,
            List<AttendanceItemResponse> attendances,
            Instant createdAt
    ) {
    }
}
