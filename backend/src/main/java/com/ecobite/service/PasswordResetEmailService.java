package com.ecobite.service;

import com.ecobite.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

@Service
public class PasswordResetEmailService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetEmailService.class);

    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final String frontendBaseUrl;

    public PasswordResetEmailService(JavaMailSender mailSender,
                                     @Value("${ecobite.mail.from:no-reply@ecobite.local}") String fromAddress,
                                     @Value("${ecobite.frontend.base-url:http://localhost:5173}") String frontendBaseUrl) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.frontendBaseUrl = frontendBaseUrl;
    }

    /**
     * Dispatches a password reset email over SMTP (with explicit connect/read/write timeouts
     * configured via spring.mail.properties.mail.smtp.*). Catches external mail transport errors
     * and logs them cleanly so SMTP outages never crash the request or leak account existence.
     *
     * @return true if dispatched successfully, false on graceful fallback
     */
    public boolean sendPasswordResetEmail(User user, String rawToken, long expirationMinutes) {
        try {
            String resetUrl = UriComponentsBuilder.fromUriString(frontendBaseUrl)
                    .path("/reset-password")
                    .queryParam("token", rawToken)
                    .build()
                    .encode()
                    .toUriString();

            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(user.getEmail());
            message.setSubject("EcoBite password reset");
            message.setText("""
                    Hello %s,

                    We received a request to reset your EcoBite password. Use the link below to choose a new password:

                    %s

                    This link expires in %d minutes and can only be used once. If you did not request a password reset, you can safely ignore this email.
                    """.formatted(user.getName(), resetUrl, expirationMinutes));
            mailSender.send(message);
            log.info("Dispatched password reset email for user {}", user.getUserId());
            return true;
        } catch (MailException ex) {
            log.error("SMTP delivery failed for password reset (user {}): {}", user.getUserId(), ex.getMessage(), ex);
            return false;
        } catch (RuntimeException ex) {
            log.error("Unexpected error while sending password reset email for user {}: {}", user.getUserId(), ex.getMessage(), ex);
            return false;
        }
    }
}
