package com.ecobite.controller;

import com.ecobite.dto.DashboardAdminResponse;
import com.ecobite.dto.ListingResponse;
import com.ecobite.dto.UserResponse;
import com.ecobite.service.FoodListingService;
import com.ecobite.service.UserService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserService userService;
    private final FoodListingService foodListingService;

    public AdminController(UserService userService, FoodListingService foodListingService) {
        this.userService = userService;
        this.foodListingService = foodListingService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardAdminResponse> getDashboard() {
        DashboardAdminResponse response = userService.getAdminDashboard();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/listings")
    public ResponseEntity<Page<ListingResponse>> getAllListings(
            @RequestParam(value = "status", required = false) String status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(foodListingService.getAllListingsForAdmin(status, pageable));
    }

    @GetMapping("/recipients")
    public ResponseEntity<Page<UserResponse>> getRecipients(
            @RequestParam(value = "status", defaultValue = "all") String status,
            @PageableDefault(size = 20, sort = "userId", direction = Sort.Direction.ASC) Pageable pageable) {
        Page<UserResponse> page = userService.getRecipients(status, pageable);
        return ResponseEntity.ok(page);
    }

    @PatchMapping("/recipients/{userId}/verify")
    public ResponseEntity<UserResponse> verifyRecipient(@PathVariable("userId") Long userId) {
        UserResponse response = userService.verifyRecipient(userId);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/recipients/{userId}/revoke")
    public ResponseEntity<UserResponse> revokeRecipient(@PathVariable("userId") Long userId) {
        UserResponse response = userService.revokeRecipient(userId);
        return ResponseEntity.ok(response);
    }
}
