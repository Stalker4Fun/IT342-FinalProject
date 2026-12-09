package com.ecobite.service;

import com.ecobite.entity.FoodListing;
import com.ecobite.entity.Role;
import com.ecobite.entity.User;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Seeds idempotent working test accounts for Donor and Recipient roles (plus sample
 * active food listings on an empty database) so evaluators and developers can test
 * every role workflow immediately without manual setup.
 */
@Service
@Order(2)
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    public static final String DEMO_DONOR_EMAIL = "donor@cebuharvest.com";
    public static final String DEMO_RECIPIENT_EMAIL = "charity@hopemission.org";
    public static final String DEMO_PENDING_RECIPIENT_EMAIL = "pending@newlifeshelter.org";
    public static final String DEMO_TEST_PASSWORD = "Password123";

    private final UserRepository userRepository;
    private final FoodListingRepository foodListingRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${ecobite.seed.demo-data:false}")
    private boolean seedDemoData;

    @Value("${ecobite.seed.demo-password:Password123}")
    private String demoPassword;

    public DemoDataSeeder(UserRepository userRepository,
                          FoodListingRepository foodListingRepository,
                          PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.foodListingRepository = foodListingRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedDemoData) {
            return;
        }
        String effectivePassword = (demoPassword != null && !demoPassword.isBlank())
                ? demoPassword.trim()
                : DEMO_TEST_PASSWORD;

        User donor = userRepository.findByEmailIgnoreCase(DEMO_DONOR_EMAIL).orElseGet(() -> {
            User created = new User(
                    "Cebu Harvest Bakery",
                    DEMO_DONOR_EMAIL,
                    passwordEncoder.encode(effectivePassword),
                    Role.DONOR,
                    "+639171234567",
                    "123 Mango Ave, Cebu City",
                    10.3157f,
                    123.8854f,
                    true
            );
            log.info("Seeded demo Donor account: {}", DEMO_DONOR_EMAIL);
            return userRepository.save(created);
        });

        if (!userRepository.existsByEmailIgnoreCase(DEMO_RECIPIENT_EMAIL)) {
            User recipient = new User(
                    "Hope Mission Food Bank",
                    DEMO_RECIPIENT_EMAIL,
                    passwordEncoder.encode(effectivePassword),
                    Role.RECIPIENT,
                    "+639189876543",
                    "456 Osmena Blvd, Cebu City",
                    10.3095f,
                    123.8931f,
                    true
            );
            userRepository.save(recipient);
            log.info("Seeded demo verified Recipient account: {}", DEMO_RECIPIENT_EMAIL);
        }

        if (!userRepository.existsByEmailIgnoreCase(DEMO_PENDING_RECIPIENT_EMAIL)) {
            User pendingRecipient = new User(
                    "New Life Community Shelter",
                    DEMO_PENDING_RECIPIENT_EMAIL,
                    passwordEncoder.encode(effectivePassword),
                    Role.RECIPIENT,
                    "+639195550123",
                    "789 Colon St, Cebu City",
                    10.2966f,
                    123.9012f,
                    false
            );
            userRepository.save(pendingRecipient);
            log.info("Seeded demo pending Recipient account: {}", DEMO_PENDING_RECIPIENT_EMAIL);
        }

        if (foodListingRepository.count() == 0) {
            Instant now = Instant.now();
            foodListingRepository.save(new FoodListing(
                    donor,
                    "Freshly Baked Pandesal & Wheat Loaves",
                    "Assorted morning-baked pandesal packs and whole wheat loaves sealed in food-grade bags. Best picked up before evening close.",
                    25,
                    now.plus(6, ChronoUnit.HOURS)
            ));
            foodListingRepository.save(new FoodListing(
                    donor,
                    "Surplus Chicken Rice Meal Boxes",
                    "Individually packed warm chicken teriyaki rice meals from today's catering excess. Stored in insulated thermal containers.",
                    18,
                    now.plus(4, ChronoUnit.HOURS)
            ));
            foodListingRepository.save(new FoodListing(
                    donor,
                    "Mixed Seasonal Fruits & Pastries Box",
                    "Clean surplus bananas, apples, and banana bread slices ready for immediate shelter distribution.",
                    15,
                    now.plus(12, ChronoUnit.HOURS)
            ));
            log.info("Seeded initial demo surplus food listings.");
        }
    }
}
