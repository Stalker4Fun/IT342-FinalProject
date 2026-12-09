package com.ecobite.controller;

import com.ecobite.dto.CreateListingRequest;
import com.ecobite.dto.ListingResponse;
import com.ecobite.dto.UpdateListingRequest;
import com.ecobite.security.CustomUserDetails;
import com.ecobite.service.FoodListingService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/listings")
public class FoodListingController {

    private final FoodListingService foodListingService;

    public FoodListingController(FoodListingService foodListingService) {
        this.foodListingService = foodListingService;
    }

    @PostMapping
    @PreAuthorize("hasRole('DONOR')")
    public ResponseEntity<ListingResponse> createListing(
            @Valid @RequestBody CreateListingRequest request,
            @AuthenticationPrincipal CustomUserDetails principal) {
        ListingResponse response = foodListingService.createListing(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('DONOR')")
    public ResponseEntity<Page<ListingResponse>> getMyListings(
            @RequestParam(value = "status", required = false) String status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodListingService.getDonorListings(principal, status, pageable));
    }

    @GetMapping("/available")
    @PreAuthorize("hasAnyRole('RECIPIENT', 'ADMIN')")
    public ResponseEntity<Page<ListingResponse>> getAvailableListings(
            @RequestParam(value = "search", required = false) String search,
            @PageableDefault(size = 20, sort = "pickupDeadline", direction = Sort.Direction.ASC) Pageable pageable,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodListingService.getAvailableListings(principal, search, pageable));
    }

    @GetMapping("/{listingId}")
    @PreAuthorize("hasAnyRole('DONOR', 'RECIPIENT', 'ADMIN')")
    public ResponseEntity<ListingResponse> getListingById(
            @PathVariable("listingId") Long listingId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodListingService.getListingById(listingId, principal));
    }

    @PutMapping("/{listingId}")
    @PreAuthorize("hasRole('DONOR')")
    public ResponseEntity<ListingResponse> updateListing(
            @PathVariable("listingId") Long listingId,
            @Valid @RequestBody UpdateListingRequest request,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodListingService.updateListing(listingId, request, principal));
    }

    @PatchMapping("/{listingId}/complete")
    @PreAuthorize("hasRole('DONOR')")
    public ResponseEntity<ListingResponse> completeListing(
            @PathVariable("listingId") Long listingId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodListingService.markCompleted(listingId, principal));
    }

    @PatchMapping("/{listingId}/cancel")
    @PreAuthorize("hasAnyRole('DONOR', 'ADMIN')")
    public ResponseEntity<ListingResponse> cancelListing(
            @PathVariable("listingId") Long listingId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodListingService.markCanceled(listingId, principal));
    }

    @DeleteMapping("/{listingId}")
    @PreAuthorize("hasRole('DONOR')")
    public ResponseEntity<Void> deleteListing(
            @PathVariable("listingId") Long listingId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        foodListingService.deleteListing(listingId, principal);
        return ResponseEntity.noContent().build();
    }
}
