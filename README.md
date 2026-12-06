# Helios Space

Helios Space là blog cá nhân kết hợp hệ quản trị nội dung (CMS) gọn nhẹ, hiệu năng cao, xây dựng trên **Next.js 16**, **React 19**, **TypeScript**, **Supabase Postgres** và **Cloudflare R2**. Dự án chú trọng trải nghiệm đọc thoáng rõ, đồng bộ chuyển giao diện Dark/Light tức thì, đồ họa WebGL tối ưu và không gian quản trị toàn diện.

---

## Tính năng chính

### Trải nghiệm người dùng & Giao diện (UI/UX)
- **Giao diện đồng bộ & Tương tác WebGL**: Nền và điểm nhấn tương tác với **Three.js / Postprocessing** (`PixelBlast`), **OGL** (`WebThreads`, `SpecularButton`) và **Motion**, tự động tạm dừng khi ẩn khỏi viewport hoặc khi bật `prefers-reduced-motion`.
- **Chuyển đổi Dark/Light đồng bộ**: Cấu trúc CSS `@layer base` thống nhất thời gian chuyển màu và viền trên toàn hệ thống, tự động tính sắc độ tương phản `oklab` cho mọi màu accent tùy chỉnh.
- **Điều hướng nhanh & Bento Grid**: Thanh điều hướng nổi mở theo con trỏ gần Header trên `md+` (tab `Docs` chỉ hiện khi đăng nhập Admin), tìm kiếm tức thì theo tiêu đề hoặc `#tag`, trang chủ Bento Grid (`5` bài mới nhất) và lưới bài viết `12` bài/trang trên desktop (`xl:grid-cols-4`).
- **Knowledge Graph (`/post?view=graph`)**: Bên cạnh chế độ `Card` và `List` (với nhãn `Display as`), trang `/post` bổ sung chế độ **Knowledge Graph** dựng bằng Canvas 2D liên kết bài viết theo **Chủ đề**, **Series** và **Thẻ** — hỗ trợ kéo thả node, zoom/pan, bật tắt từng tầng và nhấp mở bài trực tiếp.
- **Zen Reading Mode (Desktop)**: Nút bật đặt cạnh nút `Overlay Effects` trên Header tại trang bài viết chi tiết (`/post/[slug]`), lược giản khung trang để tập trung đọc với thanh tiến độ trên đỉnh và mục lục nhanh dưới góc phải (`Esc` để thoát).
- **Hồ sơ cá nhân (`/profile`)**: Kết hợp thẻ tương tác 3D, nền sóng `GradientWaves` thích ứng cả Dark/Light mode và GitHub README được làm sạch HTML ở phía server.

### Đọc & Tài liệu hệ thống (MDX & Docs)
- **Biên dịch MDX an toàn & Code Diff**: Mở rộng Markdown với `remark-gfm`, tô màu mã nguồn **Shiki** (`rehype-pretty-code`), mặc định hiển thị **số dòng** (opt-out bằng `noLineNumbers`), **Code Diff** hỗ trợ marker nội tuyến (`// [!code ++]`, `# [!code --]`,…) và block `diff` kèm nút sao chép thông minh bỏ qua dòng đã xóa, cùng GitHub Alerts, bảng cuộn ngang và khối gập mở `<details>/<summary>`.
- **Documentation Hub (`/docs`)**: Trung tâm tài liệu chuẩn Markdown & MDX kèm mục lục tự động, hướng dẫn Overlay Effects & Configuration Presets, nút tải tệp mẫu `post-template.mdx` và nút chỉnh sửa nhanh cho quản trị viên.
- **Mục lục & Chia sẻ**: Mục lục theo dõi vị trí cuộn thời gian thực, điều hướng chuỗi bài (Series), sao chép liên kết, tải bản Markdown và tạo ảnh thẻ QR trực tiếp.

