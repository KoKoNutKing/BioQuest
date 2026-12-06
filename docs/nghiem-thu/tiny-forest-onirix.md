# Kiểm duyệt Tiny Forest AR trên Safari iPhone

Kết nối iPhone vào cùng Wi‑Fi với PC rồi mở bản bàn giao bằng Safari.

- [Mở Tiny Forest AR](https://10.66.33.173:8443/expedition/?scene=tiny-forest-ar) · [QR](./bioquest-tiny-forest-ar-qr.png)
- [Mở Tiny Forest AR có số đo](https://10.66.33.173:8443/expedition/?scene=tiny-forest-ar&dev=1)
- [Mở bản đồ](https://10.66.33.173:8443/expedition/)

Nếu iPhone chưa tin cậy HTTPS thử nghiệm, cài [CA nội bộ BioQuest](http://10.66.33.173:8780/BioQuest-WiFi-Review-CA.cer) rồi bật tin cậy trong **Cài đặt → Cài đặt chung → Giới thiệu → Cài đặt tin cậy chứng nhận**. Máy chủ dùng chứng chỉ cho IP Wi‑Fi hiện tại, còn hạn đến 12/12/2026. [Hướng dẫn Apple](https://support.apple.com/en-us/102390)

Ngày 05/12/2026, bản dựng trên hotspot `172.20.10.2` tải được trang, SDK và GLB, nhưng dịch vụ giấy phép Onirix trả HTTP 403 trước khi xin quyền camera. Cùng bản dựng và token trên [localhost của PC](http://localhost:5173/?scene=tiny-forest-ar), SDK đi tới bước quét nền khi dùng camera mô phỏng. Để thử SLAM trên iPhone, dùng cùng mạng Wi‑Fi với PC và phục vụ HTTPS ở địa chỉ thuộc dải Onirix hỗ trợ, ví dụ `192.168.*`. [Dải địa chỉ thử nghiệm của Onirix](https://docs.onirix.com/onirix-sdk/web-ar#local-development-and-testing)

Trên IP Wi‑Fi hiện tại `10.66.33.173`, SDK thật đã qua kiểm tra giấy phép và vào bước quét nền trong Chrome với camera mô phỏng. [Kiểm tra riêng camera Safari](https://10.66.33.173:8443/expedition/?mode=camera).

Token Engine SDK thử được đọc từ `.env.local` trên PC khi build. Git bỏ qua tệp này. Quét QR mở thẳng lượt dạo. Bấm **Mở camera**, chọn **Okay!** và cấp quyền khi Safari yêu cầu.
Đặt `VITE_BIOQUEST_FOREST_TEST_SEED=42` khi build một bản kiểm tra riêng nếu cần lặp lại bố cục. Bản bàn giao dùng seed ngẫu nhiên theo lượt.

## Lượt dạo và hiệu chỉnh

### Rừng 360°

Mở Tiny Forest AR, chọn **Rừng 360°** rồi **Mở camera**. Đứng tại chỗ, giữ máy hơi hướng xuống và xoay nhìn quanh. Onirix dùng cảm biến xoay để điều khiển một camera ảo cố định ở tâm. Mười sáu cụm sinh cảnh bao quanh tâm, có đủ năm loài. Giữ sinh vật gần giữa màn hình để nhận thẻ kiến thức. Chế độ **Đi bộ** vẫn quét nền, chốt neo và mở vùng theo di chuyển.

Trên iPhone demo, thử từ bốn hướng cách nhau khoảng 90°, rồi quay về hướng ban đầu. Ghi xem rừng có hiện ở mỗi hướng, sinh vật có giữ vị trí khi quay về và thông báo có hiện đúng một lần mỗi loài. Thử xoay nhanh một lượt, ghi nếu mất tín hiệu, cảnh ẩn bao lâu và có tự trở lại khi giữ máy yên. Chọn **Xong** và đối chiếu kết quả với sổ khám phá. E2E trên Edge mô phỏng góc xoay và kiểm khung hình WebGL. Quyền cảm biến và độ ổn định trên Safari cần kiểm riêng trên iPhone thật.

### Đi bộ theo neo nền

Quét nhẹ mặt nền phẳng gần chân. Một bọ rùa xuất hiện ngay điểm quét. Vùng trung tâm có bảy cá thể bọ rùa và bướm. Khi đi gần rìa, hướng camera xuống phần nền phẳng phía trước. Sáu phần vành đai có hai cá thể mỗi phần, một gần lối vào và một ở sâu hơn. Ốc sên bò quanh đá nhỏ, châu chấu nhảy ngắn bên bụi cỏ và chuồn chuồn bay quanh cỏ cao rồi đậu trên cành. Dải trên cùng hiện số loài đã gặp và số vùng đã mở.

Ở cả hai chế độ, chạm vào sinh vật để mở thẻ kiến thức nhỏ ngay cạnh nó. Thẻ đi theo sinh vật khi đổi góc nhìn. Chạm vào nền, chạm lại sinh vật hoặc nhìn ra ngoài khung để đóng thẻ. Bạn cũng có thể khám phá bằng cách giữ sinh vật trong khung khoảng một giây. Chọn **Xong** để lưu các loài đã gặp và đọc lại thẻ kèm nguồn. Có thể mở Lab từ kết quả hoặc từ **Sổ khám phá AR** trên bản đồ Tiny Forest.

Mỗi lượt có bố cục cố định theo seed. Các vùng mở dùng chung neo, shader nền và tọa độ. Khi camera còn theo dõi được vị trí và hướng ra ngoài rừng, khung hướng dẫn chỉ cách quay về. Khi mất dấu, quay chậm về mốc nền ban đầu và giữ máy yên. Nếu SDK tìm lại pose trong cùng phiên, các cụm sinh cảnh hiện lại tại neo cũ. Nếu cần đổi neo, chọn **Đặt lại vị trí rừng**, sau đó **Quét nền ở vị trí mới**. Vị trí so với phòng thay đổi, bố cục, vùng đã mở và lượt gặp vẫn được giữ. Chế độ `dev=1` hiển thị số vùng mở, diện tích danh nghĩa và thống kê mất dấu sau mỗi phiên camera.

| Tham số trong forestHunt.ts | Giá trị thử |
| --- | ---: |
| Bán kính nền ban đầu và tối đa | 1,82 → 4,55 đơn vị tracker |
| Diện tích nền ban đầu và tối đa theo hình tròn danh nghĩa | π × 1,82² ≈ 10,41 → π × 4,55² ≈ 65,04 đơn vị tracker² |
| Phần diện tích vành đai | 6 vùng xấp xỉ 9,11 đơn vị tracker² mỗi vùng |
| Dịch chuyển ngang tối thiểu | 0,30 đơn vị tracker trong cửa sổ tối đa 1.700 ms |
| Ngưỡng gần theo phương ngang | 1,30 đơn vị tracker |
| Thời gian nhìn liên tục | 1.000 ms |

Với `disableWebXR: true`, hit test của SDK 1.11.1 dùng tia theo hướng IMU trên một mặt phẳng giả định. Sau khi chốt neo, BioQuest dùng ma trận pose của SLAM để kiểm tra dịch chuyển, độ ổn định, chênh cao của camera và giao điểm tia nhìn với mặt phẳng đã chọn. Dữ liệu này chỉ hỗ trợ một bản thử trên nền phẳng do người chơi chọn. Bậc thềm, vật cản và ranh giới mặt đất cần được người chơi quan sát. Khi pose mất ổn định hoặc camera không hướng được về phần nền dự kiến, ứng dụng dừng mở rộng và hướng người chơi trở lại vùng đã mở. [Tài liệu Engine](https://docs.onirix.com/onirix-sdk/web-ar) · [SDK 1.11.1](https://cdn.jsdelivr.net/npm/@onirix/ar-engine-sdk@1.11.1/+esm)

## Kiểm chứng

- Kiểm thử tự động bao phủ diện tích, bố cục, đi chậm qua rìa vùng, pose gián đoạn, thời gian gặp, thẻ kiến thức, lưu sổ và các node GLB mà Lab dùng.
- Chrome desktop với luồng pose mô phỏng của bản trước đã mở đủ sáu vùng, chặn cú nhảy lúc phục hồi và giữ lượt gặp qua quét lại.
- Chưa có số đo Safari iPhone cho bản mở rộng. Cần xác nhận giấy phép trên host, quyền camera và cảm biến, diện tích giữ được, độ trôi và tình huống mất dấu trên thiết bị thật.

Trên iPhone, mở link có số đo. Đứng tại chỗ và xoay trước khi bước ra rìa. Đi từng hướng, quay về một cụm cũ và đối chiếu với một mốc thật trên nền. Sau đó che camera rồi hướng lại về mốc để thử phục hồi. Nếu phải quét lại, đối chiếu sổ trong lượt và ghi số vùng đã mở ở phiên trước. Nếu mất dấu trước vùng thứ sáu, ghi số vùng, diện tích danh nghĩa được báo và tình huống ngay trước lúc mất dấu. Gặp một loài hai lần để kiểm tra thẻ, rồi mở ba bài mới trong Lab từ kết quả.

```powershell
node node_modules/vite/bin/vite.js build --base /expedition/ --outDir node_modules/.cache/bioquest-ar-review/expedition --emptyOutDir
```
