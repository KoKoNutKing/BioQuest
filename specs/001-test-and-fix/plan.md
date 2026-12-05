# Kế hoạch kiểm tra và sửa lỗi BioQuest

**Ngày** 2026-12-05 · **Checkout khảo sát** main, HEAD d01ddb9, có thay đổi cục bộ.

[Đặc tả](spec.md) · [Hướng dẫn chạy](quickstart.md) · [Căn cứ](research.md)

## Hiện trạng

React/TypeScript, Vite, Three.js, Onirix cho lượt dạo AR hiện tại. Typecheck và build thành công. Hai tệp kiểm thử chính đạt **23/23** trên Node 24.11.0. Build báo một chunk lớn hơn 500 kB, cần đo tác động trước khi coi là lỗi. Hồ sơ bàn giao chưa có số đo Safari iPhone cho bản Tiny Forest AR mở rộng. Kết quả desktop chỉ bao phủ những hành vi đã chạy trên desktop.

## Thứ tự thực hiện

| Bước | Việc cần làm | Bằng chứng để chuyển bước |
| --- | --- | --- |
| 1. Chốt bản thử | Ghi HEAD, tình trạng các thay đổi cục bộ, Node, thiết bị, iOS, trình duyệt, host và đường dẫn HTTPS, mã bản build, seed nếu dùng. Chạy lại baseline trong [quickstart](quickstart.md). | Có lệnh, mã thoát, số test đạt và cảnh báo. |
| 2. Kiểm tra đường lui | Trên máy demo, mở Tiny Forest 3D và chạy AC01–AC04 cho bọ rùa, bướm. Thử sai khớp, cánh đối diện, chơi lại. Smoke test bài cua từ Blue Ocean. | Có kết quả riêng cho từng bài, ảnh hoặc clip nếu thất bại. |
| 3. Kiểm tra AR theo từng lớp | Kiểm tra QR/base path và tài sản. Trên Safari iPhone chạy quyền camera, neo, đứng yên, di chuyển, ghi nhận loài, mất dấu, quét lại, kết thúc và vào Lab. Thử lại với camera bị từ chối và khi Safari xuống nền. | Có số vùng, số loài và hành vi trước/sau mất dấu. Tách vấn đề host/giấy phép khỏi lỗi ứng dụng. |
| 4. Tái hiện và sửa từng lỗi | P0 nếu không còn đường hoàn thành luồng demo. P1 nếu có đường lui nhưng mất camera, sai tiến độ, mất dữ liệu hoặc kẹt Lab. P2 cho lỗi phụ. Mỗi lỗi ghi bước tối thiểu, mong đợi, thực tế, tần suất và bằng chứng. Tìm ranh giới đầu tiên sai, chạy kiểm tra thấy lỗi trước, sửa hẹp, chạy lại và lưu kết quả. | Kiểm tra từ thất bại sang đạt. Lỗi môi trường có bằng chứng và điều kiện để thử lại. |
| 5. Chạy hồi quy và chốt nghiệm thu | Chạy lại test liên quan, toàn bộ 23 bài hiện có cùng bài bổ sung nếu cần, typecheck, build, rồi thử lại luồng chính trên thiết bị. Đối chiếu với tiêu chí trong spec. | Bảng đạt/trượt/bị chặn theo từng luồng. AR chưa được nghiệm thu nếu thiếu kết quả trên iPhone thật. |

## Kiểm tra trọng yếu theo 100x

**Điều phải giữ** · Tiến độ Tiny Forest chỉ thay đổi khi lượt dạo có quan sát hợp lệ, và phát hiện hợp lệ còn nguyên qua mất dấu hoặc quét lại trong cùng lượt.

- Hai điểm kiểm tra hiện có là `forestHunt.ts` và `forestDiscoveries.ts`. Lệnh `100x verify cover` trả `NO RULE` cho cả hai. Các bài test hiện có vẫn là baseline.
- Dùng sáu thuộc tính trong [mô hình trạng thái](data-model.md) và gọi các hàm thật qua test hiện có. Với mỗi quy tắc phải sửa, thêm hoặc mở rộng đúng bài hồi quy còn thiếu. Nếu cần chứng minh bài kiểm tra bắt được lỗi, dùng lỗi cấy trên bản sao cô lập, rồi ghi mức bao phủ đúng với cách kiểm tra.
- Trong đợt sửa, ghi quy tắc và kết quả vào ledger 100x bằng `100x verify add` và `100x verify run`. Dùng `100x verify mutate <id>` nếu phù hợp với quy tắc. Kiểm tra riêng chỗ nối QR → cảnh AR → kết quả → bài Lab.

## Constitution Check

Constitution của repo hiện là mẫu. Kế hoạch dựa trên tiêu chí nghiệm thu đã ghi trong repo và chỉ đề xuất sửa lỗi có thể tái hiện. Thiết kế dùng các công cụ, đường vào và dữ liệu hiện có. [Hợp đồng luồng demo](contracts/demo-flows.md).

## Điều chỉnh sau khi làm rõ

Chạy Chromium với WebGL phần mềm và SDK Onirix mô phỏng để kiểm soát các nhánh lỗi mà không cần gửi token tới Onirix. Kiểm đường lui sau từ chối quyền và khi phiên đang mở. Dùng iPhone, HTTPS và SDK thật để đo các hành vi SLAM. Khi phát hiện lỗi, ghi bài tái hiện và sửa ngay tại điểm trách nhiệm, rồi lặp lại các bài kiểm thử.
