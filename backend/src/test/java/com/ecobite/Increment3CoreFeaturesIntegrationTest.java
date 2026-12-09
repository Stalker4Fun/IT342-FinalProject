package com.ecobite;

import com.ecobite.entity.FoodListing;
import com.ecobite.entity.ListingStatus;
import com.ecobite.entity.User;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.UserRepository;
import com.ecobite.service.DemoDataSeeder;
import com.ecobite.service.NotificationService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Increment3CoreFeaturesIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FoodListingRepository foodListingRepository;

    @Autowired
    private NotificationService notificationService;

    private String loginAndGetToken(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    private String registerAndLogin(String name, String email, String role) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name,
                                "email", email,
                                "password", "Password123",
                                "role", role,
                                "contactNumber", "09171112233",
                                "address", "Cebu IT Park, Cebu City",
                                "latitude", 10.3300,
                                "longitude", 123.9060
                        ))))
                .andExpect(status().isCreated());
        return loginAndGetToken(email, "Password123");
    }

    private Long createSampleListing(String donorToken, String title, int quantity, Instant deadline) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", title,
                                "description", "Fresh surplus prepared food packed cleanly for pickup.",
                                "quantity", quantity,
                                "pickupDeadline", deadline.toString()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("AVAILABLE"))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("listingId").asLong();
    }

    @Test
    void seededTestAccountsCanAuthenticateForAllRoles() throws Exception {
        String adminToken = loginAndGetToken("admin@ecobite.org", "Admin123!");
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String pendingToken = loginAndGetToken(DemoDataSeeder.DEMO_PENDING_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        mockMvc.perform(get("/api/admin/dashboard").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalListings").isNumber());

        mockMvc.perform(get("/api/donor/dashboard").header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountStatus").value("ACTIVE"));

        mockMvc.perform(get("/api/recipient/dashboard").header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isVerified").value(true));

        mockMvc.perform(get("/api/recipient/dashboard").header("Authorization", "Bearer " + pendingToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isVerified").value(false));
    }

    @Test
    void listingCrudValidationAndOwnershipEnforcement() throws Exception {
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String otherDonorToken = registerAndLogin("Second Cafe", "second_donor_" + System.nanoTime() + "@test.com", "DONOR");
        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        // Validation error: past deadline -> 400 with fieldErrors.pickupDeadline
        mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Expired Bread",
                                "description", "Should be rejected because pickup deadline is in the past.",
                                "quantity", 10,
                                "pickupDeadline", Instant.now().minus(1, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.pickupDeadline").isNotEmpty());

        // Validation error: invalid quantity & short title -> 400 with fieldErrors
        mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Hi",
                                "description", "Short",
                                "quantity", 0,
                                "pickupDeadline", Instant.now().plus(2, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.quantity").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.title").isNotEmpty());

        // RBAC: Recipient cannot create a listing -> 403
        mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unauthorized Listing",
                                "description", "Recipients should not be allowed to create listings.",
                                "quantity", 5,
                                "pickupDeadline", Instant.now().plus(2, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isForbidden());

        // Create -> Read -> Update -> Delete
        Long listingId = createSampleListing(donorToken, "Artisan Sourdough Packs", 12, Instant.now().plus(3, ChronoUnit.HOURS));

        // Cross-donor edit blocked -> 403
        mockMvc.perform(put("/api/listings/" + listingId)
                        .header("Authorization", "Bearer " + otherDonorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Hijacked Listing",
                                "description", "Should fail ownership check.",
                                "quantity", 99,
                                "pickupDeadline", Instant.now().plus(4, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isForbidden());

        // Owner updates listing -> 200
        mockMvc.perform(put("/api/listings/" + listingId)
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Artisan Sourdough & Croissant Packs",
                                "description", "Updated surplus bakery box ready for immediate charity pickup.",
                                "quantity", 16,
                                "pickupDeadline", Instant.now().plus(5, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Artisan Sourdough & Croissant Packs"))
                .andExpect(jsonPath("$.quantity").value(16));

        // Owner cannot mark AVAILABLE listing as Completed -> 409
        mockMvc.perform(patch("/api/listings/" + listingId + "/complete")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isConflict());

        // Owner deletes unclaimed listing -> 204
        mockMvc.perform(delete("/api/listings/" + listingId)
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isNoContent());

        assertThat(foodListingRepository.existsById(listingId)).isFalse();
    }

    @Test
    void fullClaimingWorkflowVerificationGateConflictAndCompletion() throws Exception {
        String adminToken = loginAndGetToken("admin@ecobite.org", "Admin123!");
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String verifiedRecipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String pendingRecipientToken = loginAndGetToken(DemoDataSeeder.DEMO_PENDING_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        Long listingId = createSampleListing(donorToken, "Evening Buffet Soup & Rice", 30, Instant.now().plus(4, ChronoUnit.HOURS));

        // FR-001.2: Unverified recipient blocked from browsing feed and claiming -> 403
        mockMvc.perform(get("/api/listings/available")
                        .header("Authorization", "Bearer " + pendingRecipientToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + pendingRecipientToken))
                .andExpect(status().isForbidden());

        // Donor cannot claim -> 403
        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isForbidden());

        // FR-003.1: Verified recipient sees active listing with Haversine distance
        mockMvc.perform(get("/api/listings/available?search=Buffet")
                        .header("Authorization", "Bearer " + verifiedRecipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].listingId").value(listingId))
                .andExpect(jsonPath("$.content[0].distanceKm").isNumber());

        // FR-003.2: Verified recipient claims listing -> 201, status=RESERVED
        MvcResult claimRes = mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + verifiedRecipientToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimStatus").value("RESERVED"))
                .andExpect(jsonPath("$.listingStatus").value("RESERVED"))
                .andExpect(jsonPath("$.donorName").value("Cebu Harvest Bakery"))
                .andReturn();
        Long claimId = objectMapper.readTree(claimRes.getResponse().getContentAsString()).get("claimId").asLong();

        // Duplicate claim attempt blocked -> 409 Conflict
        String secondRecipientEmail = "second_charity_" + System.nanoTime() + "@test.org";
        String secondRecipientToken = registerAndLogin("Second Charity", secondRecipientEmail, "RECIPIENT");
        Long secondRecipientId = userRepository.findByEmailIgnoreCase(secondRecipientEmail).orElseThrow().getUserId();
        mockMvc.perform(patch("/api/admin/recipients/" + secondRecipientId + "/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + secondRecipientToken))
                .andExpect(status().isConflict());

        // Recipient cancels claim -> listing returns to AVAILABLE
        mockMvc.perform(patch("/api/claims/" + claimId + "/cancel")
                        .header("Authorization", "Bearer " + verifiedRecipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claimStatus").value("CANCELED"))
                .andExpect(jsonPath("$.listingStatus").value("AVAILABLE"));

        // Second recipient can now claim it
        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + secondRecipientToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.listingStatus").value("RESERVED"));

        // FR-002.2: Donor marks RESERVED listing as COMPLETED
        mockMvc.perform(patch("/api/listings/" + listingId + "/complete")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // Second recipient's My Claims shows COMPLETED
        mockMvc.perform(get("/api/claims/my?status=COMPLETED")
                        .header("Authorization", "Bearer " + secondRecipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].listingId").value(listingId))
                .andExpect(jsonPath("$.content[0].claimStatus").value("COMPLETED"));

        // Donor marks another listing as CANCELED (even after being claimed)
        Long cancelListingId = createSampleListing(donorToken, "Late Night Pastries", 10, Instant.now().plus(3, ChronoUnit.HOURS));
        mockMvc.perform(post("/api/claims/" + cancelListingId)
                        .header("Authorization", "Bearer " + verifiedRecipientToken))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/listings/" + cancelListingId + "/cancel")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELED"));

        // Admin oversight endpoint works
        mockMvc.perform(get("/api/admin/listings")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void expiredListingCannotBeClaimed() throws Exception {
        User donor = userRepository.findByEmailIgnoreCase(DemoDataSeeder.DEMO_DONOR_EMAIL).orElseThrow();
        FoodListing overdue = new FoodListing(
                donor,
                "Overdue Sandwiches",
                "Past pickup deadline for expiration enforcement test.",
                8,
                Instant.now().minus(10, ChronoUnit.MINUTES)
        );
        FoodListing saved = foodListingRepository.save(overdue);

        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        mockMvc.perform(post("/api/claims/" + saved.getListingId())
                        .header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isConflict());

        FoodListing refreshed = foodListingRepository.findById(saved.getListingId()).orElseThrow();
        assertThat(refreshed.getStatus()).isEqualTo(ListingStatus.EXPIRED);
    }

    @Test
    void increment1And2AuthProfileAndLogoutRegressionChecksPass() throws Exception {
        String email = "regression_donor_" + System.nanoTime() + "@test.com";
        String token = registerAndLogin("Regression Bakery", email, "DONOR");
        Long userId = userRepository.findByEmailIgnoreCase(email).orElseThrow().getUserId();

        // Self-profile GET and PUT succeed (200)
        mockMvc.perform(get("/api/users/" + userId).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        mockMvc.perform(put("/api/users/" + userId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Regression Bakery Updated",
                                "email", email,
                                "contactNumber", "09179998888",
                                "address", "Updated Address, Cebu City"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contactNumber").value("+639179998888"));

        // Cross-user profile access blocked (403)
        Long otherUserId = userRepository.findByEmailIgnoreCase(DemoDataSeeder.DEMO_DONOR_EMAIL).orElseThrow().getUserId();
        mockMvc.perform(get("/api/users/" + otherUserId).header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        // Logout revokes token -> subsequent /api/auth/me returns 401
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void notificationServiceMatchesOnlyVerifiedRecipientsWithin5Km() {
        User donor = userRepository.findByEmailIgnoreCase(DemoDataSeeder.DEMO_DONOR_EMAIL).orElseThrow();
        FoodListing listing = new FoodListing(
                donor,
                "Radius Test Listing",
                "Verifies 5km Haversine matching for FR-004.1 hook.",
                5,
                Instant.now().plus(2, ChronoUnit.HOURS)
        );
        var nearby = notificationService.findNearbyVerifiedRecipients(listing);
        assertThat(nearby)
                .extracting(User::getEmail)
                .contains(DemoDataSeeder.DEMO_RECIPIENT_EMAIL)
                .doesNotContain(DemoDataSeeder.DEMO_PENDING_RECIPIENT_EMAIL);
    }
}
