package br.com.metralha.controller;

import br.com.metralha.dto.AuthDtos.AuthResponse;
import br.com.metralha.dto.AuthDtos.LoginRequest;
import br.com.metralha.dto.AuthDtos.RegisterRequest;
import br.com.metralha.dto.AuthDtos.UpdateProfileRequest;
import br.com.metralha.dto.AuthDtos.UserProfileResponse;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.security.JwtAuthenticationFilter;
import br.com.metralha.service.AuthService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest body, HttpServletResponse res) {
        AuthResponse auth = authService.register(body);
        attachSessionCookie(res, auth.token(), 86400);
        return auth;
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest body, HttpServletResponse res) {
        AuthResponse auth = authService.login(body);
        attachSessionCookie(res, auth.token(), 86400);
        return auth;
    }

    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletResponse res) {
        attachSessionCookie(res, "", 0);
        return Map.of("message", "Sessão encerrada com sucesso.");
    }

    @GetMapping("/me")
    public UserProfileResponse me(@AuthenticationPrincipal AuthenticatedUser current) {
        return authService.getProfile(current.id());
    }

    @PutMapping("/me")
    public UserProfileResponse updateMe(
            @AuthenticationPrincipal AuthenticatedUser current,
            @Valid @RequestBody UpdateProfileRequest body
    ) {
        return authService.updateProfile(current.id(), body);
    }

    private void attachSessionCookie(HttpServletResponse res, String value, int maxAgeSeconds) {
        Cookie cookie = new Cookie(JwtAuthenticationFilter.AUTH_COOKIE_NAME, value);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(maxAgeSeconds);
        cookie.setAttribute("SameSite", "Lax");
        res.addCookie(cookie);
    }
}
