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
@Table(name = "product_variants")
public class ProductVariant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(nullable = false, length = 120)
    private String label;

    @Column(name = "batch_order", nullable = false)
    private Integer batchOrder = 1;

    @Column(name = "price_cents", nullable = false)
    private Integer priceCents;

    @Column(name = "member_price_cents", nullable = false)
    private Integer memberPriceCents;

    @Column(name = "stock_total", nullable = false)
    private Integer stockTotal;

    @Column(name = "stock_reserved", nullable = false)
    private Integer stockReserved = 0;

    @Column(name = "stock_sold", nullable = false)
    private Integer stockSold = 0;

    @Column(nullable = false)
    private boolean active = true;

    public int getStockAvailable() {
        return Math.max(0, stockTotal - stockReserved - stockSold);
    }

    public Long getId() {
        return id;
    }

    public Product getProduct() {
        return product;
    }

    public void setProduct(Product product) {
        this.product = product;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public Integer getBatchOrder() {
        return batchOrder;
    }

    public void setBatchOrder(Integer batchOrder) {
        this.batchOrder = batchOrder;
    }

    public Integer getPriceCents() {
        return priceCents;
    }

    public void setPriceCents(Integer priceCents) {
        this.priceCents = priceCents;
    }

    public Integer getMemberPriceCents() {
        return memberPriceCents;
    }

    public void setMemberPriceCents(Integer memberPriceCents) {
        this.memberPriceCents = memberPriceCents;
    }

    public Integer getStockTotal() {
        return stockTotal;
    }

    public void setStockTotal(Integer stockTotal) {
        this.stockTotal = stockTotal;
    }

    public Integer getStockReserved() {
        return stockReserved;
    }

    public void setStockReserved(Integer stockReserved) {
        this.stockReserved = stockReserved;
    }

    public Integer getStockSold() {
        return stockSold;
    }

    public void setStockSold(Integer stockSold) {
        this.stockSold = stockSold;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
