package com.ecobite.service;

import com.ecobite.entity.FoodClaim;
import com.ecobite.entity.FoodListing;
import com.ecobite.entity.Role;
import com.ecobite.entity.User;
import com.ecobite.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;

/**
 * SRS Section 5.4 NotificationService for FR-004.1 (5km nearby recipient SMS alerts)
 * and FR-004.2 (donor claim SMS confirmation).
 * Performs genuine Haversine 5km recipient matching against the database and dispatches
 * timeout-bounded HTTP requests to Twilio's Programmable SMS API when enabled and configured.
 * All external calls are isolated with explicit connect/read timeouts and graceful fallback
 * so external API outages never disrupt core listing or claiming operations.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final UserRepository userRepository;
    private final boolean twilioEnabled;
    private final String twilioAccountSid;
    private final String twilioAuthToken;
    private final String twilioFromNumber;
    private final double alertRadiusKm;
    private final RestClient restClient;

    public NotificationService(UserRepository userRepository,
                               @Value("${ecobite.twilio.enabled:false}") boolean twilioEnabled,
                               @Value("${ecobite.twilio.api-base-url:https://api.twilio.com}") String twilioApiBaseUrl,
                               @Value("${ecobite.twilio.account-sid:}") String twilioAccountSid,
                               @Value("${ecobite.twilio.auth-token:}") String twilioAuthToken,
                               @Value("${ecobite.twilio.from-number:}") String twilioFromNumber,
                               @Value("${ecobite.twilio.alert-radius-km:5.0}") double alertRadiusKm,
                               @Value("${ecobite.twilio.connect-timeout-ms:5000}") int connectTimeoutMs,
                               @Value("${ecobite.twilio.read-timeout-ms:5000}") int readTimeoutMs) {
        this.userRepository = userRepository;
        this.twilioEnabled = twilioEnabled;
        this.twilioAccountSid = twilioAccountSid;
        this.twilioAuthToken = twilioAuthToken;
        this.twilioFromNumber = twilioFromNumber;
        this.alertRadiusKm = alertRadiusKm;

        int safeConnectMs = Math.max(500, connectTimeoutMs);
        int safeReadMs = Math.max(500, readTimeoutMs);
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(safeConnectMs));
        requestFactory.setReadTimeout(Duration.ofMillis(safeReadMs));

        this.restClient = RestClient.builder()
                .baseUrl(twilioApiBaseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    /**
     * Finds all Admin-verified Recipients whose saved coordinates fall within the configured
     * radius (default 5.0 km) of the listing's Donor.
     */
    public List<User> findNearbyVerifiedRecipients(FoodListing listing) {
        User donor = listing.getDonor();
        if (donor == null || donor.getLatitude() == null || donor.getLongitude() == null) {
            return List.of();
        }
        return userRepository.findByRoleAndIsVerified(Role.RECIPIENT, true).stream()
                .filter(recipient -> {
                    Double distance = FoodListingService.calculateDistanceKm(donor, recipient);
                    return distance != null && distance <= alertRadiusKm;
                })
                .toList();
    }

    /**
     * Hook called after a new listing is persisted (FR-004.1).
     * Never fakes SMS delivery when Twilio is disabled or unconfigured, and never throws
     * if Twilio is unreachable or times out.
     */
    public void onListingCreated(FoodListing listing) {
        try {
            List<User> nearbyRecipients = findNearbyVerifiedRecipients(listing);
            if (!isTwilioConfigured()) {
                log.info(
                        "FR-004.1 SMS hook: matched {} verified recipient(s) within {} km for listing #{}; Twilio SMS dispatch is disabled or unconfigured.",
                        nearbyRecipients.size(),
                        alertRadiusKm,
                        listing.getListingId()
                );
                return;
            }

            String messageBody = String.format(
                    "EcoBite Alert: %s posted \"%s\" (%d servings). Log in to claim before pickup deadline.",
                    listing.getDonor().getName(),
                    listing.getTitle(),
                    listing.getQuantity()
            );

            int sentCount = 0;
            for (User recipient : nearbyRecipients) {
                if (sendSms(recipient.getContactNumber(), messageBody)) {
                    sentCount++;
                }
            }
            log.info(
                    "FR-004.1 SMS dispatch finished for listing #{}: sent {}/{} alert(s).",
                    listing.getListingId(),
                    sentCount,
                    nearbyRecipients.size()
            );
        } catch (RuntimeException ex) {
            log.error(
                    "Graceful fallback: FR-004.1 notification error for listing #{}: {}",
                    listing != null ? listing.getListingId() : null,
                    ex.getMessage(),
                    ex
            );
        }
    }

    /**
     * Hook called after a verified Recipient claims a listing (FR-004.2).
     * Sends a confirmation SMS to the Donor when Twilio is enabled; fails gracefully on errors.
     */
    public void onListingClaimed(FoodClaim claim) {
        try {
            if (claim == null || claim.getListing() == null || claim.getListing().getDonor() == null) {
                return;
            }
            if (!isTwilioConfigured()) {
                log.info(
                        "FR-004.2 SMS hook: claim #{} created for listing #{}; Twilio SMS dispatch is disabled or unconfigured.",
                        claim.getClaimId(),
                        claim.getListing().getListingId()
                );
                return;
            }

            User donor = claim.getListing().getDonor();
            User recipient = claim.getRecipient();
            String messageBody = String.format(
                    "EcoBite Update: %s reserved \"%s\". Contact %s to coordinate pickup.",
                    recipient != null ? recipient.getName() : "A verified charity",
                    claim.getListing().getTitle(),
                    recipient != null ? recipient.getContactNumber() : "the charity"
            );
            sendSms(donor.getContactNumber(), messageBody);
        } catch (RuntimeException ex) {
            log.error(
                    "Graceful fallback: FR-004.2 notification error for claim #{}: {}",
                    claim != null ? claim.getClaimId() : null,
                    ex.getMessage(),
                    ex
            );
        }
    }

    protected boolean sendSms(String toNumber, String body) {
        if (!StringUtils.hasText(toNumber) || !StringUtils.hasText(body)) {
            return false;
        }
        try {
            MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
            formData.add("To", toNumber);
            formData.add("From", twilioFromNumber);
            formData.add("Body", body);

            String basicAuth = Base64.getEncoder().encodeToString(
                    (twilioAccountSid + ":" + twilioAuthToken).getBytes(StandardCharsets.UTF_8)
            );

            restClient.post()
                    .uri("/2010-04-01/Accounts/{accountSid}/Messages.json", twilioAccountSid)
                    .header(HttpHeaders.AUTHORIZATION, "Basic " + basicAuth)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(formData)
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (RestClientException ex) {
            log.error("Twilio SMS API request failed (graceful fallback applied): {}", ex.getMessage(), ex);
            return false;
        } catch (RuntimeException ex) {
            log.error("Unexpected error during Twilio SMS dispatch (graceful fallback applied): {}", ex.getMessage(), ex);
            return false;
        }
    }

    private boolean isTwilioConfigured() {
        return twilioEnabled
                && StringUtils.hasText(twilioAccountSid)
                && StringUtils.hasText(twilioAuthToken)
                && StringUtils.hasText(twilioFromNumber);
    }
}
