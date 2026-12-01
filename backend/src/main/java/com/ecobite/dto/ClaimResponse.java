package com.ecobite.dto;

import com.ecobite.entity.ClaimStatus;
import com.ecobite.entity.FoodClaim;
import com.ecobite.entity.FoodListing;
import com.ecobite.entity.ListingStatus;
import com.ecobite.entity.User;

import java.time.Instant;

public record ClaimResponse(
        Long claimId,
        Long listingId,
        String listingTitle,
        String listingDescription,
        Integer listingQuantity,
        Instant pickupDeadline,
        ListingStatus listingStatus,
        ClaimStatus claimStatus,
        Instant claimedAt,
        Long donorId,
        String donorName,
        String donorEmail,
        String donorContactNumber,
        String donorAddress,
        Float donorLatitude,
        Float donorLongitude,
        Long recipientId,
        String recipientName,
        String recipientContactNumber,
        Double distanceKm
) {
    public static ClaimResponse fromEntity(FoodClaim claim, Double distanceKm) {
        FoodListing listing = claim.getListing();
        User donor = listing.getDonor();
        User recipient = claim.getRecipient();
        return new ClaimResponse(
                claim.getClaimId(),
                listing.getListingId(),
                listing.getTitle(),
                listing.getDescription(),
                listing.getQuantity(),
                listing.getPickupDeadline(),
                listing.getStatus(),
                claim.getStatus(),
                claim.getClaimedAt(),
                donor.getUserId(),
                donor.getName(),
                donor.getEmail(),
                donor.getContactNumber(),
                donor.getAddress(),
                donor.getLatitude(),
                donor.getLongitude(),
                recipient.getUserId(),
                recipient.getName(),
                recipient.getContactNumber(),
                distanceKm
        );
    }
}
