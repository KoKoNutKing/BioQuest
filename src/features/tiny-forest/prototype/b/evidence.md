# B · Onirix SLAM trong Safari

Thử nghiệm độc lập ở `src/features/tiny-forest/prototype/b/`. Mốc Git `d514f999f17ba95c73e4e349fbb1065ab0e11650` trên `main`. Cảnh chung đọc hai GLB đang có trong checkout, với bọ rùa 0,17 đơn vị, bướm 0,25 đơn vị và cụm lá ảo.

## Engine và điều kiện chạy

- Onirix Engine 1.11.1, `Surface`, `disableWebXR: true`, `disableWorldTracking: false`. Safari dùng SLAM của Onirix. Engine dùng camera sau và cảm biến chuyển động, với Three.js vẽ vào canvas mà SDK cấp. `OnFrame` điều phối render, `OnPose` cập nhật ma trận camera và `OnResize` cập nhật FOV/tỷ lệ khung. Cách dùng ma trận theo mẫu Three.js của nhà cung cấp. [Tài liệu Engine](https://docs.onirix.com/onirix-sdk/web-ar) · [Mẫu Surface hit test](https://github.com/onirix-ar/webar-sdk-samples/tree/main/threejs/surface-tracking-hit-test) · [Hỗ trợ SLAM trên Safari](https://docs.onirix.com/onirix-studio/projects/surface)
- SDK đóng, cấp phép theo tài khoản, miền và lượt mở thành công. Phải có token SDK của một dự án Surface đang bật dùng thử/tiêu thụ. Có thể dùng cảnh tự render với tài sản BioQuest. Starter niêm yết dùng thử 15 ngày, €90/tháng hoặc €45/tháng khi trả theo năm và tối đa 200 lượt Engine SDK để phát triển. Professional cho phép self-host production, €598/tháng hoặc €299/tháng khi trả theo năm, kèm một miền và 10.000 lượt/tháng dùng chung với Studio. Giá niêm yết kiểm tra ngày 03/12/2026. [Gói Onirix](https://www.onirix.com/pricing/) · [Điều khoản dịch vụ](https://www.onirix.com/general-conditions-of-contracting/) · [Gói npm](https://www.npmjs.com/package/@onirix/ar-engine-sdk?activeTab=versions)
- SDK được tải theo yêu cầu từ jsDelivr. Token chỉ nhập trong form, bị xóa khỏi ô nhập khi bắt đầu và vắng mặt trong JSON xuất ra. Trên iPhone cần HTTPS tin cậy và miền được nhà cung cấp chấp nhận. Tài liệu liệt kê `localhost`, một số dải IP LAN và `*.ngrok.io` cho phát triển. [Miền phát triển của Engine SDK](https://docs.onirix.com/onirix-sdk/web-ar#local-development-and-testing)

## Mở bản thử

1. Tại checkout chạy `npm run dev -- --host 0.0.0.0`. Mở [bản B trên máy phát triển](http://localhost:5173/src/features/tiny-forest/prototype/b/). Có thể mở thẳng [cảnh mô phỏng](http://localhost:5173/src/features/tiny-forest/prototype/b/?preview) để xem chuyển động với pose định sẵn.
2. Trên iPhone dùng cùng đường dẫn `/src/features/tiny-forest/prototype/b/` qua đầu cuối HTTPS tin cậy đã được Onirix cho phép. Nhấn **Tải SDK**, nhập token SDK dự án rồi nhấn **Mở camera sau** và cho phép camera/chuyển động. Quét nhẹ một bề mặt ngang có họa tiết.
3. Cụm cây tự đặt khi có ít nhất ba hit cùng vùng bán kính 0,10 đơn vị trong ít nhất 250 ms. Quãng giữa hai hit trên 300 ms buộc tích lũy lại. Ứng dụng giữ điểm cuối cùng đã chốt trong cả lượt và gọi `start()` một lần.
4. Khi thấy bọ rùa, chọn **Chấm mốc tự nhiên** rồi chạm một chi tiết thật gần nó. Lặp cho từng động tác ở khoảng cách và góc nhìn ban đầu. JSON lưu độ chênh độ lệch bọ rùa–mốc theo pixel CSS, so với lần chấm đầu, có sai số do thao tác chạm. Quy đổi sang cm cần chuẩn hoặc thông tin hình học độc lập. Chọn **Ghi nhảy vị trí** khi quan sát thấy một lần nhảy, rồi **Tải số đo JSON** khi hết lượt.

Số đo thời gian dùng hai mốc là thao tác **Mở camera sau** và callback `OnFrame` đầu tiên của SDK. FPS và p95 cũng dựa trên callback. Dùng video trên thiết bị để kiểm tra thời điểm camera thực sự hiện hình và độ mượt cảm nhận.

Robot trong [demo Surface của Onirix](https://studio.onirix.com/exp/39Z0Ve) là phương án mở thử riêng khi chưa có token BioQuest. Player có thể chuyển sang rotation-only theo cấu hình, nên demo chỉ cho biết khả năng mở trải nghiệm của nhà cung cấp.

## Mất dấu và quay lại

Tài liệu Engine ghi `OnLost` không phát ở chế độ Surface. B phát hiện gián đoạn qua 450 ms thiếu pose hợp lệ và ẩn cảnh. Khi pose trở lại, cảnh hiện tại tọa độ đã đặt trong lượt đó và giữ bộ đếm riêng cho các đợt pose quay lại. Việc SDK gửi pose trở lại chỉ cho biết luồng cập nhật đã tiếp tục. Việc khớp đúng lại với vị trí thật phải kiểm tra bằng mốc tự nhiên và video. Pose sai vẫn có thể là ma trận hợp lệ. Khi trang chuyển nền, thử nghiệm kết thúc phiên camera để đo lại một lượt riêng.

## Bằng chứng đã thu

| Kiểm tra | Thiết bị hoặc nguồn | Kết quả |
| --- | --- | --- |
| Phục vụ trang Vite | Windows, HTTP loopback | HTTP 200 tại đường dẫn của B |
| Kiểm tra kiểu TypeScript với cả checkout | Node.js 24, TypeScript của repo | `node node_modules/typescript/bin/tsc --noEmit` thoát với mã 0 |
| Cổng ổn định hit và số đếm mất pose | Node.js 24, pose/điểm kiểm thử định sẵn | 15 kiểm tra qua, gồm loại điểm đổi quá ngưỡng, khởi động lại sau gián đoạn, giữ neo trước hit mới, ẩn đúng 450 ms, đếm từng đợt một lần và dùng lại neo khi nhận pose |
| Mở cảnh và xuất JSON | Chrome 158 trên Windows, 1.280 × 720, pose định sẵn | 263,3 ms từ callback đầu đến khi thấy cảnh, p95 13,8 ms, 1 đợt ngắt pose định sẵn, 1 đợt khôi phục và 0 pose bị từ chối. [JSON lượt mô phỏng](../b-desktop-run.json) |
| Camera, scan, bốn động tác và drift thực | Safari trên iPhone | Chưa chạy. Cần iPhone và token SDK dự án Onirix |
| Thời gian xuất hiện, số lần mất/nhảy, độ mượt và video AR thật | Safari trên iPhone | Chưa có số đo hoặc video |

Lệnh tái lập kiểm tra cổng hit và pose trên Node.js 24, từ gốc BioQuest:

```powershell
node --experimental-strip-types --input-type=module -e 'import assert from "node:assert/strict"; import {SurfaceTrial} from "./src/features/tiny-forest/prototype/b/surface-trial.ts"; const p = {x:0,y:0,z:1}; const s = new SurfaceTrial(); assert.equal(s.hit(p,0),undefined); s.hit(p,100); assert.equal(s.hit({ ...p, x:0.2 },250),undefined); assert.equal(s.hit(p,400),undefined); assert.equal(s.hit(p,800),undefined); assert.equal(s.hit(p,900),undefined); assert.equal(s.hit({...p,x:0.03},1050).x,0.03); s.hit({x:3,y:3,z:3},1300); assert.equal(s.anchor.x,0.03); assert.equal(s.visible(1300),false); s.pose(1300); assert.equal(s.visible(1749),true); assert.equal(s.visible(1750),false); assert.equal(s.visible(1850),false); assert.equal(s.poseGaps,1); s.pose(2000); assert.equal(s.poseResumptions,1); assert.equal(s.visible(2000),true); assert.equal(s.anchor.x,0.03); console.log("PASS");'
```

Ước lượng 2–4 ngày kỹ thuật để thay lớp tracking nếu iPhone cho kết quả đạt, gồm nối vòng đời camera, xử lý quyền/miền, ánh xạ neo và pose, nối sự kiện tương tác hiện có và chạy kiểm tra hồi quy. Thời gian cấp phép, chuẩn bị đầu cuối HTTPS và đo đối chiếu tính riêng.
