package vn.iotstar.filter;

import com.nimbusds.jwt.JWTClaimsSet;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDateTime;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import vn.iotstar.exceptions.JwtAuthenticationException;
import vn.iotstar.entity.Token;
import vn.iotstar.repository.TokenRepository;
import vn.iotstar.services.JwtService;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final TokenRepository tokenRepository;
    private final HandlerExceptionResolver exceptionResolver;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserDetailsService userDetailsService,
            TokenRepository tokenRepository,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.tokenRepository = tokenRepository;
        this.exceptionResolver = exceptionResolver;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String authorizationHeader = request.getHeader("Authorization");
        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authorizationHeader.substring(7).trim();
        try {
            JWTClaimsSet claimsSet = jwtService.parseAndVerifyClaims(token);
            String tokenType = jwtService.extractTokenType(token);
            if ("REFRESH".equals(tokenType)) {
                throw new JwtAuthenticationException("Không thể dùng Refresh Token để truy cập tài nguyên.");
            }
            if (!"ACCESS".equals(tokenType)) {
                throw new JwtAuthenticationException("Sai loại Access Token.");
            }

            Token tokenRecord = tokenRepository.findByToken(token)
                    .orElseThrow(() -> new JwtAuthenticationException(
                            "Token đã bị thu hồi hoặc hết hạn trong hệ thống."));
            if (!"ACCESS".equals(tokenRecord.getTokenType())
                    || tokenRecord.isRevoked()
                    || tokenRecord.isExpired()
                    || tokenRecord.getExpiresAt() == null
                    || !tokenRecord.getExpiresAt().isAfter(LocalDateTime.now())) {
                throw new JwtAuthenticationException("Token đã bị thu hồi hoặc hết hạn trong hệ thống.");
            }

            String username = claimsSet.getSubject();
            if (SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = userDetailsService.loadUserByUsername(username);
                if (jwtService.isTokenValid(token, userDetails, "ACCESS")) {
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    userDetails, null, userDetails.getAuthorities());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
        } catch (JwtAuthenticationException exception) {
            exceptionResolver.resolveException(request, response, null, exception);
            return;
        } catch (UsernameNotFoundException exception) {
            exceptionResolver.resolveException(
                    request,
                    response,
                    null,
                    new JwtAuthenticationException("JWT không hợp lệ.", exception));
            return;
        }

        filterChain.doFilter(request, response);
    }
}
