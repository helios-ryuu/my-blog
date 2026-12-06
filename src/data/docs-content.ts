export interface DocItem {
    id: string;
    slug: string;
    title: string;
    description: string;
    content: string;
    updatedAt: string;
}

export interface DocsConfig {
    items: DocItem[];
    dismissedDefaultSlugs?: string[];
}

const DEFAULT_MARKDOWN_SYNTAX_MDX = `## Quy ước chung

Hệ thống bài viết và tài liệu trên **Helios Space** sử dụng trình biên dịch **MDX**, mở rộng chuẩn GitHub Flavored Markdown (\`remark-gfm\`), tô màu mã nguồn bằng **Shiki** (\`rehype-pretty-code\`) và hiển thị qua \`mdx-components.tsx\`.

- Khi tạo bài trực tiếp trên trình soạn thảo CMS (\`/admin/posts/new\`), **Tiêu đề**, **Slug**, **Mô tả**, **Danh mục**, **Mức độ**, **Thời gian đọc**, **Ảnh bìa** và **Thẻ** được nhập tại các trường riêng biệt.
- Khi dùng tính năng **Upload Post (.mdx)** tại trang Quản trị, bạn có thể đặt khối **YAML Frontmatter** ở đầu tệp \`.mdx\` để hệ thống tự động điền metadata và lưu thành **Bản nháp (Draft)**.
- Chỉ các tiêu đề cấp 2 (\`##\`) và cấp 3 (\`###\`) được tổng hợp vào thanh **Mục lục (Table of Contents)**.
- Không sử dụng câu lệnh \`import\` hoặc \`export\` bên trong nội dung MDX.

## Cấu trúc YAML Frontmatter (Upload .mdx)

Đặt khối cấu hình sau ở đầu tệp \`.mdx\` trước khi tải lên (nếu bỏ trống trường nào, hệ thống tự động suy luận giá trị mặc định hợp lệ):

\`\`\`yaml
---
title: "Hướng dẫn triển khai Kubernetes Homelab"
slug: "huong-dan-trien-khai-kubernetes-homelab"
description: "Cài đặt và vận hành cụm Kubernetes tại nhà từ phần cứng tới GitOps."
category: "articles"
level: "intermediate"
reading_time: 10
image_url: "/api/media/posts/k8s-cover.webp"
tags: ["kubernetes", "devops", "linux"]
---
\`\`\`

> [!TIP]
> Nhấn **Tải Template (.mdx)** ở cột trái của trang Tài liệu hoặc trong hộp thoại **Upload Post** tại trang Quản trị để lấy tệp mẫu chuẩn.

## Heading và Mục lục tự động

Tiêu đề chính của bài viết đã được hiển thị ở phần đầu trang, vì vậy nội dung nên bắt đầu từ \`## Heading cấp 2\`:

\`\`\`md
## Phần 1: Kiến trúc tổng quan

### 1.1. Thành phần Control Plane
\`\`\`

ID của mỗi đề mục được tạo tự động bằng cách chuyển về chữ thường và nối bằng dấu gạch ngang \`-\`. Tránh đặt hai tiêu đề trùng hệt nhau trong cùng một bài viết.

## Định dạng văn bản & Đoạn văn

Dùng một dòng trống để tách giữa các đoạn văn, danh sách, bảng và khối lệnh:

\`\`\`md
**Chữ in đậm** để nhấn mạnh ý chính.

*Chữ in nghiêng* hoặc _in nghiêng_ cho thuật ngữ.

***Kết hợp in đậm và nghiêng*** hoặc ~~gạch ngang nội dung cũ~~.

Chèn \`inline code\` cho tên biến, câu lệnh ngắn hoặc đường dẫn tệp.
\`\`\`

Kết quả hiển thị trực tiếp:
- **Chữ in đậm** để nhấn mạnh ý chính.
- *Chữ in nghiêng* cho thuật ngữ.
- ~~Gạch ngang nội dung cũ~~ và ký hiệu \`inline code\`.

## Danh sách (Lists)

Danh sách không thứ tự trên Helios Space được chuẩn hóa hiển thị bằng dấu gạch đầu dòng (\`- \`) rõ ràng:

\`\`\`md
- Mục thứ nhất
- Mục thứ hai
  - Mục con lồng bên trong
\`\`\`

Danh sách có thứ tự và Task list:

\`\`\`md
1. Khởi tạo môi trường
2. Kiểm tra cấu hình
3. Triển khai lên máy chủ

- [x] Hoàn tất kiểm tra
- [ ] Gắn tag phát hành
\`\`\`

## Trích dẫn & Hộp thông báo (Alerts / Callouts)

Trích dẫn thông thường:

\`\`\`md
> Mọi hệ thống phức tạp hoạt động hiệu quả đều bắt nguồn từ một hệ thống đơn giản hoạt động tốt.
\`\`\`

> Mọi hệ thống phức tạp hoạt động hiệu quả đều bắt nguồn từ một hệ thống đơn giản hoạt động tốt.

Hệ thống hỗ trợ 5 cấp độ **GitHub-style Alert** khi đặt marker \`[!TYPE]\` ở dòng đầu tiên của blockquote:

\`\`\`md
> [!NOTE]
> Thông tin bổ sung hoặc bối cảnh kỹ thuật cần lưu ý.

> [!TIP]
> Mẹo thực hành giúp tối ưu hóa hiệu suất hoặc thao tác nhanh hơn.

> [!IMPORTANT]
> Yêu cầu bắt buộc hoặc bước quan trọng không được bỏ qua.

> [!WARNING]
> Cảnh báo các vấn đề tương thích hoặc rủi ro tiềm ẩn.

> [!CAUTION]
> Hành động có nguy cơ gây mất dữ liệu hoặc khó khôi phục.
\`\`\`

Kết quả hiển thị của 5 loại hộp thông báo:

> [!NOTE]
> Thông tin bổ sung hoặc bối cảnh kỹ thuật cần lưu ý.

> [!TIP]
> Mẹo thực hành giúp tối ưu hóa hiệu suất hoặc thao tác nhanh hơn.

> [!IMPORTANT]
> Yêu cầu bắt buộc hoặc bước quan trọng không được bỏ qua.

> [!WARNING]
> Cảnh báo các vấn đề tương thích hoặc rủi ro tiềm ẩn.

> [!CAUTION]
> Hành động có nguy cơ gây mất dữ liệu hoặc khó khôi phục.

## Khối mã nguồn & Code Diff

Dùng cặp ba dấu backtick (\`\`\`) kèm định danh ngôn ngữ của Shiki (\`ts\`, \`tsx\`, \`js\`, \`bash\`, \`sql\`, \`yaml\`, \`json\`, \`dockerfile\`, \`python\`, \`go\`…) để tô màu cú pháp, tự động **đánh số dòng** và bật nút sao chép nhanh:

\`\`\`\`md
\`\`\`ts
export function calculateReadingTime(content: string): number {
    const words = content.trim().split(/\\s+/).length;
    return Math.max(1, Math.ceil(words / 200));
}
\`\`\`
\`\`\`\`

### Tùy chọn ẩn số dòng (\`noLineNumbers\`)

Mặc định mọi khối code đều hiển thị số dòng ở lề trái. Thêm flag \`noLineNumbers\` sau tên ngôn ngữ khi cần ẩn số dòng (ví dụ với lệnh terminal ngắn):

\`\`\`\`md
\`\`\`bash noLineNumbers
pnpm check
\`\`\`
\`\`\`\`

### Code Diff (Đánh dấu dòng thêm / xóa)

Hỗ trợ 2 cách viết, tự động hiện badge \`+N\` / \`-M\` trên thanh tiêu đề và **sao chép thông minh** (bỏ qua các dòng bị xóa khi nhấn nút Copy):

1. **Marker nội tuyến trong mọi ngôn ngữ** (\`// [!code ++]\`, \`// [!code --]\`, \`# [!code ++]\`, \`-- [!code ++]\`, \`/* [!code ++] */\`, \`<!-- [!code ++] -->\`):

\`\`\`\`md
\`\`\`ts
export async function saveConfig(accent: string) {
    const legacyMode = true; // [!code --]
    const strictValidation = true; // [!code ++]
    return { accent, strictValidation }; // [!code ++]
}
\`\`\`
\`\`\`\`

2. **Khối \`diff\` chuẩn thống nhất** (bắt đầu dòng bằng \`+\` hoặc \`-\`, bỏ qua header \`+++\` / \`---\`):

\`\`\`\`md
\`\`\`diff
- const oldLimit = 64;
+ const newLimit = 1024;
  return newLimit;
\`\`\`
\`\`\`\`

Kết quả hiển thị:

\`\`\`ts
export function calculateReadingTime(content: string): number {
    const words = content.trim().split(/\\s+/).length;
    return Math.max(1, Math.ceil(words / 200));
}
\`\`\`

## Bảng dữ liệu (Tables)

Hỗ trợ bảng theo chuẩn GitHub Flavored Markdown, tự động cuộn ngang trên màn hình nhỏ:

\`\`\`md
| Ký hiệu | Căn lề | Công dụng |
| :--- | :---: | ---: |
| \`:---\` | Trái | Cột văn bản mô tả |
| \`:---:\` | Giữa | Cột trạng thái, phiên bản |
| \`---:\` | Phải | Cột số liệu, dung lượng |
\`\`\`

| Ký hiệu | Căn lề | Công dụng |
| :--- | :---: | ---: |
| \`:---\` | Trái | Cột văn bản mô tả |
| \`:---:\` | Giữa | Cột trạng thái, phiên bản |
| \`---:\` | Phải | Cột số liệu, dung lượng |

## Liên kết & Hình ảnh (Cloudflare R2)

Ưu tiên đường dẫn tương đối (ví dụ \`/post/ten-bai-viet\`) cho liên kết nội bộ và URL đầy đủ có \`https://\` cho liên kết bên ngoài (không bọc bare URL trong dấu \`< >\`).

\`\`\`md
[Khám phá danh sách bài viết](/post)
\`\`\`

Với hình ảnh, tải tệp lên tại **Thư viện ảnh (\`/admin/bucket\`)** hoặc chọn trực tiếp trong trình soạn thảo. Hệ thống hỗ trợ **AVIF, GIF, JPEG, PNG, WebP** (tối đa **10 MB**, kiểm tra chữ ký tệp và không nhận SVG):

\`\`\`md
![Mô tả hình ảnh](/api/media/posts/example.webp)
\`\`\`

## Thành phần MDX mở rộng (YouTube, Video & HTML)

Nhúng trực tiếp video YouTube hoặc tệp video HTML5 trong nội dung bài viết và tài liệu:

\`\`\`mdx
<YouTube id="dQw4w9WgXcQ" title="Video hướng dẫn" />

<Video src="/api/media/posts/demo.mp4" title="Video minh họa trực tiếp" />
\`\`\`

Các thẻ HTML/JSX ngữ nghĩa như \`<details>\`, \`<summary>\` và \`<kbd>\` được hỗ trợ đầy đủ (chỉ dùng \`className\` thay cho \`class\` nếu viết JSX):

\`\`\`mdx
<details>
  <summary>Nhấn để xem cấu hình nâng cao</summary>

  Nội dung chi tiết được ẩn gọn cho tới khi người đọc mở ra.
</details>

Tổ hợp phím tắt: <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>
\`\`\`

<details>
  <summary>Nhấn để xem cấu hình nâng cao</summary>

  Nội dung chi tiết được ẩn gọn cho tới khi người đọc mở ra.
</details>

## Danh sách kiểm tra trước khi xuất bản

- Tiêu đề cấp 2 và cấp 3 là văn bản thuần, ngắn gọn và không trùng slug ID.
- Liên kết nội bộ và liên kết ngoài mở đúng địa chỉ hợp lệ.
- Mọi hình ảnh đều có mô tả \`alt\` và đường dẫn R2/CDN còn hoạt động.
- Khối code có tên ngôn ngữ hợp lệ và đóng đủ dấu backtick.
- Thẻ JSX đóng đúng cặp và chỉ dùng component đã đăng ký (\`YouTube\`, \`Video\`).
- Kiểm tra Preview không báo lỗi, bảng và ảnh hiển thị gọn trên mobile.
`;

