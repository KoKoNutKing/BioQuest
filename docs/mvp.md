# MVP và nghiệm thu

MVP Core gồm hai bài Creature Lab trong Tiny Forest, một bài bọ rùa và một bài bướm. Người chơi đi từ bản đồ đến khi tháo và lắp xong sinh vật đã chọn. Thời lượng mục tiêu là 3–5 phút cho mỗi bài.

## Nghiệm thu Creature Lab

| Yêu cầu | Bước kiểm thử cho từng sinh vật |
| --- | --- |
| F01 / AC01 | Mở ứng dụng, chọn Tiny Forest, chọn bọ rùa hoặc bướm và vào đúng bài Creature Lab. |
| F02 / AC02 | Kiểm tra đúng mô hình ở tư thế đã lắp. Kéo để xoay, thu phóng và quan sát các cụm. |
| F03 / AC03 | Tháo lần lượt cả ba cụm theo hướng dẫn. Mỗi thao tác tách đúng cụm đã chọn và giữ phần thân cố định. |
| F04 / AC04 | Thả một cụm ngoài vùng khớp và kiểm tra cụm vẫn chưa được tính là đã lắp. Với bướm, thử thả cụm cánh ở vị trí bên đối diện. Sau đó kéo cả ba cụm về đúng vị trí để tự khớp và hoàn thành bài. |

Trên thiết bị dự kiến dùng cho Creature Lab tại gian hàng, ghi kết quả AC01–AC04 riêng cho **bọ rùa** và **bướm**. Chỉ bắt đầu triển khai AR Explorer sau khi cả hai bài đạt đủ bốn tiêu chí.

## Thứ tự triển khai

1. Làm **bọ rùa trước**. Tự dựng GLB theo [brief mô hình](../public/models/README.md), rồi hoàn chỉnh luồng quan sát, tháo, kéo và tự khớp trong Creature Lab.
2. Áp dụng cùng luồng cho **bướm** với GLB và các cụm riêng của bướm. Cho người chơi chọn được cả hai sinh vật trong Tiny Forest.
3. Nghiệm thu cả hai bài Creature Lab theo AC01–AC04.
4. Sau khi đạt MVP Core, triển khai AR Explorer nếu nguồn lực cho phép. Dùng lại chính hai GLB đã nghiệm thu. Phần thưởng, đồng bộ và bộ sưu tập thuộc các đợt mở rộng sau.

