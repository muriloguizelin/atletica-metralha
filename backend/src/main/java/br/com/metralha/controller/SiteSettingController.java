package br.com.metralha.controller;

import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.AuditLogService;
import br.com.metralha.service.BoardAccessService;
import br.com.metralha.service.SiteSettingService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class SiteSettingController {

    private final SiteSettingService siteSettingService;
    private final BoardAccessService boardAccessService;
    private final AuditLogService auditLogService;

    public SiteSettingController(
            SiteSettingService siteSettingService,
            BoardAccessService boardAccessService,
            AuditLogService auditLogService
    ) {
        this.siteSettingService = siteSettingService;
        this.boardAccessService = boardAccessService;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/api/settings")
    public Map<String, String> getPublicSettings() {
        return siteSettingService.getAllSettings();
    }

    @PutMapping("/api/admin/settings")
    public Map<String, String> updateSettings(
            @AuthenticationPrincipal AuthenticatedUser current,
            @RequestBody Map<String, String> settings
    ) {
        boardAccessService.requirePermission(current, BoardPermission.SITE);
        Map<String, String> updated = siteSettingService.updateSettings(settings);
        auditLogService.record(
                current,
                "SITE_SETTINGS_UPDATED",
                "SITE_SETTINGS",
                "global",
                "Atualizou configurações do site (" + settings.size() + " campo(s))"
        );
        return updated;
    }
}
