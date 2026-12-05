# Căn cứ và quyết định

- **Dùng suite sẵn có.** `tests/forest-expedition.test.mjs` kiểm bố cục theo seed, mở vùng, mất và phục hồi pose, kết quả lặp, lưu sổ và node GLB. `tests/webar.test.ts` kiểm URL QR, mặt nền, pose, hit test và di chuyển. Cả hai chạy chung đạt 23/23. Chỉ bổ sung kiểm tra khi có khoảng trống cụ thể.
- **Ưu tiên Safari iPhone cho AR.** [Biên bản Onirix](../../docs/nghiem-thu/tiny-forest-onirix.md) ghi từng gặp HTTP 403 trên hotspot, trong khi Chrome có camera mô phỏng đã vào bước quét nền ở môi trường khác. Kiểm tra lại host giấy phép, HTTPS, SDK và GLB trước khi chẩn đoán logic. Đây là bằng chứng lịch sử.
- **Giữ bài Lab làm chuẩn nghiệm thu desktop.** [MVP](../../docs/mvp.md) quy định AC01–AC04 cho bọ rùa và bướm. Bài cua được kiểm tra nhanh vì đã có đường vào Blue Ocean.
