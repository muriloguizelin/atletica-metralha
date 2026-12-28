package br.com.metralha.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "event_batches")
public class EventBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "batch_order", nullable = false)
    private Integer batchOrder = 1;

    @Column(name = "price_cents", nullable = false)
    private Integer priceCents;

    @Column(name = "member_price_cents", nullable = false)
    private Integer memberPriceCents;

    @Column(name = "quantity_total", nullable = false)
    private Integer quantityTotal;

    @Column(name = "quantity_sold", nullable = false)
    private Integer quantitySold = 0;

    @Column(name = "is_combo", nullable = false)
    private boolean combo = false;

    @Column(name = "combo_size", nullable = false)
    private Integer comboSize = 1;

    @Column(nullable = false)
    private boolean active = true;

    public Long getId() { return id; }
    public Event getEvent() { return event; }
    public void setEvent(Event event) { this.event = event; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Integer getBatchOrder() { return batchOrder; }
    public void setBatchOrder(Integer batchOrder) { this.batchOrder = batchOrder; }
    public Integer getPriceCents() { return priceCents; }
    public void setPriceCents(Integer priceCents) { this.priceCents = priceCents; }
    public Integer getMemberPriceCents() { return memberPriceCents; }
    public void setMemberPriceCents(Integer memberPriceCents) { this.memberPriceCents = memberPriceCents; }
    public Integer getQuantityTotal() { return quantityTotal; }
    public void setQuantityTotal(Integer quantityTotal) { this.quantityTotal = quantityTotal; }
    public Integer getQuantitySold() { return quantitySold; }
    public void setQuantitySold(Integer quantitySold) { this.quantitySold = quantitySold; }
    public boolean isCombo() { return combo; }
    public void setCombo(boolean combo) { this.combo = combo; }
    public Integer getComboSize() { return comboSize; }
    public void setComboSize(Integer comboSize) { this.comboSize = comboSize; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public int getAvailable() {
        return Math.max(0, quantityTotal - quantitySold);
    }
}
