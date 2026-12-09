package com.ecobite.service;

import com.ecobite.dto.ClaimResponse;
import com.ecobite.entity.ClaimStatus;
import com.ecobite.entity.FoodClaim;
import com.ecobite.entity.FoodListing;
import com.ecobite.entity.ListingStatus;
import com.ecobite.entity.Role;
import com.ecobite.entity.User;
import com.ecobite.exception.ConflictException;
import com.ecobite.exception.ForbiddenOperationException;
import com.ecobite.exception.InvalidRequestException;
import com.ecobite.exception.ResourceNotFoundException;
import com.ecobite.repository.FoodClaimRepository;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.UserRepository;
import com.ecobite.security.CustomUserDetails;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;

@Service
public class FoodClaimService {

    private static final Logger log = LoggerFactory.getLogger(FoodClaimService.class);
    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 100;

    private final FoodListingRepository foodListingRepository;
    private final FoodClaimRepository foodClaimRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public FoodClaimService(FoodListingRepository foodListingRepository,
                            FoodClaimRepository foodClaimRepository,
                            UserRepository userRepository,
                            NotificationService notificationService) {
        this.foodListingRepository = foodListingRepository;
        this.foodClaimRepository = foodClaimRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    /**
     * FR-003.2 & FR-001.2: Verified Recipient atomically claims an AVAILABLE listing,
     * transitioning its status to RESERVED and preventing any other Recipient from claiming it.
     */
    @Transactional(noRollbackFor = ConflictException.class)
    public ClaimResponse claimListing(Long listingId, CustomUserDetails principal) {
        User recipient = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (recipient.getRole() != Role.RECIPIENT) {
            throw new ForbiddenOperationException("Only charitable recipient accounts can claim food listings.");
        }

        if (!recipient.isVerified()) {
            throw new ForbiddenOperationException(
                    "Awaiting admin approval. You can't claim food until your account is approved."
            );
        }

        // Acquire row-level write lock to guarantee atomic single-winner claiming
        FoodListing listing = foodListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResourceNotFoundException("Food listing not found with id: " + listingId));

        Instant now = Instant.now();
        if (listing.getStatus() == ListingStatus.AVAILABLE && !listing.getPickupDeadline().isAfter(now)) {
            listing.setStatus(ListingStatus.EXPIRED);
            foodListingRepository.save(listing);
            throw new ConflictException("This food listing has expired and can no longer be claimed.");
        }

        if (listing.getQuantity() == null || listing.getQuantity() <= 0) {
            throw new ConflictException("This food listing has an invalid quantity and cannot be claimed.");
        }

        if (listing.getStatus() != ListingStatus.AVAILABLE
                || foodClaimRepository.existsByListingListingIdAndStatus(listingId, ClaimStatus.RESERVED)) {
            throw new ConflictException("This food listing has already been claimed or is no longer available.");
        }

        listing.setStatus(ListingStatus.RESERVED);
        foodListingRepository.save(listing);

        FoodClaim claim = new FoodClaim(listing, recipient);
        FoodClaim savedClaim = foodClaimRepository.save(claim);

        try {
            notificationService.onListingClaimed(savedClaim);
        } catch (RuntimeException ex) {
            log.error("Notification dispatch failed for claim #{}; continuing gracefully: {}",
                    savedClaim.getClaimId(), ex.getMessage(), ex);
        }

        Double distanceKm = FoodListingService.calculateDistanceKm(recipient, listing.getDonor());
        return ClaimResponse.fromEntity(savedClaim, distanceKm);
    }

    /**
     * Recipient views all their claims, optionally filtered by status and paginated.
     */
    @Transactional(readOnly = true)
    public Page<ClaimResponse> getMyClaims(CustomUserDetails principal, String statusFilter, Pageable pageable) {
        User recipient = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Pageable safePageable = sanitizePageable(pageable, Sort.by(Sort.Direction.DESC, "claimedAt"));
        Page<FoodClaim> claimPage;
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
            ClaimStatus status = parseClaimStatus(statusFilter);
            claimPage = foodClaimRepository.findByRecipientUserIdAndStatus(principal.getUserId(), status, safePageable);
        } else {
            claimPage = foodClaimRepository.findByRecipientUserId(principal.getUserId(), safePageable);
        }

        return claimPage.map(claim -> ClaimResponse.fromEntity(
                claim,
                FoodListingService.calculateDistanceKm(recipient, claim.getListing().getDonor())
        ));
    }

    /**
     * Recipient cancels their own RESERVED claim, returning the listing to AVAILABLE if still unexpired.
     */
    @Transactional
    public ClaimResponse cancelClaim(Long claimId, CustomUserDetails principal) {
        FoodClaim claim = foodClaimRepository.findByIdWithDetails(claimId)
                .orElseThrow(() -> new ResourceNotFoundException("Claim not found with id: " + claimId));

        if (!claim.getRecipient().getUserId().equals(principal.getUserId())) {
            throw new ForbiddenOperationException("You are only authorized to cancel your own food claims.");
        }

        if (claim.getStatus() != ClaimStatus.RESERVED) {
            throw new ConflictException(
                    "Only active RESERVED claims can be canceled. Current claim status is " + claim.getStatus() + "."
            );
        }

        FoodListing listing = foodListingRepository.findByIdForUpdate(claim.getListing().getListingId())
                .orElseThrow(() -> new ResourceNotFoundException("Associated listing not found"));

        claim.setStatus(ClaimStatus.CANCELED);
        FoodClaim updatedClaim = foodClaimRepository.save(claim);

        if (listing.getStatus() == ListingStatus.RESERVED) {
            if (listing.getPickupDeadline().isAfter(Instant.now())) {
                listing.setStatus(ListingStatus.AVAILABLE);
            } else {
                listing.setStatus(ListingStatus.EXPIRED);
            }
            foodListingRepository.save(listing);
        }

        Double distanceKm = FoodListingService.calculateDistanceKm(claim.getRecipient(), listing.getDonor());
        return ClaimResponse.fromEntity(updatedClaim, distanceKm);
    }

    private ClaimStatus parseClaimStatus(String statusFilter) {
        try {
            return ClaimStatus.valueOf(statusFilter.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new InvalidRequestException("Invalid claim status filter: " + statusFilter);
        }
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
}
