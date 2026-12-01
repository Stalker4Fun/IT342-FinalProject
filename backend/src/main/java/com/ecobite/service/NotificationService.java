package com.ecobite.service;

import com.ecobite.entity.FoodListing;
import com.ecobite.entity.Role;
import com.ecobite.entity.User;
import com.ecobite.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.List;

/**
 * SRS Section 5.4 NotificationService seam for FR-004.1 (5km nearby recipient SMS alerts)
 * and FR-004.2 (donor claim SMS confirmation). Performs genuine Haversine 5km recipient
 * matching against PostgreSQL; actual Twilio HTTP dispatch remains disabled until live
 * Twilio API credentials are configured in Increment 4 (no simulated/fake delivery).
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final UserRepository userRepository;
    private final boolean twilioEnabled;
    private final String twilioAccountSid;
    private final String twilioFromNumber;
    private final double alertRadiusKm;

    public NotificationService(UserRepository userRepository,
                               @Value("${ecobite.twilio.enabled:false}") boolean twilioEnabled,
                               @Value("${ecobite.twilio.account-sid:}") String twilioAccountSid,
                               @Value("${ecobite.twilio.from-number:}") String twilioFromNumber,
                               @Value("${ecobite.twilio.alert-radius-km:5.0}") double alertRadiusKm) {
        this.userRepository = userRepository;
        this.twilioEnabled = twilioEnabled;
        this.twilioAccountSid = twilioAccountSid;
        this.twilioFromNumber = twilioFromNumber;
        this.alertRadiusKm = alertRadiusKm;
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
     * Never fakes SMS delivery when Twilio is disabled or unconfigured.
     */
    public void onListingCreated(FoodListing listing) {
        List<User> nearbyRecipients = findNearbyVerifiedRecipients(listing);
        if (!twilioEnabled || !StringUtils.hasText(twilioAccountSid) || !StringUtils.hasText(twilioFromNumber)) {
            log.info(
                    "FR-004.1 SMS hook: matched {} verified recipient(s) within {} km for listing #{}; Twilio SMS dispatch is disabled (deferred to External API integration).",
                    nearbyRecipients.size(),
                    alertRadiusKm,
                    listing.getListingId()
            );
            return;
        }
        log.info(
                "FR-004.1 SMS hook: Twilio configuration detected for {} nearby recipient(s) on listing #{}; external Twilio SDK dispatch pending Increment 4.",
                nearbyRecipients.size(),
                listing.getListingId()
        );
    }
}
