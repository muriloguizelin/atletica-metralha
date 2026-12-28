package br.com.metralha.dto;

import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.util.ValidationUtils;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Informe seu nome completo.")
            @Size(min = 3, max = 120, message = "Nome deve ter entre 3 e 120 caracteres.")
            @Pattern(regexp = ValidationUtils.FULL_NAME_REGEX, message = "Informe nome e sobrenome válidos (apenas letras).")
            String name,

            @NotBlank(message = "Informe seu e-mail.")
            @Size(max = 160, message = "E-mail muito longo.")
            @Pattern(regexp = ValidationUtils.EMAIL_REGEX, message = "Informe um e-mail válido (ex.: nome@dominio.com.br).")
            String email,

            @NotBlank(message = "Informe uma senha.")
            @Pattern(regexp = ValidationUtils.PASSWORD_REGEX, message = "A senha deve ter no mínimo 8 caracteres, com pelo menos uma letra e um número.")
            String password,

            @NotBlank(message = "Informe seu CPF.")
            @Pattern(regexp = ValidationUtils.CPF_REGEX, message = "CPF inválido. Use o formato 000.000.000-00.")
            String cpf,

            @Size(max = 20, message = "RG deve ter no máximo 20 caracteres.")
            @Pattern(regexp = "^$|" + ValidationUtils.RG_REGEX, message = "RG inválido. Use de 5 a 20 caracteres (números, letras, ponto ou hífen).")
            String rg,

            @NotBlank(message = "Informe seu WhatsApp com DDD.")
            @Pattern(regexp = ValidationUtils.PHONE_REGEX, message = "WhatsApp inválido. Use o formato (65) 99999-9999.")
            String phone,

            @Size(max = 30, message = "RA / Matrícula deve ter no máximo 30 caracteres.")
            @Pattern(regexp = "^$|" + ValidationUtils.RA_REGEX, message = "RA / Matrícula inválido. Use de 4 a 30 caracteres sem espaços.")
            String ra
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Informe seu e-mail.")
            @Email(message = "Informe um e-mail válido.")
            String email,

            @NotBlank(message = "Informe sua senha.")
            String password
    ) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Informe seu nome completo.")
            @Size(min = 3, max = 120, message = "Nome deve ter entre 3 e 120 caracteres.")
            @Pattern(regexp = ValidationUtils.FULL_NAME_REGEX, message = "Informe nome e sobrenome válidos (apenas letras).")
            String name,

            @Pattern(regexp = "^$|" + ValidationUtils.CPF_REGEX, message = "CPF inválido. Use o formato 000.000.000-00.")
            String cpf,

            @Size(max = 20, message = "RG deve ter no máximo 20 caracteres.")
            @Pattern(regexp = "^$|" + ValidationUtils.RG_REGEX, message = "RG inválido. Use de 5 a 20 caracteres (números, letras, ponto ou hífen).")
            String rg,

            @Pattern(regexp = "^$|" + ValidationUtils.PHONE_REGEX, message = "WhatsApp inválido. Use o formato (65) 99999-9999.")
            String phone,

            @Size(max = 30, message = "RA / Matrícula deve ter no máximo 30 caracteres.")
            @Pattern(regexp = "^$|" + ValidationUtils.RA_REGEX, message = "RA / Matrícula inválido. Use de 4 a 30 caracteres sem espaços.")
            String ra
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
