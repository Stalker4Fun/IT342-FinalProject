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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class FoodClaimService {

    private final FoodListingRepository foodListingRepository;
    private final FoodClaimRepository foodClaimRepository;
    private final UserRepository userRepository;

    public FoodClaimService(FoodListingRepository foodListingRepository,
                            FoodClaimRepository foodClaimRepository,
                            UserRepository userRepository) {
        this.foodListingRepository = foodListingRepository;
        this.foodClaimRepository = foodClaimRepository;
        this.userRepository = userRepository;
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

        if (listing.getStatus() != ListingStatus.AVAILABLE
                || foodClaimRepository.existsByListingListingIdAndStatus(listingId, ClaimStatus.RESERVED)) {
            throw new ConflictException("This food listing has already been claimed or is no longer available.");
        }

        listing.setStatus(ListingStatus.RESERVED);
        foodListingRepository.save(listing);

        FoodClaim claim = new FoodClaim(listing, recipient);
        FoodClaim savedClaim = foodClaimRepository.save(claim);

        Double distanceKm = FoodListingService.calculateDistanceKm(recipient, listing.getDonor());
        return ClaimResponse.fromEntity(savedClaim, distanceKm);
    }

    /**
     * Recipient views all their claims, optionally filtered by status.
     */
    @Transactional(readOnly = true)
    public List<ClaimResponse> getMyClaims(CustomUserDetails principal, String statusFilter) {
        User recipient = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        List<FoodClaim> claims;
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
            ClaimStatus status = parseClaimStatus(statusFilter);
            claims = foodClaimRepository.findByRecipientUserIdAndStatusOrderByClaimedAtDesc(principal.getUserId(), status);
        } else {
            claims = foodClaimRepository.findByRecipientUserIdOrderByClaimedAtDesc(principal.getUserId());
        }

        return claims.stream()
                .map(claim -> ClaimResponse.fromEntity(
                        claim,
                        FoodListingService.calculateDistanceKm(recipient, claim.getListing().getDonor())
                ))
                .toList();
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
}
