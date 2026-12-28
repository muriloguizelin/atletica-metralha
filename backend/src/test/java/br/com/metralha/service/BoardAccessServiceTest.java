package br.com.metralha.service;

import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BoardAccessServiceTest {

    @Mock
    private UserRepository userRepository;

    private BoardAccessService service;

    @BeforeEach
    void setUp() {
        service = new BoardAccessService(userRepository);
    }

    @Test
    void executiveRolesShouldHaveFullAccess() {
        for (BoardRole exec : new BoardRole[]{BoardRole.PRESIDENTE, BoardRole.VICE_PRESIDENTE, BoardRole.SECRETARIO}) {
            User u = boardUser(exec, null);
            assertThat(service.isFullAccess(u)).isTrue();
            assertThat(service.resolvePermissions(u)).containsExactlyInAnyOrder(BoardPermission.values());
        }
    }

    @Test
    void sectoralDirectorShouldOnlyHaveAssignedPermissions() {
        User esportes = boardUser(BoardRole.ESPORTES, "CATALOG");
        AuthenticatedUser auth = new AuthenticatedUser(2L, "esportes@ufmt.br", "Dir Esportes", UserRole.ADMIN);
        when(userRepository.findById(2L)).thenReturn(Optional.of(esportes));

        // Allowed
        assertThat(service.requirePermission(auth, BoardPermission.CATALOG)).isSameAs(esportes);

        // Forbidden
        assertThatThrownBy(() -> service.requirePermission(auth, BoardPermission.ORDERS))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        assertThatThrownBy(() -> service.requireExecutive(auth))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    private User boardUser(BoardRole role, String perms) {
        User u = new User();
        u.setRole(UserRole.ADMIN);
        u.setBoardRole(role);
        u.setBoardPermissions(perms);
        return u;
    }
}
