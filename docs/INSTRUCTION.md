# Cú pháp Markdown & MDX

Tài liệu đồng bộ 1:1 với nội dung mặc định trên `/docs` (`src/data/docs-content.ts`), quy định cú pháp viết bài được hỗ trợ trong `mdx-components.tsx`.

## Quy ước chung

Hệ thống bài viết và tài liệu trên **Helios Space** sử dụng trình biên dịch **MDX**, mở rộng chuẩn GitHub Flavored Markdown (`remark-gfm`), tô màu mã nguồn bằng **Shiki** (`rehype-pretty-code`) và hiển thị qua `mdx-components.tsx`.

- Khi tạo bài trực tiếp trên trình soạn thảo CMS (`/admin/posts/new`), **Tiêu đề**, **Slug**, **Mô tả**, **Danh mục**, **Mức độ**, **Thời gian đọc**, **Ảnh bìa** và **Thẻ** được nhập tại các trường riêng biệt.
- Khi dùng tính năng **Upload Post (.mdx)** tại trang Quản trị, bạn có thể đặt khối **YAML Frontmatter** ở đầu tệp `.mdx` để hệ thống tự động điền metadata và lưu thành **Bản nháp (Draft)**.
- Chỉ các tiêu đề cấp 2 (`##`) và cấp 3 (`###`) được tổng hợp vào thanh **Mục lục (Table of Contents)**.
- Không sử dụng câu lệnh `import` hoặc `export` bên trong nội dung MDX.

## Cấu trúc YAML Frontmatter (Upload .mdx)

Đặt khối cấu hình sau ở đầu tệp `.mdx` trước khi tải lên (nếu bỏ trống trường nào, hệ thống tự động suy luận giá trị mặc định hợp lệ):

```yaml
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
```

> [!TIP]
> Nhấn **Tải Template (.mdx)** ở cột trái của trang Tài liệu hoặc trong hộp thoại **Upload Post** tại trang Quản trị để lấy tệp mẫu chuẩn.

## Heading và Mục lục tự động

Tiêu đề chính của bài viết đã được hiển thị ở phần đầu trang, vì vậy nội dung nên bắt đầu từ `## Heading cấp 2`:

```md
## Phần 1: Kiến trúc tổng quan

### 1.1. Thành phần Control Plane
```

ID của mỗi đề mục được tạo tự động bằng cách chuyển về chữ thường và nối bằng dấu gạch ngang `-`. Tránh đặt hai tiêu đề trùng hệt nhau trong cùng một bài viết.

## Định dạng văn bản & Đoạn văn

Dùng một dòng trống để tách giữa các đoạn văn, danh sách, bảng và khối lệnh:

```md
**Chữ in đậm** để nhấn mạnh ý chính.

*Chữ in nghiêng* hoặc _in nghiêng_ cho thuật ngữ.

***Kết hợp in đậm và nghiêng*** hoặc ~~gạch ngang nội dung cũ~~.

Chèn `inline code` cho tên biến, câu lệnh ngắn hoặc đường dẫn tệp.
```

Kết quả hiển thị trực tiếp:
- **Chữ in đậm** để nhấn mạnh ý chính.
- *Chữ in nghiêng* cho thuật ngữ.
- ~~Gạch ngang nội dung cũ~~ và ký hiệu `inline code`.

## Danh sách (Lists)

Danh sách không thứ tự trên Helios Space được chuẩn hóa hiển thị bằng dấu gạch đầu dòng (`- `) rõ ràng:

```md
- Mục thứ nhất
- Mục thứ hai
  - Mục con lồng bên trong
```

Danh sách có thứ tự và Task list:

```md
1. Khởi tạo môi trường
2. Kiểm tra cấu hình
3. Triển khai lên máy chủ

- [x] Hoàn tất kiểm tra
- [ ] Gắn tag phát hành
```

## Trích dẫn & Hộp thông báo (Alerts / Callouts)

Trích dẫn thông thường:

```md
> Mọi hệ thống phức tạp hoạt động hiệu quả đều bắt nguồn từ một hệ thống đơn giản hoạt động tốt.
```

> Mọi hệ thống phức tạp hoạt động hiệu quả đều bắt nguồn từ một hệ thống đơn giản hoạt động tốt.

Hệ thống hỗ trợ 5 cấp độ **GitHub-style Alert** khi đặt marker `[!TYPE]` ở dòng đầu tiên của blockquote:

```md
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
```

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

