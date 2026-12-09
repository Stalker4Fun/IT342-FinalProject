package com.ecobite.controller;

import com.ecobite.dto.ClaimResponse;
import com.ecobite.security.CustomUserDetails;
import com.ecobite.service.FoodClaimService;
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
@RequestMapping("/api/claims")
@PreAuthorize("hasRole('RECIPIENT')")
public class FoodClaimController {

    private final FoodClaimService foodClaimService;

    public FoodClaimController(FoodClaimService foodClaimService) {
        this.foodClaimService = foodClaimService;
    }

    @PostMapping("/{listingId}")
    public ResponseEntity<ClaimResponse> claimListing(
            @PathVariable("listingId") Long listingId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        ClaimResponse response = foodClaimService.claimListing(listingId, principal);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/my")
    public ResponseEntity<Page<ClaimResponse>> getMyClaims(
            @RequestParam(value = "status", required = false) String status,
            @PageableDefault(size = 20, sort = "claimedAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodClaimService.getMyClaims(principal, status, pageable));
    }

    @PatchMapping("/{claimId}/cancel")
    public ResponseEntity<ClaimResponse> cancelClaim(
            @PathVariable("claimId") Long claimId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(foodClaimService.cancelClaim(claimId, principal));
    }
}
