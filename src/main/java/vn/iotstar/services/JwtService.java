package vn.iotstar.services;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.util.Date;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import vn.iotstar.exceptions.JwtAuthenticationException;

@Service
public class JwtService {

    @Value("${security.jwt.secret-key}")
    private String secretKey;

    @Value("${security.jwt.access-expiration}")
    private long accessExpiration;

    public String generateToken(UserDetails userDetails) {
        Date now = new Date();
        JWTClaimsSet claimsSet = new JWTClaimsSet.Builder()
                .subject(userDetails.getUsername())
                .issuer("iotstar-jwt-nimbus")
                .jwtID(UUID.randomUUID().toString())
                .issueTime(now)
                .expirationTime(new Date(now.getTime() + accessExpiration))
                .build();

        SignedJWT signedJWT = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.HS256)
                        .type(JOSEObjectType.JWT)
                        .build(),
                claimsSet);
        try {
            signedJWT.sign(new MACSigner(getSecretKeyBytes()));
            return signedJWT.serialize();
        } catch (JOSEException exception) {
            throw new JwtAuthenticationException("Không thể ký JWT.", exception);
        }
    }

    public String extractUsername(String token) {
        return parseAndVerifyClaims(token).getSubject();
    }

    public boolean isTokenValid(String token, UserDetails userDetails) {
        JWTClaimsSet claimsSet = parseAndVerifyClaims(token);
        return userDetails.getUsername().equals(claimsSet.getSubject());
    }

    public long getExpirationTime() {
        return accessExpiration;
    }

    private byte[] getSecretKeyBytes() {
        byte[] keyBytes = secretKey.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT secret key phải có độ dài tối thiểu 32 byte.");
        }
        return keyBytes;
    }

    private JWTClaimsSet parseAndVerifyClaims(String token) {
        try {
            SignedJWT signedJWT = SignedJWT.parse(token);
            if (!JWSAlgorithm.HS256.equals(signedJWT.getHeader().getAlgorithm())) {
                throw new JwtAuthenticationException("Thuật toán JWT không hợp lệ.");
            }
            if (!signedJWT.verify(new MACVerifier(getSecretKeyBytes()))) {
                throw new JwtAuthenticationException("Chữ ký JWT không hợp lệ.");
            }

            JWTClaimsSet claimsSet = signedJWT.getJWTClaimsSet();
            Date expirationTime = claimsSet.getExpirationTime();
            if (expirationTime == null || !expirationTime.after(new Date())) {
                throw new JwtAuthenticationException("JWT đã hết hạn.");
            }
            return claimsSet;
        } catch (ParseException | JOSEException exception) {
            throw new JwtAuthenticationException("JWT không đúng định dạng.", exception);
        }
    }
}
