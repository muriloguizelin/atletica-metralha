package br.com.metralha.repository;

import br.com.metralha.domain.entity.SportEnrollment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SportEnrollmentRepository extends JpaRepository<SportEnrollment, Long> {

    @EntityGraph(attributePaths = {"sport", "user"})
    List<SportEnrollment> findBySportIdOrderByCreatedAtDesc(Long sportId);

    @EntityGraph(attributePaths = {"sport", "user"})
    List<SportEnrollment> findByUserIdOrderByCreatedAtDesc(Long userId);

    @EntityGraph(attributePaths = {"sport", "user"})
    Optional<SportEnrollment> findBySportIdAndUserId(Long sportId, Long userId);

    long countBySportId(Long sportId);

    boolean existsByUserIdAndPhotoIdUrlContainingOrUserIdAndEnrollmentProofUrlContaining(
            Long userId1, String photoFile, Long userId2, String proofFile
    );
}
