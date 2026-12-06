# Brief thiết kế bảng giới thiệu BioQuest

## Mục tiêu và người xem

BioQuest là trò chơi giáo dục tại gian hàng khoa học dành cho học sinh tiểu học và THCS. Người chơi khám phá một góc vườn từ tầm nhìn sát mặt đất, tìm sinh vật bằng camera điện thoại rồi quan sát cấu tạo của chúng qua các bài tháo lắp mô hình 3D.

Khi đi ngang gian hàng, học sinh cần đọc được tên **BioQuest** và thấy ngay đây là trò chơi khám phá sinh vật. Khi đến gần, các em cần hiểu hai hoạt động và biết cách bắt đầu. Tranh nên tạo cảm giác muốn bước vào góc vườn và tự tìm xem có gì dưới lá, cạnh hoa hay sau bụi cỏ.

## Bố cục đề xuất

Lấy **A2 dọc (420 × 594 mm)** làm khổ thiết kế mẫu. Tỷ lệ dưới đây tính theo chiều cao phần nội dung, sau khi chừa lề an toàn.

| Vị trí | Tỷ lệ | Nội dung và cách dàn |
| --- | --- | --- |
| Đầu bảng | 20% | Đặt chữ **BioQuest** lớn nhất, căn trái. Đặt dòng mô tả ngay dưới tên, trên nền sáng ít chi tiết. |
| Tranh chính | 40% | Minh họa Tiny Forest toàn chiều ngang. Đặt bọ rùa trên lá lớn gần trung tâm và bướm bên hoa tím để dẫn mắt xuống phần giới thiệu. |
| Hai hoạt động | 28% | Hai ô cạnh nhau, **AR Explorer** bên trái và **Creature Lab** bên phải. Mỗi ô có biểu tượng, tiêu đề hoạt động và một đoạn ngắn. Căn trái nội dung, giữ chiều cao hai ô cân nhau. |
| Chân bảng | 12% | Đặt lời mời chơi và dòng đối tượng bên trái, chừa góc phải cho mã QR nếu dùng tại gian hàng. |

## Màu sắc và kiểu chữ

Giữ tông xanh của giao diện BioQuest. Nền sáng giúp bảng dễ đọc, còn đỏ bọ rùa và tím hoa tạo hai điểm nhấn để kéo mắt vào tranh.

| Màu | Mã gợi ý | Ứng dụng |
| --- | --- | --- |
| Trắng ngà pha xanh | `#F3F6ED` | Nền chính và khoảng thở quanh tiêu đề. |
| Xanh rừng đậm | `#172E24` | Tên BioQuest, tiêu đề và chữ nội dung. |
| Xanh lá | `#225C40` | Lời mời chơi, lá ở tiền cảnh và biểu tượng AR. Chữ trên mảng xanh đậm dùng trắng. |
| Xanh mầm | `#E0EFDA` | Nền ô AR Explorer và mảng cỏ sáng. |
| Tím sương | `#EEE7F8` | Nền ô Creature Lab. Dùng tím hoa `#744BA0` cho biểu tượng hoặc chi tiết minh họa. |
| Đỏ bọ rùa | `#D8483F` | Điểm nhấn trên bọ rùa, dùng tiết chế để giữ sinh vật này nổi bật. |

Dùng **Be Vietnam Pro** cho toàn bảng, ưu tiên kiểu chữ đứng, có dấu tiếng Việt rõ. Ở khổ A2, có thể bắt đầu với **88–108 pt Bold** cho tên, **28–34 pt SemiBold** cho dòng mô tả, **23–28 pt Bold** cho tiêu đề hoạt động và **19–22 pt Regular** cho nội dung. Chỉnh theo bản in thử để tên và dòng mô tả đọc được từ khoảng 2 m, phần nội dung dễ đọc khi đứng trước bảng. Giữ cách viết tên **BioQuest**.

## Định hướng minh họa

- **Tranh chính.** Dùng góc nhìn sát mặt đất với lá, cỏ và hoa lớn ở tiền cảnh. Tạo chiều sâu bằng các lớp cây, ánh sáng ban ngày và nền dịu. Phong cách 3D cách điệu, khối rõ và màu gần với mô hình trong game.
- **Năm sinh vật.** Bọ rùa đỏ trên lá và bướm cạnh hoa tím là hai hình dễ thấy nhất. Đặt ốc sên cạnh đá nhỏ, châu chấu trong bụi cỏ và chuồn chuồn gần cành cao. Giữ dáng, cánh và vỏ đủ đặc trưng để học sinh nhận ra từng loài.
- **Ô AR Explorer.** Dùng hình điện thoại có khung ngắm và một sinh vật trong màn hình để gợi thao tác tìm bằng camera.
- **Ô Creature Lab.** Vẽ mô hình bọ rùa với cặp cánh cứng được tách nhẹ khỏi thân. Có thể thêm đường chấm ngắn để gợi vị trí lắp lại.
- **Tư liệu.** Dùng [mô hình bọ rùa](../public/models/ladybug.glb) và [mô hình bướm](../public/models/butterfly.glb) để đối chiếu tạo hình. Xem [bọ rùa đã tháo](nghiem-thu/ladybug-detached.png) và [bướm đã tháo](nghiem-thu/butterfly-detached.png) để tham khảo cách các bộ phận tách ra trong Lab.

## Nội dung in trên bảng

**BioQuest**  
**Khám phá thế giới tí hon qua 3D và thực tế tăng cường**

**AR Explorer · Dạo quanh khu rừng**  
Hướng camera xuống nền để mở khu rừng Tiny Forest. Tìm bọ rùa, bướm, ốc sên, châu chấu và chuồn chuồn. Giữ sinh vật trong khung hình để nhận thẻ khám phá.

**Creature Lab · Tháo và lắp sinh vật 3D**  
Xoay mô hình để quan sát, tháo từng bộ phận rồi kéo thả về đúng vị trí. Bạn có lắp lại được đôi cánh bướm không?

**Bạn tìm được bao nhiêu loài?**  
Dành cho học sinh tiểu học và THCS.
