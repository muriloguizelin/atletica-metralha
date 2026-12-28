package br.com.metralha.service;

import br.com.metralha.domain.entity.Membership;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.MembershipStatus;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.dto.AuthDtos.AuthResponse;
import br.com.metralha.dto.AuthDtos.LoginRequest;
import br.com.metralha.dto.AuthDtos.RegisterRequest;
import br.com.metralha.dto.AuthDtos.UpdateProfileRequest;
import br.com.metralha.dto.AuthDtos.UserProfileResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.MembershipRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.JwtService;
import br.com.metralha.util.ValidationUtils;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final BoardAccessService boardAccessService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            MembershipRepository membershipRepository,
            BoardAccessService boardAccessService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.boardAccessService = boardAccessService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BusinessException("Já existe uma conta cadastrada com este e-mail.", HttpStatus.CONFLICT);
        }

        String formattedCpf = ValidationUtils.validateAndFormatCpf(request.cpf(), true);
        String formattedPhone = ValidationUtils.validateAndFormatPhone(request.phone(), true);

        User user = new User();
        user.setName(normalizeWhitespace(request.name()));
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setCpf(formattedCpf);
        user.setRg(trimToNull(request.rg()));
        user.setPhone(formattedPhone);
        user.setRa(trimToNull(request.ra()));
        user.setRole(UserRole.STUDENT);

        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        return new AuthResponse(token, buildProfile(saved));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new BusinessException("E-mail ou senha inválidos.", HttpStatus.UNAUTHORIZED));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BusinessException("E-mail ou senha inválidos.", HttpStatus.UNAUTHORIZED);
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, buildProfile(user));
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
        return buildProfile(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
        user.setName(normalizeWhitespace(request.name()));
        user.setCpf(ValidationUtils.validateAndFormatCpf(request.cpf(), false));
        user.setRg(trimToNull(request.rg()));
        user.setPhone(ValidationUtils.validateAndFormatPhone(request.phone(), false));
        user.setRa(trimToNull(request.ra()));
        return buildProfile(userRepository.save(user));
    }

    private String normalizeWhitespace(String value) {
        return value.trim().replaceAll("\\s+", " ");
    }

    public UserProfileResponse buildProfile(User user) {
        Optional<Membership> activeMembership = membershipRepository
                .findFirstByUserIdAndStatusAndEndsAtAfterOrderByEndsAtDesc(
                        user.getId(),
                        MembershipStatus.ACTIVE,
                        Instant.now()
                );

        return new UserProfileResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getCpf(),
                user.getRg(),
                user.getPhone(),
                user.getRa(),
                user.getRole(),
                user.getBoardRole(),
                boardAccessService.resolvePermissionNames(user),
                activeMembership.isPresent(),
                activeMembership.map(m -> m.getPlan().getName()).orElse(null),
                activeMembership.map(Membership::getEndsAt).orElse(null)
        );
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
