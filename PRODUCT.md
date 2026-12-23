# Product

<!-- impeccable:product-schema 1 -->

> Mục ghi "(suy luận)" được rút ra từ mã nguồn hoặc bối cảnh, chưa được kiểm chứng.

## Platform

web

## Users

- **Chính: chủ shop** bán quần áo và giày thể thao, nhập hàng của các brand về bán lại. Giao diện hiện tại dành cho họ và hiện đầy đủ mọi số liệu.
- **Phụ: nhân viên shop.** Có giao diện riêng với quyền thấp hơn: không thấy tổng doanh thu, giá vốn hay đối tác nhập hàng. Chốt ca là việc của nhân viên.
- Tình huống dùng (suy luận): chủ shop xem nhanh trong ngày để biết việc nào cần xử lý, trên cả máy tính và điện thoại.

## Product Purpose

Quản lý phần lớn hoạt động của các kênh bán và tình hình cửa hàng offline ở cùng một nơi.

Đây là dự án cá nhân cho portfolio UI/UX. Thành công (suy luận): người xem portfolio hiểu được bài toán vận hành đa kênh và cách giải quyết qua một bản chạy thử được.

## Positioning

Bốn kênh dùng chung một kho và một danh sách đơn. Tiền từ đơn hàng nối thẳng vào dự báo quỹ, nên chủ shop thấy trước ngày quỹ sắp cạn. (suy luận về điểm khác biệt; các chức năng này có trong mã nguồn)

## Operating Context

- Kênh bán: cửa hàng offline, web riêng, Shopee, TikTok Shop.
- Các việc chính: xử lý đơn, theo dõi tồn kho, nhập hàng từ nhà cung cấp, đăng sản phẩm lên web, ca bán và két tiền, sổ thu chi, công nợ, báo cáo theo kênh và brand.
- Có file Figma đi kèm, chia hai section Owner và Member.

## Capabilities and Constraints

- Prototype: dữ liệu là mẫu, lưu trong trình duyệt. Đồng bộ với sàn là mô phỏng.
- Ngôn ngữ giao diện là tiếng Việt, tiền tính bằng ₫. Chữ phải hiện đúng và đủ dấu tiếng Việt.
- Công nghệ: React, Vite, Tailwind, shadcn/ui (bản Radix), icon Phosphor.
- Giao diện nhân viên đã có trên web: bán tại quầy, đổi trả, đóng gói, tồn kho, ca của tôi. Đổi vai ở avatar góc trên bên phải, chưa có đăng nhập.
- Tên brand trong dữ liệu mẫu là hư cấu: Vunaro, Kandrel, Ozuvi, Halvex, Tirosa, Brundo.

## Brand Commitments

- Tên sản phẩm: Vơi Đầy.
- Web và Figma dùng chung font Inter.

## Evidence on Hand

- Dữ liệu mẫu: `src/sample.ts`. Ảnh sản phẩm minh hoạ: `src/photos/`, tác giả và giấy phép ở `src/photos/NGUON.md`.
- Shopee và TikTok Shop được nhắc tên như kênh bán, không phải quan hệ hợp tác.
- Chưa có phỏng vấn chủ shop, khách hàng thật, lời chứng thực hay số liệu kết quả. Không được tự tạo ra. Việc shop hay kẹt tiền mặt vẫn là giả định.

## Product Principles

(suy luận từ các quyết định trong dự án)

1. Một kho, một danh sách đơn: số liệu phải khớp nhau giữa mọi kênh và mọi màn.
2. Cảnh báo phải mở thẳng tới việc cần xử lý.
3. Chủ shop thấy tất cả; nhân viên chỉ thấy phần cần cho công việc của mình.
4. Số tiền phải đúng và giải thích được: không tính hai lần, ca đã chốt không tự đổi số.
