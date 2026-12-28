package br.com.metralha.repository;

import br.com.metralha.domain.entity.WebhookEventRecord;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WebhookEventRecordRepository extends JpaRepository<WebhookEventRecord, Long> {
    boolean existsByProviderAndEventKey(String provider, String eventKey);
}
