package br.com.metralha.dto;

import br.com.metralha.domain.enums.ProductType;

import java.util.List;

public final class CatalogDtos {

    private CatalogDtos() {
    }

    public record VariantResponse(
            Long id,
            String label,
            Integer batchOrder,
            Integer priceCents,
            Integer memberPriceCents,
            Integer stockTotal,
            Integer stockReserved,
            Integer stockSold,
            Integer stockAvailable,
            boolean active
    ) {
    }

    public record ProductImageResponse(
            Long id,
            String imageUrl,
            Integer sortOrder
    ) {
    }

    public record ProductResponse(
            Long id,
            String slug,
            String name,
            String category,
            String description,
            ProductType type,
            Integer priceCents,
            Integer memberPriceCents,
            String imageUrl,
            boolean featured,
            boolean active,
            int totalStockAvailable,
            List<VariantResponse> variants,
            List<ProductImageResponse> images
    ) {
    }
}
