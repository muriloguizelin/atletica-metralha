package br.com.metralha.controller;

import br.com.metralha.domain.enums.ProductType;
import br.com.metralha.dto.CatalogDtos.ProductResponse;
import br.com.metralha.service.CatalogService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/catalog")
public class CatalogController {

    private final CatalogService catalogService;

    public CatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping("/products")
    public List<ProductResponse> listProducts(@RequestParam(required = false) ProductType type) {
        return catalogService.listActiveProducts(type);
    }

    @GetMapping("/products/{slug}")
    public ProductResponse getProduct(@PathVariable String slug) {
        return catalogService.getBySlug(slug);
    }

    @GetMapping("/intermed")
    public List<ProductResponse> listIntermed() {
        return catalogService.listActiveProducts(ProductType.INTERMED_PACKAGE);
    }
}
