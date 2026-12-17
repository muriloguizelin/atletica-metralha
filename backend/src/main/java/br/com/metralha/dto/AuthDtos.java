package br.com.metralha.dto;

import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Informe seu nome completo")
            @Size(min = 3, max = 120, message = "Nome deve ter entre 3 e 120 caracteres")
            String name,

            @NotBlank(message = "Informe seu e-mail")
            @Email(message = "Informe um e-mail válido")
            String email,

            @NotBlank(message = "Informe uma senha")
            @Size(min = 6, max = 100, message = "Senha deve ter pelo menos 6 caracteres")
            String password,

            @Size(max = 14) String cpf,
            @Size(max = 20) String rg,
            @Size(max = 24) String phone,
            @Size(max = 30) String ra
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Informe seu e-mail")
            @Email(message = "Informe um e-mail válido")
            String email,

            @NotBlank(message = "Informe sua senha")
            String password
    ) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Informe seu nome completo")
            @Size(min = 3, max = 120)
            String name,

            @Size(max = 14) String cpf,
            @Size(max = 20) String rg,
            @Size(max = 24) String phone,
            @Size(max = 30) String ra
    ) {
    }

    public record UserProfileResponse(
            Long id,
            String name,
            String email,
            String cpf,
            String rg,
            String phone,
            String ra,
            UserRole role,
            BoardRole boardRole,
            List<String> boardPermissions,
            boolean activeMember,
            String activePlanName,
            Instant membershipEndsAt
    ) {
    }

    public record AuthResponse(
            String token,
            UserProfileResponse user
    ) {
    }
}
