# Bài tập 10 — JWT với Nimbus JOSE + JWT

**Sinh viên:** Huỳnh Trương Tuyết Như  
**MSSV:** `24110041`  
**Lớp:** Lập trình Web — HCMUTE

Dự án minh họa xác thực JWT với Spring Boot, Spring Security, SQL Server và Nimbus JOSE + JWT. Nhánh 3 bổ sung lưu token vào cơ sở dữ liệu để hỗ trợ refresh rotation và revoke.

## Cấu trúc nhánh

| Nhánh | Yêu cầu Bài tập 10 | Nội dung |
|---|---|---|
| `feat/1-jwt-slide-demo` | Yêu cầu 1 | Ví dụ JWT cơ bản theo slide, đăng ký/đăng nhập, filter xác thực và giao diện AJAX; sử dụng JJWT 0.12.6. |
| `feat/2-nimbus-jose-jwt` | Yêu cầu 2 | Thay JJWT bằng Nimbus JOSE + JWT 9.47; thêm giao diện hồ sơ, lưu mật khẩu tùy chọn, đổi avatar và xác thực JWT HS256. |
| `feat/3-refresh-revoke-token-db` | Yêu cầu 3 | Lưu Access/Refresh Token trong SQL Server; refresh token rotation, logout, revoke một token hoặc tất cả token; quản lý token trên hồ sơ. |
| `main` | Tích hợp | Nhánh tổng hợp ba yêu cầu của Bài tập 10, giữ mã nguồn theo từng giai đoạn để đối chiếu qua các nhánh tính năng. |

## Công nghệ

- Java 27
- Spring Boot 4.1.1
- Spring Security 7
- Nimbus JOSE + JWT 9.47, chữ ký HS256
- SQL Server và Spring Data JPA
- Thymeleaf, jQuery 3.7.1 và AJAX

## Cài đặt và chạy

1. Tạo database và hai bảng bằng SQL Server Management Studio hoặc `sqlcmd`, chạy [`database/BT10_JWT.sql`](database/BT10_JWT.sql).
2. Tạo file `.env` ở thư mục gốc từ `.env.example`, sau đó cập nhật thông tin kết nối SQL Server:

   ```properties
   SERVER_PORT=8080
   DB_URL=jdbc:sqlserver://localhost:1433;databaseName=BT10_JWT;encrypt=true;trustServerCertificate=true;characterEncoding=UTF-8
   DB_USERNAME=sa
   DB_PASSWORD=your_sql_server_password
   DDL_AUTO=update
   SHOW_SQL=true
   JWT_SECRET=replace-with-a-secret-of-at-least-32-characters
   JWT_ACCESS_EXPIRATION=900000
   JWT_REFRESH_EXPIRATION=604800000
   ```

   `JWT_SECRET` phải dài ít nhất 32 byte UTF-8. Không commit thông tin đăng nhập hoặc secret thật.
3. Chạy ứng dụng:

   ```powershell
   mvn spring-boot:run
   ```

4. Mở `http://localhost:8080`, đăng ký tài khoản rồi đăng nhập.

## REST API

Các API yêu cầu xác thực nhận header `Authorization: Bearer <accessToken>`, ngoại trừ signup, login và refresh token.

| Method | Endpoint | Xác thực | Body / mô tả |
|---|---|---|---|
| `POST` | `/auth/signup` | Không | `{"fullName":"Nguyen Van A","email":"a@example.com","password":"secret123"}` |
| `POST` | `/auth/login` | Không | `{"email":"a@example.com","password":"secret123"}`; trả về `accessToken`, `refreshToken`, `tokenType`, `expiresIn`, `refreshExpiresIn`. |
| `POST` | `/auth/refresh-token` | Không | `{"refreshToken":"<refreshToken>"}`; thu hồi cặp token cũ theo rotation và trả cặp mới. |
| `POST` | `/auth/logout` | Có | Optional `{"refreshToken":"<refreshToken>"}`; thu hồi access token hiện tại và refresh token cùng chủ sở hữu nếu có. |
| `POST` | `/auth/revoke` | Có | Optional `{"token":"<token cần thu hồi>"}`; nếu bỏ body/token, thu hồi access token trong header. |
| `POST` | `/auth/revoke-all` | Có | Thu hồi toàn bộ token đang hoạt động của người dùng; trả `message` và `revokedCount`. |
| `GET` | `/auth/tokens` | Có | Danh sách token của người dùng, mới nhất trước. |
| `GET` | `/users/me` | Có | Thông tin tài khoản hiện tại. |
| `GET` | `/users/` | Có | Danh sách người dùng. |
| `PUT` | `/users/avatar` | Có | `{"images":"https://example.com/avatar.jpg"}` hoặc Data URL ảnh JPEG đã nén. |

## Kịch bản kiểm tra Refresh/Revoke

1. Đăng nhập và lưu cả Access Token lẫn Refresh Token từ response; kiểm tra có hai bản ghi tương ứng trong bảng `tokens`.
2. Gọi `GET /users/me` với Access Token: thành công. Gửi Refresh Token thay Access Token: bị từ chối.
3. Gọi `POST /auth/refresh-token` với Refresh Token hiện tại. Response chứa cặp mới; refresh cũ và các access token trước đó bị đánh dấu `revoked = 1`, `expired = 1`.
4. Thử dùng lại refresh cũ: bị từ chối. Dùng Access Token mới: thành công.
5. Gọi `POST /auth/revoke` với một token của chính người dùng; kiểm tra token đó bị đánh dấu thu hồi và không còn xác thực được.
6. Gọi `POST /auth/logout` với Access Token hiện tại và Refresh Token; cả hai bị thu hồi.
7. Đăng nhập lại, gọi `POST /auth/revoke-all` và xác nhận response có `revokedCount`; `GET /auth/tokens` hiển thị lịch sử token và trạng thái.

> Tính năng “Lưu mật khẩu” lưu password dưới dạng Base64 trong `localStorage`. Base64 không phải mã hóa bảo mật; không bật tùy chọn này trên máy dùng chung hoặc môi trường production.