Dùng cặp ba dấu backtick (` ``` `) kèm định danh ngôn ngữ của Shiki (`ts`, `tsx`, `js`, `bash`, `sql`, `yaml`, `json`, `dockerfile`, `python`, `go`…) để tô màu cú pháp, tự động **đánh số dòng** và bật nút sao chép nhanh:

````md
```ts
export function calculateReadingTime(content: string): number {
    const words = content.trim().split(/\s+/).length;
    return Math.max(1, Math.ceil(words / 200));
}
```
````

### Tùy chọn ẩn số dòng (`noLineNumbers`)

Mặc định mọi khối code đều hiển thị số dòng ở lề trái. Thêm flag `noLineNumbers` sau tên ngôn ngữ khi cần ẩn số dòng (ví dụ với lệnh terminal ngắn):

````md
```bash noLineNumbers
pnpm check
```
````

### Code Diff (Đánh dấu dòng thêm / xóa)

Hỗ trợ 2 cách viết, tự động hiện badge `+N` / `-M` trên thanh tiêu đề và **sao chép thông minh** (bỏ qua các dòng bị xóa khi nhấn nút Copy):

1. **Marker nội tuyến trong mọi ngôn ngữ** (`// [!code ++]`, `// [!code --]`, `# [!code ++]`, `-- [!code ++]`, `/* [!code ++] */`, `<!-- [!code ++] -->`):

````md
```ts
export async function saveConfig(accent: string) {
    const legacyMode = true; // [!code --]
    const strictValidation = true; // [!code ++]
    return { accent, strictValidation }; // [!code ++]
}
```
````

2. **Khối `diff` chuẩn thống nhất** (bắt đầu dòng bằng `+` hoặc `-`, bỏ qua header `+++` / `---`):

````md
```diff
- const oldLimit = 64;
+ const newLimit = 1024;
  return newLimit;
```
````

Kết quả hiển thị:

```ts
export function calculateReadingTime(content: string): number {
    const words = content.trim().split(/\s+/).length;
    return Math.max(1, Math.ceil(words / 200));
}
```

## Bảng dữ liệu (Tables)

Hỗ trợ bảng theo chuẩn GitHub Flavored Markdown, tự động cuộn ngang trên màn hình nhỏ:

```md
| Ký hiệu | Căn lề | Công dụng |
| :--- | :---: | ---: |
| `:---` | Trái | Cột văn bản mô tả |
| `:---:` | Giữa | Cột trạng thái, phiên bản |
| `---:` | Phải | Cột số liệu, dung lượng |
```

| Ký hiệu | Căn lề | Công dụng |
| :--- | :---: | ---: |
| `:---` | Trái | Cột văn bản mô tả |
| `:---:` | Giữa | Cột trạng thái, phiên bản |
| `---:` | Phải | Cột số liệu, dung lượng |

## Liên kết & Hình ảnh (Cloudflare R2)

Ưu tiên đường dẫn tương đối (ví dụ `/post/ten-bai-viet`) cho liên kết nội bộ và URL đầy đủ có `https://` cho liên kết bên ngoài (không bọc bare URL trong dấu `< >`).

```md
[Khám phá danh sách bài viết](/post)
```

Với hình ảnh, tải tệp lên tại **Thư viện ảnh (`/admin/bucket`)** hoặc chọn trực tiếp trong trình soạn thảo. Hệ thống hỗ trợ **AVIF, GIF, JPEG, PNG, WebP** (tối đa **10 MB**, kiểm tra chữ ký tệp và không nhận SVG):

```md
![Mô tả hình ảnh](/api/media/posts/example.webp)
```

## Thành phần MDX mở rộng (YouTube, Video & HTML)

Nhúng trực tiếp video YouTube hoặc tệp video HTML5 trong nội dung bài viết và tài liệu:

```mdx
<YouTube id="dQw4w9WgXcQ" title="Video hướng dẫn" />

<Video src="/api/media/posts/demo.mp4" title="Video minh họa trực tiếp" />
```

Các thẻ HTML/JSX ngữ nghĩa như `<details>`, `<summary>` và `<kbd>` được hỗ trợ đầy đủ (chỉ dùng `className` thay cho `class` nếu viết JSX):

```mdx
<details>
  <summary>Nhấn để xem cấu hình nâng cao</summary>

  Nội dung chi tiết được ẩn gọn cho tới khi người đọc mở ra.
</details>

Tổ hợp phím tắt: <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>
```

<details>
  <summary>Nhấn để xem cấu hình nâng cao</summary>

  Nội dung chi tiết được ẩn gọn cho tới khi người đọc mở ra.
</details>

## Danh sách kiểm tra trước khi xuất bản

- Tiêu đề cấp 2 và cấp 3 là văn bản thuần, ngắn gọn và không trùng slug ID.
- Liên kết nội bộ và liên kết ngoài mở đúng địa chỉ hợp lệ.
- Mọi hình ảnh đều có mô tả `alt` và đường dẫn R2/CDN còn hoạt động.
- Khối code có tên ngôn ngữ hợp lệ và đóng đủ dấu backtick.
- Thẻ JSX đóng đúng cặp và chỉ dùng component đã đăng ký (`YouTube`, `Video`).
- Kiểm tra Preview không báo lỗi, bảng và ảnh hiển thị gọn trên mobile.
