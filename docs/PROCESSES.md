# Quy trình Vận hành & Phát hành (v4.0)

Tài liệu mô tả quy trình khởi tạo, bảo mật, vận hành CMS và luồng phát hành mã nguồn của **Helios Space**.

---

## 1. Khởi tạo môi trường

1. Tạo project **Supabase** và chạy toàn bộ `supabase/schema.sql` trong SQL Editor.
2. Tạo bucket **Cloudflare R2** và API Token có quyền Object Read & Write cho bucket đó.
3. Sao chép `.env.example` thành `.env`, điền đầy đủ khóa Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`), R2, tài khoản Admin và `SESSION_SECRET`.
4. Khởi chạy môi trường local bằng **Podman Compose** (tự cô lập `pnpm_store`, `node_modules`, `.next` và bật sẵn hot reload): `podman compose up -d --build` (lần đầu hoặc sau khi đổi `Dockerfile`), sau đó dùng `podman compose up -d`.

---

## 2. Xác thực & Bảo mật Admin

1. Mở `/auth` để đăng nhập.
2. Server chỉ chấp nhận **một** nguồn mật khẩu (`ADMIN_PASSWORD_HASH` ở production hoặc `ADMIN_PASSWORD` ở local dev), so sánh username và SHA-256 theo thời gian cố định (`safeEqual`).
3. Cơ chế chống dò mật khẩu giới hạn tối đa **5 lần thất bại trong 15 phút** cho mỗi địa chỉ IP; vượt ngưỡng sẽ trả `429 Too Many Requests` kèm header `Retry-After`.
4. Phiên hợp lệ được ký bằng HMAC-SHA256 và lưu trong cookie HTTP-only để bảo vệ mọi route `/admin*`, `/faq/admin*` và `/api/admin*`.

---

## 3. Soạn thảo, Upload (`.mdx`) & Xuất bản bài viết

1. Từ `/admin` (nhóm **Bài viết & Bản nháp**), quản trị viên có 3 lối vào chính:
   - **Bài viết mới**: Mở `PostEditorModal` (hoặc `/admin/posts/new`).
   - **Upload Post (`.mdx`)**: Kéo thả hoặc chọn tệp `.mdx` / `.md` chuẩn bị sẵn; hệ thống tự động tách YAML Frontmatter (hoặc tiêu đề `# H1` đầu tiên) và lưu dưới dạng **Bản nháp (Draft)**. Có thể tải tệp mẫu `post-template.mdx` ngay tại modal.
   - **Tìm kiếm, Chỉnh sửa & Xóa**: Tìm nhanh hoặc lọc nâng cao theo từ khóa, danh mục, mức độ, kiểu bài, trạng thái và thẻ để sửa hoặc xóa. URL `/admin/posts/[id]/edit` hỗ trợ cả `id` số lẫn `slug` của bài nháp.
2. Trình soạn thảo hỗ trợ 2 cột **Live Preview** trên desktop (kéo giãn tỷ lệ linh hoạt) và chuyển tab **Soạn thảo / Xem trước** trên mobile.
3. Với bài thuộc **Series**, chọn chuỗi bài (hoặc tạo mới bằng nút `+`), kiểm tra các số thứ tự đã sử dụng để tránh trùng `409 Conflict`. Khi chuyển bài về **Độc lập**, `series_id` và `series_order` tự động được xóa khi lưu.
4. Khi lưu hoặc xuất bản, cache được revalidate ngay cho trang chủ, `/post`, `/post/[slug]`, `/category/[type]` và `/tag/[slug]`.

---

## 4. Quản lý Tài liệu Hệ thống (`/docs`)

1. Trang `/docs` (Documentation Hub) hiển thị hướng dẫn cú pháp Markdown & MDX cùng danh sách chủ đề trong `site_settings` (`key = 'docs_config'`).
2. Nhấn **Chỉnh sửa tài liệu Docs** tại `/admin` hoặc nút **Sửa** trực tiếp trên `/docs` để mở `DocsEditorModal`.
3. Hỗ trợ thêm/xóa mục tài liệu (có hộp thoại xác nhận), đảm bảo `slug` không trùng lặp, xem trước MDX trực tiếp, chèn ảnh từ R2 và nút **Khôi phục mặc định** lấy từ `DEFAULT_DOCS_CONFIG`.
4. Sau khi lưu qua `PUT /api/admin/docs`, nội dung `/docs` được revalidate tức thì.

---

## 5. Quản lý Danh mục, Series & Thẻ

- **Danh mục (`Category`)**: Hiển thị hàng pill tóm tắt tại `/admin`, bấm vào để mở trình tìm kiếm nâng cao, thêm/sửa hoặc xóa. Không thể xóa danh mục đang có bài viết (`post_count > 0`).
- **Chuỗi bài (`Series`)**: Tạo, chỉnh sửa tên/slug/mô tả và tìm kiếm có phân trang. Chỉ xóa được khi không còn bài viết liên kết.
- **Thẻ (`Tag`)**: Tạo nhanh ngay trong trình soạn thảo bài viết hoặc quản lý tập trung tại `/admin`. Khi sửa/xóa, trạng thái chọn trên thanh quản lý tự động đồng bộ theo dữ liệu mới.

---

## 6. Thư viện Media (Cloudflare R2)

