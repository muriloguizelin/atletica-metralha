package br.com.metralha.security;

import br.com.metralha.domain.enums.UserRole;

public record AuthenticatedUser(
        Long id,
        String email,
        String name,
        UserRole role
) {
}
