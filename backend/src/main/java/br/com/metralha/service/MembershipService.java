package br.com.metralha.service;

import br.com.metralha.domain.entity.Membership;
import br.com.metralha.domain.entity.MembershipPlan;
import br.com.metralha.domain.entity.Order;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.MembershipStatus;
import br.com.metralha.dto.MembershipDtos.MembershipResponse;
import br.com.metralha.dto.MembershipDtos.PlanResponse;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.MembershipPlanRepository;
import br.com.metralha.repository.MembershipRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

@Service
public class MembershipService {

    private final MembershipPlanRepository planRepository;
    private final MembershipRepository membershipRepository;

    public MembershipService(
            MembershipPlanRepository planRepository,
            MembershipRepository membershipRepository
    ) {
        this.planRepository = planRepository;
        this.membershipRepository = membershipRepository;
    }

    @Transactional(readOnly = true)
    public List<PlanResponse> listActivePlans() {
        return planRepository.findByActiveTrueOrderByPriceCentsAsc().stream()
                .map(plan -> new PlanResponse(
                        plan.getId(),
                        plan.getCode(),
                        plan.getName(),
                        plan.getDescription(),
                        plan.getPriceCents(),
                        plan.getDurationDays(),
                        plan.getBenefitList()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public boolean isUserActiveMember(Long userId) {
        return membershipRepository
                .findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(
                        userId,
                        MembershipStatus.ACTIVE,
                        Instant.now()
                )
                .isPresent();
    }

    @Transactional(readOnly = true)
    public List<MembershipResponse> listUserMemberships(Long userId) {
        return membershipRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(m -> new MembershipResponse(
                        m.getId(),
                        m.getPlan().getCode(),
                        m.getPlan().getName(),
                        m.getStatus(),
                        m.getStartsAt(),
                        m.getEndsAt(),
                        m.isCurrentlyActive()
                ))
                .toList();
    }

    @Transactional
    public void activateMembershipFromOrder(User user, Long planId, Order order) {
        if (membershipRepository.findByOrderId(order.getId()).isPresent()) {
            return;
        }
        MembershipPlan plan = planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Plano de associação não encontrado."));

        Optional<Membership> currentActive = membershipRepository
                .findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(
                        user.getId(),
                        MembershipStatus.ACTIVE,
                        Instant.now()
                );

        Instant start = currentActive.map(Membership::getEndsAt).orElseGet(Instant::now);
        Instant end = start.plus(plan.getDurationDays(), ChronoUnit.DAYS);

        Membership membership = new Membership();
        membership.setUser(user);
        membership.setPlan(plan);
        membership.setOrder(order);
        membership.setStatus(MembershipStatus.ACTIVE);
        membership.setStartsAt(start);
        membership.setEndsAt(end);
        membershipRepository.save(membership);
    }

    @Transactional
    public void cancelMembershipFromOrder(Long orderId) {
        membershipRepository.findByOrderId(orderId).ifPresent(membership -> {
            membership.setStatus(MembershipStatus.CANCELED);
            membershipRepository.save(membership);
        });
    }
}
