package com.ecobite.entity;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(
        name = "claims",
        indexes = {
                @Index(name = "idx_claims_listing_id", columnList = "listing_id"),
                @Index(name = "idx_claims_recipient_id", columnList = "recipient_id"),
                @Index(name = "idx_claims_status", columnList = "status")
        }
)
public class FoodClaim {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "claim_id")
    private Long claimId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "listing_id", nullable = false)
    private FoodListing listing;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_id", nullable = false)
    private User recipient;

    @Column(name = "claimed_at", nullable = false, updatable = false)
    private Instant claimedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private ClaimStatus status;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public FoodClaim() {
    }

    public FoodClaim(FoodListing listing, User recipient) {
        this.listing = listing;
        this.recipient = recipient;
        Instant now = Instant.now();
        this.claimedAt = now;
        this.updatedAt = now;
        this.status = ClaimStatus.RESERVED;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.claimedAt == null) {
            this.claimedAt = now;
        }
        if (this.updatedAt == null) {
            this.updatedAt = now;
        }
        if (this.status == null) {
            this.status = ClaimStatus.RESERVED;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getClaimId() {
        return claimId;
    }

    public void setClaimId(Long claimId) {
        this.claimId = claimId;
    }

    public FoodListing getListing() {
        return listing;
    }

    public void setListing(FoodListing listing) {
        this.listing = listing;
    }

    public User getRecipient() {
        return recipient;
    }

    public void setRecipient(User recipient) {
        this.recipient = recipient;
    }

    public Instant getClaimedAt() {
        return claimedAt;
    }

    public void setClaimedAt(Instant claimedAt) {
        this.claimedAt = claimedAt;
    }

    public ClaimStatus getStatus() {
        return status;
    }

    public void setStatus(ClaimStatus status) {
        this.status = status;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
