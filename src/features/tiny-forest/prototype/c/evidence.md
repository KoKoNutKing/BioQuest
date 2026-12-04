# Bản C · Nhận diện cây và bề mặt

Mốc Git `d514f999f17ba95c73e4e349fbb1065ab0e11650` trên `main`. Luồng Zappar 4.3.0 và mô hình GLB sẵn có trong checkout lúc bắt đầu là đầu vào chung của các bản thử.

## Cách chạy

Từ thư mục BioQuest, chạy `npm.cmd run dev -- --host 127.0.0.1`. Mở các đường dẫn sau nếu Vite dùng cổng 5173.

- [C với AI bật](http://localhost:5173/src/features/tiny-forest/prototype/c/index.html) và [C với AI tắt](http://localhost:5173/src/features/tiny-forest/prototype/c/index.html?ai=off) dùng cùng biến thể Zappar WorldTracker, quy trình đặt neo và cảnh GLB của A. Có thể đổi bằng ô chọn trước mỗi lượt. Khi đo trên iPhone, dùng cùng một địa chỉ HTTPS đã cấu hình cho Zappar.
- [Kiểm tra mô hình bằng ảnh 513 px](http://localhost:5173/src/features/tiny-forest/prototype/c/probe.html?size=513) hoặc [193 px](http://localhost:5173/src/features/tiny-forest/prototype/c/probe.html?size=193). Tải ảnh mẫu từ các trang nguồn bên dưới rồi chọn ảnh trong trang thử. Có thể chọn lại ảnh để đo khi mô hình đã tải. Màu xanh là cây và cam là mặt đất, đường đi hoặc sàn.

## Cách chọn thời điểm xuất hiện

Khi bật AI, C dùng khung RGB mới nhất của pipeline Zappar và DeepLab v3 MobileNetV2 ADE20K, trọng số lượng tử hóa một byte. Khung hình được thu nhỏ về cạnh dài 513 px và xử lý trong trình duyệt, tối đa một suy luận mỗi giây với một tác vụ đang chạy. Mạng tải TensorFlow.js 4.22.0, manifest và một shard trọng số 2.294.595 byte. HTTP GET tới ba tài nguyên đã thành công. [Tài liệu TensorFlow DeepLab](https://github.com/tensorflow/tfjs-models/tree/master/deeplab) · [Bảng nhãn ADE20K](https://github.com/tensorflow/tfjs-models/blob/master/deeplab/src/config.ts)

Hai lần nhận diện liên tiếp trong khoảng thời gian hợp lệ cần thấy ít nhất 8% cây và 12% mặt đất, cùng với ít nhất một cặp ô lân cận có hai nhóm. Đây là độ phủ nhãn, không phải xác suất tin cậy của mô hình. Nếu không đủ tín hiệu sau khoảng 2,4 giây tính từ ứng viên sàn đầu tiên, C cho phép AR đặt theo quy tắc mặc định. Lỗi mô hình cho phép đặt theo quy tắc mặc định ngay khi có ứng viên. Sau khi A chốt neo, C chỉ tiếp tục lấy mẫu để đo chi phí. Việc đặt cụm lá, bọ rùa đứng yên và bướm bay vẫn dùng pose do bộ theo dõi quản lý.

Quy tắc này kiểm tra cây và nền lân cận trong ảnh để chọn thời điểm trong vùng đang quan sát. Cần hiệu chuẩn phép quay, crop và đồng bộ pose của ảnh RGB với phép chiếu Zappar trước khi chiếu một điểm ảnh lên mặt phẳng. Bản này chưa xác nhận khoảng cách từ cụm lá ảo tới một cây thật cụ thể.

## Kết quả desktop

Chrome headless 158 trên Windows, backend WebGL với renderer báo ANGLE Intel UHD Graphics Direct3D11. Ảnh tĩnh từ Wikimedia Commons làm đầu vào cho chính mô hình của C. Số đo từ lúc bắt đầu suy luận đến khi đọc xong mặt nạ, gồm chuẩn bị ảnh và đọc dữ liệu GPU. Chưa đo camera trực tiếp trên iPhone. [JSON lần kiểm tra kích thước](desktop-size-control.json) · [Lần thử đầu](desktop-model-check.json)

| Ảnh và cạnh dài | Cây | Mặt đất | Hai vùng kề nhau | Suy luận | Kết quả |
| --- | ---: | ---: | --- | ---: | --- |
| Lối lát giữa vườn, 513 px | 51,93% | 5,87% | Có | 22.129 ms, lần đầu | Thiếu độ phủ mặt đất |
| Lá lớn cạnh lối sỏi, 513 px | 82,82% | 0,32% | Không | 2.304 ms, mô hình đã tải | Thiếu độ phủ mặt đất |
| Lối lát giữa vườn, 193 px | 5,18% | 76,64% | Có | 10.861 ms, lần đầu | Thiếu độ phủ cây |
| Lá lớn cạnh lối sỏi, 193 px | 0% | 82,11% | Không | 2.179 ms, mô hình đã tải | Thiếu độ phủ cây |

Hai ảnh đều có cây và lối đi nhìn thấy được. C bỏ sót cả hai ở cả hai kích thước. Lần chạy 193 px trước đó, bộ đếm cả hai nhóm đều bằng 0 trên hai ảnh. Hai lần cho độ phủ khác nhau, do đó không đủ căn cứ chốt ngưỡng từ bộ ảnh này. Phép kiểm tra logic Node.js qua bảy ca xác minh vùng kề nhau được chấp nhận, chỉ có cây hoặc chỉ có đất được đánh dấu chưa chắc, mẫu cũ không chặn fallback quá giới hạn và lỗi mô hình có thể fallback ngay.

Ảnh chụp có phủ mặt nạ 513 px và 193 px cùng dùng ảnh lá cạnh lối sỏi của Z3lvs, CC0. Số liệu lối lát giữa vườn dùng ảnh của PAULIX04, CC BY-SA 4.0. [Ảnh chụp 513 px](desktop-probe-513.png) · [Ảnh chụp 193 px](desktop-probe-193.png) · [Ảnh nguồn lá cạnh lối sỏi](https://commons.wikimedia.org/wiki/File:Plant_with_broad_green_leaves_beside_a_pebble_path_and_rocks,_Lan_Su_Chinese_Garden.jpg) · [Ảnh nguồn lối lát giữa vườn](https://commons.wikimedia.org/wiki/File:Paved_Walkway_and_Garden_Path.jpg)

## Quyết định về AI

Hoãn tích hợp. Trên hai ảnh có cây cạnh đường đi, cấu hình hiện tại đều chọn fallback. Mô hình đã cho thấy có thể phân đoạn cây, nhưng chưa có bằng chứng nó cải thiện vị trí xuất hiện thực tế. Ước tính 2–4 ngày công để thử mô hình phù hợp hơn, hiệu chỉnh trên ảnh môi trường chơi và đo tải trên iPhone nếu tracker đã được chọn. Chiếu chính xác từ mặt nạ vào mặt phẳng cần thêm phép đo và triển khai hiệu chuẩn.

Trên iPhone, lặp bốn động tác theo cùng kịch bản cho cả hai chế độ. Ghi thời gian xuất hiện, độ lệch mốc, nhảy điểm, mất dấu, nhịp render, phiên có kết quả đúng/sai/chưa chắc và thời điểm fallback. Thử riêng cặp cây cạnh đất, nền trống, cây ở xa hoặc sau vật cản và ánh sáng yếu. Đánh dấu kết quả dựa trên vị trí sinh vật so với cây thật để đánh giá lợi ích của AI. Hiện chưa có số đo hoặc video AR của C trên iPhone.