1. Quản lý tại `/admin/bucket` hoặc qua `MediaPickerModal` trong trình soạn thảo.
2. Backend kiểm tra định dạng ảnh thực tế bằng **magic bytes** (`PNG`, `JPEG`, `GIF`, `WebP`, `AVIF`; tối đa `10 MB`) và từ chối `SVG` để ngăn XSS cùng origin.
3. Tải lên giữ nguyên tên tệp gốc (tự bật hộp thoại đổi tên và cảnh báo chưa lưu nếu phát hiện trùng tên), hỗ trợ kéo thả tệp trực tiếp vào vùng thư mục; menu chuột phải đầy đủ cho tệp/thư mục (đổi tên, xóa, mở tab mới, sao chép URL, di chuyển sang thư mục khác); thống kê dung lượng toàn bucket và tự động làm mới revision ảnh overlay khi thay đổi tệp.
4. Lưu ý: URL đã chèn trong nội dung bài viết không tự động đổi khi đổi tên hoặc xóa tệp trên R2.

---

## 7. Cài đặt Giao diện & Cơ sở dữ liệu

### Cài đặt trang (`site_settings`)
- **Màu chủ đề (Accent Color)**: Nhập mã `#RRGGBB`, chọn nhanh từ bảng màu gợi ý hoặc khôi phục màu mặc định; hỗ trợ **Hoàn tác** / **Lưu** và tự động tính sắc độ tương phản trong không gian `oklab` cho cả Dark và Light mode.
- **Banner thông báo**: Cấu hình bật/tắt, chỉnh sửa tách gọn theo 3 tab (**Nội dung**, **Màu sắc**, **Hiển thị**), xem trước trực tiếp trên toàn màn hình qua nút **Nhấn để xem trước Banner**, hỗ trợ nội dung song ngữ Việt/Anh đã làm sạch bằng `sanitizeBannerHtml`, dải gradient 3 màu, chiều cao, cooldown và kiểm tra URL an toàn (`isSafeUrl`).
- **Hiệu ứng phủ toàn trang (`Overlay Effects`)**: Quản lý tập trung bằng YAML khai báo (`apiVersion: v1`) cho 3 loại `Particle`, `Crewmate` và `Sticky` trên tầng `OverlayEffectsLayer` (`pointer-events-none`, tự sắp xếp theo `Z-index`); hỗ trợ sprite sheet tối đa `1024` frame / `60` fps, trình soạn thảo tô màu cú pháp YAML kèm cảnh báo ngưỡng khuyến nghị & nút chọn asset nội tuyến từ R2, xem trước khung 16:9 tạm dừng hiệu ứng nền, chế độ xem thẻ (`3`/trang) hoặc danh sách gọn (`8`/trang), cache phiên qua `AdminCacheContext`, và menu bật/tắt nhanh cho người đọc trên Header.

### Cơ sở dữ liệu (`/admin/database`)
- Chuyển đổi giữa **Bảng dữ liệu** (sắp xếp theo từng cột) và **Sơ đồ quan hệ ER** trực quan (`@xyflow/react` v13, tự động đồng bộ giao diện Dark/Light).

---

## 8. Kiểm tra chất lượng trước khi phát hành

```bash
# Kiểm tra đầy đủ (TypeScript + ESLint + Next.js Production Build)
pnpm check

# Kiểm tra mã dư thừa & unused exports
pnpm knip
```

Hoặc chạy trong container Podman: `podman compose exec web pnpm check`.

---

## 9. Quy trình Git & CI/CD

### Nhánh làm việc
- `main`: Mã nguồn ổn định chạy trên Production; luôn gắn tag `vX.Y.Z` khi phát hành. Không commit trực tiếp.
- `develop`: Nhánh tích hợp tính năng mới từ `feature/*` và tạo PR phát hành thẳng vào `main`.
- `hotfix/vX.Y.Z`: Nhánh vá lỗi khẩn cấp tách từ `main`; sau khi sửa xong tạo PR trực tiếp vào `main`.

```text
main ────────────────────────● (v3.3.0) ───────────────● (v3.3.1) ───
      \                     / \                       / \
hotfix \───────────────────/   \                     /   \
        \                       \   (auto sync)     /     \ (auto sync)
develop ─●───────────────────────●─────────────────●───────●─────────
          \                     /                 /
feature    \───●───────────────/                 /
```

### Luồng Release (`develop` → `main`)
1. Chạy `pnpm check`, nâng `"version"` trong `package.json` và đẩy lên `develop`.
2. Tạo 1 PR từ `develop` vào `main`.
3. Chờ **CI Quality Gate (`ci.yml`)** (`Lint & Build`: chạy song song `eslint --cache` và `next build --turbopack` kèm cache `.next/cache` + `.eslintcache`).
4. Merge PR vào `main`: **Automated Release (`release.yml`)** tự động tạo Git Tag `vX.Y.Z`, phát hành **GitHub Release** kèm `Full Changelog` và tự động back-merge `main` về `develop` (nếu có conflict hoặc nhánh `develop` bị khóa push sẽ tự mở PR đồng bộ).

### Luồng Hotfix (`main` → `hotfix/*` → `main`)
1. `git checkout -b hotfix/vX.Y.Z main`, sửa lỗi, tăng PATCH version và chạy `pnpm check`.
2. Mở 1 PR trực tiếp vào `main`; CI `ci.yml` chạy 1 lần duy nhất (`Lint & Build`) trước khi merge.
3. Sau khi merge vào `main`, `release.yml` tự động phát hành tag/release mới và back-merge `main` về `develop`; sau đó xóa nhánh `hotfix/vX.Y.Z`.
