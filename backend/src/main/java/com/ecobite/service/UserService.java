package com.ecobite.service;

import com.ecobite.dto.*;
import com.ecobite.entity.ClaimStatus;
import com.ecobite.entity.ListingStatus;
import com.ecobite.entity.PasswordResetToken;
import com.ecobite.entity.Role;
import com.ecobite.entity.User;
import com.ecobite.exception.DuplicateEmailException;
import com.ecobite.exception.FieldValidationException;
import com.ecobite.exception.InvalidRequestException;
import com.ecobite.exception.ResourceNotFoundException;
import com.ecobite.repository.FoodClaimRepository;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.UserRepository;
import com.ecobite.repository.PasswordResetTokenRepository;
import com.ecobite.security.CustomUserDetails;
import com.ecobite.security.JwtTokenProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.mail.MailException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Service
public class UserService {

    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 100;
    private static final Pattern PH_PHONE_PATTERN = Pattern.compile("^09\\d{9}$");
    private static final Pattern E164_PHONE_PATTERN = Pattern.compile("^\\+\\d{10,15}$");
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final TokenRevocationService tokenRevocationService;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordResetEmailService passwordResetEmailService;
    private final FoodListingRepository foodListingRepository;
    private final FoodClaimRepository foodClaimRepository;
    private final long resetTokenExpirationMinutes;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager,
                       JwtTokenProvider jwtTokenProvider,
                       TokenRevocationService tokenRevocationService,
                       PasswordResetTokenRepository passwordResetTokenRepository,
                       PasswordResetEmailService passwordResetEmailService,
                       FoodListingRepository foodListingRepository,
                       FoodClaimRepository foodClaimRepository,
                       @Value("${ecobite.reset-token.expiration-minutes:15}") long resetTokenExpirationMinutes) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtTokenProvider = jwtTokenProvider;
        this.tokenRevocationService = tokenRevocationService;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordResetEmailService = passwordResetEmailService;
        this.foodListingRepository = foodListingRepository;
        this.foodClaimRepository = foodClaimRepository;
        this.resetTokenExpirationMinutes = resetTokenExpirationMinutes;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        // Validate and normalize role (strictly DONOR or RECIPIENT, block ADMIN escalation)
        String roleStr = request.role() != null ? request.role().trim().toUpperCase() : "";
        if ("ADMIN".equals(roleStr)) {
            throw new InvalidRequestException("Registration with role ADMIN is strictly prohibited.");
        }
        Role role;
        try {
            role = Role.valueOf(roleStr);
            if (role != Role.DONOR && role != Role.RECIPIENT) {
                throw new InvalidRequestException("Role must be either DONOR or RECIPIENT.");
            }
        } catch (IllegalArgumentException e) {
            throw new InvalidRequestException("Invalid role specified. Role must be either DONOR or RECIPIENT.");
        }

        String normalizedContact = normalizeAndValidateContact(request.contactNumber());
        validateCoordinates(request.latitude(), request.longitude());

        // Duplicate email prevention (case-insensitive check)
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateEmailException("An account with email " + normalizedEmail + " already exists.");
        }

        // BCrypt password hashing & verification status setup
        // Donors are auto-verified; Recipients require Admin verification (FR-001.2)
        boolean isVerified = (role == Role.DONOR);
        String passwordHash = passwordEncoder.encode(request.password());

        User user = new User(
                request.name().trim(),
                normalizedEmail,
                passwordHash,
                role,
                normalizedContact,
                request.address().trim(),
                request.latitude(),
                request.longitude(),
                isVerified
        );

        try {
            User savedUser = userRepository.saveAndFlush(user);
            return UserResponse.fromEntity(savedUser);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateEmailException("An account with email " + normalizedEmail + " already exists.");
        }
    }

    @Transactional(readOnly = true)
    public UserResponse getUserProfile(Long userId, CustomUserDetails principal) {
        enforceSelfOwnership(userId, principal);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return UserResponse.fromEntity(user);
    }

    @Transactional
    public UserResponse updateUserProfile(Long userId, UpdateProfileRequest request, CustomUserDetails principal) {
        enforceSelfOwnership(userId, principal);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String normalizedContact = normalizeAndValidateContact(request.contactNumber());
        validateCoordinates(request.latitude(), request.longitude());

        String normalizedEmail = request.email().trim().toLowerCase();
        if (!normalizedEmail.equalsIgnoreCase(user.getEmail())
                && userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateEmailException("An account with email " + normalizedEmail + " already exists.");
        }

        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setContactNumber(normalizedContact);
        user.setAddress(request.address().trim());
        user.setLatitude(request.latitude());
        user.setLongitude(request.longitude());

        try {
            User updated = userRepository.saveAndFlush(user);
            return UserResponse.fromEntity(updated);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateEmailException("An account with email " + normalizedEmail + " already exists.");
        }
    }

    private void enforceSelfOwnership(Long targetUserId, CustomUserDetails principal) {
        if (principal == null || !principal.getUserId().equals(targetUserId)) {
            throw new AccessDeniedException("You are only authorized to access or modify your own profile.");
        }
    }

    private String normalizeAndValidateContact(String contactNumber) {
        String rawContact = contactNumber != null ? contactNumber.trim() : "";
        if (PH_PHONE_PATTERN.matcher(rawContact).matches()) {
            return "+63" + rawContact.substring(1);
        }
        if (E164_PHONE_PATTERN.matcher(rawContact).matches()) {
            return rawContact;
        }
        throw new InvalidRequestException(
                "Contact number must be formatted as + followed by 10-15 digits, or Philippine format 09XXXXXXXXX."
        );
    }

    private void validateCoordinates(Float latitude, Float longitude) {
        if ((latitude != null && longitude == null) || (latitude == null && longitude != null)) {
            throw new InvalidRequestException("Both latitude and longitude must be provided, or both omitted.");
        }
        if (latitude != null) {
            if (latitude < -90.0f || latitude > 90.0f) {
                throw new InvalidRequestException("Latitude must be between -90 and 90 degrees.");
            }
            if (longitude < -180.0f || longitude > 180.0f) {
                throw new InvalidRequestException("Longitude must be between -180 and 180 degrees.");
            }
        }
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email() != null ? request.email().trim().toLowerCase() : "";

        // Spring Security AuthenticationManager authenticates with DaoAuthenticationProvider and BCrypt
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
        User user = userDetails.getUser();

        // Generate JWT token with sub=userId, role, jti, iat, exp (respecting prior password invalidation timestamp)
        Instant invalidatedBefore = tokenRevocationService.getInvalidatedBefore(user.getUserId());
        String token = jwtTokenProvider.generateToken(user.getUserId(), user.getRole().name(), invalidatedBefore);
        long expiresIn = jwtTokenProvider.getExpirationSeconds();

        return new AuthResponse(token, expiresIn, UserResponse.fromEntity(user));
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request, CustomUserDetails principal, String authHeader) {
        User user = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Verify current password (400 Bad Request, NOT 401, so client session-expired interceptor isn't triggered)
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new InvalidRequestException("Current password is incorrect.");
        }

        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new FieldValidationException(
                    "New password and confirmation do not match.",
                    Map.of("confirmPassword", "Passwords do not match")
            );
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new FieldValidationException(
                    "New password must be different from your current password.",
                    Map.of("newPassword", "New password must be different from current password")
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        // Revoke current JWT immediately and invalidate all prior active sessions
        logout(authHeader);
        tokenRevocationService.invalidateAllUserTokens(user);
    }

    /**
     * Requests a single-use reset link. The controller deliberately returns the
     * same success message whether or not an account uses the supplied email.
     */
    @Transactional
    public void requestPasswordReset(ForgotPasswordRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(user -> {
            passwordResetTokenRepository.deleteByUserUserIdAndUsedAtIsNull(user.getUserId());

            String rawToken = generateResetToken();
            PasswordResetToken token = new PasswordResetToken(
                    user,
                    hashResetToken(rawToken),
                    Instant.now().plus(resetTokenExpirationMinutes, ChronoUnit.MINUTES)
            );
            passwordResetTokenRepository.save(token);

            try {
                passwordResetEmailService.sendPasswordResetEmail(user, rawToken, resetTokenExpirationMinutes);
            } catch (MailException ex) {
                // Preserve the generic response so SMTP failures cannot reveal which emails are registered.
                log.error("Unable to send password reset email for user {}", user.getUserId(), ex);
            }
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new FieldValidationException(
                    "New password and confirmation do not match.",
                    Map.of("confirmPassword", "Passwords do not match")
            );
        }

        PasswordResetToken resetToken = passwordResetTokenRepository
                .findByTokenHashAndUsedAtIsNull(hashResetToken(request.token()))
                .filter(token -> token.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new InvalidRequestException("Password reset link is invalid or has expired."));

        User user = resetToken.getUser();
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new FieldValidationException(
                    "New password must be different from your current password.",
                    Map.of("newPassword", "New password must be different from current password")
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        resetToken.setUsedAt(Instant.now());
        userRepository.save(user);
        passwordResetTokenRepository.save(resetToken);
        passwordResetTokenRepository.deleteByUserUserIdAndUsedAtIsNull(user.getUserId());
        tokenRevocationService.invalidateAllUserTokens(user);
    }

    public void logout(String authHeader) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            if (jwtTokenProvider.validateToken(token)) {
                String jti = jwtTokenProvider.getJtiFromToken(token);
                Instant expiry = jwtTokenProvider.getExpirationFromToken(token);
                tokenRevocationService.revokeToken(jti, expiry);
            }
        }
    }

    private String generateResetToken() {
        byte[] randomBytes = new byte[32];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    private String hashResetToken(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(CustomUserDetails principal) {
        User user = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return UserResponse.fromEntity(user);
    }

    @Transactional(readOnly = true)
    public DashboardDonorResponse getDonorDashboard(CustomUserDetails principal) {
        User user = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String status = user.isVerified() ? "ACTIVE" : "PENDING";
        Long donorId = user.getUserId();
        long totalListings = foodListingRepository.countByDonorUserId(donorId);
        long availableListings = foodListingRepository.countByDonorUserIdAndStatusAndPickupDeadlineAfter(
                donorId, ListingStatus.AVAILABLE, Instant.now());
        long reservedListings = foodListingRepository.countByDonorUserIdAndStatus(donorId, ListingStatus.RESERVED);
        long completedListings = foodListingRepository.countByDonorUserIdAndStatus(donorId, ListingStatus.COMPLETED);
        long totalServingsRescued = foodListingRepository.sumQuantityByDonorUserIdAndStatus(donorId, ListingStatus.COMPLETED);
        return new DashboardDonorResponse(
                "Welcome to the Donor Portal, " + user.getName() + "!",
                UserResponse.fromEntity(user),
                status,
                totalListings,
                availableListings,
                reservedListings,
                completedListings,
                totalServingsRescued
        );
    }

    @Transactional(readOnly = true)
    public DashboardRecipientResponse getRecipientDashboard(CustomUserDetails principal) {
        User user = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String status = user.isVerified() ? "APPROVED" : "PENDING_APPROVAL";
        String message = user.isVerified()
                ? "Your recipient account is approved. You can browse and claim active surplus food listings."
                : "Awaiting admin approval. You can't claim food until your account is approved.";
        Long recipientId = user.getUserId();
        long availableListingsCount = user.isVerified()
                ? foodListingRepository.countByStatusAndPickupDeadlineAfter(ListingStatus.AVAILABLE, Instant.now())
                : 0L;
        long activeClaimsCount = foodClaimRepository.countByRecipientUserIdAndStatus(recipientId, ClaimStatus.RESERVED);
        long completedClaimsCount = foodClaimRepository.countByRecipientUserIdAndStatus(recipientId, ClaimStatus.COMPLETED);
        long totalServingsReceived = foodClaimRepository.sumClaimedQuantityByRecipientUserIdAndStatus(recipientId, ClaimStatus.COMPLETED);
        return new DashboardRecipientResponse(
                message,
                UserResponse.fromEntity(user),
                user.isVerified(),
                status,
                availableListingsCount,
                activeClaimsCount,
                completedClaimsCount,
                totalServingsReceived
        );
    }

    @Transactional(readOnly = true)
    public DashboardAdminResponse getAdminDashboard() {
        long totalUsers = userRepository.count();
        long totalDonors = userRepository.countByRole(Role.DONOR);
        long totalRecipients = userRepository.countByRole(Role.RECIPIENT);
        long pendingRecipients = userRepository.countByRoleAndIsVerified(Role.RECIPIENT, false);
        long approvedRecipients = userRepository.countByRoleAndIsVerified(Role.RECIPIENT, true);
        long totalListings = foodListingRepository.count();
        long availableListings = foodListingRepository.countByStatusAndPickupDeadlineAfter(ListingStatus.AVAILABLE, Instant.now());
        long reservedListings = foodListingRepository.countByStatus(ListingStatus.RESERVED);
        long completedListings = foodListingRepository.countByStatus(ListingStatus.COMPLETED);
        long totalClaims = foodClaimRepository.count();
        long totalServingsRescued = foodListingRepository.sumQuantityByStatus(ListingStatus.COMPLETED);

        return new DashboardAdminResponse(
                totalUsers,
                totalDonors,
                totalRecipients,
                pendingRecipients,
                approvedRecipients,
                totalListings,
                availableListings,
                reservedListings,
                completedListings,
                totalClaims,
                totalServingsRescued
        );
    }

    @Transactional(readOnly = true)
    public Page<UserResponse> getRecipients(String status, Pageable pageable) {
        Pageable safePageable = sanitizePageable(pageable, Sort.by(Sort.Direction.ASC, "userId"));
        Page<User> page;
        if ("pending".equalsIgnoreCase(status)) {
            page = userRepository.findByRoleAndIsVerified(Role.RECIPIENT, false, safePageable);
        } else if ("approved".equalsIgnoreCase(status)) {
            page = userRepository.findByRoleAndIsVerified(Role.RECIPIENT, true, safePageable);
        } else if (status == null || status.isBlank() || "all".equalsIgnoreCase(status)) {
            page = userRepository.findByRole(Role.RECIPIENT, safePageable);
        } else {
            throw new InvalidRequestException("Invalid recipient status filter: " + status);
        }
        return page.map(UserResponse::fromEntity);
    }

    private Pageable sanitizePageable(Pageable pageable, Sort defaultSort) {
        if (pageable == null || pageable.isUnpaged()) {
            return PageRequest.of(0, DEFAULT_PAGE_SIZE, defaultSort);
        }
        int safePage = Math.max(0, pageable.getPageNumber());
        int safeSize = Math.min(Math.max(1, pageable.getPageSize()), MAX_PAGE_SIZE);
        Sort sort = pageable.getSort().isSorted() ? pageable.getSort() : defaultSort;
        return PageRequest.of(safePage, safeSize, sort);
    }

    @Transactional
    public UserResponse verifyRecipient(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (user.getRole() != Role.RECIPIENT) {
            throw new ResourceNotFoundException("User with id " + userId + " is not a Recipient.");
        }

        user.setVerified(true);
        User updated = userRepository.save(user);
        return UserResponse.fromEntity(updated);
    }

    @Transactional
    public UserResponse revokeRecipient(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (user.getRole() != Role.RECIPIENT) {
            throw new ResourceNotFoundException("User with id " + userId + " is not a Recipient.");
        }

        user.setVerified(false);
        User updated = userRepository.save(user);
        return UserResponse.fromEntity(updated);
    }
}
