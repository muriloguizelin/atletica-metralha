package br.com.metralha.domain.entity;

import br.com.metralha.domain.enums.PosShiftStatus;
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
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "pos_shifts")
public class PosShift {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "operator_id", nullable = false)
    private User operator;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PosShiftStatus status = PosShiftStatus.OPEN;

    @Column(name = "opening_float_cents", nullable = false)
    private Integer openingFloatCents = 0;

    @Column(name = "expected_cash_cents", nullable = false)
    private Integer expectedCashCents = 0;

    @Column(name = "counted_cash_cents")
    private Integer countedCashCents;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "opened_at", nullable = false, updatable = false)
    private Instant openedAt = Instant.now();

    @Column(name = "closed_at")
    private Instant closedAt;

    public Long getId() { return id; }
    public User getOperator() { return operator; }
    public void setOperator(User operator) { this.operator = operator; }
    public PosShiftStatus getStatus() { return status; }
    public void setStatus(PosShiftStatus status) { this.status = status; }
    public Integer getOpeningFloatCents() { return openingFloatCents; }
    public void setOpeningFloatCents(Integer openingFloatCents) { this.openingFloatCents = openingFloatCents; }
    public Integer getExpectedCashCents() { return expectedCashCents; }
    public void setExpectedCashCents(Integer expectedCashCents) { this.expectedCashCents = expectedCashCents; }
    public Integer getCountedCashCents() { return countedCashCents; }
    public void setCountedCashCents(Integer countedCashCents) { this.countedCashCents = countedCashCents; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getOpenedAt() { return openedAt; }
    public Instant getClosedAt() { return closedAt; }
    public void setClosedAt(Instant closedAt) { this.closedAt = closedAt; }
}
