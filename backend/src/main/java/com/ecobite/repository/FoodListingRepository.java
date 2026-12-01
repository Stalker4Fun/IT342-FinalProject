package com.ecobite.repository;

import com.ecobite.entity.FoodListing;
import com.ecobite.entity.ListingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface FoodListingRepository extends JpaRepository<FoodListing, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor WHERE l.listingId = :listingId")
    Optional<FoodListing> findByIdForUpdate(@Param("listingId") Long listingId);

    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor WHERE l.listingId = :listingId")
    Optional<FoodListing> findByIdWithDonor(@Param("listingId") Long listingId);

    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor WHERE l.donor.userId = :donorId ORDER BY l.createdAt DESC")
    List<FoodListing> findByDonorUserIdOrderByCreatedAtDesc(@Param("donorId") Long donorId);

    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor WHERE l.donor.userId = :donorId AND l.status = :status ORDER BY l.createdAt DESC")
    List<FoodListing> findByDonorUserIdAndStatusOrderByCreatedAtDesc(
            @Param("donorId") Long donorId,
            @Param("status") ListingStatus status
    );

    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor WHERE l.status = :status AND l.pickupDeadline > :now ORDER BY l.pickupDeadline ASC")
    List<FoodListing> findActiveByStatusOrderByPickupDeadlineAsc(
            @Param("status") ListingStatus status,
            @Param("now") Instant now
    );

    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor ORDER BY l.createdAt DESC")
    List<FoodListing> findAllWithDonorOrderByCreatedAtDesc();

    @Query("SELECT l FROM FoodListing l JOIN FETCH l.donor WHERE l.status = :status ORDER BY l.createdAt DESC")
    List<FoodListing> findByStatusWithDonorOrderByCreatedAtDesc(@Param("status") ListingStatus status);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE FoodListing l SET l.status = :expiredStatus, l.updatedAt = :now WHERE l.status = :availableStatus AND l.pickupDeadline <= :now")
    int expireOverdueListings(
            @Param("availableStatus") ListingStatus availableStatus,
            @Param("expiredStatus") ListingStatus expiredStatus,
            @Param("now") Instant now
    );

    long countByDonorUserId(Long donorId);

    long countByDonorUserIdAndStatus(Long donorId, ListingStatus status);

    long countByStatus(ListingStatus status);

    long countByStatusAndPickupDeadlineAfter(ListingStatus status, Instant now);

    @Query("SELECT COALESCE(SUM(l.quantity), 0) FROM FoodListing l WHERE l.donor.userId = :donorId AND l.status = :status")
    long sumQuantityByDonorUserIdAndStatus(@Param("donorId") Long donorId, @Param("status") ListingStatus status);

    @Query("SELECT COALESCE(SUM(l.quantity), 0) FROM FoodListing l WHERE l.status = :status")
    long sumQuantityByStatus(@Param("status") ListingStatus status);
}
