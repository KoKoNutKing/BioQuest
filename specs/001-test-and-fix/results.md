# Kết quả kiểm tra BioQuest

**Ngày** 2026-12-05 · **Bản thử** `main` tại `d01ddb9` cùng các thay đổi trong thư mục làm việc. **Môi trường** Windows, Node 24.11.0, Microsoft Edge (Chromium) và WebGL phần mềm.

| Luồng | Kết quả | Bằng chứng |
| --- | --- | --- |
| TypeScript, build, test logic | Đạt | Typecheck và build mã thoát 0. 23/23 bài Node đạt, gồm URL QR, pose, mở vùng, ghi nhận loài, lưu sổ và kiểm node GLB. Vite có cảnh báo chunk vượt 500 kB. |
| Thoát AR trong lúc mở camera | Đạt sau sửa | Trước sửa, bài trình duyệt hết 3 giây khi chờ nút về bản đồ. Sau sửa, người chơi về được bản đồ, track của camera mô phỏng chuyển sang `ended` khi SDK trả kết quả mở camera và lượt chưa kết thúc không ghi vào sổ. |
| Camera bị từ chối | Đạt với SDK mô phỏng | Giao diện báo quyền camera, về được bản đồ khám phá, vào được Tiny Forest 3D và thấy đường vào Lab. |
| Bọ rùa, bướm | Đạt trên máy kiểm thử | Mỗi bài mở đúng sinh vật, tải mô hình, xoay/thu phóng, tháo ba cụm, từ chối thả sai, lắp đủ ba cụm, chơi lại và về đúng bản đồ. Bài bướm dùng đích bên đối diện cho lượt thả sai. |
| Cua | Đạt trên máy kiểm thử | Từ Blue Ocean mở đúng bài, tháo lắp đủ ba cụm, từ chối thả sai và trở về Blue Ocean. |
| Safari iPhone với camera và pose thật | Chờ thiết bị | Cần chạy hai lượt từ QR của bản HTTPS được phép trên iPhone demo. Bài desktop dùng Onirix mô phỏng nên chưa đo neo, độ trôi, cảm biến hay phục hồi pose trên thiết bị thật. |
| Creature Lab trên máy gian hàng | Chờ xác nhận thiết bị | Kết quả AC01–AC04 đã có trên máy đang kiểm thử. Nếu dùng máy gian hàng khác, chạy lại trên thiết bị đó. |

Bộ kiểm thử trình duyệt đạt 5/5 sau sửa, so với 4/5 trước sửa. Xem [cách chạy lại](quickstart.md) và [các task](tasks.md).


## Kết quả 100x

Bài kiểm tra chống ghi trùng loài và lưu lặp đạt trên mã hiện tại. 100x báo bắt được 8/8 thay đổi đơn lẻ được cấy trên bản sao (seed 1). Đây là kiểm tra lấy mẫu cho quy tắc lưu khám phá. [Báo cáo mutation](../../verify/mutation/forest-discovery-idempotent.txt) · [Bằng chứng bài kiểm tra thất bại](../../verify/red/forest-discovery-idempotent.txt).

## Kiểm tra tiếp trên cấu hình di động

- Edge đạt 5/5. Bài thoát AR dùng khung hình 390 × 844 và thao tác chạm. Sau khi chạm nút về bản đồ, track camera mô phỏng chuyển sang `ended` và lượt dạo chưa hoàn tất không được lưu.
- T004 còn mở. Địa chỉ Wi-Fi của PC đã đổi và máy chủ nghiệm thu cũ lắng nghe trên IP trước đó. Cần URL HTTPS được phê duyệt hoặc cấu hình chỉ cho iPhone thử nghiệm truy cập trước khi dùng lại token Onirix thật.
- T005 đạt các bài bọ rùa và bướm trên PC hiện tại. Cần xác nhận PC này là máy gian hàng hoặc chạy lại trên máy sẽ dùng.

## Biên bản nghiệm thu Creature Lab trên PC hiện tại

Chạy lại từ màn hình Bản đồ khám phá của bản cục bộ bằng Microsoft Edge. Đã xem ảnh mô hình trước tháo, sau khi tháo cả ba cụm và khi lắp xong của từng bài.

| Tiêu chí | Bọ rùa | Bướm |
| --- | --- | --- |
| AC01 · Điều hướng | Đạt. Tiny Forest mở đúng bài bọ rùa. | Đạt. Tiny Forest mở đúng bài bướm. |
| AC02 · Quan sát | Đạt. Mô hình đã lắp. Kéo xoay và cuộn thu phóng đều đổi góc nhìn hoặc kích thước hiển thị. | Đạt, kiểm xoay và thu phóng riêng. |
| AC03 · Tháo cụm | Đạt. Tháo theo thứ tự đầu, cánh cứng, cụm chân. Thân nằm giữa bàn. | Đạt. Tháo cánh trái, cánh phải, cụm chân. Thân nằm giữa bàn. |
| AC04 · Lắp lại | Đạt. Thả ngoài khớp giữ 0/3. Lắp lần lượt đạt 3/3. | Đạt. Thả cánh sang đích đối diện giữ 0/3. Lắp đúng đạt 3/3. |

Kết quả **8/8 tiêu chí trên PC kiểm thử**. Bài cua và hai bài AR mô phỏng cũng đạt. Tổng 5/5 bài trình duyệt. Kết quả này áp dụng cho PC hiện tại. Nếu máy gian hàng khác, cần chạy lại AC01–AC04 trên máy đó. Safari iPhone vẫn chờ thiết bị và bản HTTPS được phê duyệt.
