# Bài tập 10 — JSON Web Token (JWT)

- **Sinh viên thực hiện:** Huỳnh Trương Tuyết Như — MSSV: `24110041`
- **Môn học:** Lập trình Web 

## Các nhánh & Trường hợp kiểm thử

- `feat/1-jwt-slide-demo` (JWT theo slide với `jjwt`):
  - Đăng ký tài khoản mới (`/register` hoặc `POST /auth/signup`), đăng nhập lấy JWT (`POST /auth/login`), vào `/user/profile` gọi `GET /users/me` và `GET /users/`.
  - Không có token hoặc token sai định dạng bị chặn lỗi `401`.

- `feat/2-nimbus-jose-jwt` (Thay `jjwt` bằng **Nimbus JOSE + JWT**):
  - Token có header `{"typ": "JWT", "alg": "HS256"}` và claim `"iss": "iotstar-jwt-nimbus"`, `"jti"` (kiểm tra trên `jwt.io`).
  - Test lưu mật khẩu ở trang `/login`, đổi ảnh đại diện lưu DB (`PUT /users/avatar`), xác nhận trước khi đăng xuất, và giả mạo chữ ký/`alg=none` trả `401`.

- `feat/3-refresh-revoke-token-db` (Refresh & Revoke Token trong SQL Server):
  - Đăng nhập sinh cặp `accessToken` + `refreshToken` lưu vào bảng `tokens` (`revoked = 0`, `expired = 0`).
  - Bấm **Refresh Token** (`POST /auth/refresh-token`): thu hồi cặp cũ (`revoked = 1`) và cấp cặp mới; dùng lại token cũ trả `401`.
  - Bấm **Revoke** từng token, **Revoke All** (`POST /auth/revoke-all`) hoặc **Đăng xuất** (`POST /auth/logout`) làm token chuyển `revoked = 1` và không gọi được API bảo vệ.

- `main`: Nhánh tổng hợp hoàn chỉnh cả 3 yêu cầu.

## Công nghệ & Chạy dự án
- Spring Boot 4.1.1, Spring Security 7, Nimbus JOSE + JWT 9.47, SQL Server, Thymeleaf + AJAX.
- Chạy script SQL Server có sẵn tại `database/BT10_JWT.sql`, điền `.env` rồi chạy `mvn spring-boot:run` và mở `http://localhost:8080/login`.
