# Kiến trúc

Ứng dụng dùng React, TypeScript và Vite. Creature Lab dựng cảnh 3D bằng React Three Fiber trên Three.js. Dữ liệu nội dung nằm trong JSON và bản build có thể triển khai trên hosting tĩnh.

| Thành phần | Vị trí | Trách nhiệm |
| --- | --- | --- |
| Điều hướng | `src/App.tsx` | Giữ khu vực được chọn trong state và chỉ tải mã 3D khi người chơi vào Creature Lab. |
| World Map | `src/features/world-map/` | Hiển thị khu vực và cho phép mở khu vực đã có sinh vật. |
| Creature Lab | `src/features/creature-lab/` | Hiển thị mô hình và điều khiển camera. Gameplay tháo/lắp sẽ được bổ sung tại đây. |
| Shared Content | `src/content/` | Khai báo ID, tên, mô tả khu vực và sinh vật. `preview` chọn mô hình minh họa trong Creature Lab. |
| Mô hình GLB | `public/models/` | Chứa tài sản 3D được xuất từ Blender khi có mô hình chính thức. |

## Mô hình dùng chung giữa Lab và AR

Mỗi sinh vật trỏ đến một GLB trong `public/models/`. Cả Creature Lab và AR Explorer lấy cùng đường dẫn từ dữ liệu sinh vật. Khi triển khai ứng dụng ở đường dẫn con, xây URL tài sản dựa trên `import.meta.env.BASE_URL`.

Creature Lab dùng tên node để xác định các cụm tháo/lắp và lưu transform gốc làm vị trí đích. AR Explorer nạp mô hình bọ rùa ở tư thế đã lắp và đặt nó trên lá. Trạng thái tháo/lắp thuộc lượt chơi Creature Lab. Xem [brief và yêu cầu xuất GLB](../public/models/README.md).

## AR Explorer

`?scene=tiny-forest-ar` mở thẳng mẫu một chiếc lá. Bản đồ 3D tạo QR trong trình duyệt và dùng cùng URL với nút **Mở Tiny Forest AR**. Trang AR dùng `?scene=tiny-forest` để mở Tiny Forest 3D và từ đó vào Creature Lab. Hai đường dẫn chạy trên hosting tĩnh với cùng tệp `index.html`.

Zappar Universal AR 4.3.0 dùng `ZapparCanvas`, `ZapparCamera` và một `InstantTracker`. **Bắt đầu AR** yêu cầu camera và chuyển động. Sau ba khung camera đầu tiên, mẫu tạo một neo theo góc camera hiện tại và hiện lá cùng bọ rùa. Mẫu dùng cấu hình camera High cho tracker và giới hạn mật độ điểm ảnh của canvas để giảm tải dựng hình. Nếu nguồn camera bị gián đoạn, mở lại camera tạo neo theo vị trí hiện tại và giữ phát hiện trong lượt. Khoảng cách đặt, tỷ lệ và độ ổn định cần xác minh trên iPhone demo.

Vị trí và phát hiện nằm trong bộ nhớ của trang Safari. Sau khi mẫu đạt ít nhất 4/5 lượt thử neo, mở rộng cùng neo sang Tiny Forest với hai sinh vật. Xem [checklist tại gian hàng BTC](mvp.md#ar-explorer-tại-gian-hàng-btc).

Bọ rùa bò theo một vòng nhỏ trong hệ tọa độ của lá. Hai mốc đi bộ dùng độ dịch chuyển ngang của camera so với điểm bắt đầu trong hệ tọa độ neo. Mỗi mốc cần duy trì qua nhiều khung camera. Ngưỡng dùng đơn vị của tracker và cần hiệu chỉnh trên iPhone demo. **Bắt đầu lại** xóa phát hiện và tiến độ đi bộ.

`?scene=tiny-forest-ar&mode=image` mở bản đối chứng dùng Zappar `ImageTracker` và `ImageAnchorGroup` trên cùng pipeline với camera. Phiên này chỉ xin quyền camera. Tệp `public/ar/tiny-forest-marker.zpt` được huấn luyện từ PNG cùng tên. Tâm ảnh là điểm đặt lá. Khi hình mốc ra khỏi khung, cảnh ẩn và hiện lại sau khi SDK nhận ra mốc. [Bước in và thử](mvp.md#bản-đối-chứng-với-hình-mốc-in)
