package com.ecobite;

import com.ecobite.entity.FoodClaim;
import com.ecobite.entity.FoodListing;
import com.ecobite.entity.User;
import com.ecobite.repository.FoodClaimRepository;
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
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Project Hardening integration & resilience test suite covering core workflows,
 * validation, authentication, RBAC, IDOR/ownership protection, pagination,
 * DTO safety, and graceful external integration failure handling.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(HardeningCoreFeaturesIntegrationTest.ExternalFailureTestConfig.class)
class HardeningCoreFeaturesIntegrationTest {

    @TestConfiguration
    static class ExternalFailureTestConfig {

        @Bean
        @Primary
        ToggleableMailSenderStub toggleableMailSenderStub() {
            return new ToggleableMailSenderStub();
        }

        @Bean
        @Primary
        ToggleableNotificationServiceStub toggleableNotificationServiceStub(UserRepository userRepository) {
            return new ToggleableNotificationServiceStub(userRepository);
        }
    }

    static class ToggleableMailSenderStub extends JavaMailSenderImpl {
        private final AtomicBoolean shouldFail = new AtomicBoolean(false);
        private final AtomicInteger sendAttempts = new AtomicInteger(0);

        void setShouldFail(boolean fail) {
            shouldFail.set(fail);
        }

        void reset() {
            shouldFail.set(false);
            sendAttempts.set(0);
        }

        int getSendAttempts() {
            return sendAttempts.get();
        }

        @Override
        public void send(SimpleMailMessage simpleMessage) throws MailException {
            sendAttempts.incrementAndGet();
            if (shouldFail.get()) {
                throw new MailSendException("Simulated SMTP connection timed out");
            }
        }
    }

    static class ToggleableNotificationServiceStub extends NotificationService {
        private final AtomicBoolean shouldFail = new AtomicBoolean(false);
        private final AtomicInteger failureCount = new AtomicInteger(0);

        ToggleableNotificationServiceStub(UserRepository userRepository) {
            super(userRepository, false, "http://127.0.0.1:1", "", "", "", 5.0, 500, 500);
        }

        void setShouldFail(boolean fail) {
            shouldFail.set(fail);
        }

        void reset() {
            shouldFail.set(false);
            failureCount.set(0);
        }

        int getFailureCount() {
            return failureCount.get();
        }

        @Override
        public void onListingCreated(FoodListing listing) {
            if (shouldFail.get()) {
                failureCount.incrementAndGet();
                throw new RuntimeException("Simulated Twilio API timeout on listing created");
            }
            super.onListingCreated(listing);
        }

