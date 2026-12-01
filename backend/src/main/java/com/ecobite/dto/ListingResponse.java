package com.ecobite.dto;

import com.ecobite.entity.FoodClaim;
import com.ecobite.entity.FoodListing;
import com.ecobite.entity.ListingStatus;
import com.ecobite.entity.User;

import java.time.Instant;

public record ListingResponse(
        Long listingId,
        Long donorId,
        String donorName,
        String donorContactNumber,
        String donorAddress,
        Float donorLatitude,
        Float donorLongitude,
        String title,
        String description,
        Integer quantity,
        Instant pickupDeadline,
        ListingStatus status,
        Instant createdAt,
        Instant updatedAt,
        Double distanceKm,
        Long claimId,
        Long claimedByRecipientId,
        String claimedByName,
        String claimedByContactNumber,
        Instant claimedAt
) {
    public static ListingResponse fromEntity(FoodListing listing, FoodClaim activeOrCompletedClaim, Double distanceKm) {
        User donor = listing.getDonor();
        User recipient = activeOrCompletedClaim != null ? activeOrCompletedClaim.getRecipient() : null;
        return new ListingResponse(
                listing.getListingId(),
                donor.getUserId(),
                donor.getName(),
                donor.getContactNumber(),
                donor.getAddress(),
                donor.getLatitude(),
                donor.getLongitude(),
                listing.getTitle(),
                listing.getDescription(),
                listing.getQuantity(),
                listing.getPickupDeadline(),
                listing.getStatus(),
                listing.getCreatedAt(),
                listing.getUpdatedAt(),
                distanceKm,
                activeOrCompletedClaim != null ? activeOrCompletedClaim.getClaimId() : null,
                recipient != null ? recipient.getUserId() : null,
                recipient != null ? recipient.getName() : null,
                recipient != null ? recipient.getContactNumber() : null,
                activeOrCompletedClaim != null ? activeOrCompletedClaim.getClaimedAt() : null
        );
    }
}
