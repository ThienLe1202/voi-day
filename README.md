# Vơi Đầy

Bản mẫu web giúp chủ shop quần áo và giày thể thao quản lý bốn kênh bán ở cùng một nơi: cửa hàng, web riêng, Shopee và TikTok Shop. Mọi kênh dùng chung một kho và một danh sách đơn, tiền từ đơn hàng nối thẳng vào dự báo quỹ.

**[Mở web chạy thử](https://thienle1202.github.io/voi-day/)**

Đây là dự án cá nhân làm cho portfolio UI/UX.

![Trang chủ của chủ shop](docs/trang-chu.png)

## Bài toán

Shop bán nhiều kênh thường phải mở từng nơi để xem đơn, đếm tồn và cộng tiền. Hai việc dễ sai nhất là bán trùng món đã hết ở kênh khác, và không biết trước ngày quỹ sắp cạn vì tiền từ sàn về chậm. Đây là giả định của dự án, chưa được kiểm chứng bằng phỏng vấn chủ shop.

## Cách giải quyết

- **Một kho cho mọi kênh.** Web chỉ ra kênh nào đang hiện nhiều hơn số còn bán được, để sửa trước khi khách đặt trúng hàng đã hết.
- **Cảnh báo mở thẳng tới việc cần làm.** Bấm số đơn cần xử lý là tới đúng danh sách đó.
- **Dự báo quỹ.** Tiền sàn sắp trả, tiền nhập hàng, lương và mặt bằng nằm trên một biểu đồ. Kéo cột để thử dời ngày chi.
- **Hai vai trò.** Chủ shop thấy mọi số liệu. Nhân viên chỉ thấy phần cần cho ca của mình, không thấy giá vốn và tổng doanh thu.

| Kênh bán | Dự báo quỹ |
| --- | --- |
| ![So sánh các kênh bán](docs/kenh-ban.png) | ![Dự báo quỹ](docs/du-bao.png) |

![Trang chủ, bán tại quầy và đóng gói trên điện thoại](docs/dien-thoai.png)

## Nên thử gì

1. Mở **Kênh bán**: TikTok Shop đang lệch tồn, bấm Đồng bộ để sửa.
2. Mở **Dự báo**, kéo một khoản chi sang ngày khác và xem quỹ thay đổi.
3. Bấm avatar ở góc trên bên phải, chọn nhân viên đang đứng ca, rồi bán một đơn tại quầy.

Đổi vai không cần đăng nhập. Mọi thay đổi chỉ lưu trong trình duyệt của người xem.

## Hai phiên bản

Cùng một địa chỉ và cùng dữ liệu, giao diện tự đổi theo khổ màn hình.

- **Web cho máy tính:** thanh bên, bảng và khung chi tiết cạnh danh sách.
- **App cho điện thoại (từ 860px trở xuống):** chủ shop và nhân viên cùng dùng bộ component riêng với thanh tab ở đáy, tab trang ngay dưới thanh đầu, trang con trượt ngang, bảng trượt từ đáy và nút lùi của máy.

## Chạy trên máy

Cần Node.js 22 trở lên.

```
npm install
npm run dev      # chạy trên máy
npm run build    # kiểm tra kiểu và xuất ra dist/
npm run format   # định dạng mã bằng Prettier
```

Công nghệ: React, TypeScript, Vite, Tailwind CSS, [shadcn/ui](https://ui.shadcn.com) (bản Radix), icon [Phosphor](https://phosphoricons.com), font Inter.

## Cấu trúc mã

| Nơi | Nội dung |
| --- | --- |
| `src/App.tsx`, `src/StaffApp.tsx` | Khung trang và điều hướng của chủ shop, của nhân viên |
| `src/shop.ts`, `src/data.ts` | Đơn hàng, tồn kho, thu chi và cách tính dự báo |
| `src/channels.ts`, `src/store.ts` | Kênh bán và đồng bộ, ca bán và két tiền |
| `src/undo.ts` | Hoàn tác đúng một thao tác, giữ nguyên thay đổi làm sau đó |
| `src/sample.ts` | Dữ liệu mẫu |
| `src/Home.tsx`, `src/Orders.tsx`, `src/Products.tsx`... | Mỗi màn hình một tệp |
| `src/components/mobile/` | Bộ component cho điện thoại: thanh tab, trang con, bảng trượt, dòng danh sách, thẻ lọc, thanh hành động |
| `src/mobile/` | Các màn dựng riêng cho điện thoại |
| `src/components/ui/` | Component shadcn/ui |
| `src/theme.css`, `src/shadcn.css` | Biến màu sáng và tối, cỡ chữ, bo góc |
| `src/photos/` | Ảnh sản phẩm, ghép với từng màu trong `src/photos.ts` |

## Dữ liệu và ảnh

Shop, khách hàng, đơn hàng, số tiền và các hãng Vunaro, Kandrel, Ozuvi, Halvex, Tirosa, Brundo đều là hư cấu. Việc đồng bộ với sàn là mô phỏng. Dự án không liên kết với Shopee hay TikTok Shop.

Ảnh sản phẩm do chủ dự án cung cấp. Danh sách ảnh ghi ở [src/photos/NGUON.md](src/photos/NGUON.md).
