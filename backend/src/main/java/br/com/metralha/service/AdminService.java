package br.com.metralha.service;

import br.com.metralha.domain.entity.Membership;
import br.com.metralha.domain.entity.MembershipPlan;
import br.com.metralha.domain.entity.Order;
import br.com.metralha.domain.entity.OrderItem;
import br.com.metralha.domain.entity.Product;
import br.com.metralha.domain.entity.ProductImage;
import br.com.metralha.domain.entity.ProductVariant;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.MembershipStatus;
import br.com.metralha.domain.enums.OrderStatus;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.dto.AdminDtos.AdminPlanResponse;
import br.com.metralha.dto.AdminDtos.AdminUserResponse;
import br.com.metralha.dto.AdminDtos.CreateProductRequest;
import br.com.metralha.dto.AdminDtos.CreateVariantRequest;
import br.com.metralha.dto.AdminDtos.DashboardSummaryResponse;
import br.com.metralha.dto.AdminDtos.SaveMembershipPlanRequest;
import br.com.metralha.dto.AdminDtos.UpdateBoardAccessRequest;
import br.com.metralha.dto.AdminDtos.UpdateProductRequest;
import br.com.metralha.dto.AdminDtos.UpdateStockRequest;
import br.com.metralha.dto.CatalogDtos.ProductResponse;
import br.com.metralha.dto.OrderDtos.OrderResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.MembershipPlanRepository;
import br.com.metralha.repository.MembershipRepository;
import br.com.metralha.repository.OrderRepository;
import br.com.metralha.repository.ProductImageRepository;
import br.com.metralha.repository.ProductRepository;
import br.com.metralha.repository.ProductVariantRepository;
import br.com.metralha.repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class AdminService {

    private static final int LOW_STOCK_THRESHOLD = 5;

    private final ProductRepository productRepository;
    private final ProductImageRepository productImageRepository;
    private final ProductVariantRepository variantRepository;
    private final OrderRepository orderRepository;
    private final MembershipRepository membershipRepository;
    private final MembershipPlanRepository planRepository;
    private final UserRepository userRepository;
    private final CatalogService catalogService;
    private final OrderService orderService;
    private final PagBankService pagBankService;
    private final BoardAccessService boardAccessService;

    public AdminService(
            ProductRepository productRepository,
            ProductImageRepository productImageRepository,
            ProductVariantRepository variantRepository,
            OrderRepository orderRepository,
            MembershipRepository membershipRepository,
            MembershipPlanRepository planRepository,
            UserRepository userRepository,
            CatalogService catalogService,
            OrderService orderService,
            PagBankService pagBankService,
            BoardAccessService boardAccessService
    ) {
        this.productRepository = productRepository;
        this.productImageRepository = productImageRepository;
        this.variantRepository = variantRepository;
        this.orderRepository = orderRepository;
        this.membershipRepository = membershipRepository;
        this.planRepository = planRepository;
        this.userRepository = userRepository;
        this.catalogService = catalogService;
        this.orderService = orderService;
        this.pagBankService = pagBankService;
        this.boardAccessService = boardAccessService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary() {
        List<Order> allOrders = orderRepository.findAll();
        long paidOrders = allOrders.stream().filter(o -> o.getStatus() == OrderStatus.PAID).count();
        long pendingOrders = allOrders.stream().filter(o -> o.getStatus() == OrderStatus.PENDING).count();
        long totalRevenueCents = allOrders.stream()
                .filter(o -> o.getStatus() == OrderStatus.PAID)
                .mapToLong(Order::getTotalCents)
                .sum();

        Instant now = Instant.now();
        long activeMembers = membershipRepository.findAll().stream()
                .filter(m -> m.getStatus() == MembershipStatus.ACTIVE && m.getEndsAt() != null && m.getEndsAt().isAfter(now))
                .map(m -> m.getUser().getId())
                .distinct()
                .count();

        long lowStock = variantRepository.findAll().stream()
                .filter(v -> v.isActive() && v.getStockAvailable() <= LOW_STOCK_THRESHOLD)
                .count();

        return new DashboardSummaryResponse(
                allOrders.size(),
                paidOrders,
                pendingOrders,
                totalRevenueCents,
                activeMembers,
                lowStock
        );
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> listAllProducts() {
        return productRepository.findAllByOrderByIdDesc().stream()
                .map(catalogService::toResponse)
                .toList();
    }

    @Transactional
    public ProductResponse createProduct(CreateProductRequest request) {
        Product product = new Product();
        product.setSlug(generateUniqueSlug(request.name()));
        product.setName(request.name().trim());
        product.setCategory(request.category().trim());
        product.setDescription(request.description().trim());
        product.setType(request.type());
        product.setPriceCents(request.priceCents());
        product.setMemberPriceCents(request.memberPriceCents());
        String mainImage = request.imageUrl() != null && !request.imageUrl().isBlank()
                ? request.imageUrl().trim()
                : "/logo-metralha.png";
        product.setImageUrl(mainImage);
        product.setFeatured(request.featured());
        product.setActive(true);

        if (request.galleryUrls() != null && !request.galleryUrls().isEmpty()) {
            int order = 0;
            for (String rawUrl : request.galleryUrls()) {
                if (rawUrl == null || rawUrl.isBlank()) {
                    continue;
                }
                String url = rawUrl.trim();
                if (order == 0 && "/logo-metralha.png".equals(mainImage)) {
                    product.setImageUrl(url);
                    mainImage = url;
                }
                ProductImage img = new ProductImage();
                img.setProduct(product);
                img.setImageUrl(url);
                img.setSortOrder(order++);
                product.getImages().add(img);
            }
        } else if (!"/logo-metralha.png".equals(mainImage)) {
            ProductImage cover = new ProductImage();
            cover.setProduct(product);
            cover.setImageUrl(mainImage);
            cover.setSortOrder(0);
            product.getImages().add(cover);
        }

        for (CreateVariantRequest variantReq : request.variants()) {
            ProductVariant variant = new ProductVariant();
            variant.setProduct(product);
            variant.setLabel(variantReq.label().trim());
            variant.setBatchOrder(variantReq.batchOrder());
            variant.setPriceCents(variantReq.priceCents());
            variant.setMemberPriceCents(variantReq.memberPriceCents());
            variant.setStockTotal(variantReq.stockTotal());
            variant.setStockReserved(0);
            variant.setStockSold(0);
            variant.setActive(true);
            product.getVariants().add(variant);
        }

        return catalogService.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse updateVariantStock(Long variantId, UpdateStockRequest request) {
        ProductVariant variant = variantRepository.findByIdForUpdate(variantId)
                .orElseThrow(() -> new ResourceNotFoundException("Variação não encontrada."));

        int minimumAllowed = variant.getStockReserved() + variant.getStockSold();
        if (request.stockTotal() < minimumAllowed) {
            throw new BusinessException(
                    "O estoque total não pode ser menor que a soma de reservados + vendidos (" + minimumAllowed + ")."
            );
        }

        variant.setStockTotal(request.stockTotal());
        variant.setPriceCents(request.priceCents());
        variant.setMemberPriceCents(request.memberPriceCents());
        variant.setActive(request.active());
        variantRepository.save(variant);

        Product reloaded = productRepository.findWithVariantsById(variant.getProduct().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        return catalogService.toResponse(reloaded);
    }

    @Transactional
    public ProductResponse addVariantToProduct(Long productId, CreateVariantRequest request) {
        Product product = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));

        int nextOrder = product.getVariants().stream()
                .mapToInt(ProductVariant::getBatchOrder)
                .max()
                .orElse(0) + 1;

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setLabel(request.label().trim());
        variant.setBatchOrder(request.batchOrder() != null ? request.batchOrder() : nextOrder);
        variant.setPriceCents(request.priceCents());
        variant.setMemberPriceCents(request.memberPriceCents());
        variant.setStockTotal(request.stockTotal());
        variant.setStockReserved(0);
        variant.setStockSold(0);
        variant.setActive(true);
        product.getVariants().add(variant);

        return catalogService.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse updateProductImage(Long productId, String imageUrl) {
        Product product = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        if (imageUrl == null || imageUrl.isBlank()) {
            throw new BusinessException("Informe uma URL ou envie uma imagem válida.");
        }
        String cleanUrl = imageUrl.trim();
        product.setImageUrl(cleanUrl);
        boolean alreadyInGallery = product.getImages().stream()
                .anyMatch(img -> cleanUrl.equals(img.getImageUrl()));
        if (!alreadyInGallery) {
            ProductImage img = new ProductImage();
            img.setProduct(product);
            img.setImageUrl(cleanUrl);
            img.setSortOrder(0);
            product.getImages().add(0, img);
            reindexImages(product);
        }
        return catalogService.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse addProductImage(Long productId, String imageUrl) {
        Product product = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        if (imageUrl == null || imageUrl.isBlank()) {
            throw new BusinessException("Informe uma URL ou envie uma imagem válida.");
        }
        String cleanUrl = imageUrl.trim();

        // Preserve existing cover photo in gallery if this is the first gallery entry
        if (product.getImages().isEmpty()
                && product.getImageUrl() != null
                && !product.getImageUrl().isBlank()
                && !"/logo-metralha.png".equals(product.getImageUrl())
                && !cleanUrl.equals(product.getImageUrl())) {
            ProductImage existingCover = new ProductImage();
            existingCover.setProduct(product);
            existingCover.setImageUrl(product.getImageUrl());
            existingCover.setSortOrder(0);
            product.getImages().add(existingCover);
        }

        if ("/logo-metralha.png".equals(product.getImageUrl()) || product.getImageUrl() == null || product.getImageUrl().isBlank()) {
            product.setImageUrl(cleanUrl);
        }

        ProductImage img = new ProductImage();
        img.setProduct(product);
        img.setImageUrl(cleanUrl);
        img.setSortOrder(product.getImages().size());
        product.getImages().add(img);
        reindexImages(product);

        return catalogService.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse deleteProductImage(Long productId, Long imageId) {
        Product product = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        ProductImage target = productImageRepository.findByIdAndProductId(imageId, productId)
                .orElseThrow(() -> new ResourceNotFoundException("Imagem não encontrada na galeria."));

        boolean wasCover = target.getImageUrl().equals(product.getImageUrl());
        product.getImages().removeIf(img -> img.getId().equals(imageId));
        productImageRepository.delete(target);
        reindexImages(product);

        if (wasCover) {
            if (!product.getImages().isEmpty()) {
                product.setImageUrl(product.getImages().get(0).getImageUrl());
            } else {
                product.setImageUrl("/logo-metralha.png");
            }
        }
        return catalogService.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse setProductCoverImage(Long productId, Long imageId) {
        Product product = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        ProductImage target = product.getImages().stream()
                .filter(img -> img.getId().equals(imageId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Imagem não encontrada na galeria."));

        product.getImages().remove(target);
        product.getImages().add(0, target);
        reindexImages(product);
        product.setImageUrl(target.getImageUrl());

        return catalogService.toResponse(productRepository.save(product));
    }

    private void reindexImages(Product product) {
        for (int i = 0; i < product.getImages().size(); i++) {
            product.getImages().get(i).setSortOrder(i);
        }
    }

    @Transactional
    public ProductResponse updateProduct(Long productId, UpdateProductRequest request) {
        Product product = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        product.setName(request.name().trim());
        product.setCategory(request.category().trim());
        product.setDescription(request.description().trim());
        product.setType(request.type());
        product.setPriceCents(request.priceCents());
        product.setMemberPriceCents(request.memberPriceCents());
        if (request.imageUrl() != null && !request.imageUrl().isBlank()) {
            product.setImageUrl(request.imageUrl().trim());
        }
        product.setFeatured(request.featured());
        product.setActive(request.active());
        return catalogService.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse deleteVariant(Long variantId) {
        ProductVariant variant = variantRepository.findByIdForUpdate(variantId)
                .orElseThrow(() -> new ResourceNotFoundException("Variação não encontrada."));
        Long productId = variant.getProduct().getId();
        if (variant.getStockReserved() > 0 || variant.getStockSold() > 0) {
            variant.setActive(false);
            variantRepository.save(variant);
        } else {
            Product parent = variant.getProduct();
            parent.getVariants().remove(variant);
            variantRepository.delete(variant);
        }
        Product reloaded = productRepository.findWithVariantsById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado."));
        return catalogService.toResponse(reloaded);
    }

    @Transactional(readOnly = true)
    public List<AdminPlanResponse> listAllPlans() {
        return planRepository.findAll(Sort.by(Sort.Direction.ASC, "priceCents")).stream()
                .map(this::toAdminPlanResponse)
                .toList();
    }

    @Transactional
    public AdminPlanResponse createPlan(SaveMembershipPlanRequest request) {
        MembershipPlan plan = new MembershipPlan();
        plan.setCode(generateUniquePlanCode(request.name()));
        applyPlanFields(plan, request);
        return toAdminPlanResponse(planRepository.save(plan));
    }

    @Transactional
    public AdminPlanResponse updatePlan(Long planId, SaveMembershipPlanRequest request) {
        MembershipPlan plan = planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Plano não encontrado."));
        applyPlanFields(plan, request);
        return toAdminPlanResponse(planRepository.save(plan));
    }

    @Transactional(readOnly = true)
    public List<AdminUserResponse> listAllUsers() {
        Instant now = Instant.now();
        return userRepository.findAll(Sort.by(Sort.Direction.DESC, "id")).stream()
                .map(u -> toAdminUserResponse(u, now))
                .toList();
    }

    @Transactional
    public AdminUserResponse updateUserRole(Long userId, UserRole role) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
        user.setRole(role);
        if (role == UserRole.STUDENT) {
            user.setBoardRole(null);
            user.setBoardPermissions(null);
        } else if (user.getBoardRole() == null) {
            user.setBoardRole(BoardRole.FINANCEIRO);
            user.setBoardPermissions(boardAccessService.serializePermissions(BoardRole.FINANCEIRO.getDefaultPermissions()));
        }
        return toAdminUserResponse(userRepository.save(user), Instant.now());
    }

    @Transactional
    public AdminUserResponse updateUserBoardAccess(Long userId, UpdateBoardAccessRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

        if (request.boardRole() == null) {
            user.setRole(UserRole.STUDENT);
            user.setBoardRole(null);
            user.setBoardPermissions(null);
        } else {
            user.setRole(UserRole.ADMIN);
            user.setBoardRole(request.boardRole());
            if (request.boardRole().isFullAccess()) {
                user.setBoardPermissions(null);
            } else {
                var perms = (request.permissions() != null)
                        ? request.permissions()
                        : request.boardRole().getDefaultPermissions();
                user.setBoardPermissions(boardAccessService.serializePermissions(perms));
            }
        }
        return toAdminUserResponse(userRepository.save(user), Instant.now());
    }

    @Transactional
    public AdminUserResponse grantManualMembership(Long userId, Long planId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
        MembershipPlan plan = planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Plano não encontrado."));

        Optional<Membership> currentActive = membershipRepository
                .findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(
                        user.getId(),
                        MembershipStatus.ACTIVE,
                        Instant.now()
                );

        Instant start = currentActive.map(Membership::getEndsAt).orElseGet(Instant::now);
        Instant end = start.plus(plan.getDurationDays(), ChronoUnit.DAYS);

        Membership membership = new Membership();
        membership.setUser(user);
        membership.setPlan(plan);
        membership.setStatus(MembershipStatus.ACTIVE);
        membership.setStartsAt(start);
        membership.setEndsAt(end);
        membershipRepository.save(membership);

        return toAdminUserResponse(user, Instant.now());
    }

    private void applyPlanFields(MembershipPlan plan, SaveMembershipPlanRequest request) {
        plan.setName(request.name().trim());
        plan.setDescription(request.description().trim());
        plan.setPriceCents(request.priceCents());
        plan.setDurationDays(request.durationDays());
        List<String> cleaned = request.benefits() == null
                ? List.of()
                : request.benefits().stream().map(String::trim).filter(s -> !s.isBlank()).toList();
        plan.setBenefits(String.join("|", cleaned));
        plan.setActive(request.active());
    }

    private AdminPlanResponse toAdminPlanResponse(MembershipPlan p) {
        return new AdminPlanResponse(
                p.getId(),
                p.getCode(),
                p.getName(),
                p.getDescription(),
                p.getPriceCents(),
                p.getDurationDays(),
                p.getBenefitList(),
                p.isActive()
        );
    }

    private AdminUserResponse toAdminUserResponse(User user, Instant now) {
        Optional<Membership> active = membershipRepository
                .findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(
                        user.getId(),
                        MembershipStatus.ACTIVE,
                        now
                );
        return new AdminUserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getCpf(),
                user.getRa(),
                user.getRole(),
                user.getBoardRole(),
                boardAccessService.resolvePermissionNames(user),
                active.isPresent(),
                active.map(m -> m.getPlan().getName()).orElse(null),
                active.map(Membership::getEndsAt).orElse(null)
        );
    }

    private String generateUniquePlanCode(String name) {
        String base = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toUpperCase(Locale.ROOT)
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("(^_|_$)", "");
        String code = base.isBlank() ? "PLANO" : base;
        if (code.length() > 45) {
            code = code.substring(0, 45);
        }
        return code + "_" + (System.currentTimeMillis() % 10000);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> listAllOrders() {
        boolean sandbox = !pagBankService.isLiveConfigured();
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(order -> orderService.toResponse(order, sandbox))
                .toList();
    }

    @Transactional
    public OrderResponse toggleOrderDelivered(Long orderId, boolean delivered) {
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado."));
        if (delivered && order.getStatus() != OrderStatus.PAID) {
            throw new BusinessException("Apenas pedidos pagos podem ser marcados como entregues.");
        }
        order.setDelivered(delivered);
        order.setDeliveredAt(delivered ? Instant.now() : null);
        return orderService.toResponse(orderRepository.save(order), !pagBankService.isLiveConfigured());
    }

    @Transactional(readOnly = true)
    public String exportOrdersCsv() {
        List<Order> orders = orderRepository.findAllByOrderByCreatedAtDesc();
        StringBuilder sb = new StringBuilder();
        sb.append("codigo,status,entregue,comprador,email,cpf,ra,total_reais,itens,criado_em\n");
        for (Order order : orders) {
            String itemsSummary = order.getItems().stream()
                    .map(this::formatItemForCsv)
                    .collect(Collectors.joining(" | "));
            sb.append(csvCell(order.getCode())).append(',')
                    .append(csvCell(order.getStatus().name())).append(',')
                    .append(order.isDelivered() ? "SIM" : "NAO").append(',')
                    .append(csvCell(order.getUser().getName())).append(',')
                    .append(csvCell(order.getUser().getEmail())).append(',')
                    .append(csvCell(order.getUser().getCpf())).append(',')
                    .append(csvCell(order.getUser().getRa())).append(',')
                    .append(String.format(Locale.US, "%.2f", order.getTotalCents() / 100.0)).append(',')
                    .append(csvCell(itemsSummary)).append(',')
                    .append(csvCell(order.getCreatedAt().toString()))
                    .append('\n');
        }
        return sb.toString();
    }

    private String formatItemForCsv(OrderItem item) {
        String label = item.getVariantLabel() != null ? " (" + item.getVariantLabel() + ")" : "";
        return item.getQuantity() + "x " + item.getTitle() + label;
    }

    private String csvCell(String value) {
        if (value == null) {
            return "";
        }
        String escaped = value.replace("\"", "\"\"");
        return "\"" + escaped + "\"";
    }

    private String generateUniqueSlug(String name) {
        String base = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        String slug = base.isBlank() ? "produto" : base;
        if (productRepository.findBySlug(slug).isEmpty()) {
            return slug;
        }
        return slug + "-" + System.currentTimeMillis() % 10000;
    }
}
