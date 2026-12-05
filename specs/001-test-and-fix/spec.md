# Đặc tả kiểm tra và sửa lỗi BioQuest

**Ngày** 2026-12-05 · **Phạm vi** Hành vi hiện có của bản demo.

## Luồng nghiệm thu

- **P1 — Tiny Forest AR.** Từ QR, người chơi mở đúng cảnh, quét nền, gặp sinh vật, đọc thẻ có nguồn, kết thúc lượt và mở đúng bài Lab. Một loài chỉ được ghi nhận một lần trong mỗi lượt. Xoay tại chỗ hoặc mất dấu không được mở vùng hay cộng lượt gặp. Khi quét lại trong cùng lượt, các phát hiện được giữ.
- **P1 — Đường lui 3D và Creature Lab.** Khi camera bị từ chối hoặc AR không khởi động được, người chơi có thể về bản đồ và tiếp tục với Tiny Forest 3D. Bài bọ rùa và bướm đều đạt AC01–AC04 trong [tài liệu MVP](../../docs/mvp.md), gồm thả sai vị trí và lắp đúng cả ba cụm.
- **P2 — Blue Ocean.** Từ bản đồ chính, người chơi vào đúng bài cua, hoàn thành tháo lắp và trở về đúng khu vực.

## Tiêu chí hoàn tất

- Có kết quả riêng cho cả tám kiểm tra Lab cốt lõi (bốn tiêu chí cho mỗi loài).
- Trên iPhone demo, chạy hai lượt AR sạch liên tiếp qua đầy đủ các bước chính. Ghi kết quả thử từ chối camera, mất dấu, quét lại và quay về 3D. Không có lượt gặp trùng, tiến độ sai hoặc camera hoạt động sau khi rời AR.
- Mọi lỗi chặn luồng hoặc làm sai tiến độ phải có bằng chứng tái hiện và kết quả sau sửa. Khi thiếu iPhone, host hoặc giấy phép, ghi rõ nhánh kiểm tra bị chặn và kết quả của đường lui 3D.

## Giả định

Ưu tiên luồng demo hiện có cùng tài sản và tiêu chí nghiệm thu trong repo. Phạm vi gồm lỗi tái hiện được trong các luồng trên. Việc mở rộng nội dung và triển khai công khai nằm ngoài đợt này.

## Làm rõ ngày 2026-12-05

- Đường lui phải dùng được từ màn hình AR đang hoạt động, kể cả khi SDK còn mở camera hoặc đang quét. Thoát về bản đồ không ghi kết quả của lượt chưa kết thúc.
- Trình duyệt với SDK mô phỏng dùng để kiểm luồng giao diện, quyền bị từ chối và dọn camera. Tiêu chí về neo, cảm biến và di chuyển chỉ được nghiệm thu trên Safari iPhone thật.
- Hai lượt AR trên iPhone chạy theo cùng quy trình, bắt đầu từ QR của bản cần nghiệm thu. Ghi riêng tình huống quyền bị từ chối, mất dấu, quét lại và rời AR.
