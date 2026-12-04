# Nghiệm thu MVP Core · 30/11/2026

Thử từ màn hình đầu trên MSI Cyborg 15 A13UC, Windows 11 25H2 build 26200, Google Chrome 158.0.8127.88. Chrome chạy headless với WebGL qua SwiftShader, viewport 1347 × 872 CSS pixel và DPR 1. Các lượt thử dùng sự kiện chuột kéo, thả và cuộn trên giao diện.

| Sinh vật | AC01 · Chọn bài | AC02 · Quan sát | AC03 · Tháo | AC04 · Lắp |
| --- | --- | --- | --- | --- |
| Bọ rùa | Đạt. World Map → Tiny Forest → Bọ rùa tải đúng GLB. | Đạt. Ban đầu đã lắp đủ. Kéo xoay và cuộn thu phóng được. | Đạt. Đầu, cặp cánh cứng và cụm chân tách lần lượt. Thân giữ nguyên. | Đạt. Thả đầu ngoài đích vẫn 0/3. Kéo đúng cả ba cụm đạt 3/3 và hiện hoàn thành. |
| Bướm | Đạt. World Map → Tiny Forest → Bướm tải đúng GLB. | Đạt. Ban đầu có đủ hai cụm cánh và chân. Kéo xoay và cuộn thu phóng được. | Đạt. Cánh trái, cánh phải và cụm chân tách lần lượt. Đầu và thân giữ nguyên. | Đạt. Thả ngoài đích, thả cánh trái tại điểm lắp hoặc vùng cánh bên phải đều giữ 0/3. Lắp đúng cả ba cụm đạt 3/3 và hiện hoàn thành. |

Đã chạy lại cả hai bài bằng `vite preview` sau `npm run build`. Tệp mà trình duyệt nhận có kích thước 316.884 byte cho bọ rùa và 171.832 byte cho bướm. Cả hai lượt đều chơi lại được và quay về màn chọn sinh vật trong Tiny Forest. Build qua TypeScript và Vite, với cảnh báo chunk 3D dùng chung khoảng 907 kB trước gzip và 244 kB sau gzip.

| Ảnh từ bản production | Quan sát | Đã tháo ba cụm | Hoàn thành |
| --- | --- | --- | --- |
| Bọ rùa | [Mô hình ban đầu](nghiem-thu/ladybug-assembled.png) | [Các cụm rời](nghiem-thu/ladybug-detached.png) | [Đã lắp 3/3](nghiem-thu/ladybug-complete.png) |
| Bướm | [Mô hình ban đầu](nghiem-thu/butterfly-assembled.png) | [Các cụm rời](nghiem-thu/butterfly-detached.png) | [Đã lắp 3/3](nghiem-thu/butterfly-complete.png) |

## Mô hình bàn giao

Tọa độ dưới đây theo hệ trục GLB, với Y hướng lên. Mỗi cụm có rotation đồng nhất và scale 1 trong hệ tọa độ cha.

| Nguồn và bản xuất | Node cùng điểm xoay (x, y, z) |
| --- | --- |
| [ladybug.blend](../public/models/ladybug.blend) · [ladybug.glb](../public/models/ladybug.glb) | `head` (0, 0.05, −0.9), `shell` (0, 0.15, 0.05), `legs` (0, −0.15, 0) |
| [butterfly.blend](../public/models/butterfly.blend) · [butterfly.glb](../public/models/butterfly.glb) | `wing_left` (−0.78, 0.20, 0), `wing_right` (0.78, 0.20, 0), `legs` (0, −0.13, 0) |

Kiểm tra với GLTFLoader bằng cách dịch lần lượt từng node rồi trả về transform gốc. Trong cả sáu lần thử, chỉ các mesh thuộc cụm được chọn di chuyển. Sau khi trả về đích, ma trận thế giới của mọi mesh khớp với ban đầu.

## Lỗi đã sửa

Trong bản xuất đầu, mở bài bọ rùa và quan sát chân, râu ở góc mặc định hoặc sau khi tháo. Các đốt hiện thành những đoạn rời song song. Đã sửa hướng mỗi đốt trong nguồn Blender và xuất lại. Kiểm tra khớp giữa các đốt chân cho sai lệch dưới 10⁻⁷ đơn vị mô hình ở cả hai sinh vật. Bản build cuối dùng đúng hai GLB đã sửa.

## Xác nhận tại gian hàng

1. Ghi mẫu thiết bị Creature Lab, hệ điều hành, trình duyệt và phương thức nhập của BTC.
2. Chạy lại từng hàng trong bảng trên thiết bị đó. Nếu dùng cảm ứng, thử kéo một ngón để xoay, chụm hai ngón để thu phóng và nhấc tay để thả cụm.
3. Cho người chơi mới tự thực hiện từng bài và đo từ lúc mở bài đến khi hiện hoàn thành. Đối chiếu mục tiêu 3–5 phút mỗi bài. Lượt kiểm thử tự động xác nhận chức năng và chưa đo được thời gian chơi của học sinh.