### Hệ thống Quản trị (CMS Workspace)
- **Trình soạn thảo thống nhất (`PostEditorModal`)**: Chế độ 2 cột Live Preview toàn màn hình cho cả tạo mới và chỉnh sửa bài viết (hỗ trợ cả URL bằng `slug` của bài nháp).
- **Upload bài viết (`.mdx`)**: Tự động tách YAML Frontmatter (hoặc tiêu đề `# H1` đầu tiên) để lưu thành **Bản nháp (Draft)** kèm nút tải tệp mẫu.
- **Docs Editor (`/admin` & `/docs`)**: Chỉnh sửa trực tiếp nội dung `/docs` theo từng mục với Live Preview và chèn ảnh R2, lưu qua `site_settings`.
- **Cơ sở dữ liệu & Media R2**: Xem bảng dữ liệu có sắp xếp theo cột, sơ đồ quan hệ ER tương tác bằng `@xyflow/react` v13, cùng trình quản lý **Cloudflare R2** giữ nguyên tên tệp khi upload (kèm hộp thoại xử lý trùng tên), kéo thả tải lên, menu chuột phải (đổi tên, di chuyển thư mục, sao chép URL, xóa) và kiểm tra magic bytes.
- **Cài đặt hệ thống & Configuration Presets**: Đổi màu Accent toàn trang, cấu hình Banner song ngữ có xem trước toàn màn hình, hỗ trợ **Sửa/Upload YAML** (`settings/v1`), quản lý **Overlay Effects** YAML (`v1`) bố cục 2 cột rộng rãi và bảng **Configuration Presets** (`presets/v1`) cho phép lưu nhanh trạng thái hiện tại, gắn badge `Current`, áp dụng tức thì hoặc chọn *Chỉ lưu / Lưu & Áp dụng* khi sửa preset.

### Bảo mật & Vận hành
- **Xác thực Admin & Chống Brute-force**: Cookie phiên HMAC-SHA256 HTTP-only so sánh thời gian cố định (`timingSafeEqual`), kết hợp giới hạn tần suất đăng nhập sai theo IP (`429` + `Retry-After`).
- **Kiểm soát đầu vào & Bộ nhớ đệm**: Làm sạch HTML cho Banner và GitHub README; xác thực định dạng ảnh thực (`PNG`, `JPEG`, `GIF`, `WebP`, `AVIF`, chặn SVG); tối ưu cache phiên làm việc trên Admin Workspace và đa ngôn ngữ **Tiếng Việt / English**.

---

## Công nghệ sử dụng

| Lớp | Công nghệ |
| --- | --- |
| **Framework & Core** | Next.js 16 (App Router), React 19, TypeScript 6 |
| **Styling & UI** | Tailwind CSS 4, Radix UI, Lucide React, next-themes |
| **Đồ họa & Chuyển động** | Motion, Three.js, Postprocessing, OGL, GSAP |
| **Cơ sở dữ liệu & Sơ đồ** | Supabase Postgres (RLS), `@xyflow/react` 13 |
| **Lưu trữ Media** | Cloudflare R2 (`@aws-sdk/client-s3`) |
| **Nội dung & Bảo mật** | `next-mdx-remote`, Shiki, `remark-gfm`, `marked`, `yaml` |
| **Đa ngôn ngữ** | `next-intl` (Tiếng Việt / English) |
| **Quản lý gói** | `pnpm` 12 |

---

## Cấu trúc mã nguồn

```text
src/
├── app/                   # App Router pages & API routes (/admin, /api, /docs, /post, /profile, /faq)
├── components/
│   ├── features/
│   │   ├── admin/         # CMS Workspace, modals, bucket, overlay-effects, site-settings & ER Diagram
│   │   ├── docs/          # Documentation Hub (/docs)
│   │   ├── faq/           # Trang Hỏi & Đáp (/faq, /faq/admin)
│   │   ├── home/          # HomeHero & RecentPostsBento
│   │   ├── post/          # PostCard, PostListClient, PostKnowledgeGraph, ZenPostShell, TOC & ShareQR
│   │   └── profile/       # ProfileView & ProfileReadme
│   ├── layout/            # AppShell, Banner, Header (+ ZenReadingButton), NavigationPanel, OverlayEffectsLayer, Footer
│   ├── overlay-effects/   # Bộ dựng hiệu ứng Particle, Crewmate & Sticky
│   └── ui/                # Button, Select, MultiSelect, ToggleSwitch, CodeBlock (+ diff), WebGL & hiệu ứng UI
├── config/                # Cấu hình điều hướng, site settings, presets/v1 & đặc tả Overlay Effects
├── contexts/              # UserContext, SiteSettingsContext, PostFilterContext, AdminCacheContext, OverlayEffectsContext, ZenReadingContext
├── data/                  # Tài liệu mặc định hệ thống (docs-content.ts) & fallback profile
├── hooks/                 # Custom hooks (usePostForm, useEscapeKey, useResizablePanel,…)
├── i18n/                  # Cấu hình đa ngôn ngữ (vi / en)
├── lib/                   # Auth/rate-limit, HTML sanitizer, DB helpers, R2 storage, MDX/diff & YAML validators
└── types/                 # Định nghĩa kiểu TypeScript dùng chung

messages/                  # Từ điển song ngữ vi.json & en.json
supabase/schema.sql        # Schema Postgres, trigger, index và RLS
```