const DEFAULT_OVERLAY_EFFECTS_MDX = `## Tổng quan & Quy ước chung

Hệ thống **Overlay Effects** cho phép chạy đồng thời nhiều hiệu ứng đồ họa phủ ở tầng trên cùng (\`z-[10000]\`) mà không chặn thao tác đọc bài, chọn văn bản hay bấm liên kết. Mỗi tệp **YAML** là một cấu hình trọn vẹn cho **đúng một hiệu ứng** độc lập.

- **Định danh phiên bản:** \`apiVersion: v1\`.
- **Phân loại (\`kind\`):** Hỗ trợ ba engine render:
  - \`Particle\`: một hoặc nhiều ảnh hạt rơi/bay tự do.
  - \`Crewmate\`: nhân vật tuần tra dọc cạnh dưới màn hình.
  - \`Sticky\`: vật thể đứng cố định bám cạnh viền hoặc theo tọa độ trên khung nhìn (ví dụ cây thông, mặt trăng, mặt trời, đám mây…).
- **Thông tin mô tả (\`metadata\`):**
  - \`metadata.name\` *(bắt buộc, tối đa 80 ký tự)*: tên hiển thị duy nhất của hiệu ứng trong trang Quản trị và menu người đọc.
  - \`metadata.labels\` *(tùy chọn, tối đa 20 cặp key-value)*: nhãn phân loại hiển thị dưới dạng chip và dùng để lọc nhanh trong trang Quản trị.
- **Kích thước & bảo mật URL:** Tệp YAML tối đa \`64 KB\`. Mọi đường dẫn \`asset\` / \`assets\` phải là URL tải được hợp lệ (\`https://...\`, \`http://...\`, hoặc đường dẫn nội bộ bắt đầu bằng \`/\`).
- **Tối ưu hiệu năng & Accessibility:** Tự động tạm dừng khi ẩn tab (\`visibilitychange\`), mặc định tắt khi trình duyệt bật \`prefers-reduced-motion: reduce\` (người đọc vẫn có thể tự bật lại), và tự co mật độ/tỉ lệ trên màn hình nhỏ (\`< 768px\`).

> [!IMPORTANT]
> Khi thêm mới hoặc chỉnh sửa hiệu ứng, trình kiểm tra schema sẽ xác thực cú pháp, kiểu dữ liệu, phạm vi số và tính duy nhất của \`metadata.name\`, đồng thời hiển thị **cảnh báo (warnings)** nếu URL asset bị lỗi hoặc thông số nằm dưới ngưỡng khuyến nghị.

## Đặc tả Manifest: Particle

Dùng \`kind: Particle\` để tạo hiệu ứng một hoặc nhiều hình ảnh (bông tuyết, lá rơi, tia sáng, sao…) di chuyển theo hướng và quỹ đạo tùy chỉnh.

### Bảng thuộc tính \`spec\`

| Trường | Kiểu dữ liệu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| \`spec.zIndex\` | Số nguyên \`0..100\` | \`10\` | Thứ tự chồng lớp giữa các hiệu ứng |
| \`spec.pixelated\` | Boolean | \`true\` | Giữ nét sắc cạnh \`image-rendering: pixelated\` |
| \`spec.count\` | Số nguyên \`1..250\` | \`45\` | Số lượng hạt tối đa trên desktop (khuyến nghị \`15..120\`) |
| \`spec.assets\` | Mảng URL hoặc \`{ url, weight }\` | *(bắt buộc)* | Danh sách ảnh hạt (tối đa 30 asset) |
| \`spec.motion.direction\` | Enum hướng | \`down\` | Hướng di chuyển chính (xem danh sách dưới) |
| \`spec.motion.angleDeg\` | Số \`0..360\` | *(theo hướng)* | Góc bay tùy biến theo độ (\`0\` là sang phải, \`90\` là đi xuống) |
| \`spec.motion.angleSpreadDeg\` | Số \`0..180\` | \`15\` | Độ lệch góc ngẫu nhiên cho từng hạt |
| \`spec.motion.speed\` | \`[min, max]\` (\`1..400\`) | \`[30, 75]\` | Vận tốc di chuyển (pixel/giây) |
| \`spec.motion.swayAmplitude\` | Số \`0..120\` | \`12\` | Biên độ lắc ngang (pixel) |
| \`spec.motion.swayFrequency\` | Số \`0..5\` | \`0.8\` | Tần số dao động (chu kỳ/giây) |
| \`spec.motion.rotationSpeed\` | \`[min, max]\` (\`-360..360\`) | \`[-30, 30]\` | Tốc độ tự xoay (độ/giây) |
| \`spec.appearance.sizePx\` | \`[min, max]\` (\`2..160\`) | \`[12, 24]\` | Kích thước hạt theo chiều lớn nhất |
| \`spec.appearance.opacity\` | \`[min, max]\` (\`0.05..1\`) | \`[0.5, 0.95]\` | Độ mờ ngẫu nhiên của từng hạt |
| \`spec.mobile.enabled\` | Boolean | \`true\` | Bật/tắt riêng trên thiết bị di động |
| \`spec.mobile.countScale\` | Số \`0.1..1\` | \`0.5\` | Hệ số nhân số lượng hạt trên mobile |

Giá trị hỗ trợ cho \`spec.motion.direction\`: \`right\` (\`0°\`), \`down-right\` (\`65°\`), \`down\` (\`90°\`), \`down-left\` (\`115°\`), \`left\` (\`180°\`), \`up-left\` (\`245°\`), \`up\` (\`270°\`), \`up-right\` (\`295°\`).

### Ví dụ mẫu \`kind: Particle\`

\`\`\`yaml
apiVersion: v1
kind: Particle
metadata:
  name: winter-snow
  labels:
    theme: winter
    style: pixel
spec:
  zIndex: 10
  pixelated: true
  count: 55
  assets:
    - url: /api/media/overlays/snowflake-a.png
      weight: 2
    - url: /api/media/overlays/snowflake-b.png
      weight: 1
  motion:
    direction: down-right
    angleSpreadDeg: 14
    speed: [30, 70]
    swayAmplitude: 12
    swayFrequency: 0.8
    rotationSpeed: [-25, 25]
  appearance:
    sizePx: [10, 20]
    opacity: [0.55, 0.95]
  mobile:
    enabled: true
    countScale: 0.5
\`\`\`

## Đặc tả Manifest: Crewmate

Dùng \`kind: Crewmate\` để gắn một nhân vật (ảnh tĩnh đơn lẻ hoặc sprite sheet nhiều trạng thái) tự tuần tra dọc cạnh dưới màn hình. Nhân vật **chỉ phản hồi khi người dùng nhấn trực tiếp lên thân**, không theo dõi con trỏ chuột.

### Bảng thuộc tính \`spec\`

| Trường | Kiểu dữ liệu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| \`spec.zIndex\` | Số nguyên \`0..100\` | \`20\` | Thứ tự chồng lớp |
| \`spec.asset.url\` | URL hợp lệ | *(bắt buộc)* | Link ảnh hoặc sprite sheet từ R2/CDN |
| \`spec.asset.pixelated\` | Boolean | \`true\` | Giữ sắc nét pixel art |
| \`spec.asset.frameWidth\` | Số nguyên \`8..512\` | \`null\` | Chiều rộng 1 ô sprite (bắt buộc nếu dùng \`animations\`) |
| \`spec.asset.frameHeight\` | Số nguyên \`8..512\` | \`null\` | Chiều cao 1 ô sprite (bắt buộc nếu dùng \`animations\`) |
| \`spec.asset.fps\` | Số nguyên \`1..60\` | \`8\` | Tốc độ phát khung hình sprite sheet |
| \`spec.asset.animations\` | Map theo trạng thái | \`null\` | \`{ row, startCol?, frames }\`, \`{ frames: [[row, col], ...] }\` hoặc \`[[row, col], ...]\` cho \`idle\`, \`walk\`, \`sit\`, \`sleep\`, \`jump\` |
| \`spec.appearance.sizePx\` | Số nguyên \`16..240\` | \`56\` | Chiều cao hiển thị trên desktop (pixel) |
| \`spec.appearance.flipByDirection\` | Boolean | \`true\` | Tự lật ngang khi đổi hướng sang trái |
| \`spec.behavior.bottomOffsetPx\` | Số nguyên \`0..120\` | \`0\` | Khoảng nâng lên khỏi cạnh đáy màn hình |
| \`spec.behavior.edgePaddingPx\` | Số nguyên \`0..200\` | \`24\` | Khoảng cách quay đầu cách mép trái/phải |
| \`spec.behavior.walkSpeedPx\` | Số \`10..300\` | \`56\` | Tốc độ di chuyển ngang (pixel/giây) |
| \`spec.behavior.stateDurationsMs\` | \`walk/idle/sit/sleep\` | \`[min, max]\` | Thời lượng ngẫu nhiên cho từng trạng thái (\`200..60000\` ms) |
| \`spec.behavior.stateWeights\` | \`walk/idle/sit/sleep\` | \`50/20/18/12\` | Trọng số xác suất chuyển trạng thái (tổng phải \`> 0\`) |
| \`spec.events.onClick.enabled\` | Boolean | \`true\` | Bật tương tác khi click trúng nhân vật |
| \`spec.events.onClick.action\` | \`jump\` / \`bounce\` / \`none\` | \`jump\` | Hiệu ứng nhảy parabol hoặc nhún đàn hồi |
| \`spec.events.onClick.jumpHeightPx\` | Số nguyên \`8..160\` | \`40\` | Độ cao bật nhảy khi click |
| \`spec.events.onClick.cooldownMs\` | Số nguyên \`100..5000\` | \`450\` | Thời gian chờ chống bấm liên tục |
| \`spec.mobile.enabled\` | Boolean | \`true\` | Hiển thị trên màn hình nhỏ |
| \`spec.mobile.scale\` | Số \`0.4..1.5\` | \`0.8\` | Hệ số co kích thước trên mobile |

### Các cách khai báo \`animations\` cho sprite sheet

Hệ thống hỗ trợ linh hoạt cả sprite sheet theo hàng lẫn sprite sheet đóng gói nhiều trạng thái trên cùng một ảnh:

1. **Theo hàng tuần tự:** \`walk: { row: 1, frames: 4 }\` hoặc bắt đầu từ cột giữa hàng kèm tự xuống dòng khi hết chiều rộng ảnh (\`frames\` hỗ trợ \`1..1024\`, \`row\`/\`startCol\` \`0..256\`): \`walk: { row: 0, startCol: 4, frames: 6 }\`.
2. **Chọn danh sách ô \`[row, col]\` tùy ý:**
   - \`jump: { frames: [[2, 6], [2, 7], [2, 8]] }\`
   - Hoặc viết gọn trực tiếp: \`jump: [[2, 6], [2, 7], [2, 8]]\`.

### Ví dụ mẫu \`kind: Crewmate\`

\`\`\`yaml
apiVersion: v1
kind: Crewmate
metadata:
  name: green-companion
  labels:
    type: companion
    style: pixel
spec:
  zIndex: 20
  asset:
    url: /api/media/overlays/packed-sheet.png
    pixelated: true
    frameWidth: 32
    frameHeight: 32
    fps: 8
    animations:
      idle:  { row: 0, startCol: 0, frames: 4 }
      walk:  [[0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [1, 0], [1, 1], [1, 2], [1, 3]]
      sit:   { row: 2, startCol: 0, frames: 3 }
      sleep: { row: 2, startCol: 3, frames: 3 }
      jump:  { frames: [[2, 6], [2, 7], [2, 8]] }
  appearance:
    sizePx: 64
    flipByDirection: true
  behavior:
    bottomOffsetPx: 0
    edgePaddingPx: 24
    walkSpeedPx: 56
  events:
    onClick:
      enabled: true
      action: jump
      jumpHeightPx: 40
      cooldownMs: 450
  mobile:
    enabled: true
    scale: 0.8
\`\`\`

## Đặc tả Manifest: Sticky

Dùng \`kind: Sticky\` cho các đối tượng đứng yên tại một vị trí cố định trên màn hình (như mặt trăng, mặt trời, đám mây, cây thông, đèn trang trí…) với chuyển động nhẹ nhàng tại chỗ.

### Bảng thuộc tính \`spec\`

| Trường | Kiểu dữ liệu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| \`spec.zIndex\` | Số nguyên \`0..100\` | \`5\` | Thứ tự chồng lớp (thường đặt thấp hơn \`Particle\`/\`Crewmate\` làm nền) |
| \`spec.asset.url\` | URL hợp lệ | *(bắt buộc)* | Link ảnh tĩnh hoặc sprite sheet lặp |
| \`spec.asset.pixelated\` | Boolean | \`true\` | Giữ nét sắc cạnh cho pixel art |
| \`spec.asset.frameWidth\` / \`frameHeight\` | Số \`8..512\` | \`null\` | Kích thước 1 frame nếu dùng sprite sheet |
| \`spec.asset.fps\` | Số \`1..60\` | \`6\` | Tốc độ khung hình của \`spec.asset.animation\` |
| \`spec.asset.animation\` | Object hoặc \`[[row, col]]\` | \`null\` | Chuỗi khung hình phát lặp cho đối tượng |
| \`spec.placement.mode\` | \`border\` / \`coordinates\` | \`border\` | Bám cạnh viền hoặc đặt theo tọa độ chính xác |
| \`spec.placement.anchor\` | 8 điểm neo viền | \`top-right\` | \`top-left\`, \`top-center\`, \`top-right\`, \`right-center\`, \`bottom-right\`, \`bottom-center\`, \`bottom-left\`, \`left-center\` |
| \`spec.placement.offsetX\` / \`offsetY\` | Số \`-400..800\` | \`24\` | Khoảng dịch từ mép viền khi \`mode: border\` |
| \`spec.placement.x\` / \`y\` | Số | \`50\` | Tọa độ tâm đối tượng khi \`mode: coordinates\` |
| \`spec.placement.unit\` | \`percent\` / \`px\` | \`percent\` | Đơn vị của \`x\` và \`y\` (\`0..100\` nếu \`percent\`) |
| \`spec.appearance.sizePx\` | Số nguyên \`16..400\` | \`64\` | Chiều cao hiển thị trên desktop |
| \`spec.appearance.opacity\` | Số \`0.05..1\` | \`0.95\` | Độ mờ hiển thị |
| \`spec.appearance.rotationDeg\` | Số \`-180..180\` | \`0\` | Góc xoay tĩnh ban đầu |
| \`spec.appearance.flipX\` | Boolean | \`false\` | Lật ngang đối tượng |
| \`spec.animation.type\` | \`none/float/sway/pulse/twinkle/spin\` | \`float\` | Kiểu chuyển động tại chỗ (\`sway\` lắc quanh gốc đáy — hợp với cây) |
| \`spec.animation.amplitude\` | Số \`0..60\` | \`6\` | Biên độ chuyển động (pixel hoặc độ) |
| \`spec.animation.speed\` | Số \`0.05..5\` | \`0.7\` | Tốc độ chu kỳ chuyển động |
| \`spec.mobile.enabled\` | Boolean | \`true\` | Hiển thị trên di động |
| \`spec.mobile.scale\` | Số \`0.3..1.5\` | \`0.75\` | Hệ số co kích thước trên mobile |

### Ví dụ mẫu \`kind: Sticky\`

\`\`\`yaml
apiVersion: v1
kind: Sticky
metadata:
  name: corner-pine-tree
  labels:
    theme: winter
    placement: border
spec:
  zIndex: 8
  asset:
    url: /api/media/overlays/pine-tree.png
    pixelated: true
  placement:
    mode: border
    anchor: bottom-right
    offsetX: 20
    offsetY: 0
  appearance:
    sizePx: 96
    opacity: 0.95
  animation:
    type: sway
    amplitude: 3
    speed: 0.35
  mobile:
    enabled: true
    scale: 0.7
\`\`\`

## Quy tắc thiết kế Sprite Sheet cho Crewmate & Sticky

Để sprite sheet hiển thị sắc nét tuyệt đối và khớp trục neo của engine, hãy tuân thủ quy chuẩn thiết kế sau:

### 1. Thông số tệp & lưới khung hình
- **Định dạng:** \`PNG\` có kênh alpha (**nền trong suốt 100%**), tránh dùng JPEG để không bị nhòe viền pixel.
- **Kích thước từng ô (\`frameWidth × frameHeight\`):** Khuyên dùng \`32×32\` px (padding = \`0\`, spacing = \`0\`).
- **Quy tắc tỉ lệ nguyên:** Đặt \`appearance.sizePx\` là **bội số nguyên** của \`frameHeight\` (ví dụ ô \`32×32\` đặt \`sizePx: 64\` cho tỉ lệ \`2×\`, hoặc ô \`16×16\` đặt \`sizePx: 48\` cho tỉ lệ \`3×\`) để pixel luôn vuông đều.

### 2. Quy tắc căn chỉnh nhân vật trong từng ô
1. **Hướng mặt mặc định sang phải (\`→\`):** Khi đổi chiều đi sang trái, engine tự lật ngang nếu bật \`flipByDirection: true\`.
2. **Chân chạm sát cạnh đáy ô:** Engine neo đáy frame vào \`bottomOffsetPx\` và lấy tâm-đáy làm trục nảy / lắc \`sway\`. Hãy đặt bàn chân hoặc gốc cây chạm hàng pixel dưới cùng, dồn khoảng trống thừa lên phía trên.
3. **Căn giữa theo chiều ngang:** Giữ trọng tâm thân ở chính giữa trục X của ô để không bị giật vị trí khi lật trái/phải.
4. **Tương phản hai chế độ Sáng / Tối:** Nên viền ngoài \`1px\` màu tối ấm/xám than (như \`#18181b\`) để nổi bật trên cả nền đen lẫn nền trắng.

### 3. Bố cục 5 hàng chuẩn (khi vẽ mới)

| Hàng | Trạng thái | Số frame gợi ý | Đặc tả chuyển động |
| --- | --- | --- | --- |
| \`Row 0\` | \`idle\` | \`2\` | Đứng yên, thở nhẹ \`1px\` hoặc chớp mắt |
| \`Row 1\` | \`walk\` | \`4\` | Chu kỳ: bước chân trái → trung gian → bước chân phải → trung gian |
| \`Row 2\` | \`sit\` | \`2\` | Ngồi sát cạnh đáy, chớp mắt hoặc đung đưa nhẹ |
| \`Row 3\` | \`sleep\` | \`2\` | Nằm nghỉ sát đáy, phồng nhẹ theo nhịp thở hoặc có ký hiệu \`z\` |
| \`Row 4\` | \`jump\` | \`2\` | Frame 0 duỗi thân bật lên, frame 1 co chân trên không |

> [!NOTE]
> Khi xuất file từ **Aseprite**, **LibreSprite**, **Pixelorama** hoặc **Piskel**, hãy chọn xuất **Spritesheet theo hàng (By Rows)**, **Padding = 0**, **Spacing = 0**, **Resize = 100%** và nhớ tắt **Trim = Off** để giữ đúng kích thước đồng nhất cho mọi ô.

## Luồng quản trị & sử dụng

### Trong trang Quản trị (\`/admin\` & \`/admin/bucket\`)
1. **Quản lý Asset trong Storage Bucket (\`/admin/bucket\`):**
   - Tải lên giữ nguyên tên tệp gốc (kéo thả trực tiếp vào vùng danh sách hoặc chọn từ nút Upload). Nếu trùng tên, hộp thoại đổi tên sẽ hiện ngay kèm cảnh báo nếu hủy trước khi lưu.
   - Chuột phải lên bất kỳ tệp hoặc thư mục nào để mở menu ngữ cảnh: **Đổi tên**, **Di chuyển tới thư mục…**, **Mở trong tab mới**, **Sao chép URL** (tệp tin) hoặc **Xóa**.
2. **Thêm & chỉnh sửa YAML Overlay Effect:**
   - Nhấn **Add YAML** để viết trực tiếp hoặc **Upload YAML** để nạp tệp \`.yaml\`.
   - Trình soạn thảo hỗ trợ **tô màu cú pháp YAML**, kiểm tra schema thời gian thực kèm cảnh báo ngưỡng thấp / URL lỗi.
   - Bất kỳ URL nào trùng với tệp đang có trong R2 Bucket sẽ hiện thành **nút inline ngay phía trên editor** — nhấn vào sẽ mở thẳng thư mục chứa tệp đó trong hộp thoại Bucket để chọn thay thế nhanh.
3. **Bố cục 2 cột, Sắp xếp lớp & Preview 16:9:**
   - Trong trang \`/admin\`, khu vực **Overlay Effects** được bố trí 2 cột dưới **Content Management** với phân trang **\`4\` thẻ/trang** (chế độ thẻ) hoặc **\`8\` dòng/trang** (chế độ gọn).
   - Điều chỉnh thứ tự chồng lớp **\`Z\` (\`0..100\`)** trực tiếp trên từng item effect.
   - Nhấn **Preview Effect** để mô phỏng hiệu ứng trong khung nền **16:9** dùng đúng màu nền web (các hiệu ứng nền hiện tại của trang sẽ tạm ẩn trong lúc xem thử).

### Trải nghiệm cho người đọc (Header Menu & Zen Mode)
- Khi Admin đang bật hệ thống và cho phép điều khiển phía người đọc (\`visitorControls\`), nút biểu tượng lấp lánh trên **Header** cho phép người đọc bật/tắt chung hoặc từng hiệu ứng độc lập (lưu trong \`localStorage\`).
- Khi mở bài viết ở **Zen Reading Mode** trên desktop, toàn bộ hiệu ứng phủ tạm ẩn tự động để ưu tiên trải nghiệm đọc tập trung.
`;

