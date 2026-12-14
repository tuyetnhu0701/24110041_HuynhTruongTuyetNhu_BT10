package vn.iotstar.exceptions;

import jakarta.servlet.http.HttpServletRequest;
import com.nimbusds.jose.JOSEException;
import java.text.ParseException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AccountStatusException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BadCredentialsException.class)
    public ProblemDetail handleBadCredentials(BadCredentialsException exception) {
        return problem(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác.");
    }

    @ExceptionHandler({JwtAuthenticationException.class, ParseException.class, JOSEException.class})
    public ProblemDetail handleJwtException(Exception exception) {
        return problem(HttpStatus.UNAUTHORIZED, "JWT không hợp lệ hoặc đã hết hạn.");
    }

    @ExceptionHandler({AccountStatusException.class, AccessDeniedException.class})
    public ProblemDetail handleForbidden(RuntimeException exception) {
        return problem(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập tài nguyên này.");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException exception) {
        String detail = exception.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getDefaultMessage())
                .findFirst()
                .orElse("Dữ liệu gửi lên không hợp lệ.");
        return problem(HttpStatus.BAD_REQUEST, detail);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException exception) {
        return problem(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(
            Exception exception,
            HttpServletRequest request) {
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "Đã xảy ra lỗi máy chủ.");
    }

    private ProblemDetail problem(HttpStatus status, String detail) {
        return ProblemDetail.forStatusAndDetail(status, detail);
    }
}
