package br.com.metralha.repository;

import br.com.metralha.domain.entity.Membership;
import br.com.metralha.domain.enums.MembershipStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MembershipRepository extends JpaRepository<Membership, Long> {
    Optional<Membership> findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(
            Long userId,
            MembershipStatus status,
            Instant now
    );

    List<Membership> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Membership> findByOrderId(Long orderId);
}
