package br.com.metralha.security;

import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.repository.UserRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private FilterChain filterChain;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void promotedStudentGetsAdminAuthorityImmediatelyEvenWithStaleStudentJwt() throws Exception {
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, userRepository);

        AuthenticatedUser staleTokenUser = new AuthenticatedUser(7L, "aluno@ufmt.br", "Aluno Teste", UserRole.STUDENT);
        when(jwtService.parseToken("stale-jwt")).thenReturn(Optional.of(staleTokenUser));

        User promotedUser = new User();
        ReflectionTestUtils.setField(promotedUser, "id", 7L);
        promotedUser.setEmail("aluno@ufmt.br");
        promotedUser.setName("Aluno Teste");
        promotedUser.setRole(UserRole.ADMIN);
        promotedUser.setBoardRole(BoardRole.ESPORTES);
        when(userRepository.findById(7L)).thenReturn(Optional.of(promotedUser));

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/admin/sports");
        request.addHeader("Authorization", "Bearer stale-jwt");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, filterChain);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertThat(auth).isNotNull();
        assertThat(auth.getAuthorities())
                .extracting("authority")
                .containsExactly("ROLE_ADMIN");
        assertThat(((AuthenticatedUser) auth.getPrincipal()).role()).isEqualTo(UserRole.ADMIN);
        verify(filterChain).doFilter(request, response);
    }

    @Test
    void deletedUserIsNotAuthenticated() throws Exception {
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, userRepository);

        AuthenticatedUser tokenUser = new AuthenticatedUser(99L, "gone@ufmt.br", "Removido", UserRole.ADMIN);
        when(jwtService.parseToken("orphan-jwt")).thenReturn(Optional.of(tokenUser));
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/admin/summary");
        request.addHeader("Authorization", "Bearer orphan-jwt");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(filterChain).doFilter(request, response);
    }
}
