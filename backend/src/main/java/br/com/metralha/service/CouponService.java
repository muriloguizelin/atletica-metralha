package br.com.metralha.service;

import br.com.metralha.domain.entity.Coupon;
import br.com.metralha.domain.enums.CouponDiscountType;
import br.com.metralha.dto.CouponDtos.CouponResponse;
import br.com.metralha.dto.CouponDtos.CouponValidationResponse;
import br.com.metralha.dto.CouponDtos.SaveCouponRequest;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.CouponRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class CouponService {

    private final CouponRepository couponRepository;

    public CouponService(CouponRepository couponRepository) {
        this.couponRepository = couponRepository;
    }

    public record AppliedCoupon(String code, int discountCents) {
    }

    @Transactional(readOnly = true)
    public CouponValidationResponse validateForPreview(String rawCode, int subtotalCents) {
        String code = normalizeCode(rawCode);
        Coupon coupon = couponRepository.findByCodeIgnoreCase(code)
                .orElseThrow(() -> new BusinessException("Cupom \"" + code + "\" não encontrado."));

        int discountCents = validateAndCalculateDiscount(coupon, subtotalCents);
        int finalTotal = Math.max(100, subtotalCents - discountCents);
        int effectiveDiscount = subtotalCents - finalTotal;

        return new CouponValidationResponse(
                true,
                coupon.getCode(),
                coupon.getDescription(),
                coupon.getDiscountType(),
                coupon.getDiscountValue(),
                effectiveDiscount,
                finalTotal
        );
    }

    @Transactional
    public AppliedCoupon applyAndConsume(String rawCode, int subtotalCents) {
        String code = normalizeCode(rawCode);
        Coupon coupon = couponRepository.findByCodeIgnoreCaseForUpdate(code)
                .orElseThrow(() -> new BusinessException("Cupom \"" + code + "\" não encontrado."));

        int rawDiscount = validateAndCalculateDiscount(coupon, subtotalCents);
        int finalTotal = Math.max(100, subtotalCents - rawDiscount);
        int effectiveDiscount = Math.max(0, subtotalCents - finalTotal);

        coupon.setUsedCount(coupon.getUsedCount() + 1);
        couponRepository.save(coupon);

        return new AppliedCoupon(coupon.getCode(), effectiveDiscount);
    }

    @Transactional
    public void releaseUsage(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            return;
        }
        couponRepository.findByCodeIgnoreCaseForUpdate(rawCode.trim()).ifPresent(coupon -> {
            if (coupon.getUsedCount() > 0) {
                coupon.setUsedCount(coupon.getUsedCount() - 1);
                couponRepository.save(coupon);
            }
        });
    }

    @Transactional(readOnly = true)
    public List<CouponResponse> listAll() {
        return couponRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CouponResponse create(SaveCouponRequest request) {
        String code = normalizeCode(request.code());
        if (code.length() < 3 || code.length() > 40) {
            throw new BusinessException("O código do cupom deve ter entre 3 e 40 caracteres.");
        }
        if (couponRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException("Já existe um cupom com o código \"" + code + "\".");
        }
        if (request.discountType() == CouponDiscountType.PERCENT && request.discountValue() > 95) {
            throw new BusinessException("Desconto percentual máximo permitido é 95%.");
        }

        Coupon coupon = new Coupon();
        coupon.setCode(code);
        coupon.setDescription(request.description().trim());
        coupon.setDiscountType(request.discountType());
        coupon.setDiscountValue(request.discountValue());
        coupon.setMinOrderCents(request.minOrderCents() != null ? request.minOrderCents() : 0);
        coupon.setMaxUses(request.maxUses());
        coupon.setUsedCount(0);
        coupon.setExpiresAt(request.expiresAt());
        coupon.setActive(request.active());

        return toResponse(couponRepository.save(coupon));
    }

    @Transactional
    public CouponResponse toggleActive(Long couponId) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> new ResourceNotFoundException("Cupom não encontrado."));
        coupon.setActive(!coupon.isActive());
        return toResponse(couponRepository.save(coupon));
    }

    @Transactional
    public void delete(Long couponId) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> new ResourceNotFoundException("Cupom não encontrado."));
        couponRepository.delete(coupon);
    }

    private int validateAndCalculateDiscount(Coupon coupon, int subtotalCents) {
        if (!coupon.isActive()) {
            throw new BusinessException("Este cupom está inativo no momento.");
        }
        if (coupon.getExpiresAt() != null && coupon.getExpiresAt().isBefore(Instant.now())) {
            throw new BusinessException("Este cupom já expirou.");
        }
        if (coupon.getMaxUses() != null && coupon.getUsedCount() >= coupon.getMaxUses()) {
            throw new BusinessException("Este cupom atingiu o limite máximo de usos.");
        }
        if (coupon.getMinOrderCents() != null && subtotalCents < coupon.getMinOrderCents()) {
            double minReais = coupon.getMinOrderCents() / 100.0;
            throw new BusinessException(
                    String.format(Locale.forLanguageTag("pt-BR"), "Pedido mínimo de R$ %.2f para usar este cupom.", minReais)
            );
        }

        if (coupon.getDiscountType() == CouponDiscountType.PERCENT) {
            return (int) Math.round(subtotalCents * (coupon.getDiscountValue() / 100.0));
        }
        return Math.min(subtotalCents, coupon.getDiscountValue());
    }

    private String normalizeCode(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            throw new BusinessException("Informe o código do cupom.");
        }
        return rawCode.trim().replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
    }

    private CouponResponse toResponse(Coupon c) {
        return new CouponResponse(
                c.getId(),
                c.getCode(),
                c.getDescription(),
                c.getDiscountType(),
                c.getDiscountValue(),
                c.getMinOrderCents(),
                c.getMaxUses(),
                c.getUsedCount(),
                c.getExpiresAt(),
                c.isActive(),
                c.getCreatedAt()
        );
    }
}
