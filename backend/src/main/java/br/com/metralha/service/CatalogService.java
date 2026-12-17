package br.com.metralha.service;

import br.com.metralha.domain.entity.Product;
import br.com.metralha.domain.entity.ProductVariant;
import br.com.metralha.domain.enums.ProductType;
import br.com.metralha.dto.CatalogDtos.ProductImageResponse;
import br.com.metralha.dto.CatalogDtos.ProductResponse;
import br.com.metralha.dto.CatalogDtos.VariantResponse;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CatalogService {

    private final ProductRepository productRepository;

    public CatalogService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> listActiveProducts(ProductType type) {
        List<Product> products = type == null
                ? productRepository.findByActiveTrueOrderByFeaturedDescIdAsc()
                : productRepository.findByTypeAndActiveTrueOrderByFeaturedDescIdAsc(type);
        return products.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse getBySlug(String slug) {
        Product product = productRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        return toResponse(product);
    }

    public ProductResponse toResponse(Product product) {
        List<VariantResponse> variants = product.getVariants().stream()
                .map(this::toVariantResponse)
                .toList();

        int totalAvailable = variants.stream()
                .filter(VariantResponse::active)
                .mapToInt(VariantResponse::stockAvailable)
                .sum();

        List<ProductImageResponse> images = product.getImages().stream()
                .map(img -> new ProductImageResponse(img.getId(), img.getImageUrl(), img.getSortOrder()))
                .toList();

        return new ProductResponse(
                product.getId(),
                product.getSlug(),
                product.getName(),
                product.getCategory(),
                product.getDescription(),
                product.getType(),
                product.getPriceCents(),
                product.getMemberPriceCents(),
                product.getImageUrl(),
                product.isFeatured(),
                product.isActive(),
                totalAvailable,
                variants,
                images
        );
    }

    private VariantResponse toVariantResponse(ProductVariant variant) {
        return new VariantResponse(
                variant.getId(),
                variant.getLabel(),
                variant.getBatchOrder(),
                variant.getPriceCents(),
                variant.getMemberPriceCents(),
                variant.getStockTotal(),
                variant.getStockReserved(),
                variant.getStockSold(),
                variant.getStockAvailable(),
                variant.isActive()
        );
    }
}