---

## Cài đặt & Khởi chạy (Podman Compose)

Môi trường phát triển chuẩn được đóng gói trong container (`Dockerfile` + `compose.yaml`) giúp cô lập hoàn toàn `pnpm_store`, `node_modules` và `.next` vào volume riêng — giữ thư mục máy host luôn sạch và hỗ trợ **hot reload** tự động.

Yêu cầu máy host chỉ cần cài `podman` và `podman-compose`.

```bash
# Tạo .env nếu chưa có và điền đầy đủ biến môi trường
cp .env.example .env

# Lần đầu (hoặc sau khi đổi Dockerfile / pnpm-lock.yaml): build image & khởi chạy nền
podman compose up -d --build

# Những lần sau: khởi chạy ngay với hot reload trên http://localhost:3456
podman compose up -d

# Xem log dev server
podman compose logs -f web

# Chạy kiểm tra typecheck, lint và build bên trong container
podman compose exec web pnpm check

# Dừng container (dùng thêm -v nếu muốn xóa sạch volume cache)
podman compose down
```

---

## Biến môi trường (`.env`)

| Biến | Bắt buộc | Mục đích |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Có | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Có | Public key truy vấn dữ liệu theo RLS |
| `SUPABASE_SECRET_KEY` | Có (CMS) | Secret key cho quyền ghi server-side |
| `NEXT_PUBLIC_SITE_URL` | Production | URL gốc cho metadata, Open Graph & chia sẻ |
| `ADMIN_USERNAME` | Có | Tên đăng nhập admin duy nhất |
| `ADMIN_DISPLAY_NAME` | Không | Tên tác giả hiển thị trên giao diện |
| `ADMIN_PASSWORD` | Dev | Mật khẩu plain-text (chỉ dùng môi trường dev) |
| `ADMIN_PASSWORD_HASH` | Production | Chuỗi băm SHA-256 hex 64 ký tự |
| `SESSION_SECRET` | Production | Khóa bí mật ký session cookie HMAC-SHA256 |
| `R2_ENDPOINT` | Có | S3 Endpoint của Cloudflare R2 |
| `R2_BUCKET_NAME` | Có | Tên bucket R2 |
| `R2_ACCESS_KEY_ID` | Có | Access key ID của R2 API Token |
| `R2_SECRET_ACCESS_KEY` | Có | Secret access key của R2 API Token |
| `R2_PUBLIC_URL` | Không | Custom domain public liên kết bucket R2 |
| `ALLOWED_DEV_ORIGINS` | Không | Danh sách hostname dev bổ sung cho `allowedDevOrigins` (phân tách dấu phẩy) |

> [!TIP]
> Tạo nhanh mã băm mật khẩu và session secret:
> ```bash
> printf '%s' 'your-password' | sha256sum
> openssl rand -hex 32
> ```

---

## Scripts thường dùng

| Lệnh | Chức năng |
| --- | --- |
| `pnpm dev` | Chạy dev server tại cổng `3456` |
| `pnpm build` | Đóng gói ứng dụng cho production bằng Turbopack (`next build --turbopack`) |
| `pnpm start` | Chạy production server sau khi build |
| `pnpm lint` | Kiểm tra quy chuẩn mã nguồn với ESLint |
| `pnpm typecheck` | Kiểm tra kiểu TypeScript (`tsc --noEmit`) |
| `pnpm knip` | Quét tệp, export và dependency dư thừa |
| `pnpm check` | Chạy tuần tự `typecheck`, `lint` và `build` |

---

## Tài liệu chi tiết

- [Hướng dẫn viết bài & Cú pháp MDX](docs/INSTRUCTION.md): Quy chuẩn soạn thảo, YAML Frontmatter, hộp thông báo, khối code, hình ảnh và bảng.
- [Quy trình vận hành & Phát hành](docs/PROCESSES.md): Thiết lập hệ thống, bảo mật, quản lý CMS và quy trình Git/CI-CD (`develop` → `main` & `hotfix/*`).