const DEFAULT_CONFIGURATION_PRESETS_MDX = `## Tổng quan

Từ phiên bản **v4.1**, Admin Workspace bổ sung cấu hình YAML khai báo cho **Cài đặt trang (\`settings/v1\`)** và thư viện **Configuration Presets (\`presets/v1\`)** nhằm chuyển đổi nhanh trọn bộ giao diện (màu chủ đề, banner thông báo và tổ hợp hiệu ứng phủ) theo từng mùa hoặc sự kiện.

## Đặc tả Site Settings YAML (\`settings/v1\`)

Nhấn **Sửa YAML** (hoặc tải tệp \`.yaml\`) tại panel **Site Settings** ở cột phải \`/admin\`:

\`\`\`yaml
apiVersion: settings/v1
kind: SiteSettings
spec:
  accentColor: "#10b981"
  banner:
    enabled: true
    content:
      vi: "Mùa đông đã đến <b>Helios Space</b>!"
      en: "Winter has arrived at <b>Helios Space</b>!"
    color1: "#0f766e"
    color2: "#10b981"
    color3: "#065f46"
    height: 44
    cooldownMinutes: 60
    hasButton: true
    buttonText:
      vi: "Xem ngay"
      en: "Explore"
    buttonLink: "/post"
    buttonBgColor: "#10b981"
    buttonTextColor: "#ffffff"
    buttonBorderColor: "#34d399"
    buttonOpacity: 100
\`\`\`

- \`spec.banner.content\` hỗ trợ HTML cơ bản được làm sạch qua \`sanitizeBannerHtml\`.
- \`spec.banner.buttonLink\` phải là liên kết \`http://\`, \`https://\` hoặc đường dẫn nội bộ bắt đầu bằng \`/\`.

## Đặc tả Configuration Preset (\`presets/v1\`)

Mỗi preset lưu một cấu hình \`SiteSettings\` hoàn chỉnh kèm danh sách **tham chiếu nhẹ** tới các Overlay Effect theo \`metadata.name\` (không nhân bản toàn bộ cấu hình hạt/sprite của từng hiệu ứng):

\`\`\`yaml
apiVersion: presets/v1
kind: ConfigurationPreset
metadata:
  name: winter-emerald-2026
  description: "Chủ đề mùa đông với tuyết rơi nhẹ và cây thông góc phải"
  labels:
    season: winter
    mood: calm
spec:
  siteSettings:
    accentColor: "#10b981"
    banner:
      enabled: true
      content:
        vi: "Chào mừng mùa đông cùng Helios Space!"
        en: "Welcome winter with Helios Space!"
      color1: "#0f172a"
      color2: "#065f46"
      color3: "#0f172a"
      height: 42
      cooldownMinutes: 120
      hasButton: false
  overlayEffects:
    enabled: true
    effects:
      - name: winter-snow
        enabled: true
        zIndex: 11
      - name: winter-snowman
        enabled: true
        zIndex: 9
      - name: christmas-tree
        enabled: true
        zIndex: 8
\`\`\`

## Cơ chế hoạt động tại Admin

- **Save Current**: Chụp nguyên trạng **Accent Color**, **Banner** và các **Overlay Effects** đang bật/tắt thành preset mới.
- **Trạng thái \`Current\`**: Preset khớp hoàn toàn với cấu hình đang chạy sẽ tự động gắn badge **\`Current\`**. Nếu bạn tự chỉnh lại màu sắc, banner hay bật/tắt một hiệu ứng sau khi áp dụng, badge **\`Current\`** tự động tắt ngay.
- **Chỉnh sửa Preset**: Khi lưu thay đổi một preset đang có trong thư viện, hộp thoại sẽ hỏi **Chỉ lưu lại** (không đổi giao diện đang chạy) hoặc **Lưu & Áp dụng** (đồng bộ tức thì lên trang).
- **Xử lý hiệu ứng không tồn tại**: Nếu preset tham chiếu tới một hiệu ứng không có trong kho local, thao tác áp dụng vẫn thành công và cảnh báo tên hiệu ứng đã được bỏ qua.
`;

