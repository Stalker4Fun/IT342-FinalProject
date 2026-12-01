package com.ecobite.dto;

public record DashboardDonorResponse(
        String message,
        UserResponse user,
        String accountStatus,
        long totalListings,
        long availableListings,
        long reservedListings,
        long completedListings,
        long totalServingsRescued
) {
}
