# THE KING 7 – App Chấm công & Quản lý công việc

Ứng dụng web cài được (PWA) cho đội ngũ THE KING 7: chấm công GPS + selfie + QR, giao việc, nhật ký công trường, đề xuất & duyệt, tính lương.

- Giao diện: HTML/CSS/JS thuần, chạy trên GitHub Pages, không cần build.
- Dữ liệu: Google Sheet, qua Google Apps Script (thư mục `apps-script` trong gói bàn giao).
- Đăng nhập: Google Identity Services; máy chủ xác minh lại vé đăng nhập.
- Thư viện kèm theo trong `vendor/`: html5-qrcode (Apache-2.0), qrcode-generator (MIT).

Cấu hình trong `config.js`. Để trống thì chạy chế độ dùng thử với dữ liệu mẫu.
