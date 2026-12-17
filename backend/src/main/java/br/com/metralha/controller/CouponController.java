package br.com.metralha.controller;

import br.com.metralha.dto.CouponDtos.CouponValidationResponse;
import br.com.metralha.dto.CouponDtos.ValidateCouponRequest;
import br.com.metralha.service.CouponService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/coupons")
public class CouponController {

    private final CouponService couponService;

    public CouponController(CouponService couponService) {
        this.couponService = couponService;
    }

    @PostMapping("/validate")
    public CouponValidationResponse validate(@Valid @RequestBody ValidateCouponRequest request) {
        return couponService.validateForPreview(request.code(), request.subtotalCents());
    }
}
