# Mô hình GLB

## Mô hình dựng bằng Three.js

Chạy `node scripts/build-forest-models.mjs` từ gốc repo để xuất lại các mô hình low-poly. Truyền tên như `crab` để chỉ xuất một mô hình. Tiny Forest AR dùng lại GLB của Creature Lab. Mỗi bài trong Lab có ba node thao tác.

| GLB | Các node trong Creature Lab |
| --- | --- |
| `snail.glb` | Vỏ `shell`, chân cơ `foot`, xúc tu `tentacles` |
| `grasshopper.glb` | Râu `antennae`, chân sau `hind_legs`, cánh `wings` |
| `dragonfly.glb` | Mắt kép `eyes`, hai đôi cánh `wings`, bụng `abdomen` |
| `crab.glb` | Mai `carapace`, đôi càng `claws`, cụm tám chân bò `walking_legs` |

## Brief tự dựng bọ rùa và bướm

Dựng trong Blender dựa trên hình dáng của [bọ rùa](../../src/features/creature-lab/LadybugPreview.tsx) và [bướm](../../src/features/creature-map/CreatureModels.tsx) hiện có trong BioQuest. Làm bọ rùa trước để kiểm tra thao tác tháo/lắp, sau đó dùng cùng quy trình cho bướm.

Cả hai theo phong cách **low-poly cách điệu**. Dùng hình khối và mảng màu rõ, giữ các đặc điểm giải phẫu cần quan sát. Ưu tiên dáng dễ nhận ra trên điện thoại và các cụm đủ rõ để chọn, kéo trong Lab.

| Sinh vật | Hình dáng và màu sắc | Phần cố định | Ba cụm tháo/lắp |
| --- | --- | --- | --- |
| Bọ rùa | Dáng tròn, cặp cánh cứng đỏ có chấm đen và đường ráp giữa. Sáu chân nhìn rõ. | Thân | Đầu (`head`), cặp cánh cứng (`shell`), cụm sáu chân (`legs`). |
| Bướm | Cánh tím, viền đậm và mảng màu sáng. Phân biệt rõ cánh trước và cánh sau ở mỗi bên. | Đầu và thân | Cụm cánh trái (`wing_left`), cụm cánh phải (`wing_right`), cụm sáu chân (`legs`). Mỗi cụm cánh gồm một cánh trước và một cánh sau. |

## Một GLB cho mỗi sinh vật

- Giữ file `.blend` làm nguồn có thể chỉnh sửa. Đặt bản xuất tối ưu cho web trong thư mục này, dự kiến là `ladybug.glb` và `butterfly.glb`.
- Xuất ở **tư thế đã lắp hoàn chỉnh**. Mỗi cụm thao tác có một node riêng với tên ổn định. Kiểm tra tên node, trục, tỉ lệ và điểm xoay sau khi xuất. Di chuyển từng cụm để kiểm tra cụm tách riêng và khi đặt về transform gốc thì khớp lại đúng chỗ.
- **Creature Lab** dùng các node để chọn, tháo và kéo từng cụm. Transform gốc của cụm là vị trí đích khi lắp. **AR Explorer** tải cùng GLB ở tư thế đã lắp và điều chỉnh tỉ lệ hiển thị theo hình mốc trong cảnh AR.
- Kiểm tra dáng và các cụm trong trình xem web khi nghiệm thu cả hai bài Creature Lab. Khi triển khai AR, kiểm tra lại hai GLB trên điện thoại BTC theo [checklist gian hàng](../../docs/mvp.md#ar-explorer-tại-gian-hàng-btc).
