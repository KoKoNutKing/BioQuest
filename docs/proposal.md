# BIOQUEST
## Interactive Creature Discovery World
**Project Proposal — Gian hàng khám phá sinh vật tương tác 3D & AR**

**Phiên bản:** 1.2\
**Ngày:** 26/11/2026\
**Đối tượng:** Học sinh Tiểu học và THCS

---

## 1. Tổng quan dự án (Project Overview)

BioQuest là một nền tảng trò chơi giáo dục tương tác, cho phép học sinh khám phá thế giới sinh vật thông qua mô hình 3D và công nghệ thực tế tăng cường (AR).

Trò chơi được tổ chức dưới dạng bản đồ gồm nhiều khu vực sinh thái có độ khó khác nhau.

Hai chế độ trải nghiệm được định hướng phát triển:

- **Creature Lab:** Quan sát, tháo rời và lắp ráp mô hình sinh vật 3D.
- **AR Explorer:** Đặt một cảnh 3D lên sàn qua camera iPhone rồi chạm để khám phá sinh vật.

BioQuest hướng tới việc biến kiến thức sinh học thành trải nghiệm khám phá trực quan, thú vị và dễ tiếp cận.

### Mục tiêu

- Khơi gợi hứng thú với khoa học tự nhiên.
- Giúp học sinh nhận biết cấu tạo và đặc điểm sinh vật.
- Tạo trải nghiệm học thông qua tương tác và giải quyết thử thách.
- Xây dựng nền tảng có thể bổ sung sinh vật, khu vực và chế độ chơi trong tương lai.

---

## 2. Đối tượng người dùng (Target Audience)

| Nhóm | Đặc điểm trải nghiệm |
|---|---|
| Tiểu học | Ít bộ phận, thao tác đơn giản, hướng dẫn trực quan |
| THCS | Nhiều bộ phận, câu hỏi kiến thức, thử thách nâng cao |
| Tình nguyện viên | Hướng dẫn, điều phối và khởi động lại lượt chơi |

Mục tiêu thời lượng cho một nhiệm vụ là khoảng 3–5 phút.

---

## 3. Ý tưởng sản phẩm (Product Concept)

### 3.1. World Map — Bản đồ khám phá

Màn hình chính là bản đồ với nhiều khu vực sinh thái.

Mỗi khu vực có:

- Chủ đề sinh vật riêng.
- Mức độ khó.
- Danh sách sinh vật.
- Các nhiệm vụ khám phá.
- Trạng thái hoàn thành.

Các khu vực định hướng gồm:

1. **Tiny Forest:** Góc vườn nhìn từ tầm côn trùng, với bọ rùa ở điểm khám phá chiếc lá và bướm ở điểm khám phá bông hoa.
2. **Blue Ocean:** Sinh vật thủy sinh, bắt đầu với cua trong đợt mở rộng khu vực.
3. **Micro World:** Thế giới vi sinh vật.
4. **Prehistoric World:** Sinh vật tiền sử.

### 3.2. Creature Lab — Phòng thí nghiệm sinh vật

Chế độ chơi chính của MVP, với hai bài trong Tiny Forest. Làm bài bọ rùa trước, sau đó làm bài bướm theo cùng luồng.

**Deconstruction — Tháo rời**

Người chơi quan sát sinh vật 3D, lựa chọn và tháo các bộ phận theo yêu cầu.

Các bộ phận được tách ra bằng hiệu ứng Exploded View, giúp người chơi quan sát cấu tạo.

**Reconstruction — Lắp ráp**

Người chơi kéo thả các bộ phận để khôi phục mô hình hoàn chỉnh.

Cơ chế Snap-to-Position hỗ trợ tự động đặt bộ phận vào đúng vị trí khi người chơi kéo đủ gần.

Độ khó được thay đổi theo số lượng bộ phận, mức gợi ý và độ phức tạp của nhiệm vụ.

### 3.3. AR Explorer — Khám phá bằng thực tế tăng cường

Triển khai bản AR đầu tiên sau khi nghiệm thu cả bài bọ rùa và bài bướm trong Creature Lab. Người chơi dùng điện thoại do BTC chuẩn bị và thực hiện mỗi lượt trong phạm vi gian hàng.

