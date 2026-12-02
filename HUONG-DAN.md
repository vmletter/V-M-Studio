# V/M Studio

## Chạy và lưu trữ phiên bản web

Thư mục `web/` chứa phiên bản chạy được của ứng dụng. Đưa toàn bộ thư mục này lên một dịch vụ lưu trữ web tĩnh có HTTPS. Chọn `web/` làm thư mục xuất bản. Không cần lệnh build, máy chủ ứng dụng hay cơ sở dữ liệu. Giữ nguyên cấu trúc thư mục để ứng dụng tải đúng phông chữ và biểu tượng.

Trên iPhone, mở địa chỉ HTTPS trong Safari, chọn **Chia sẻ → Thêm vào Màn hình chính**. Nếu có tùy chọn **Mở dưới dạng ứng dụng web**, hãy bật tùy chọn đó.

Nội dung nhập chỉ tồn tại trong phiên đang dùng. Tải lại trang sẽ làm trống ô nội dung. Hãy xuất PNG trước khi tải lại hoặc đóng ứng dụng. Tùy chọn căn lề, khung, nền và kiểu chữ được lưu cục bộ trong trình duyệt.

## Quản lý về lâu dài

1. Đưa thư mục này vào một kho Git do bạn sở hữu. Lưu một bản ZIP dự phòng mỗi lần phát hành.
2. Dùng tài khoản lưu trữ và tên miền do bạn hoặc tổ chức của bạn quản lý. Nếu phát hành công khai, kiểm tra quyền truy cập của liên kết từ một cửa sổ riêng tư trước khi chia sẻ.
3. Mỗi lần cập nhật, thử trên iPhone các bước mở trang, nhập chữ, chọn tỉ lệ, căn lề và lưu PNG. Đánh dấu phiên bản đã phát hành trong Git để có thể quay lại khi cần.

Bản đang chạy trên ChatGPT Sites có quyền truy cập riêng tư. Đường dẫn này và bản có thể triển khai từ thư mục `web/` là hai cách sử dụng riêng.

## Nếu muốn đưa lên App Store

Chuẩn bị một dự án iOS, tài khoản Apple Developer và một máy Mac có Xcode. Tạo hồ sơ V/M Studio trong App Store Connect, dành thời gian thử trên thiết bị qua TestFlight, chuẩn bị ảnh chụp đúng kích thước, biểu tượng, URL hỗ trợ và thông tin quyền riêng tư, rồi gửi Apple xét duyệt.

Apple xét tiêu chí **Minimum Functionality**. Một bản iOS chỉ bọc trang web hiện tại có thể bị từ chối, nên thiết kế chức năng hữu ích trên iPhone và kiểm tra hướng dẫn trước khi gửi. Biểu tượng PNG 1024 × 1024 đi kèm có thể dùng khi chuẩn bị bản iOS. Ảnh giao diện điện thoại đi kèm là ảnh xem trước của bản web.

- [Apple Developer Program](https://developer.apple.com/programs/)
- [App Store Connect](https://developer.apple.com/app-store-connect/)
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)
