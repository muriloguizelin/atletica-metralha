package br.com.metralha.service;

import br.com.metralha.domain.entity.AuditLog;
import br.com.metralha.domain.entity.User;
import br.com.metralha.repository.AuditLogRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditLogService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    public record AuditLogResponse(
            Long id,
            Long actorId,
            String actorName,
            String actorEmail,
            String actorBoardRole,
            String action,
            String targetType,
            String targetId,
            String summary,
            Instant createdAt
    ) {
    }

    @Transactional
    public void record(
            AuthenticatedUser actor,
            String action,
            String targetType,
            String targetId,
            String summary
    ) {
        AuditLog log = new AuditLog();
        if (actor != null) {
            log.setActorId(actor.id());
            User liveUser = userRepository.findById(actor.id()).orElse(null);
            log.setActorName(liveUser != null ? liveUser.getName() : actor.name());
            log.setActorEmail(liveUser != null ? liveUser.getEmail() : actor.email());
            log.setActorBoardRole(
                    liveUser != null && liveUser.getBoardRole() != null
                            ? liveUser.getBoardRole().name()
                            : actor.role().name()
            );
        } else {
            log.setActorName("Sistema");
            log.setActorEmail("sistema@atleticametralha.com.br");
            log.setActorBoardRole("SYSTEM");
        }
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setSummary(summary);
        auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> listRecent(String actionFilter, String search) {
        List<AuditLog> recent = auditLogRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 300));
        String act = actionFilter != null ? actionFilter.trim().toUpperCase() : "";
        String q = search != null ? search.trim().toLowerCase() : "";

        return recent.stream()
                .filter(l -> act.isEmpty() || l.getAction().equalsIgnoreCase(act))
                .filter(l -> q.isEmpty()
                        || l.getSummary().toLowerCase().contains(q)
                        || l.getActorName().toLowerCase().contains(q)
                        || l.getActorEmail().toLowerCase().contains(q)
                        || (l.getActorBoardRole() != null && l.getActorBoardRole().toLowerCase().contains(q))
                        || (l.getTargetId() != null && l.getTargetId().toLowerCase().contains(q)))
                .map(this::toResponse)
                .toList();
    }

    private AuditLogResponse toResponse(AuditLog l) {
        return new AuditLogResponse(
                l.getId(),
                l.getActorId(),
                l.getActorName(),
                l.getActorEmail(),
                l.getActorBoardRole(),
                l.getAction(),
                l.getTargetType(),
                l.getTargetId(),
                l.getSummary(),
                l.getCreatedAt()
        );
    }
}