Quét QR hoặc bấm **Mở Tiny Forest AR** từ bản đồ 3D để vào Safari. Trong mẫu đầu tiên, hướng camera xuống vùng sàn trước mặt và bấm **Bắt đầu AR**. Lá và bọ rùa tự xuất hiện theo góc camera ban đầu. Zappar Instant World Tracking giữ neo trong lượt. Sau khi mẫu đạt ngưỡng thử neo trên iPhone demo, mở rộng cảnh lên cả bọ rùa và bướm trong cùng lượt. [Checklist tại gian hàng BTC](mvp.md#ar-explorer-tại-gian-hàng-btc)

### 3.4. Discovery Collection — Bộ sưu tập khám phá

Hệ thống ghi nhận sinh vật đã khám phá và kết quả nhiệm vụ.

Có thể mở rộng bằng điểm thưởng, huy hiệu và trạng thái mở khóa khu vực.

---

## 4. Luồng trải nghiệm (User Journey)

1. **Welcome:** Người chơi được hướng dẫn ngắn.
2. **World Map:** Chọn khu vực.
3. **Game Mode:** Chọn chế độ hiện có.
4. **Gameplay:** Thực hiện nhiệm vụ 3D hoặc AR.
5. **Result:** Nhận kết quả và thông tin sinh vật.
6. **Continue / Restart:** Tiếp tục khám phá hoặc bắt đầu lượt mới.

Trong MVP cốt lõi, luồng bắt buộc kết thúc khi người chơi hoàn thành thao tác tháo/lắp sinh vật. Màn hình kết quả và nút **Chơi lại** thuộc nhóm Should Have.

---

## 5. Phạm vi MVP (Minimum Viable Product)

### 5.1. MVP Core — Phạm vi bắt buộc

MVP phải cho phép khám phá, tháo và lắp hoàn chỉnh cả bọ rùa và bướm trong Creature Lab.

Các thành phần cốt lõi:

- Bản đồ cho phép vào Tiny Forest và chọn một trong hai sinh vật.
- Hiển thị mô hình sinh vật 3D.
- Xoay và quan sát mô hình.
- Tháo rời các bộ phận.
- Kéo thả và lắp ráp lại sinh vật.
- Kiểm tra vị trí lắp đúng hoặc sai.

### 5.2. MVP Extended — Phạm vi nên có

Các chức năng nên triển khai nếu thời gian và nguồn lực cho phép:

- QR mở Tiny Forest trên trình duyệt điện thoại BTC.
- Thử neo bằng mẫu lá và bọ rùa, sau đó dùng cùng neo cho cả hai sinh vật khi mẫu đạt nghiệm thu.
- Hiển thị kết quả và cho phép chơi lại trên điện thoại.
- Điểm thưởng, huy hiệu.
- Đồng bộ tiến độ giữa thiết bị.
- Bộ sưu tập khám phá và mở khóa khu vực.

### 5.3. Cấu hình nội dung mục tiêu

| Giai đoạn | Khu vực và sinh vật | Chế độ |
|---|---|---|
| MVP Core | Tiny Forest với bọ rùa và bướm | Creature Lab |
| MVP Extended | Tiny Forest với cùng hai sinh vật | Thêm AR Explorer sau nghiệm thu Core |
| Mở rộng khu vực | Blue Ocean với cua | Xác định bài chơi khi mở khu vực |

### 5.4. Functional Requirements

| ID | Chức năng | Priority |
|---|---|---|
| F01 | Hiển thị bản đồ, cho vào Tiny Forest và chọn bọ rùa hoặc bướm | **Must Have** |
| F02 | Hiển thị và xoay mô hình sinh vật 3D | **Must Have** |
| F03 | Tách các bộ phận của sinh vật | **Must Have** |
| F04 | Kéo thả và lắp ráp bộ phận | **Must Have** |
| F05 | Quét QR một lần để mở Tiny Forest trong trình duyệt | Should Have |
| F06 | Đặt mẫu lá và bọ rùa với Zappar Instant World Tracking | Should Have |
| F07 | Sau khi mẫu đạt thử neo, đặt cả khu rừng và chạm từng sinh vật để khám phá | Should Have |
| F08 | Hiển thị kết quả và khởi động lại lượt chơi | Should Have |
| F09 | Hệ thống điểm thưởng và huy hiệu | Should Have |
| F10 | Đồng bộ tiến độ AR về màn hình laptop | Should Have |
| F11 | Mở khóa khu vực và bộ sưu tập nâng cao | Should Have |

**Nguyên tắc ưu tiên** — Nghiệm thu F01–F04 cho cả bọ rùa và bướm trước khi bắt đầu AR Explorer.

Các chức năng Should Have có thể được triển khai theo từng đợt. Việc chưa hoàn thành chúng không đồng nghĩa MVP Core thất bại.

### 5.5. Ngoài phạm vi hiện tại

- Xe thám hiểm IoT.
- Thế giới mở 3D.
- AR định vị bằng GPS.
- Multiplayer.
- Hệ thống tài khoản người dùng.
- AI tự sinh mô hình hoặc nhiệm vụ.

---

## 6. Tiêu chí nghiệm thu (Acceptance Criteria)

### 6.1. Nghiệm thu MVP Core

| ID | Tiêu chí bắt buộc |
|---|---|
| AC01 | Người chơi truy cập bản đồ, chọn Tiny Forest và mở được bài Creature Lab của từng sinh vật |
| AC02 | Mô hình sinh vật 3D hiển thị và có thể xoay |
| AC03 | Người chơi tháo được cả ba cụm của sinh vật đang chơi |
| AC04 | Người chơi lắp được cả ba cụm về đúng vị trí. Cụm thả sai vị trí vẫn chưa được tính là đã lắp |

MVP Core được nghiệm thu khi **cả bọ rùa và bướm** đều đạt AC01–AC04. Xem [các bước kiểm thử Creature Lab](mvp.md#nghiệm-thu-creature-lab).

### 6.2. Tiêu chí mở rộng

Các tiêu chí sau được kiểm tra khi triển khai tính năng Should Have tương ứng:

| ID | Tiêu chí |
|---|---|
| AC05 | Quét QR và mở Tiny Forest AR trong Safari trên iPhone BTC. Có đường vào Tiny Forest 3D. |
| AC06 | Mẫu lá và bọ rùa đạt ít nhất 4/5 lượt thử neo theo checklist gian hàng. |
| AC07 | Sau khi đạt AC06, hai lượt liên tiếp của cảnh đầy đủ đều đi từ `0/2` đến `2/2`. |
| AC08 | Cảnh đầy đủ ghi mỗi sinh vật một lần, giữ phát hiện khi đặt lại và xóa tiến độ khi **Chơi lại**. |
| AC09 | Hiển thị điểm thưởng hoặc huy hiệu |
| AC10 | Đồng bộ tiến độ từ điện thoại về laptop |
| AC11 | Ghi nhận bộ sưu tập và trạng thái mở khóa |

Ghi kết quả từng lượt neo theo [checklist tại gian hàng BTC](mvp.md#checklist-5-lượt-thử-neo).

### 6.3. Checklist lịch sử

Theo checklist đã cung cấp:

- Đã đánh dấu: Truy cập bản đồ, hoàn thành một lượt tháo/lắp, mở WebAR qua QR.
- Chưa đánh dấu: Image Tracking, nhiệm vụ AR, kết quả và khởi động lượt mới.

Checklist ban đầu có **3/6 tiêu chí được đánh dấu hoàn thành**. Đây là tiến độ tự báo cáo, chưa được xác nhận bằng kiểm thử độc lập.

Không nên dùng tỷ lệ 3/6 này làm tỷ lệ nghiệm thu của MVP Core mới, vì bộ tiêu chí đã được phân loại lại.

---

## 7. Giải pháp kỹ thuật (Technical Approach)

| Thành phần | Công nghệ |
|---|---|
| Frontend | React + TypeScript + Vite |
| 3D Engine | Three.js / React Three Fiber |
| WebAR | Zappar Universal AR + React Three Fiber |
| Modeling | Tự dựng low-poly trong Blender cho bọ rùa và bướm |
| Model Format | Một GLB cho mỗi sinh vật, dùng chung giữa Creature Lab và AR Explorer |
| Game Configuration | JSON |
| Hosting | Static Hosting qua HTTPS |
| Realtime | WebSocket nếu triển khai F10 |

Xem [brief tự dựng và cấu trúc cụm tháo/lắp](../public/models/README.md).

### Kiến trúc module

**World Map Module**

Quản lý các khu vực và điều hướng.

**Creature Lab Module**

Hiển thị sinh vật, xử lý tháo/lắp và kiểm tra tương tác.

**AR Explorer Module**

Mở camera khi người chơi yêu cầu, căn và khóa neo theo điểm đặt trên sàn, rồi ghi nhận tương tác với sinh vật trong lượt.

**Game Progress Module**

Quản lý kết quả, phần thưởng và tiến độ.

**Shared Content Module**

Quản lý danh sách sinh vật, mô hình, mức độ khó và dữ liệu kiến thức.

Các module AR Explorer và Game Progress nâng cao được phát triển sau phần cốt lõi, tránh tạo phụ thuộc bắt buộc giữa Creature Lab và WebAR.

---

## 8. Phân tích khả thi (Feasibility Analysis)

### Khả thi kỹ thuật

Các chức năng World Map và tương tác 3D có tính khả thi cao khi sử dụng công nghệ web hiện có.

Khó khăn chính nằm ở:

- Thiết kế mô hình 3D gồm các bộ phận độc lập.
- Xây dựng thao tác tháo/lắp dễ sử dụng.
- Duy trì hiệu năng trên thiết bị.
- Kiểm tra camera, hiệu năng và độ ổn định của neo trên iPhone demo trong điều kiện gian hàng.

### Khả thi vận hành

Gian hàng cần laptop, màn hình trình chiếu và thiết bị điều khiển.

Để triển khai AR, chuẩn bị QR, dấu căn trên sàn, kết nối mạng và iPhone do BTC bố trí. Kiểm tra độ ổn định của neo dưới ánh sáng thực tế.

### Khả thi kinh tế

Chi phí được tối ưu bằng cách sử dụng thư viện web mã nguồn mở và tận dụng thiết bị có sẵn.

MVP Core không phụ thuộc vào phần cứng IoT hoặc dịch vụ backend trả phí.

---

## 9. Lộ trình thực hiện (Implementation Roadmap)

| Phase | Công việc | Kết quả |
|---|---|---|
| 1 — Core Foundation | World Map và 3D viewer, bắt đầu với bọ rùa | Mở và quan sát bọ rùa trong Lab |
| 2 — Creature Gameplay | Hoàn chỉnh tháo/lắp bọ rùa, rồi áp dụng cho bướm | F01–F04 cho cả hai sinh vật |
| 3 — Core Validation | Kiểm thử gameplay và hiệu năng của cả hai bài | Nghiệm thu bọ rùa và bướm trong Creature Lab |
| 4 — WebAR Extension | Thử mẫu một lá từ QR. Sau khi đạt 4/5 lượt thử neo, dựng cảnh hai sinh vật và nghiệm thu chơi lại | F05–F08 |
| 5 — Experience Enhancement | Phần thưởng, đồng bộ và bộ sưu tập | F09–F11 |
| 6 — Booth Deployment | Kiểm thử cùng học sinh, tối ưu và chuẩn bị gian hàng | Bản triển khai sự kiện |

**Ưu tiên:** Phase 1–3 bắt buộc. Phase 4–5 triển khai theo thời gian và nguồn lực. Phase 6 áp dụng cho phạm vi tính năng thực tế được chọn đưa vào gian hàng.

Thời lượng tham khảo là 2–3 tuần cho Core và thêm 4–5 tuần cho các tính năng mở rộng, với nhóm có kinh nghiệm web cơ bản. Đây là ước lượng cần điều chỉnh theo nhân lực và tài nguyên 3D sẵn có.

---

## 10. Rủi ro (Risk Management)

| Rủi ro | Mức độ | Phương án |
|---|---|---|
| Khó tạo mô hình có thể tách/lắp | Cao | Kiểm thử một sinh vật mẫu trước |
| Gameplay khó với học sinh nhỏ | Cao | Snap-to-Position và hướng dẫn trực quan |
| WebAR không ổn định | Cao | Giữ WebAR ở mức Should Have |
| Mô hình nặng, giật lag | Trung bình | Low-poly và tối ưu asset |
| Phạm vi phát triển quá rộng | Cao | Ưu tiên F01–F04 |
| Thiếu thiết bị tại gian hàng | Trung bình | Tận dụng, mượn và chuẩn bị dự phòng |

---

## 11. Định hướng mở rộng (Future Development)

Sau khi sản phẩm đã có gameplay 3D ổn định, BioQuest có thể phát triển theo các hướng:

- Bổ sung khu vực và sinh vật.
- Tạo nhiều dạng nhiệm vụ tương tác.
- Hoàn thiện AR Explorer với các trạm khám phá.
- Thêm tương tác chạm để sinh vật chạy đi.
- Thêm hệ thống huy hiệu và bộ sưu tập.
- Đồng bộ tiến độ giữa điện thoại và máy tính.
- Kết nối robot hoặc xe thám hiểm IoT.

---

## 12. Kết luận (Conclusion)

BioQuest là dự án gian hàng trải nghiệm khoa học được xây dựng trên ý tưởng kết hợp bản đồ khám phá, mô hình sinh vật 3D và thực tế tăng cường.

**MVP Core tập trung vào việc chứng minh trải nghiệm khám phá và tháo/lắp sinh vật 3D**, với bốn chức năng bắt buộc F01–F04.

Những tính năng từ F05 trở đi, bao gồm toàn bộ WebAR, được phân loại là Should Have để giữ khả năng mở rộng mà không tạo rủi ro cho việc hoàn thành phần cốt lõi.

Chiến lược này cho phép nhóm sớm tạo ra một sản phẩm chơi được, sau đó cải thiện trải nghiệm theo nguồn lực thực tế, hướng tới một gian hàng khoa học tương tác hấp dẫn và có thể tái sử dụng cho nhiều sự kiện giáo dục.