export const DEFAULT_DOCS_CONFIG: DocsConfig = {
    items: [
        {
            id: "markdown-syntax",
            slug: "markdown-syntax",
            title: "Cú pháp Markdown & MDX",
            description: "Quy chuẩn soạn thảo bài viết, hộp thông báo, Code Diff & số dòng Shiki, thành phần MDX và YAML Frontmatter trên Helios Space.",
            content: DEFAULT_MARKDOWN_SYNTAX_MDX,
            updatedAt: "2026-12-06T00:00:00.000Z",
        },
        {
            id: "overlay-effects",
            slug: "overlay-effects",
            title: "Quy chuẩn Overlay Effects",
            description: "Đặc tả cấu hình YAML khai báo cho hiệu ứng phủ (Particle, Crewmate & Sticky), quy chuẩn thiết kế sprite sheet và hướng dẫn quản trị Media Bucket.",
            content: DEFAULT_OVERLAY_EFFECTS_MDX,
            updatedAt: "2026-12-06T00:00:00.000Z",
        },
        {
            id: "configuration-presets",
            slug: "configuration-presets",
            title: "Cài đặt YAML & Configuration Presets",
            description: "Đặc tả manifest settings/v1 cho Site Settings và presets/v1 cho Configuration Presets giúp lưu và chuyển đổi nhanh giao diện toàn trang.",
            content: DEFAULT_CONFIGURATION_PRESETS_MDX,
            updatedAt: "2026-12-06T00:00:00.000Z",
        },
    ],
};
