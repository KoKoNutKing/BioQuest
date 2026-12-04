# BioQuest · Kiểm duyệt thử nghiệm AR

## Mở bản thử

Từ `D:\Projects\BioQuest`, chạy hai lệnh sau sau khi đã cài dependencies. Mở [trang kiểm duyệt của bản đóng gói](http://localhost:4173/src/features/tiny-forest/prototype/). Trên desktop trong phiên thử, A đã qua được bước tải Zappar với bản đóng gói. Ở Vite dev, bước này hết hạn sau 12 giây.

```powershell
node node_modules/vite/bin/vite.js build --config src/features/tiny-forest/prototype/vite.review.config.ts
node node_modules/vite/bin/vite.js preview --config src/features/tiny-forest/prototype/vite.review.config.ts --host localhost --strictPort
```

Các đường dẫn trong bảng dùng cổng 4173 của bản đóng gói. Để xem cảnh mô phỏng hoặc thử AI với ảnh trực tiếp trong Vite dev, chạy `node node_modules/vite/bin/vite.js --host localhost --strictPort` và dùng cùng đường dẫn qua cổng 5173.

| Bản | Đường dẫn | Cấu hình |
| --- | --- | --- |
| Mốc hiện tại | [Tiny Forest AR](http://localhost:4173/?scene=tiny-forest-ar) | Instant mặc định. Thêm `&tracking=world` để mở chế độ World hiện có. |
| A | [Instant](http://localhost:4173/src/features/tiny-forest/prototype/a/?track=instant) · [World hiện tại](http://localhost:4173/src/features/tiny-forest/prototype/a/?track=world-parent) · [World cố định theo bản đồ](http://localhost:4173/src/features/tiny-forest/prototype/a/?track=world-fixed) | Cùng cảnh và cách đo. So sánh hai chế độ World để cô lập ảnh hưởng của neo cha. |
| B | [Onirix SLAM](http://localhost:4173/src/features/tiny-forest/prototype/b/) · [Mô phỏng](http://localhost:4173/src/features/tiny-forest/prototype/b/?preview) | Chế độ camera cần dự án Surface, token SDK và tên miền được Onirix cấp quyền. |
| C | [Zappar với công tắc AI](http://localhost:4173/src/features/tiny-forest/prototype/c/) · [Thử mô hình với ảnh](http://localhost:4173/src/features/tiny-forest/prototype/c/probe.html) | Chọn bật hoặc tắt trước khi bắt đầu mỗi lượt. Hai nhánh đều dùng World hiện tại của A. |

Safari trên điện thoại cần mở các đường dẫn tương ứng qua một host HTTPS thử nghiệm mà iPhone tin cậy. `localhost` trên điện thoại trỏ về điện thoại. Có thể phục vụ thư mục `node_modules/.cache/bioquest-ar-review` như tài nguyên tĩnh ở gốc của host thử nghiệm hoặc dùng proxy HTTPS nội bộ tới Vite preview. Giữ nguyên các đường dẫn để Safari truy cập WASM, worker và GLB. B cần thêm cấu hình host ở Onirix. [Tài liệu Onirix Engine SDK](https://docs.onirix.com/onirix-sdk/web-ar)

## Cảnh chung và checkout

Checkout `D:/Projects/BioQuest`, nhánh `main`, HEAD `d514f999f17ba95c73e4e349fbb1065ab0e11650`, Git directory và common directory đều là `D:/Projects/BioQuest/.git`. Các agent viết ở ba thư mục riêng. Phiên bản thử dựa trên mã và GLB hiện diện trong cây làm việc khi bắt đầu. SHA của HEAD ghi nhận mốc Git và các SHA-256 sau ghi nhận những đầu vào chính chưa commit.

| Tệp đầu vào | SHA-256 lúc bắt đầu |
| --- | --- |
| `TinyForestAr.tsx` | `764857234a4ed3314f50fe487bc10054a8d53ac758c1a2ce95ce7a34ea17d591` |
| `floorTracking.ts` | `e766057270643f60faf07fc3a3fdb6ecdfe790cb94aea55182cb37953f82dfc0` |
| `ArCreatures.tsx` | `a1775108b23118be6b998aea2c5a05b0e107b9208b817014105da2488076fdec` |
| `butterflyFlight.ts` | `f1cded3e3448784c1bcbde57c1f4057943b262ce3c33ef196782ea5c2f0cbb0d` |
| `ladybug.glb` | `97a7a7cd4bbb6ba5c82df40153cd6f3b7df292f3522d150eed2695d4210850a1` |
| `butterfly.glb` | `b031290a476c75852b4d8ba72f7ed43238af438a740b138bc411be12dde98003` |
| `package-lock.json` | `cf2d50701b93f2236f00a95ff4a850ef90128874c57c3081d7a99ef1d048676f` |

Mọi bản dùng ba lá ảo, bọ rùa đứng yên rộng 0,17 đơn vị và bướm rộng 0,25 đơn vị, bay theo đường số tám từ mã hiện có. Cách quy đổi đơn vị tracker sang kích thước quan sát được vẫn cần đo trên thiết bị. [Video cảnh chung](./bioquest-canh-chung-desktop.webm) ghi từ camera dựng hình trên desktop. [JSON mô phỏng B](./b-desktop-run.json) ghi một lượt bằng pose định sẵn.

## Bằng chứng và quyết định đề xuất

| Phương án | Đã kiểm tra | Còn thiếu | Ước tính tích hợp sau khi kiểm chứng |
| --- | --- | --- | --- |
| A · Zappar 4.3.0 | Thử với ma trận định sẵn. Hiệu chỉnh mặt phẳng 14 cm làm cảnh gắn mặt phẳng dịch 14 cm. Bản chốt vào hệ tọa độ bản đồ giữ nguyên cảnh với sai số tính toán dưới 10⁻⁹ m. A có đo chất lượng pose, trạng thái neo, nhịp render và độ lệch theo mốc thật. | Chưa xác nhận nguồn gây trôi trên iPhone, bao gồm đồng bộ camera/render. | Khoảng 1–1,5 ngày kỹ thuật cho đo và thay đổi nhỏ nếu xác nhận được nguyên nhân, cộng một ngày thử iPhone. [Bằng chứng A](./a/evidence.md) |
| B · Onirix 1.11.1 | Trên Chrome/Windows, mô phỏng ghi 263,3 ms từ callback đầu đến khi thấy cảnh, p95 13,8 ms và một lần ngắt/phục hồi được lập trình. | Thiết bị Safari, token Surface, host HTTPS được phép, khả năng tái định vị theo mốc thật. | 2–4 ngày kỹ thuật, tính riêng cấp phép và đo. Professional cho phép tự host production, niêm yết €598/tháng hoặc €299/tháng khi trả theo năm. [Bằng chứng B](./b/evidence.md) · [Giá Onirix](https://www.onirix.com/pricing/) |
| C · AI với cùng Zappar | Chrome headless/Windows chạy DeepLab ADE20K trên hai ảnh có cây và lối đi. Cả hai ảnh ở kích thước cạnh dài 513 px đều chọn trạng thái dự phòng vì chưa đủ tín hiệu mặt đất. | Chưa đo mức cải thiện chọn vị trí, thời gian và độ mượt khi bật AI trên Safari iPhone. | 2–4 ngày để chọn mẫu/model, hiệu chỉnh và đo trên máy thật. Phép chiếu mask lên mặt phẳng cần thêm thời gian. [Bằng chứng C](./c/evidence.md) |

Ưu tiên đưa A lên iPhone để đo World hiện tại và World chốt theo bản đồ. So sánh hai bản này trước khi thay tracker. Instant là mốc trải nghiệm hiện tại. Với B, pose xuất hiện lại sau khi mất dấu cần được đối chiếu với mốc thật trước khi xét đổi SDK. Nếu A và B đều chưa giữ đúng vị trí trên iPhone, thử ARKit như một hướng iOS riêng. [Theo dõi thế giới và mặt phẳng trong ARKit](https://developer.apple.com/documentation/arkit/arworldtrackingconfiguration)

Hoãn AI. Model hiện có thể gợi ý thời điểm đủ tín hiệu môi trường để đặt cảnh, còn phép đo trên ảnh cho thấy tín hiệu mặt đất chưa ổn định. Trong C, tracker vẫn chọn điểm 3D và giữ vị trí sau khi cảnh xuất hiện.

## Đo trên Safari iPhone

Dùng cùng một iPhone, ghi model máy, phiên bản iOS/Safari, chiều màn hình, điều kiện ánh sáng, bề mặt và độ xoay camera. Chọn một chi tiết thật có sẵn như mép lá, vết trên đá hoặc góc nền có hoa văn. Chỉ dùng chi tiết này để quan sát và đo trong video. Lặp tối thiểu ba lượt mỗi cấu hình, xen kẽ thứ tự chạy. Dùng ít nhất một bề mặt có họa tiết và một bề mặt khó theo dõi.

1. Bắt đầu ghi màn hình, mở camera sau và quét nhẹ. Khi bọ rùa xuất hiện, ghi vị trí của nó so với chi tiết thật. Trong A/B có thể chấm chi tiết trực tiếp trên khung camera để xuất ra JSON. Ghi loại mặt phẳng hoặc vị trí ước lượng mà bản thử đã chọn.
2. Lia khoảng 90° rồi quay lại gần góc ban đầu. Sau khi quay lại, chấm cùng chi tiết thật và ghi phần lệch mới so với vị trí ban đầu. Thực hiện lặp tương tự sau khi bước ngang khoảng 1 m rồi trở về, tiến gần rồi lùi ra, và đưa cụm cây khỏi khung trong vài giây rồi quay lại. Giữ đủ khung video quanh mỗi động tác để kiểm tra phối cảnh trong lúc di chuyển và độ lệch khi trở lại.
3. Ghi thời gian từ thao tác mở camera tới lần hiển thị bọ rùa đầu tiên, và từ khung camera đầu tiên nếu có. Ghi độ lệch theo pixel CSS và phần trăm chiều rộng màn hình ở cùng góc. Lưu số lần thấy nhảy vị trí, mất dấu, thời gian phục hồi, và việc phải quét lại. Ghi cadence và P95 khoảng cách giữa các frame callback cùng hiện tượng giật nhìn thấy. FPS callback của các SDK có nhịp khác nhau, vì vậy cần giữ phần quan sát video khi so sánh.
4. Với C, lấy cặp lượt bật và tắt AI từ cùng góc bắt đầu và cùng bề mặt. Chấm kết quả chọn đúng, sai hoặc không đủ tự tin theo vùng cây/lá và mặt đất người quan sát thấy. Ghi thời gian suy luận, thời gian đợi tăng thêm, số lượt dùng chế độ dự phòng và khả năng giữ nguyên vị trí sau khi sinh vật đã xuất hiện.

Lưu video và JSON từng lượt cùng mã cấu hình (`A-instant`, `A-world-parent`, `A-world-fixed`, `B-onirix`, `C-off`, `C-on`). Chấm độ lệch khi chi tiết và bọ rùa cùng thấy được. Dùng một lượt riêng để buộc mất tracking nếu lia ra khỏi cây vẫn giữ được tracking nền.