Cua dành cho Blue Ocean ở đợt mở rộng khu vực. Xem [các tiêu chí mở rộng trong proposal](proposal.md#6-tiêu-chí-nghiệm-thu-acceptance-criteria).

## AR Explorer tại gian hàng BTC

Từ **Xem bản đồ minh họa 3D** trên laptop, quét QR trong popup bằng Camera trên iPhone. Nếu đã mở bản đồ trong Safari, bấm **Mở Tiny Forest AR**. Trang mở trực tiếp qua HTTPS và có **Khám phá bản 3D** để vào Tiny Forest và Creature Lab.

### Chuẩn bị bản thử

- Chọn **QR mở AR trên iPhone** ngay trên Bản đồ khám phá. QR mặc định lấy địa chỉ HTTPS và đường dẫn gốc của bản đang host.
- Nếu mở bản đồ bằng `localhost` trên PC, đặt `VITE_TINY_FOREST_LAN_URL` trong `.env.local` thành địa chỉ HTTPS của bản thử trên mạng nội bộ. Nếu chủ động tách host bản đồ và host AR, đặt `VITE_TINY_FOREST_AR_URL` thành địa chỉ HTTPS của bản AR trước khi build.
- Nếu dùng ZapWorks Hosting, build với base tương đối (`npm run build -- --base=./` truyền tham số vào Vite), tải nội dung `dist` lên dự án Universal AR và dùng trigger **Redirect URL** nhắm tới **WebAR**. Xác nhận URL cuối thực sự mở `?scene=tiny-forest-ar`, kể cả sau màn trung gian của Safari.
- Với bản thử nội bộ, dùng IP LAN thuộc phạm vi Zappar miễn đăng ký và HTTPS có chứng chỉ được iPhone demo tin cậy. Tài liệu Zappar liệt kê miễn đăng ký tên miền ngrok dạng `*.ngrok.io`. Xác minh hostname thực tế trước khi chọn ngrok. Nếu tự host bản phát hành, kiểm tra quyền self-host và đăng ký đúng hostname. [Hosting](https://docs.zap.works/universal-ar/general/hosting/) · [Licensing](https://docs.zap.works/universal-ar/general/licensing/)
- Từ URL dự kiến đưa vào QR, kiểm tra trang mở mới trong Safari, JavaScript, worker, WASM (`application/wasm`) và `models/ladybug.glb` tải được. Kiểm tra QR mở lại được trên laptop và nút **Khám phá bản 3D** dẫn tới Tiny Forest.

### Checklist 5 lượt thử neo

Ghi mẫu iPhone, phiên bản iOS, mã bản build, URL thử, vị trí và ánh sáng. Dùng cùng iPhone demo và điều kiện sàn gần với gian hàng. Đánh dấu điểm đứng ban đầu, điểm đặt lá và vòng bán kính khoảng 20 cm quanh điểm đặt.

1. Mỗi lượt mở mới từ QR bằng Camera, vào Safari và chọn **Bắt đầu AR**. Cấp quyền camera và chuyển động nếu được hỏi.
2. Từ điểm đứng ban đầu, hướng iPhone xuống vùng sàn trước mặt khi bấm **Bắt đầu AR**. Lá và bọ rùa tự xuất hiện khi camera sẵn sàng. Ghi vị trí lá ban đầu để đối chiếu với vòng 20 cm sau khi quay về.
3. Giữ máy dọc. Bước ngang, đi một vòng ngắn, rồi quay camera khỏi lá ở tốc độ mà khách có thể dùng tại gian hàng. Quay về gần điểm đứng ban đầu, thử hướng camera lệch nhẹ nhưng vẫn thấy vùng đặt, rồi chạm bọ rùa. Ghi kết quả từng tiêu chí và thao tác làm mất neo nếu có.

| Lượt | Phối cảnh đổi khi di chuyển | Tâm trong vòng 20 cm | Độ cao hợp lý | Chạm được bọ rùa mà không đặt lại | Kết quả và ghi chú |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | Chờ thử |
| 2 | | | | | Chờ thử |
| 3 | | | | | Chờ thử |
| 4 | | | | | Chờ thử |
| 5 | | | | | Chờ thử |

Một lượt đạt khi đủ cả bốn tiêu chí. Cần ít nhất **4/5 lượt đạt** trước khi dựng cả khu rừng. Dùng tốc độ quay mà người chơi có thể thực hiện khi đọc hướng dẫn tại gian hàng. Nếu chỉnh hướng dẫn hoặc thông số đặt, chạy lại đủ năm lượt. Nếu neo vẫn trượt hoặc mất theo dõi khi đi vòng, dùng Tiny Forest 3D từ cùng điểm vào và ghi kết quả.

Trong mẫu có bọ rùa bò trên lá và hai mốc di chuyển. Thử đứng yên và chỉ quay camera để kiểm tra tiến độ vẫn `0/2`. Sau đó bước ngang, đi xa hơn điểm xuất phát và ghi lúc từng mốc tăng. Khi quay lại, chạm bọ rùa đang bò. Ghi riêng trường hợp tiến độ tăng khi đứng yên hoặc khi neo bị lệch.

### Nghiệm thu khu rừng sau khi qua mốc 4/5

- [ ] Xác nhận toàn cảnh bám một neo và kích thước trên sàn khoảng 2 × 3 m.
- [ ] Quét QR chính thức trên iPhone demo. Hoàn thành hai lượt liên tiếp, mỗi lượt từ `0/2` đến `2/2`. Ghi mẫu máy, iOS, bản build và kết quả cả hai lượt.
- [ ] Chạm lặp vào cùng một sinh vật. Đặt lại giữa lượt và kiểm tra phát hiện đã có được giữ. Bấm **Chơi lại** và kiểm tra tiến độ trở về `0/2`.
- [ ] Từ chối quyền, kiểm tra **Thử lại** và **Khám phá bản 3D**. Đưa Safari xuống nền rồi mở lại, thử đặt lại neo nếu camera bị gián đoạn và kiểm tra camera tắt khi rời trang AR.

### Bản đối chứng với hình mốc in

- Mở `?scene=tiny-forest-ar&mode=image` bằng QR thử. In [hình mốc](../public/ar/tiny-forest-marker.png) rộng khoảng 18 cm trên giấy A4 mờ. Giữ nguyên tỷ lệ, in trọn hình và cố định giấy nằm phẳng trên sàn. QR dùng để mở Safari. Hình in dùng để nhận diện vị trí đặt lá.
- Mở **Bắt đầu AR** và đưa trọn hình vào khung đến khi thấy lá. Bước ngang, đi một vòng ngắn và thử quay camera ra khỏi hình mốc với tốc độ tự nhiên. Khi quay lại, thử đứng lệch nhẹ và hướng camera sao cho hình mốc vẫn vào khung.
- Dùng bảng 5 lượt phía trên. Ghi thêm việc hình mốc có được nhận lại và lá có hiện lại đúng chỗ trước khi chạm bọ rùa hay không. Giữ ngưỡng ít nhất **4/5 lượt đạt trên iPhone demo** trước khi mở rộng cảnh.
