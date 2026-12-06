# Chạy kiểm tra

Từ thư mục gốc, dùng Node 24.11.0 hoặc phiên bản phù hợp với `package.json`. Cài dependencies từ lockfile bằng `npm ci` nếu chưa có.

```powershell
npm.cmd run typecheck
node --disable-warning=ExperimentalWarning --test tests/forest-expedition.test.mjs tests/webar.test.ts
npm.cmd run build
npm.cmd run preview
```

1. Mở URL preview trên desktop. Từ bản đồ chọn Tiny Forest, thử đủ AC01–AC04 cho bọ rùa và bướm. Từ Blue Ocean mở bài cua và thử hoàn thành.
2. Trên iPhone demo, mở QR từ bản HTTPS được phép trong [biên bản thử AR](../../docs/nghiem-thu/tiny-forest-onirix.md). Đo với `dev=1` khi cần. Kiểm tra thẻ kiến thức, sổ khám phá, mở đúng Lab, giữ kết quả qua quét lại và camera dừng khi rời AR. Dùng `VITE_BIOQUEST_FOREST_TEST_SEED=42` ở bản thử riêng để tái hiện bố cục nếu cần. Dùng seed mặc định cho lần nghiệm thu thông thường.
3. Ghi kết quả theo mẫu `mã lỗi | bản build/thiết bị | bước tái hiện | mong đợi/thực tế | số lần gặp | bằng chứng | kết quả sau sửa`. Khi thu log SDK, lược token và thông tin nhạy cảm.

## Kiểm tra trình duyệt trên máy phát triển

Dùng Playwright và Chromium tương thích, hoặc chọn Edge có sẵn qua `BIOQUEST_CHROMIUM_CHANNEL`. Nếu Playwright nằm ngoài repo, đặt `BIOQUEST_PLAYWRIGHT` thành đường dẫn tuyệt đối tới `playwright/index.mjs`.

Terminal 1 chạy Vite với cấu hình dành riêng cho SDK mô phỏng:

```powershell
$env:VITE_BIOQUEST_ONIRIX_TOKEN = 'bioquest-local-mocked-sdk'
npm.cmd run dev -- --host 127.0.0.1 --port 4175 --strictPort
```

Terminal 2 chạy các bài kiểm tra:

```powershell
# Với Edge đã cài sẵn, đặt $env:BIOQUEST_CHROMIUM_CHANNEL = 'msedge'.
node --test tests/bioquest-browser.smoke.mjs
```

Kỳ vọng 10/10 đạt. Bộ test mô phỏng SDK để kiểm tra camera, lớp phủ, phục hồi neo, Rừng 360°, góc cảm biến 0° và thẻ kiến thức khi chạm sinh vật. Dừng máy chủ Vite sau khi chạy. Dùng bản phát hành qua HTTPS và cấu hình thật khi nghiệm thu trên iPhone.

Để lưu ảnh nghiệm thu Creature Lab, đặt `BIOQUEST_LAB_EVIDENCE` thành đường dẫn thư mục lưu ảnh trước khi chạy bộ test.
