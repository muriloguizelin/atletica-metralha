package br.com.metralha.service;

import br.com.metralha.domain.entity.Coupon;
import br.com.metralha.domain.enums.CouponDiscountType;
import br.com.metralha.dto.CouponDtos.CouponValidationResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.repository.CouponRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CouponServiceTest {

    @Mock
    private CouponRepository couponRepository;

    private CouponService couponService;

    @BeforeEach
    void setUp() {
        couponService = new CouponService(couponRepository);
    }

    @Test
    void shouldCalculatePercentDiscountCorrectly() {
        Coupon coupon = activeCoupon("CALOURO2026", CouponDiscountType.PERCENT, 10);
        when(couponRepository.findByCodeIgnoreCase("CALOURO2026")).thenReturn(Optional.of(coupon));

        CouponValidationResponse res = couponService.validateForPreview(" calouro2026 ", 10000);

        assertThat(res.valid()).isTrue();
        assertThat(res.discountCents()).isEqualTo(1000);
        assertThat(res.finalTotalCents()).isEqualTo(9000);
    }

    @Test
    void shouldCapFixedDiscountSoMinimumTotalIs100Cents() {
        Coupon coupon = activeCoupon("MEGA50", CouponDiscountType.FIXED_CENTS, 5000);
        when(couponRepository.findByCodeIgnoreCase("MEGA50")).thenReturn(Optional.of(coupon));

        CouponValidationResponse res = couponService.validateForPreview("MEGA50", 3000);

        assertThat(res.finalTotalCents()).isEqualTo(100);
        assertThat(res.discountCents()).isEqualTo(2900);
    }

    @Test
    void shouldRejectExpiredCoupon() {
        Coupon coupon = activeCoupon("OLD", CouponDiscountType.PERCENT, 10);
        coupon.setExpiresAt(Instant.now().minusSeconds(60));
        when(couponRepository.findByCodeIgnoreCase("OLD")).thenReturn(Optional.of(coupon));

        assertThatThrownBy(() -> couponService.validateForPreview("OLD", 10000))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("expirou");
    }

    @Test
    void shouldRejectExhaustedCoupon() {
        Coupon coupon = activeCoupon("LIMIT1", CouponDiscountType.PERCENT, 15);
        coupon.setMaxUses(1);
        coupon.setUsedCount(1);
        when(couponRepository.findByCodeIgnoreCase("LIMIT1")).thenReturn(Optional.of(coupon));

        assertThatThrownBy(() -> couponService.validateForPreview("LIMIT1", 10000))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("limite máximo");
    }

    @Test
    void shouldIncrementAndReleaseUsageAtomically() {
        Coupon coupon = activeCoupon("TURMA82", CouponDiscountType.FIXED_CENTS, 1500);
        coupon.setMaxUses(5);
        coupon.setUsedCount(1);
        when(couponRepository.findByCodeIgnoreCaseForUpdate("TURMA82")).thenReturn(Optional.of(coupon));

        CouponService.AppliedCoupon applied = couponService.applyAndConsume("TURMA82", 10000);
        assertThat(applied.discountCents()).isEqualTo(1500);
        assertThat(coupon.getUsedCount()).isEqualTo(2);

        couponService.releaseUsage("TURMA82");
        assertThat(coupon.getUsedCount()).isEqualTo(1);
        verify(couponRepository, org.mockito.Mockito.times(2)).save(coupon);
    }

    private Coupon activeCoupon(String code, CouponDiscountType type, int value) {
        Coupon c = new Coupon();
        c.setCode(code);
        c.setDescription("Teste");
        c.setDiscountType(type);
        c.setDiscountValue(value);
        c.setMinOrderCents(0);
        c.setUsedCount(0);
        c.setActive(true);
        return c;
    }
}
