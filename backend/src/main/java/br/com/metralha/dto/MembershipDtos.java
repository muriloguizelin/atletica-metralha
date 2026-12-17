package br.com.metralha.dto;

import br.com.metralha.domain.enums.MembershipStatus;

import java.time.Instant;
import java.util.List;

public final class MembershipDtos {

    private MembershipDtos() {
    }

    public record PlanResponse(
            Long id,
            String code,
            String name,
            String description,
            Integer priceCents,
            Integer durationDays,
            List<String> benefits
    ) {
    }

    public record MembershipResponse(
            Long id,
            String planCode,
            String planName,
            MembershipStatus status,
            Instant startsAt,
            Instant endsAt,
            boolean activeNow
    ) {
    }
}
