# A · Zappar

Mốc checkout `main` tại `d514f999f17ba95c73e4e349fbb1065ab0e11650`. Luồng AR, lockfile Zappar 4.3.0 và hai GLB dùng từ thư mục làm việc đã có sẵn khi bắt đầu. Bản thử nằm cạnh luồng chính với một trang HTML riêng.

## Mở bản thử

Chạy `npm.cmd run dev -- --host 0.0.0.0` từ BioQuest rồi mở một trong ba URL:

- [Instant hiện tại](http://localhost:5173/src/features/tiny-forest/prototype/a/?track=instant)
- [World hiện tại, neo gắn với mặt](http://localhost:5173/src/features/tiny-forest/prototype/a/?track=world-parent)
- [World với pose chốt trong bản đồ](http://localhost:5173/src/features/tiny-forest/prototype/a/?track=world-fixed)

Với Safari iPhone, dùng cùng đường dẫn qua một origin HTTPS được cấp phép Zappar, mở Safari trực tiếp và bấm **Mở camera**. Cấp quyền camera và chuyển động khi Safari hỏi. Chạm vào cùng một chi tiết tự nhiên ở từng bước của danh sách. Kết thúc bằng **Dừng và xem số đo**, sau đó lưu JSON. Quay bằng tính năng ghi màn hình iPhone để đối chiếu các điểm chạm và nhảy khung.

## Luồng và thay đổi thử nghiệm

- Luồng sản phẩm cục bộ mặc định chạy Instant. Trình duyệt xin quyền quay sau và chuyển động. Zappar mở nguồn sau từ ID thiết bị đã chọn. Nguồn hình và tracking được xử lý trong SDK. Sau khoảng 500 ms kể từ khung đầu, Instant theo dõi hướng máy để tự chốt một offset dựa trên độ cao máy giả định 1,35 m. Instant không cung cấp trạng thái tái định vị qua API đang dùng. Khi pose mất tin cậy, luồng yêu cầu lượt quét mới.
- Nhánh tùy chọn World bắt đầu sau cùng khoảng chờ, dùng `ABSOLUTE`, bật mặt ngang, tắt reset tự động, tự chọn mặt đủ ổn định để chốt một CustomAnchor. Đường dự phòng dùng neo nền ước lượng sau 8,5 giây nếu chưa thấy đường bao. Bản World hiện tại chốt một lần với `setPoseFromAnchorOffset(..., PARENT)`. Bản thử World giữ pose dùng cùng mặt, cùng offset, cùng bộ lọc và ngưỡng. Biến duy nhất là đổi cách chốt sang `setPose(worldInCamera⁻¹ × surfaceInCamera × offset)`. Camera tiếp tục cập nhật pose mỗi khung.
- R3F chạy callback ZapparCamera ở ưu tiên −1 và callback ứng dụng ở 0. Mã SDK cài tại máy (`@zappar/zappar-threejs/lib/camera.js` và `@zappar/zappar-react-three-fiber/lib/Components/ZapparCamera.js`) cho thấy callback SDK cập nhật pipeline, projection, pose và texture trước khi phát `onCameraPoseUpdate`. Đây là bằng chứng về thứ tự callback trên mã đang cài. Phép thử so sánh ID khung JS khi cập nhật pose và khi render. Phép đo này chưa kiểm tra timestamp cảm biến, GPU hoặc độ trễ nhìn thấy trong video.
- Trong World, JSON ghi độ thay đổi giữa hai mẫu liên tiếp của neo trong bản đồ, mặt cha trong bản đồ và neo trong tọa độ mặt cha. Nếu mặt cha di chuyển và offset neo giữ nguyên, cần kiểm tra mặt SDK tinh chỉnh và xem video mốc thật. Cùng một ID neo có thể cập nhật pose. Chuyển động của bản đồ chung có thể không xuất hiện trong ba độ thay đổi nội bộ và cần mốc thật để thấy.

## Kiểm thử đã hoàn thành

Chạy `node --test src/features/tiny-forest/prototype/a/poseMath.test.mjs tests/webar.test.ts` với Node 24.11.0 trên Windows. **12/12 đạt**. Ba kiểm tra riêng của A:

| Kiểm tra hình học lập trình | Kết quả |
| --- | --- |
| Chốt từ cùng mặt và offset, hai cách phải cho cùng pose ban đầu | 16 phần tử ma trận khớp trong sai số dưới 10⁻⁹ |
| Camera hạ hướng hoặc xoay và dịch trong dữ liệu dựng sẵn | Điểm trong tọa độ camera dịch trên 1 m, tọa độ bản đồ giữ nguyên trong sai số dưới 10⁻⁹ m |
| Mặt cha được dịch 14 cm trong dữ liệu dựng sẵn | Neo gắn với mặt dịch 14 cm; neo chốt trong bản đồ dịch dưới 10⁻⁹ m |

Chạy `npm.cmd run typecheck` thành công với mã thử. Từ Vite localhost, HTML của A trả HTTP 200. Đường dẫn SDK thực tế cho WASM trả 200 `application/wasm` và hai module worker trả 200 `text/javascript`. Các kiểm tra HTTP chỉ xác nhận phân phối tài nguyên. Browser review của nhóm chưa đi qua bước khởi động SDK để chạy phép thử camera.

## Số đo cần iPhone

Chưa có iPhone thật kết nối để đo. Chưa có video camera, thời gian mở camera đến sinh vật, độ lệch mốc thật, số lần tracking mất dấu hoặc nhảy, tốc độ render, độ trễ frame hay tỷ lệ khôi phục. Số 14 cm ở trên là đầu vào tổng hợp. Tạm dùng JSON và ghi màn hình để chạy ba biến thể trên cùng iPhone, iOS/Safari và cảnh có chi tiết. Thực hiện ba lượt mỗi bản, với điểm ban đầu và bốn bước giống nhau. `deltaFromFirstCssPx` chỉ so sánh chênh lệch chiếu với lần chạm ban đầu. Với góc/độ sâu khác nhau, phối cảnh thật cũng làm chênh lệch pixel. Khi muốn đo trôi khi quay lại, đưa máy về góc và khoảng cách ban đầu. Các số bước trên 10 cm dùng liên tiếp trong bản đồ SDK với thang đo ABSOLUTE và chưa được kiểm chuẩn vật lý.

Ước lượng tích hợp riêng cho A: 0,5–1 ngày kỹ sư cho phép đo và đồng hồ trạng thái, cộng 1 ngày cho loạt thử iPhone. Nếu phương án pose chốt trong bản đồ giảm lệch và giữ hành vi khi SDK tái định vị, thay đổi gọi API ở chỗ chốt neo khoảng 0,5 ngày cộng kiểm thử hồi quy. Quyết định cần dữ liệu video và mốc thật.
