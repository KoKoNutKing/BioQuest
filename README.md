# BioQuest

BioQuest là trò chơi giáo dục cho gian hàng khoa học, giúp học sinh tiểu học và THCS khám phá sinh vật qua mô hình 3D. MVP Core triển khai bọ rùa trước, sau đó nghiệm thu cả bài bọ rùa và bài bướm trong Creature Lab. AR Explorer bắt đầu sau khi cả hai bài đạt nghiệm thu.

Ứng dụng hiện có màn hình chọn khu vực, bản xem trước 3D và nguyên mẫu kéo thả để lắp bọ rùa trong Tiny Forest. Luồng tháo bọ rùa, bài bướm và hai mô hình GLB thuộc phần việc Creature Lab. Blue Ocean dành cho đợt mở rộng khu vực.

## Chạy trên máy

Cần Node.js `^20.19.0 || >=22.12.0` và npm.

```sh
npm install
npm run dev
```

Mở URL Vite in ra trong terminal. Dùng `npm run build` để kiểm tra TypeScript và xuất bản build vào `dist/`. Dùng `npm run preview` để xem bản build trên máy.

## Cấu trúc

```text
docs/                       Proposal, phạm vi MVP và kiến trúc
public/models/              Vị trí dành cho mô hình GLB
src/content/                Dữ liệu khu vực và sinh vật
src/features/world-map/     Màn hình chọn khu vực
src/features/creature-lab/  Màn hình quan sát sinh vật 3D
```

Xem [mục lục tài liệu](docs/README.md) để bắt đầu phát triển MVP.
