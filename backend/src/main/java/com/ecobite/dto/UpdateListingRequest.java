package com.ecobite.dto;

import jakarta.validation.constraints.*;

import java.time.Instant;

public record UpdateListingRequest(
        @NotBlank(message = "Listing title is required")
        @Size(min = 3, max = 120, message = "Title must be between 3 and 120 characters")
        String title,

        @NotBlank(message = "Description is required")
        @Size(min = 5, max = 1000, message = "Description must be between 5 and 1000 characters")
        String description,

        @NotNull(message = "Quantity is required")
        @Min(value = 1, message = "Quantity must be at least 1 serving/pack")
        @Max(value = 10000, message = "Quantity cannot exceed 10,000 servings/packs")
        Integer quantity,

        @NotNull(message = "Pickup deadline is required")
        @Future(message = "Pickup deadline must be in the future")
        Instant pickupDeadline
) {
}
