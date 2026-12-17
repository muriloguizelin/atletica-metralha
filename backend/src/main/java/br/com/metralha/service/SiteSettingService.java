package br.com.metralha.service;

import br.com.metralha.domain.entity.SiteSetting;
import br.com.metralha.repository.SiteSettingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class SiteSettingService {

    private final SiteSettingRepository repository;

    public SiteSettingService(SiteSettingRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public Map<String, String> getAllSettings() {
        Map<String, String> map = new LinkedHashMap<>();
        for (SiteSetting setting : repository.findAll()) {
            map.put(setting.getKey(), setting.getValue());
        }
        return map;
    }

    @Transactional
    public Map<String, String> updateSettings(Map<String, String> incoming) {
        if (incoming != null) {
            for (Map.Entry<String, String> entry : incoming.entrySet()) {
                if (entry.getKey() == null || entry.getKey().isBlank()) {
                    continue;
                }
                String key = entry.getKey().trim();
                String val = entry.getValue() != null ? entry.getValue() : "";
                SiteSetting setting = repository.findById(key).orElseGet(() -> new SiteSetting(key, val));
                setting.setValue(val);
                setting.setUpdatedAt(Instant.now());
                repository.save(setting);
            }
        }
        return getAllSettings();
    }
}
