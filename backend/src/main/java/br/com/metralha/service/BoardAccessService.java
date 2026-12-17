package br.com.metralha.service;

import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Service
public class BoardAccessService {

    private final UserRepository userRepository;

    public BoardAccessService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public Set<BoardPermission> resolvePermissions(User user) {
        if (user == null || user.getRole() != UserRole.ADMIN) {
            return EnumSet.noneOf(BoardPermission.class);
        }

        BoardRole boardRole = user.getBoardRole();
        // Presidente, Vice-Presidente, Secretário (ou admin legado sem cargo) têm acesso total
        if (boardRole == null || boardRole.isFullAccess()) {
            return EnumSet.allOf(BoardPermission.class);
        }

        String raw = user.getBoardPermissions();
        if (raw == null || raw.isBlank()) {
            return EnumSet.copyOf(boardRole.getDefaultPermissions());
        }

        EnumSet<BoardPermission> perms = EnumSet.noneOf(BoardPermission.class);
        for (String token : raw.split(",")) {
            String clean = token.trim().toUpperCase();
            if (clean.isEmpty()) continue;
            try {
                perms.add(BoardPermission.valueOf(clean));
            } catch (IllegalArgumentException ignored) {
            }
        }
        return perms;
    }

    public List<String> resolvePermissionNames(User user) {
        return resolvePermissions(user).stream().map(Enum::name).sorted().toList();
    }

    public boolean isFullAccess(User user) {
        if (user == null || user.getRole() != UserRole.ADMIN) {
            return false;
        }
        return user.getBoardRole() == null || user.getBoardRole().isFullAccess();
    }

    public User requirePermission(AuthenticatedUser actor, BoardPermission permission) {
        if (actor == null) {
            throw new BusinessException("Autenticação obrigatória.", HttpStatus.UNAUTHORIZED);
        }
        User user = userRepository.findById(actor.id())
                .orElseThrow(() -> new BusinessException("Usuário não encontrado.", HttpStatus.UNAUTHORIZED));

        Set<BoardPermission> perms = resolvePermissions(user);
        if (!perms.contains(permission)) {
            throw new BusinessException(
                    "Seu cargo na Diretoria não tem permissão para esta ação (" + permission.name() + ").",
                    HttpStatus.FORBIDDEN
            );
        }
        return user;
    }

    public User requireAnyPermission(AuthenticatedUser actor, BoardPermission... permissions) {
        if (actor == null) {
            throw new BusinessException("Autenticação obrigatória.", HttpStatus.UNAUTHORIZED);
        }
        User user = userRepository.findById(actor.id())
                .orElseThrow(() -> new BusinessException("Usuário não encontrado.", HttpStatus.UNAUTHORIZED));

        Set<BoardPermission> perms = resolvePermissions(user);
        for (BoardPermission p : permissions) {
            if (perms.contains(p)) {
                return user;
            }
        }
        throw new BusinessException("Seu cargo na Diretoria não tem permissão para esta ação.", HttpStatus.FORBIDDEN);
    }

    public User requireExecutive(AuthenticatedUser actor) {
        if (actor == null) {
            throw new BusinessException("Autenticação obrigatória.", HttpStatus.UNAUTHORIZED);
        }
        User user = userRepository.findById(actor.id())
                .orElseThrow(() -> new BusinessException("Usuário não encontrado.", HttpStatus.UNAUTHORIZED));

        if (!isFullAccess(user)) {
            throw new BusinessException(
                    "Apenas Presidente, Vice-Presidente ou Secretário podem gerenciar cargos e permissões.",
                    HttpStatus.FORBIDDEN
            );
        }
        return user;
    }

    public String serializePermissions(List<BoardPermission> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            return "";
        }
        return permissions.stream()
                .distinct()
                .map(Enum::name)
                .sorted()
                .reduce((a, b) -> a + "," + b)
                .orElse("");
    }

    public List<BoardPermission> allPermissions() {
        return Arrays.asList(BoardPermission.values());
    }
}
