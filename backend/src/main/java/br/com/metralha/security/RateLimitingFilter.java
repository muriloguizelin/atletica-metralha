package br.com.metralha.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final long WINDOW_SECONDS = 60;
    private static final int AUTH_LIMIT = 20;
    private static final int CHECKOUT_LIMIT = 30;
    private static final int DEFAULT_LIMIT = 180;

    private final ConcurrentHashMap<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        if ("OPTIONS".equalsIgnoreCase(request.getMethod()) || path.startsWith("/api/health")) {
            filterChain.doFilter(request, response);
            return;
        }

        int limit = resolveLimit(path);
        String clientKey = resolveClientIp(request) + ":" + resolveScope(path);
        long nowEpochSec = Instant.now().getEpochSecond();

        Deque<Long> timestamps = buckets.computeIfAbsent(clientKey, k -> new ConcurrentLinkedDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && nowEpochSec - timestamps.peekFirst() >= WINDOW_SECONDS) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.setCharacterEncoding("UTF-8");
                response.getWriter().write("{\"error\":\"Muitas requisições em pouco tempo. Aguarde alguns segundos e tente novamente.\"}");
                return;
            }
            timestamps.addLast(nowEpochSec);
        }

        filterChain.doFilter(request, response);
    }

    private int resolveLimit(String path) {
        if (path.startsWith("/api/auth/login") || path.startsWith("/api/auth/register")) {
            return AUTH_LIMIT;
        }
        if (path.startsWith("/api/orders")
                || path.startsWith("/api/coupons/validate")
                || path.startsWith("/api/memberships/subscribe")) {
            return CHECKOUT_LIMIT;
        }
        return DEFAULT_LIMIT;
    }

    private String resolveScope(String path) {
        if (path.startsWith("/api/auth/")) return "auth";
        if (path.startsWith("/api/orders") || path.startsWith("/api/coupons/") || path.startsWith("/api/memberships/subscribe")) {
            return "checkout";
        }
        return "general";
    }

    private String resolveClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