        @Override
        public void onListingClaimed(FoodClaim claim) {
            if (shouldFail.get()) {
                failureCount.incrementAndGet();
                throw new RuntimeException("Simulated Twilio API timeout on listing claimed");
            }
            super.onListingClaimed(claim);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FoodListingRepository foodListingRepository;

    @Autowired
    private FoodClaimRepository foodClaimRepository;

    @Autowired
    private ToggleableMailSenderStub mailSenderStub;

    @Autowired
    private ToggleableNotificationServiceStub notificationServiceStub;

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
                                "contactNumber", "09172223344",
                                "address", "Cebu Business Park, Cebu City",
                                "latitude", 10.3181,
                                "longitude", 123.9058
                        ))))
                .andExpect(status().isCreated());
        return loginAndGetToken(email, "Password123");
    }

    private Long createListing(String donorToken, String title, int quantity, Instant deadline) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", title,
                                "description", "Freshly sealed surplus meal boxes ready for charity pickup.",
                                "quantity", quantity,
                                "pickupDeadline", deadline.toString()
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("listingId").asLong();
    }

    // 1. Valid core request (create listing + claim listing) & DTO non-leakage check
    @Test
    void validCoreCreateAndClaimWorkflowReturnsDtosWithoutSensitiveFields() throws Exception {
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        MvcResult createResult = mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Hardening Valid Surplus Bread",
                                "description", "Cleanly packaged artisan bread loaves ready for rescue.",
                                "quantity", 20,
                                "pickupDeadline", Instant.now().plus(4, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("AVAILABLE"))
                .andExpect(jsonPath("$.quantity").value(20))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn();

        Long listingId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("listingId").asLong();
        assertThat(createResult.getResponse().getContentAsString()).doesNotContain("passwordHash");

        MvcResult claimResult = mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.listingId").value(listingId))
                .andExpect(jsonPath("$.claimStatus").value("RESERVED"))
                .andExpect(jsonPath("$.listingStatus").value("RESERVED"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn();

        assertThat(claimResult.getResponse().getContentAsString()).doesNotContain("passwordHash");

        // Confirm /api/auth/me never leaks passwordHash
        MvcResult meResult = mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(DemoDataSeeder.DEMO_DONOR_EMAIL))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn();
        assertThat(meResult.getResponse().getContentAsString()).doesNotContain("passwordHash");
    }

    // 2. Invalid requests return 400 Bad Request with consistent ErrorResponse and no stack trace
    @Test
    void invalidPayloadsAndMalformedParametersReturnConsistent400ErrorResponse() throws Exception {
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        // Negative quantity, short title, and past pickup deadline -> 400 with fieldErrors
        MvcResult badListing = mockMvc.perform(post("/api/listings")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "A",
                                "description", "Bad",
                                "quantity", -5,
                                "pickupDeadline", Instant.now().minus(2, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Validation Failed"))
                .andExpect(jsonPath("$.fieldErrors.title").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.description").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.quantity").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.pickupDeadline").isNotEmpty())
                .andReturn();
        assertThat(badListing.getResponse().getContentAsString()).doesNotContain("java.lang", "Exception", "trace");

        // Invalid email format on login -> 400
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "not-a-valid-email",
                                "password", "Password123"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.email").isNotEmpty());

        // Malformed path ID -> 400 (not 500)
        MvcResult badPathId = mockMvc.perform(get("/api/listings/not-a-number")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andReturn();
        assertThat(badPathId.getResponse().getContentAsString()).doesNotContain("NumberFormatException");
    }

    // 3. Unauthenticated requests to core protected endpoints return 401 Unauthorized
    @Test
    void unauthenticatedRequestsToProtectedEndpointsReturn401() throws Exception {
        mockMvc.perform(get("/api/listings/available"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"));

        mockMvc.perform(post("/api/listings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unauth Listing",
                                "description", "Should be rejected with 401.",
                                "quantity", 5,
                                "pickupDeadline", Instant.now().plus(2, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(post("/api/claims/1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/claims/my"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/admin/listings"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    // 4. Cross-user / IDOR protection on listings, claims, and user profiles (403 Forbidden)
    @Test
    void crossUserIdorAttemptsOnListingsClaimsAndProfilesReturn403() throws Exception {
        String adminToken = loginAndGetToken("admin@ecobite.org", "Admin123!");
        String donorAToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String donorBToken = registerAndLogin("Other Donor", "idor_donor_" + System.nanoTime() + "@test.com", "DONOR");

        String recipientAToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipientBEmail = "idor_charity_" + System.nanoTime() + "@test.org";
        String recipientBToken = registerAndLogin("Other Charity", recipientBEmail, "RECIPIENT");
        Long recipientBId = userRepository.findByEmailIgnoreCase(recipientBEmail).orElseThrow().getUserId();
        mockMvc.perform(patch("/api/admin/recipients/" + recipientBId + "/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Donor A creates a listing; Donor B tries GET, PUT, PATCH cancel, PATCH complete, DELETE -> all 403
        Long listingId = createListing(donorAToken, "IDOR Protected Meal Packs", 15, Instant.now().plus(3, ChronoUnit.HOURS));

        mockMvc.perform(get("/api/listings/" + listingId)
                        .header("Authorization", "Bearer " + donorBToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(put("/api/listings/" + listingId)
                        .header("Authorization", "Bearer " + donorBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Tampered Title",
                                "description", "Tampered description by another donor.",
                                "quantity", 50,
                                "pickupDeadline", Instant.now().plus(4, ChronoUnit.HOURS).toString()
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/listings/" + listingId + "/cancel")
                        .header("Authorization", "Bearer " + donorBToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/listings/" + listingId + "/complete")
                        .header("Authorization", "Bearer " + donorBToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/listings/" + listingId)
                        .header("Authorization", "Bearer " + donorBToken))
                .andExpect(status().isForbidden());

        // Recipient A claims listing; Recipient B attempts to cancel Recipient A's claim -> 403
        MvcResult claimRes = mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + recipientAToken))
                .andExpect(status().isCreated())
                .andReturn();
        Long claimId = objectMapper.readTree(claimRes.getResponse().getContentAsString()).get("claimId").asLong();

        mockMvc.perform(patch("/api/claims/" + claimId + "/cancel")
                        .header("Authorization", "Bearer " + recipientBToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Verify claim was NOT canceled
        assertThat(foodClaimRepository.findById(claimId).orElseThrow().getStatus().name()).isEqualTo("RESERVED");

        // Cross-user profile access -> 403
        Long donorAId = userRepository.findByEmailIgnoreCase(DemoDataSeeder.DEMO_DONOR_EMAIL).orElseThrow().getUserId();
        mockMvc.perform(get("/api/users/" + donorAId)
                        .header("Authorization", "Bearer " + donorBToken))
                .andExpect(status().isForbidden());
    }

    // 5. External Integration Failure #1: SMTP timeout/failure during forgot-password handled gracefully
    @Test
    void smtpFailureDuringForgotPasswordIsHandledGracefullyWithout500() throws Exception {
        mailSenderStub.reset();
        mailSenderStub.setShouldFail(true);
        try {
            mockMvc.perform(post("/api/auth/forgot-password")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "email", DemoDataSeeder.DEMO_DONOR_EMAIL
                            ))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.message").isNotEmpty());

            assertThat(mailSenderStub.getSendAttempts()).isEqualTo(1);
        } finally {
            mailSenderStub.reset();
        }
    }

    // 6. External Integration Failure #2: Twilio / NotificationService failure handled gracefully
    @Test
    void notificationServiceFailureDoesNotBreakListingCreationOrClaiming() throws Exception {
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        notificationServiceStub.reset();
        notificationServiceStub.setShouldFail(true);
        try {
            Long listingId = createListing(donorToken, "Resilience Test Meals", 12, Instant.now().plus(3, ChronoUnit.HOURS));
            assertThat(foodListingRepository.findById(listingId)).isPresent();

            mockMvc.perform(post("/api/claims/" + listingId)
                            .header("Authorization", "Bearer " + recipientToken))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.claimStatus").value("RESERVED"));

            assertThat(notificationServiceStub.getFailureCount()).isEqualTo(2);
        } finally {
            notificationServiceStub.reset();
        }

        // Also test NotificationService directly with Twilio enabled against an unreachable port & short timeout
        NotificationService unreachableTwilio = new NotificationService(
                userRepository,
                true,
                "http://127.0.0.1:1",
                "AC_TEST_SID",
                "TEST_AUTH_TOKEN",
                "+15005550006",
                5.0,
                500,
                500
        );
        User donor = userRepository.findByEmailIgnoreCase(DemoDataSeeder.DEMO_DONOR_EMAIL).orElseThrow();
        FoodListing listing = new FoodListing(
                donor,
                "Direct Timeout Fallback Check",
                "Verifies Twilio HTTP client fails gracefully on connection error.",
                5,
                Instant.now().plus(2, ChronoUnit.HOURS)
        );
        assertThatCode(() -> unreachableTwilio.onListingCreated(listing)).doesNotThrowAnyException();
    }

    // 7. Double-claim prevention returns 409 Conflict
    @Test
    void duplicateClaimOnReservedListingReturns409Conflict() throws Exception {
        String adminToken = loginAndGetToken("admin@ecobite.org", "Admin123!");
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipient1Token = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        String recipient2Email = "double_claim_" + System.nanoTime() + "@test.org";
        String recipient2Token = registerAndLogin("Competing Charity", recipient2Email, "RECIPIENT");
        Long recipient2Id = userRepository.findByEmailIgnoreCase(recipient2Email).orElseThrow().getUserId();
        mockMvc.perform(patch("/api/admin/recipients/" + recipient2Id + "/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        Long listingId = createListing(donorToken, "Single-Winner Rice Bowls", 10, Instant.now().plus(3, ChronoUnit.HOURS));

        // First claim wins (201)
        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + recipient1Token))
                .andExpect(status().isCreated());

        // Second claim blocked (409 Conflict)
        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + recipient2Token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"));
    }

    // 8. Unverified recipient blocked (403) until Admin approves
    @Test
    void unverifiedRecipientIsBlockedUntilAdminApproves() throws Exception {
        String adminToken = loginAndGetToken("admin@ecobite.org", "Admin123!");
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        String freshRecipientEmail = "gate_charity_" + System.nanoTime() + "@test.org";
        String freshRecipientToken = registerAndLogin("Pending Gate Charity", freshRecipientEmail, "RECIPIENT");
        Long freshRecipientId = userRepository.findByEmailIgnoreCase(freshRecipientEmail).orElseThrow().getUserId();

        Long listingId = createListing(donorToken, "Verification Gate Meals", 8, Instant.now().plus(3, ChronoUnit.HOURS));

        // Blocked before approval -> 403
        mockMvc.perform(get("/api/listings/available")
                        .header("Authorization", "Bearer " + freshRecipientToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + freshRecipientToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Admin approves recipient
        mockMvc.perform(patch("/api/admin/recipients/" + freshRecipientId + "/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isVerified").value(true));

        // Now allowed to browse & claim
        mockMvc.perform(get("/api/listings/available")
                        .header("Authorization", "Bearer " + freshRecipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());

        mockMvc.perform(post("/api/claims/" + listingId)
                        .header("Authorization", "Bearer " + freshRecipientToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimStatus").value("RESERVED"));
    }

    // 9. Role-based access control (RBAC) strictly enforces DONOR, RECIPIENT, ADMIN boundaries
    @Test
    void roleBasedAccessControlBlocksUnauthorizedRolesWith403() throws Exception {
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        // Donor blocked from admin & recipient endpoints
        mockMvc.perform(get("/api/admin/dashboard").header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/recipient/dashboard").header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/claims/my").header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isForbidden());

        // Recipient blocked from admin & donor endpoints
        mockMvc.perform(get("/api/admin/dashboard").header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/donor/dashboard").header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/listings/my").header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isForbidden());

        // Self-registration as ADMIN is rejected (400)
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rogue Admin",
                                "email", "rogue_admin_" + System.nanoTime() + "@test.com",
                                "password", "Password123",
                                "role", "ADMIN",
                                "contactNumber", "09171234567",
                                "address", "Cebu City"
                        ))))
                .andExpect(status().isBadRequest());
    }

    // 10. Pagination works on list endpoints and rejects invalid sort properties with 400
    @Test
    void paginatedListEndpointsRespectPageSizeAndRejectInvalidSortProperty() throws Exception {
        String adminToken = loginAndGetToken("admin@ecobite.org", "Admin123!");
        String donorToken = loginAndGetToken(DemoDataSeeder.DEMO_DONOR_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);
        String recipientToken = loginAndGetToken(DemoDataSeeder.DEMO_RECIPIENT_EMAIL, DemoDataSeeder.DEMO_TEST_PASSWORD);

        // Ensure at least 3 listings exist for pagination slicing
        createListing(donorToken, "Page Test Item 1", 5, Instant.now().plus(2, ChronoUnit.HOURS));
        createListing(donorToken, "Page Test Item 2", 6, Instant.now().plus(3, ChronoUnit.HOURS));
        createListing(donorToken, "Page Test Item 3", 7, Instant.now().plus(4, ChronoUnit.HOURS));

        mockMvc.perform(get("/api/listings/my?page=0&size=2")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.page.size").value(2))
                .andExpect(jsonPath("$.page.totalElements").isNumber());

        mockMvc.perform(get("/api/listings/available?page=0&size=2")
                        .header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.page.size").value(2));

        mockMvc.perform(get("/api/admin/listings?page=0&size=2")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2));

        mockMvc.perform(get("/api/admin/recipients?status=all&page=0&size=1")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));

        // Invalid sort property returns 400 instead of 500
        mockMvc.perform(get("/api/listings/my?sort=nonExistentColumn,desc")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }
}
