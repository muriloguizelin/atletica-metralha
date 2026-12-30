package br.com.metralha.controller;

import br.com.metralha.dto.FinanceDtos.CompleteInstallmentLinkRequest;
import br.com.metralha.dto.FinanceDtos.InstallmentItemResponse;
import br.com.metralha.dto.FinanceDtos.InstallmentPlanResponse;
import br.com.metralha.dto.FinanceDtos.PublicInstallmentPlanResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.FinanceService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("jpg", "jpeg", "png", "webp", "pdf");
    private static final long MAX_BYTES = 5 * 1024 * 1024;

    private final FinanceService financeService;
    private final Path receiptsDir;

    public FinanceController(
            FinanceService financeService,
            @Value("${app.uploads-dir:/app/uploads}") String uploadsDir
    ) {
        this.financeService = financeService;
        this.receiptsDir = Paths.get(uploadsDir, "receipts").toAbsolutePath().normalize();
    }

    @GetMapping("/my-installments")
    public List<InstallmentPlanResponse> myInstallments(@AuthenticationPrincipal AuthenticatedUser current) {
        return financeService.listMyInstallmentPlans(current.id());
    }

    @PostMapping(value = "/installments/{installmentId}/receipt", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public InstallmentItemResponse uploadReceipt(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long installmentId,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        String filename = saveReceiptFile(installmentId, file);
        return financeService.submitReceipt(current.id(), installmentId, "/api/finance/receipts/" + filename);
    }

    @GetMapping("/receipts/{filename:.+}")
    public ResponseEntity<Resource> getReceipt(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable String filename
    ) throws IOException {
        if (filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new BusinessException("Arquivo inválido.", HttpStatus.BAD_REQUEST);
        }
        if (!financeService.canAccessReceipt(current, filename)) {
            throw new BusinessException("Sem permissão para visualizar este comprovante.", HttpStatus.FORBIDDEN);
        }
        return serveReceiptFile(filename);
    }

    // ==================== LINKS PÚBLICOS DE PARCELAMENTO ====================

    @GetMapping("/public/installments/{token}")
    public PublicInstallmentPlanResponse getPublicInstallmentPlan(@PathVariable String token) {
        return financeService.getPublicInstallmentPlan(token);
    }

    @PostMapping("/public/installments/{token}/setup")
    public PublicInstallmentPlanResponse completePublicInstallmentPlan(
            @PathVariable String token,
            @Valid @RequestBody CompleteInstallmentLinkRequest body
    ) {
        return financeService.completePublicInstallmentPlan(token, body);
    }

    @PostMapping(value = "/public/installments/{token}/installments/{installmentId}/receipt", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public InstallmentItemResponse uploadPublicReceipt(
            @PathVariable String token,
            @PathVariable Long installmentId,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        String filename = saveReceiptFile(installmentId, file);
        return financeService.submitPublicReceipt(token, installmentId, "/api/finance/receipts/" + filename);
    }

    @GetMapping("/public/installments/{token}/receipts/{filename:.+}")
    public ResponseEntity<Resource> getPublicReceipt(
            @PathVariable String token,
            @PathVariable String filename
    ) throws IOException {
        if (filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new BusinessException("Arquivo inválido.", HttpStatus.BAD_REQUEST);
        }
        if (!financeService.canAccessReceiptByPublicToken(token, filename)) {
            throw new BusinessException("Sem permissão para visualizar este comprovante.", HttpStatus.FORBIDDEN);
        }
        return serveReceiptFile(filename);
    }

    private String saveReceiptFile(Long installmentId, MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Selecione o comprovante de Pix (imagem ou PDF).", HttpStatus.BAD_REQUEST);
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BusinessException("Arquivo excede o limite de 5 MB.", HttpStatus.BAD_REQUEST);
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        String ext = original.contains(".")
                ? original.substring(original.lastIndexOf('.') + 1).toLowerCase()
                : "";
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BusinessException("Formato não suportado. Envie JPG, PNG, WEBP ou PDF.", HttpStatus.BAD_REQUEST);
        }

        Files.createDirectories(receiptsDir);
        String filename = "pix-" + installmentId + "-" + UUID.randomUUID() + "." + ext;
        Path dest = receiptsDir.resolve(filename).normalize();
        if (!dest.startsWith(receiptsDir)) {
            throw new BusinessException("Nome de arquivo inválido.", HttpStatus.BAD_REQUEST);
        }
        file.transferTo(dest);
        return filename;
    }

    private ResponseEntity<Resource> serveReceiptFile(String filename) throws IOException {
        Path file = receiptsDir.resolve(filename).normalize();
        if (!file.startsWith(receiptsDir) || !Files.exists(file)) {
            return ResponseEntity.notFound().build();
        }
        String contentType = Files.probeContentType(file);
        MediaType mediaType = contentType != null ? MediaType.parseMediaType(contentType) : MediaType.APPLICATION_OCTET_STREAM;
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(new UrlResource(file.toUri()));
    }
}
