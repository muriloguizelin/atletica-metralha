package br.com.metralha.repository;

import br.com.metralha.domain.entity.Product;
import br.com.metralha.domain.enums.ProductType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @EntityGraph(attributePaths = "variants")
    List<Product> findByActiveTrueOrderByFeaturedDescIdAsc();

    @EntityGraph(attributePaths = "variants")
    List<Product> findByTypeAndActiveTrueOrderByFeaturedDescIdAsc(ProductType type);

    @EntityGraph(attributePaths = "variants")
    List<Product> findAllByOrderByIdDesc();

    @EntityGraph(attributePaths = "variants")
    Optional<Product> findWithVariantsById(Long id);

    @EntityGraph(attributePaths = "variants")
    Optional<Product> findBySlug(String slug);
}
