# Kiểm duyệt Tiny Forest AR trên Safari iPhone

Mở các đường dẫn sau trên HTTPS của máy đang phục vụ bản kiểm duyệt.

- Lượt dạo `/expedition/?scene=tiny-forest-ar`
- Lượt dạo có số đo `/expedition/?scene=tiny-forest-ar&dev=1`
- Bản đồ `/expedition/`

Dùng cùng Wi-Fi với PC và lấy URL hoặc QR từ máy phục vụ lượt thử. Địa chỉ Wi-Fi và chứng chỉ tin cậy phụ thuộc máy phục vụ. Với CA dùng riêng cho lượt thử, cài chứng chỉ của máy phục vụ rồi bật tin cậy trong **Cài đặt → Cài đặt chung → Giới thiệu → Cài đặt tin cậy chứng nhận**. [Hướng dẫn Apple](https://support.apple.com/en-ie/102390)

Token Engine SDK thử được đọc từ `.env.local` trên PC khi build. Git bỏ qua tệp này. Quét QR mở thẳng lượt dạo. Bấm **Mở camera**, chọn **Okay!** và cấp quyền khi Safari yêu cầu.

## Lượt dạo và hiệu chỉnh

Quét nhẹ mặt nền phẳng gần chân. Onirix Surface SLAM chốt điểm hit ổn định. Cả khu nền ảo ngang theo hệ tọa độ tracker, hoa, cỏ và sáu điểm gặp hiện cùng một lần. Bọ rùa ở các cụm lá thấp, bướm bay quanh những cụm hoa riêng. Chỉ ghi nhận loài khi ở gần, cá thể nằm trong khung camera đủ lâu và người chơi đã di chuyển khỏi điểm bắt đầu. Thẻ tự tắt và chỉ hiện một lần theo loài trong lượt. Gợi ý có thể mở ở nút **Gợi ý**. Kết thúc chủ động để lưu các loài vào sổ và xem tóm tắt.

Mỗi lượt có bố cục ngẫu nhiên cố định theo seed. Khi SDK phục hồi pose trong cùng phiên, giữ bố cục và điểm đặt. Khi chọn quét lại, gắn bố cục vào neo mới và giữ các loài đã gặp. Chế độ dev hiện số đợt mất tracking, ngắt và phục hồi pose, cú nhảy pose bị chặn, lý do kết thúc phiên và P95 khoảng cách khung dựng hình. Báo cáo còn ghi số mẫu từ hit test, việc có chốt được nền hay chưa và các khung đủ điều kiện gặp sinh vật. Phục hồi pose vẫn cần đối chiếu với mốc trong video để đánh giá độ trôi thật.

| Tham số trong forestHunt.ts | Giá trị thử |
| --- | ---: |
| Số điểm riêng mỗi loài | 3 |
| Bán kính các điểm gặp | khoảng 1,35 đơn vị tracker |
| Bán kính nền ảo | khoảng 1,82 đơn vị tracker |
| Ngưỡng gần theo phương ngang | 1 đơn vị tracker |
| Thời gian nhìn liên tục | 1.000 ms |

Onirix Surface hit test cung cấp điểm đặt. Bản này dùng một khu ngang quanh điểm đó cho phòng tương đối bằng phẳng. Kiểm tra cao độ và tỷ lệ thực trên iPhone, đặc biệt khi chọn nhầm bề mặt cao hoặc nền có bậc. Đặt `VITE_BIOQUEST_FOREST_TEST_SEED=42` trong cấu hình local nếu cần lặp bố cục tương đối. [Tài liệu Engine](https://docs.onirix.com/onirix-sdk/web-ar)

## Kiểm chứng

- Typecheck, build và 19 bài hồi quy đạt. Các bài tập trung vào bố cục, điểm gặp tách theo loài, thời gian nhìn liên tục, loại pose nhảy và lưu sổ.
- Desktop WebGL đã dựng nền, cỏ, hoa và sáu sinh vật từ hai GLB thật. HTTPS nội bộ trả trang, hai GLB và mã JS. QR được giải mã và đối chiếu đúng URL.
- Trên iPhone còn cần xác nhận quyền camera, giấy phép Onirix, nền đúng cao độ, tracking khi quay lại và tốc độ dựng hình.

Trên iPhone, quét sát chân rồi lùi một bước để nhìn ranh giới nền. Đi tới một cụm, quan sát sinh vật khoảng một giây, lùi ra và gặp cá thể khác cùng loài. Thẻ chỉ nên hiện ở lần gặp đầu. Thử quay khỏi khu rồi trở lại, quét lại nếu cần và kiểm tra sổ khi kết thúc lượt dạo.

```powershell
node node_modules/vite/bin/vite.js build --base /expedition/ --outDir node_modules/.cache/bioquest-ar-review/expedition --emptyOutDir
```
