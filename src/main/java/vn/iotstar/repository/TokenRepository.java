package vn.iotstar.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.iotstar.entity.Token;

public interface TokenRepository extends JpaRepository<Token, Long> {

    Optional<Token> findByToken(String token);

    @Query("SELECT t FROM Token t WHERE t.user.id = :userId AND t.revoked = false AND t.expired = false")
    List<Token> findAllValidTokensByUser(@Param("userId") Long userId);

    @Query("SELECT t FROM Token t WHERE t.user.id = :userId AND t.tokenType = :tokenType AND t.revoked = false AND t.expired = false")
    List<Token> findAllValidTokensByUserAndType(
            @Param("userId") Long userId,
            @Param("tokenType") String tokenType);

    List<Token> findByUserIdOrderByIdDesc(Long userId);
}
