package vn.iotstar.services;

import com.nimbusds.jwt.JWTClaimsSet;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.iotstar.entity.Token;
import vn.iotstar.entity.User;
import vn.iotstar.exceptions.JwtAuthenticationException;
import vn.iotstar.models.LoginResponse;
import vn.iotstar.models.LoginUserModel;
import vn.iotstar.models.RegisterUserModel;
import vn.iotstar.models.TokenInfoResponse;
import vn.iotstar.repository.TokenRepository;
import vn.iotstar.repository.UserRepository;

@Service
public class AuthenticationService {

    private static final String ACCESS = "ACCESS";
    private static final String REFRESH = "REFRESH";

    private final UserRepository userRepository;
    private final TokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public AuthenticationService(
            UserRepository userRepository,
            TokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Transactional
    public LoginResponse signup(RegisterUserModel input) {
        if (userRepository.existsByEmail(input.getEmail())) {
            throw new IllegalArgumentException("Email đã được sử dụng.");
        }

        User user = new User();
        user.setFullName(input.getFullName());
        user.setEmail(input.getEmail());
        user.setImages(input.getImages());
        user.setPassword(passwordEncoder.encode(input.getPassword()));
        return createLoginResponse(userRepository.save(user));
    }

    @Transactional
    public LoginResponse authenticate(LoginUserModel input) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(input.getEmail(), input.getPassword()));
        User user = userRepository.findByEmail(input.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng."));
        return createLoginResponse(user);
    }

    @Transactional
    public LoginResponse refreshToken(String refreshTokenValue) {
        JWTClaimsSet claimsSet = jwtService.parseAndVerifyClaims(refreshTokenValue);
        if (!REFRESH.equals(jwtService.extractTokenType(refreshTokenValue))) {
            throw new JwtAuthenticationException("Sai loại token.");
        }

        Token oldRefreshToken = tokenRepository.findByToken(refreshTokenValue)
                .orElseThrow(() -> new JwtAuthenticationException("Token đã bị thu hồi hoặc hết hạn trong hệ thống."));
        LocalDateTime now = LocalDateTime.now();
        if (!REFRESH.equals(oldRefreshToken.getTokenType())
                || oldRefreshToken.isRevoked()
                || oldRefreshToken.isExpired()
                || oldRefreshToken.getExpiresAt() == null
                || !oldRefreshToken.getExpiresAt().isAfter(now)) {
            throw new JwtAuthenticationException("Token đã bị thu hồi hoặc hết hạn trong hệ thống.");
        }

        User user = oldRefreshToken.getUser();
        if (claimsSet.getSubject() == null || !claimsSet.getSubject().equals(user.getEmail())) {
            throw new JwtAuthenticationException("Refresh Token không thuộc người dùng hiện tại.");
        }

        oldRefreshToken.setRevoked(true);
        oldRefreshToken.setExpired(true);
        tokenRepository.save(oldRefreshToken);
        revokeActiveTokens(user.getId(), ACCESS);
        return createLoginResponse(user);
    }

    @Transactional
    public Map<String, String> logout(String accessToken, String refreshToken, String email) {
        jwtService.parseAndVerifyClaims(accessToken);
        if (!ACCESS.equals(jwtService.extractTokenType(accessToken))) {
            throw new JwtAuthenticationException("Sai loại Access Token.");
        }

        Token accessRecord = requireOwnedToken(accessToken, email);
        if (!ACCESS.equals(accessRecord.getTokenType())) {
            throw new JwtAuthenticationException("Sai loại Access Token.");
        }
        revoke(accessRecord);

        if (refreshToken != null && !refreshToken.isBlank()) {
            tokenRepository.findByToken(refreshToken)
                    .filter(token -> REFRESH.equals(token.getTokenType()))
                    .filter(token -> token.getUser().getEmail().equals(email))
                    .ifPresent(this::revoke);
        }

        return Map.of("message", "Đăng xuất và thu hồi token thành công.");
    }

    @Transactional
    public Map<String, String> revokeToken(String tokenValue, String email) {
        Token token = requireOwnedToken(tokenValue, email);
        revoke(token);
        return Map.of("message", "Token đã được thu hồi.");
    }

    @Transactional
    public Map<String, Object> revokeAll(String email) {
        User user = findUser(email);
        List<Token> tokens = tokenRepository.findAllValidTokensByUser(user.getId());
        tokens.forEach(this::revoke);
        tokenRepository.saveAll(tokens);
        return Map.of(
                "message", "Đã thu hồi toàn bộ token.",
                "revokedCount", tokens.size());
    }

    @Transactional(readOnly = true)
    public List<TokenInfoResponse> getTokens(String email) {
        User user = findUser(email);
        List<TokenInfoResponse> tokenInfo = new ArrayList<>();
        for (Token token : tokenRepository.findByUserIdOrderByIdDesc(user.getId())) {
            String value = token.getToken();
            String preview = value.length() > 30
                    ? value.substring(0, 18) + "..." + value.substring(value.length() - 12)
                    : value;
            tokenInfo.add(new TokenInfoResponse(
                    token.getId(),
                    preview,
                    value,
                    token.getTokenType(),
                    token.isRevoked(),
                    token.isExpired(),
                    token.getCreatedAt(),
                    token.getExpiresAt()));
        }
        return tokenInfo;
    }

    private LoginResponse createLoginResponse(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);
        tokenRepository.saveAll(List.of(
                createTokenRecord(user, accessToken, ACCESS, jwtService.getAccessExpirationTime()),
                createTokenRecord(user, refreshToken, REFRESH, jwtService.getRefreshExpirationTime())));
        return new LoginResponse(
                accessToken,
                refreshToken,
                "Bearer",
                jwtService.getAccessExpirationTime(),
                jwtService.getRefreshExpirationTime());
    }

    private Token createTokenRecord(User user, String value, String tokenType, long expirationMs) {
        Token token = new Token();
        token.setToken(value);
        token.setTokenType(tokenType);
        token.setRevoked(false);
        token.setExpired(false);
        token.setExpiresAt(LocalDateTime.now().plus(expirationMs, ChronoUnit.MILLIS));
        token.setUser(user);
        return token;
    }

    private void revokeActiveTokens(Long userId, String tokenType) {
        List<Token> activeTokens = tokenRepository.findAllValidTokensByUserAndType(userId, tokenType);
        activeTokens.forEach(this::revoke);
        tokenRepository.saveAll(activeTokens);
    }

    private Token requireOwnedToken(String tokenValue, String email) {
        if (tokenValue == null || tokenValue.isBlank()) {
            throw new JwtAuthenticationException("Token không được để trống.");
        }
        Token token = tokenRepository.findByToken(tokenValue)
                .orElseThrow(() -> new JwtAuthenticationException("Token không tồn tại trong hệ thống."));
        if (!token.getUser().getEmail().equals(email)) {
            throw new AccessDeniedException("Token không thuộc người dùng hiện tại.");
        }
        return token;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng."));
    }

    private void revoke(Token token) {
        token.setRevoked(true);
        token.setExpired(true);
    }
}
