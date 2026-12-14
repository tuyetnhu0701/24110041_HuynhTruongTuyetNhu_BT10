package vn.iotstar.controllers;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.iotstar.exceptions.JwtAuthenticationException;
import vn.iotstar.models.LoginResponse;
import vn.iotstar.models.LoginUserModel;
import vn.iotstar.models.RefreshTokenRequest;
import vn.iotstar.models.RegisterUserModel;
import vn.iotstar.models.RevokeTokenRequest;
import vn.iotstar.models.TokenInfoResponse;
import vn.iotstar.services.AuthenticationService;

@RestController
@RequestMapping("/auth")
public class AuthenticationController {

    private final AuthenticationService authenticationService;

    public AuthenticationController(AuthenticationService authenticationService) {
        this.authenticationService = authenticationService;
    }

    @PostMapping("/signup")
    public LoginResponse signup(@Valid @RequestBody RegisterUserModel input) {
        return authenticationService.signup(input);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginUserModel input) {
        return authenticationService.authenticate(input);
    }

    @PostMapping("/refresh-token")
    public LoginResponse refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        return authenticationService.refreshToken(request.getRefreshToken());
    }

    @PostMapping("/logout")
    public java.util.Map<String, String> logout(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody(required = false) RefreshTokenRequest request,
            Authentication authentication) {
        String accessToken = requireBearerToken(authorization);
        String refreshToken = request == null ? null : request.getRefreshToken();
        return authenticationService.logout(accessToken, refreshToken, currentEmail(authentication));
    }

    @PostMapping("/revoke")
    public java.util.Map<String, String> revoke(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) RevokeTokenRequest request,
            Authentication authentication) {
        String token = request == null ? null : request.getToken();
        if (token == null || token.isBlank()) {
            token = requireBearerToken(authorization);
        }
        return authenticationService.revokeToken(token, currentEmail(authentication));
    }

    @PostMapping("/revoke-all")
    public java.util.Map<String, Object> revokeAll(Authentication authentication) {
        return authenticationService.revokeAll(currentEmail(authentication));
    }

    @GetMapping("/tokens")
    public List<TokenInfoResponse> tokens(Authentication authentication) {
        return authenticationService.getTokens(currentEmail(authentication));
    }

    private String currentEmail(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof UserDetails userDetails)) {
            throw new AccessDeniedException("Cần xác thực người dùng.");
        }
        return userDetails.getUsername();
    }

    private String requireBearerToken(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new JwtAuthenticationException("Thiếu Bearer token trong Authorization header.");
        }
        return authorization.substring(7).trim();
    }
}
