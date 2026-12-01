package com.ecobite.service;

import com.ecobite.dto.CreateListingRequest;
import com.ecobite.dto.ListingResponse;
import com.ecobite.dto.UpdateListingRequest;
import com.ecobite.entity.ClaimStatus;
import com.ecobite.entity.FoodClaim;
import com.ecobite.entity.FoodListing;
import com.ecobite.entity.ListingStatus;
import com.ecobite.entity.Role;
import com.ecobite.entity.User;
import com.ecobite.exception.ConflictException;
import com.ecobite.exception.FieldValidationException;
import com.ecobite.exception.ForbiddenOperationException;
import com.ecobite.exception.InvalidRequestException;
import com.ecobite.exception.ResourceNotFoundException;
import com.ecobite.repository.FoodClaimRepository;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.UserRepository;
import com.ecobite.security.CustomUserDetails;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class FoodListingService {

    private static final Logger log = LoggerFactory.getLogger(FoodListingService.class);
    private static final long MIN_LEAD_MINUTES = 5;
    private static final long MAX_WINDOW_DAYS = 7;

    private final FoodListingRepository foodListingRepository;
    private final FoodClaimRepository foodClaimRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public FoodListingService(FoodListingRepository foodListingRepository,
                              FoodClaimRepository foodClaimRepository,
                              UserRepository userRepository,
                              NotificationService notificationService) {
        this.foodListingRepository = foodListingRepository;
        this.foodClaimRepository = foodClaimRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    /**
     * FR-002.1: Donors create surplus food listings with title, quantity, description, and pickup window.
     */
    @Transactional
    public ListingResponse createListing(CreateListingRequest request, CustomUserDetails principal) {
        User donor = requireUser(principal.getUserId());
        if (donor.getRole() != Role.DONOR) {
            throw new ForbiddenOperationException("Only food donors can create surplus food listings.");
        }

        validatePickupDeadline(request.pickupDeadline());

        FoodListing listing = new FoodListing(
                donor,
                request.title().trim(),
                request.description().trim(),
                request.quantity(),
                request.pickupDeadline()
        );

        FoodListing saved = foodListingRepository.save(listing);
        notificationService.onListingCreated(saved);
        return ListingResponse.fromEntity(saved, null, null);
    }

    /**
     * Donor views all of their own listings, optionally filtered by status.
     */
    @Transactional
    public List<ListingResponse> getDonorListings(CustomUserDetails principal, String statusFilter) {
        expireOverdueListingsInternal();
        List<FoodListing> listings;
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
            ListingStatus status = parseListingStatus(statusFilter);
            listings = foodListingRepository.findByDonorUserIdAndStatusOrderByCreatedAtDesc(principal.getUserId(), status);
        } else {
            listings = foodListingRepository.findByDonorUserIdOrderByCreatedAtDesc(principal.getUserId());
        }
        return mapWithClaims(listings, null);
    }

    /**
     * FR-003.1 & FR-001.2: Approved Recipients view the live feed of active (AVAILABLE, unexpired) listings.
     */
    @Transactional
    public List<ListingResponse> getAvailableListings(CustomUserDetails principal, String search) {
        User viewer = requireUser(principal.getUserId());
        if (viewer.getRole() == Role.RECIPIENT && !viewer.isVerified()) {
            throw new ForbiddenOperationException(
                    "Awaiting admin approval. You can't browse or claim food listings until your organization is approved."
            );
        }

        expireOverdueListingsInternal();
        Instant now = Instant.now();
        List<FoodListing> activeListings = foodListingRepository.findActiveByStatusOrderByPickupDeadlineAsc(
                ListingStatus.AVAILABLE,
                now
        );

        String normalizedSearch = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        return activeListings.stream()
                .filter(listing -> normalizedSearch.isEmpty()
                        || listing.getTitle().toLowerCase(Locale.ROOT).contains(normalizedSearch)
                        || listing.getDescription().toLowerCase(Locale.ROOT).contains(normalizedSearch)
                        || listing.getDonor().getName().toLowerCase(Locale.ROOT).contains(normalizedSearch)
                        || listing.getDonor().getAddress().toLowerCase(Locale.ROOT).contains(normalizedSearch))
                .map(listing -> ListingResponse.fromEntity(
                        listing,
                        null,
                        calculateDistanceKm(viewer, listing.getDonor())
                ))
                .toList();
    }

    /**
     * View a single listing with role & ownership enforcement.
     */
    @Transactional
    public ListingResponse getListingById(Long listingId, CustomUserDetails principal) {
        expireOverdueListingsInternal();
        FoodListing listing = foodListingRepository.findByIdWithDonor(listingId)
                .orElseThrow(() -> new ResourceNotFoundException("Food listing not found with id: " + listingId));

        User viewer = requireUser(principal.getUserId());
        FoodClaim claim = foodClaimRepository
                .findFirstByListingListingIdAndStatusOrderByClaimedAtDesc(listingId, ClaimStatus.RESERVED)
                .or(() -> foodClaimRepository.findFirstByListingListingIdAndStatusOrderByClaimedAtDesc(listingId, ClaimStatus.COMPLETED))
                .orElse(null);

        if (viewer.getRole() == Role.DONOR) {
            if (!listing.getDonor().getUserId().equals(viewer.getUserId())) {
                throw new ForbiddenOperationException("You can only view your own food listings.");
            }
            return ListingResponse.fromEntity(listing, claim, null);
        }

        if (viewer.getRole() == Role.RECIPIENT) {
            if (!viewer.isVerified()) {
                throw new ForbiddenOperationException(
                        "Awaiting admin approval. You can't view food listings until your organization is approved."
                );
            }
            boolean isClaimer = claim != null && claim.getRecipient().getUserId().equals(viewer.getUserId());
            if (listing.getStatus() != ListingStatus.AVAILABLE && !isClaimer) {
                throw new ForbiddenOperationException("You do not have access to this listing.");
            }
            return ListingResponse.fromEntity(
                    listing,
                    isClaimer ? claim : null,
                    calculateDistanceKm(viewer, listing.getDonor())
            );
        }

        return ListingResponse.fromEntity(listing, claim, null);
    }

    /**
     * Donor updates an AVAILABLE listing (title, description, quantity, pickupDeadline).
     */
    @Transactional
    public ListingResponse updateListing(Long listingId, UpdateListingRequest request, CustomUserDetails principal) {
        expireOverdueListingsInternal();
        FoodListing listing = foodListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResourceNotFoundException("Food listing not found with id: " + listingId));

        enforceDonorOwnership(listing, principal.getUserId());

        if (listing.getStatus() != ListingStatus.AVAILABLE) {
            throw new ConflictException(
                    "Only AVAILABLE listings can be edited. Current status is " + listing.getStatus() + "."
            );
        }

        validatePickupDeadline(request.pickupDeadline());

        listing.setTitle(request.title().trim());
        listing.setDescription(request.description().trim());
        listing.setQuantity(request.quantity());
        listing.setPickupDeadline(request.pickupDeadline());

        FoodListing updated = foodListingRepository.save(listing);
        return ListingResponse.fromEntity(updated, null, null);
    }

    /**
     * FR-002.2: Donor marks a RESERVED listing as COMPLETED after pickup handoff.
     */
    @Transactional
    public ListingResponse markCompleted(Long listingId, CustomUserDetails principal) {
        FoodListing listing = foodListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResourceNotFoundException("Food listing not found with id: " + listingId));

        enforceDonorOwnership(listing, principal.getUserId());

        if (listing.getStatus() != ListingStatus.RESERVED) {
            throw new ConflictException(
                    "Only RESERVED listings can be marked as Completed. Current status is " + listing.getStatus() + "."
            );
        }

        listing.setStatus(ListingStatus.COMPLETED);
        FoodListing updated = foodListingRepository.save(listing);

        FoodClaim activeClaim = foodClaimRepository
                .findFirstByListingListingIdAndStatusOrderByClaimedAtDesc(listingId, ClaimStatus.RESERVED)
                .orElse(null);
        if (activeClaim != null) {
            activeClaim.setStatus(ClaimStatus.COMPLETED);
            foodClaimRepository.save(activeClaim);
        }

        return ListingResponse.fromEntity(updated, activeClaim, null);
    }

    /**
     * FR-002.2: Donor (owner) or Admin marks an AVAILABLE or RESERVED listing as CANCELED.
     */
    @Transactional
    public ListingResponse markCanceled(Long listingId, CustomUserDetails principal) {
        FoodListing listing = foodListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResourceNotFoundException("Food listing not found with id: " + listingId));

        if (principal.getRole() != Role.ADMIN) {
            enforceDonorOwnership(listing, principal.getUserId());
        }

        if (listing.getStatus() == ListingStatus.COMPLETED || listing.getStatus() == ListingStatus.CANCELED) {
            throw new ConflictException(
                    "Listing cannot be canceled because its current status is " + listing.getStatus() + "."
            );
        }

        listing.setStatus(ListingStatus.CANCELED);
        FoodListing updated = foodListingRepository.save(listing);

        foodClaimRepository.findFirstByListingListingIdAndStatusOrderByClaimedAtDesc(listingId, ClaimStatus.RESERVED)
                .ifPresent(activeClaim -> {
                    activeClaim.setStatus(ClaimStatus.CANCELED);
                    foodClaimRepository.save(activeClaim);
                });

        return ListingResponse.fromEntity(updated, null, null);
    }

    /**
     * Donor permanently deletes an unclaimed AVAILABLE, CANCELED, or EXPIRED listing.
     */
    @Transactional
    public void deleteListing(Long listingId, CustomUserDetails principal) {
        FoodListing listing = foodListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResourceNotFoundException("Food listing not found with id: " + listingId));

        enforceDonorOwnership(listing, principal.getUserId());

        if (listing.getStatus() == ListingStatus.RESERVED || listing.getStatus() == ListingStatus.COMPLETED) {
            throw new ConflictException(
                    "Reserved or completed listings cannot be deleted. Cancel a reserved listing instead."
            );
        }
        if (foodClaimRepository.existsByListingListingId(listingId)) {
            throw new ConflictException(
                    "Listings with claim history cannot be permanently deleted to preserve audit records."
            );
        }

        foodListingRepository.delete(listing);
    }

    /**
     * Admin platform-wide listing oversight.
     */
    @Transactional
    public List<ListingResponse> getAllListingsForAdmin(String statusFilter) {
        expireOverdueListingsInternal();
        List<FoodListing> listings;
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
            ListingStatus status = parseListingStatus(statusFilter);
            listings = foodListingRepository.findByStatusWithDonorOrderByCreatedAtDesc(status);
        } else {
            listings = foodListingRepository.findAllWithDonorOrderByCreatedAtDesc();
        }
        return mapWithClaims(listings, null);
    }

    /**
     * Periodically marks AVAILABLE listings whose pickup deadline has passed as EXPIRED.
     */
    @Scheduled(fixedRate = 60000)
    @Transactional
    public void expireOverdueListingsScheduled() {
        int expiredCount = expireOverdueListingsInternal();
        if (expiredCount > 0) {
            log.info("Marked {} overdue food listing(s) as EXPIRED.", expiredCount);
        }
    }

    @Transactional
    public int expireOverdueListingsInternal() {
        return foodListingRepository.expireOverdueListings(
                ListingStatus.AVAILABLE,
                ListingStatus.EXPIRED,
                Instant.now()
        );
    }

    private List<ListingResponse> mapWithClaims(List<FoodListing> listings, User viewer) {
        if (listings.isEmpty()) {
            return List.of();
        }
        List<Long> listingIds = listings.stream().map(FoodListing::getListingId).toList();
        List<FoodClaim> claims = foodClaimRepository.findByListingIdsAndStatuses(
                listingIds,
                List.of(ClaimStatus.RESERVED, ClaimStatus.COMPLETED)
        );
        Map<Long, FoodClaim> claimByListingId = new HashMap<>();
        for (FoodClaim claim : claims) {
            claimByListingId.putIfAbsent(claim.getListing().getListingId(), claim);
        }

        return listings.stream()
                .map(listing -> ListingResponse.fromEntity(
                        listing,
                        claimByListingId.get(listing.getListingId()),
                        viewer != null ? calculateDistanceKm(viewer, listing.getDonor()) : null
                ))
                .toList();
    }

    private void enforceDonorOwnership(FoodListing listing, Long currentUserId) {
        if (!listing.getDonor().getUserId().equals(currentUserId)) {
            throw new ForbiddenOperationException("You are only authorized to modify your own food listings.");
        }
    }

    private void validatePickupDeadline(Instant pickupDeadline) {
        Instant now = Instant.now();
        Instant minAllowed = now.plus(MIN_LEAD_MINUTES, ChronoUnit.MINUTES);
        Instant maxAllowed = now.plus(MAX_WINDOW_DAYS, ChronoUnit.DAYS);

        if (pickupDeadline.isBefore(minAllowed)) {
            throw new FieldValidationException(
                    "Pickup deadline must be at least " + MIN_LEAD_MINUTES + " minutes in the future.",
                    Map.of("pickupDeadline", "Pickup deadline must be at least " + MIN_LEAD_MINUTES + " minutes in the future.")
            );
        }
        if (pickupDeadline.isAfter(maxAllowed)) {
            throw new FieldValidationException(
                    "Pickup deadline cannot be more than " + MAX_WINDOW_DAYS + " days from now.",
                    Map.of("pickupDeadline", "Pickup deadline cannot be more than " + MAX_WINDOW_DAYS + " days from now for perishable food.")
            );
        }
    }

    private ListingStatus parseListingStatus(String statusFilter) {
        try {
            return ListingStatus.valueOf(statusFilter.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new InvalidRequestException("Invalid listing status filter: " + statusFilter);
        }
    }

    private User requireUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    public static Double calculateDistanceKm(User from, User to) {
        if (from == null || to == null
                || from.getLatitude() == null || from.getLongitude() == null
                || to.getLatitude() == null || to.getLongitude() == null) {
            return null;
        }
        final double earthRadiusKm = 6371.0;
        double dLat = Math.toRadians(to.getLatitude() - from.getLatitude());
        double dLon = Math.toRadians(to.getLongitude() - from.getLongitude());
        double lat1 = Math.toRadians(from.getLatitude());
        double lat2 = Math.toRadians(to.getLatitude());

        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        double km = earthRadiusKm * c;
        return Math.round(km * 10.0) / 10.0;
    }
}
