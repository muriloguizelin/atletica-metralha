package br.com.metralha.domain.entity;

import br.com.metralha.domain.enums.InstallmentPlanSetupStatus;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "installment_plans")
public class InstallmentPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "public_token", unique = true, length = 64)
    private String publicToken;

    @Enumerated(EnumType.STRING)
    @Column(name = "setup_status", nullable = false, length = 24)
    private InstallmentPlanSetupStatus setupStatus = InstallmentPlanSetupStatus.ACTIVE;

    @Column(name = "payer_name", length = 160)
    private String payerName;

    @Column(name = "payer_phone", length = 30)
    private String payerPhone;

    @Column(name = "max_due_date")
    private LocalDate maxDueDate;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "total_cents", nullable = false)
    private Integer totalCents;

    @Column(name = "installments_count", nullable = false)
    private Integer installmentsCount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_id")
    private User createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @OneToMany(mappedBy = "plan", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("installmentNumber ASC")
    private List<Installment> installments = new ArrayList<>();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getPublicToken() { return publicToken; }
    public void setPublicToken(String publicToken) { this.publicToken = publicToken; }
    public InstallmentPlanSetupStatus getSetupStatus() { return setupStatus; }
    public void setSetupStatus(InstallmentPlanSetupStatus setupStatus) { this.setupStatus = setupStatus; }
    public String getPayerName() { return payerName; }
    public void setPayerName(String payerName) { this.payerName = payerName; }
    public String getPayerPhone() { return payerPhone; }
    public void setPayerPhone(String payerPhone) { this.payerPhone = payerPhone; }
    public LocalDate getMaxDueDate() { return maxDueDate; }
    public void setMaxDueDate(LocalDate maxDueDate) { this.maxDueDate = maxDueDate; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Integer getTotalCents() { return totalCents; }
    public void setTotalCents(Integer totalCents) { this.totalCents = totalCents; }
    public Integer getInstallmentsCount() { return installmentsCount; }
    public void setInstallmentsCount(Integer installmentsCount) { this.installmentsCount = installmentsCount; }
    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public List<Installment> getInstallments() { return installments; }

    public String resolvePayerName() {
        if (payerName != null && !payerName.isBlank()) return payerName;
        if (user != null) return user.getName();
        return "Aguardando preenchimento";
    }

    public String resolvePayerEmail() {
        return user != null ? user.getEmail() : null;
    }

    public String resolvePayerPhone() {
        if (payerPhone != null && !payerPhone.isBlank()) return payerPhone;
        return user != null ? user.getPhone() : null;
    }
}
