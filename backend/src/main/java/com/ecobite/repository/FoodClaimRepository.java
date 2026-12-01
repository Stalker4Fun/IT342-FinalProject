package com.ecobite.repository;

import com.ecobite.entity.ClaimStatus;
import com.ecobite.entity.FoodClaim;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface FoodClaimRepository extends JpaRepository<FoodClaim, Long> {

    @Query("SELECT c FROM FoodClaim c JOIN FETCH c.listing l JOIN FETCH l.donor JOIN FETCH c.recipient WHERE c.claimId = :claimId")
    Optional<FoodClaim> findByIdWithDetails(@Param("claimId") Long claimId);

    @Query("SELECT c FROM FoodClaim c JOIN FETCH c.listing l JOIN FETCH l.donor JOIN FETCH c.recipient WHERE c.recipient.userId = :recipientId ORDER BY c.claimedAt DESC")
    List<FoodClaim> findByRecipientUserIdOrderByClaimedAtDesc(@Param("recipientId") Long recipientId);

    @Query("SELECT c FROM FoodClaim c JOIN FETCH c.listing l JOIN FETCH l.donor JOIN FETCH c.recipient WHERE c.recipient.userId = :recipientId AND c.status = :status ORDER BY c.claimedAt DESC")
    List<FoodClaim> findByRecipientUserIdAndStatusOrderByClaimedAtDesc(
            @Param("recipientId") Long recipientId,
            @Param("status") ClaimStatus status
    );

    @Query("SELECT c FROM FoodClaim c JOIN FETCH c.recipient WHERE c.listing.listingId = :listingId AND c.status = :status ORDER BY c.claimedAt DESC")
    Optional<FoodClaim> findFirstByListingListingIdAndStatusOrderByClaimedAtDesc(
            @Param("listingId") Long listingId,
            @Param("status") ClaimStatus status
    );

    @Query("SELECT c FROM FoodClaim c JOIN FETCH c.recipient WHERE c.listing.listingId IN :listingIds AND c.status IN :statuses ORDER BY c.claimedAt DESC")
    List<FoodClaim> findByListingIdsAndStatuses(
            @Param("listingIds") Collection<Long> listingIds,
            @Param("statuses") Collection<ClaimStatus> statuses
    );

    boolean existsByListingListingId(Long listingId);

    boolean existsByListingListingIdAndStatus(Long listingId, ClaimStatus status);

    long countByRecipientUserIdAndStatus(Long recipientId, ClaimStatus status);

    @Query("SELECT COALESCE(SUM(c.listing.quantity), 0) FROM FoodClaim c WHERE c.recipient.userId = :recipientId AND c.status = :status")
    long sumClaimedQuantityByRecipientUserIdAndStatus(
            @Param("recipientId") Long recipientId,
            @Param("status") ClaimStatus status
    );
}
