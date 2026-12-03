# AI Instructions for Project Maintenance (AI_CLAUDE.md)

This file provides critical context, structure, styling guides, and rules for Claude or any AI agent modifying the source code of the Happy Smart Light website.

## 1. Context & Business Domain
- **Company:** Happy Smart Light (HSL)
- **Sector:** Custom smart LED control systems, high-speed ARGB/Pixel node rendering, stage lighting, and ambient light synchronization.
- **Core Protocol:** **ARGB HSL** (Proprietary protocol offering 45% less overhead than legacy WLED systems, ensuring smooth 60fps). 
- **Important Rule:** Do NOT use the term "WLED" unless referring to a legacy context. The primary protocol/brand keyword is "ARGB HSL" or "ARGB HSL Stream".

## 2. Directory Structure
```
/
├── package.json          - Dependencies and scripts.
├── index.html            - Vite HTML entry.
├── /src
│   ├── main.tsx          - React root mount point.
│   ├── App.tsx           - Main layout, smooth scrolling logic, screen switching (Main View vs. Product Details).
│   ├── index.css         - Tailwind v4 setup + Custom Cyberpunk/Neon styles, keyframe anims, utilities.
│   └── /components       - All modular React components.
│       ├── Hero.tsx
│       ├── About.tsx
│       ├── Products.tsx
│       ├── ProductDetailsPage.tsx
│       ├── /board3d      - Trình xem 3D bo mạch (tab "3D Tương Tác", three.js, lazy-load).
│       ├── /scene3d      - Cảnh 3D trang chủ (hero bo HSL 4X, POI vẽ bằng ánh sáng), xem mục 7.
│       ├── PoiLightDemo.tsx, ProductMedia.tsx, ecosystemFlow.ts - demo POI, ảnh thẻ sản phẩm, dòng hạt sơ đồ.
│       ├── InteractiveAppShowcase.tsx
│       ├── Ecosystem.tsx
│       ├── DistributionService.tsx
│       ├── Footer.tsx
│       └── ...
```

## 3. Technology Stack & Rules
- **React:** Functional components, Hooks. `framer-motion` (`motion/react`) for layout and enter/exit animations. Use `AnimatePresence` for unmounting effects.
- **Tailwind v4:** Uses CSS `@theme` variables inside `index.css`. DO NOT try to configure `tailwind.config.js` manually, as v4 uses CSS-first configuration.
- **Icons:** **MUST** use `lucide-react`. Never use FontAwesome or external SVGs for simple UI icons.
- **State & Routing:** Currently, "routing" between the main page and the `ProductDetailsPage` is handled via `App.tsx` state (`activeDetailedProductId`). When switching, use `window.scrollTo({ top: 0, behavior: "instant" })` to reset view, and save original position to restore upon "Back". 

## 4. Design Theme & Aesthetics
- **Theme:** Cyberpunk / Tech / High-Contrast Dark Mode.
- **Background:** `--color-cyber-dark` (`#020204`)
- **Typography:**
  - **Sans (Body):** `Inter`
  - **Display (Headings):** `Space Grotesk`
  - **Mono (Data/Tech specs):** `JetBrains Mono`
- **Brand Colors:**
  - `neon-pink` / `neon-pink-bright` (`#ff2d95`)
  - `neon-blue` / `neon-blue-bright` (`#00e5ff`)
  - `emerald-400` / `emerald-500`
  - `purple-400` / `purple-500`
  - `amber-400` / `amber-500`

### 4.1. Custom Utility Classes (Defined in index.css)
When you need to style elements, heavily rely on these pre-built classes to maintain brand identity:
- **Glow Texts:** `text-glow-pink`, `text-glow-blue`
- **Glow Shadows:** `shadow-glow-pink`, `shadow-glow-blue`, `shadow-glow-dual`
- **Glassmorphism:** `bg-glass`, `bg-glass-pink`, `bg-glass-blue`
- **Animation Helpers:** `anim-pulse-slow-1`, `anim-float`, `anim-rotate-slow`

### 4.2. UI Design Principles
1. **Architectural Honesty:** Do not clutter UI with mock server statuses (e.g., "PORT 3000 ONLINE"). Keep tech specs real and related strictly to ARGB lighting (e.g., "Render 60fps", "UDP packet loss recovery").
2. **Neon Accents:** Use intense, focused gradient text (`bg-gradient-to-r from-neon-pink to-neon-blue bg-clip-text text-transparent`) for major CTA text or important numbers.
3. **Ghost Panels:** Use `bg-slate-900/60 border border-white/5` for subdued cards, saving the intense glowing borders (`border-neon-pink/40`) for active/selected states.

### 4.3. Image Album / Gallery Pattern
- For product/app image albums, follow the `/san-pham/hsl4x/` layout pattern: top tab/label control, one large primary image area inside a rounded dark framed panel, then a horizontal row of small thumbnails below.
- Do not use a four-equal-card grid for narrow portrait screenshots; it makes mobile app screenshots too cramped.
- The primary image should be the main clickable target for zoom/lightbox. Thumbnails should switch the active image and use a clear active border/glow.
- Reuse the smart viewer behavior when available: click to open, zoom in/out, wheel zoom, pan while zoomed, keyboard left/right navigation, ESC close.
- Keep gallery UI compact and product-like: no explanatory side lists, no oversized prose, no marketing layout inside the album block.

## 5. Contact Information Source of Truth
If updating templates or footers, ALWAYS use these exact details:
- **Phone / Zalo:** (+84) 0784 140 494
- **Email:** happysmartlight@outlook.com
- **MST:** 3502535621
- **Tech Address:** Tech Hub, Sảnh S6.03, Vinhomes Grand Park, P. Long Bình, TP. Hồ Chí Minh
- **HQ Address:** Số 42 Hà Đức Trọng, P. Bà Rịa, TP. Hồ Chí Minh

## 6. Trình xem 3D bo mạch (`src/components/board3d`)
- `boards.ts`: mỗi mạch một mục (tệp GLB trong `public/models/`, kích thước, điểm chú thích). Thêm `model3d: "<khoá>"` vào dữ liệu sản phẩm trong `ProductDetailsPage.tsx` (và vào `PRODUCTS_WITH_3D`) để hiện tab. Link `/san-pham/<id>/#3d` mở thẳng tab 3D.
- `engine.ts` (three.js thuần) + `Board3DViewer.tsx` (giao diện) chỉ được import qua `lazy()`; không import three.js ở nơi khác để gói chính không phình.
- GLB cho web tạo bằng `scripts/prep_web_glb.mjs` của dự án `hsl-2x-pro-video`: **đã bỏ đường mạch và via** (chỉ còn pad, linh kiện, chữ in, phủ hàn). Không đưa GLB xuất thẳng từ KiCad lên `public/` vì tệp đó chứa layout PCB 4 lớp.
- Chữ ở điểm chú thích chỉ ghi điều đã xác minh với phần cứng / firmware (xem `reports/technical-review.md` của dự án phim).
- Đang có 3 mạch: `hsl2x-pro`, `hsl4x` (bo ARGB IPEX V2.0; hàng chân TTL có trên mô hình nhưng KHÔNG chú thích, theo yêu cầu của chủ sản phẩm) và `thanh-led-apa102` (thanh LED hai mặt 430 × 23 mm, nhúng trong bài `/post-news/thanh-led-super-led-apa102-hai-mat/`, không có trang sản phẩm).
- Tuỳ chọn thêm trong `BoardConfig` (bỏ trống thì mạch cũ giữ nguyên cách hiển thị): `variants` (đổi màu phủ hàn / chữ in, hiện hàng nút Màu bo), `views` (nút góc nhìn thêm, vd soi đầu pad), `hero`, `viewAspect`, `frameClass`, `autoRotate`, `explode`, `whitePlastic`, `rimLight`, `padFinish`.
- Thanh LED (`thanh-led-apa102`): nguồn là dự án KiCad `D:\Github\Thanh_poi_SK9822_EC20_C2909059\Thanh-poi-50cm` (bản v2). Thương hiệu LED ghi trên trang là **Super LED APA102** theo yêu cầu của chủ sản phẩm. GLB xuất bằng `kicad-cli pcb export glb --include-pads --include-silkscreen --include-soldermask` (không có đường mạch / vùng đồng / via), rồi chạy `scripts/thanh-led-apa102/prep_bar_glb.mjs` từ thư mục `hsl-2x-pro-video` (cần @gltf-transform): `SRC=raw.glb OUT=public/models/thanh-led-apa102.glb node --input-type=module < prep_bar_glb.mjs`. Ảnh trong bài (`public/img/post-news/thanh-led-apa102/`) là render KiCad của bản sao bo đã xoá đường mạch, via, vùng đồng (`make_render_board.py`, chạy bằng python của KiCad, rồi `kicad-cli pcb render --use-board-stackup-colors`), ghép nền bằng `compose.py`.
- Ảnh sản phẩm 3D và sơ đồ của HSL 4X và HSL 2X PRO (`public/img/products/hsl4x/hsl4x-*.webp`, `public/img/products/hsl2x-pro/hsl2x-*.webp`, ảnh chia sẻ `hsl4x-og.jpg`, `hsl2x-og.jpg`) dựng bằng Remotion từ chính mô hình 3D của bo, trong dự án `D:\Github\hsl-dau-day-video` (`src/compositions/WebImages.tsx`, `WebPinout2X.tsx`). Ảnh tĩnh: `bash scripts/web_images.sh`. Sơ đồ đấu dây / nguồn (`*-wiring-*.webp`, `*-power-*.webp`) là **WebP động** 6 giây lặp (dây vẽ dần, LED sáng, tín hiệu chạy): `bash scripts/web_anim.sh`, đặt trong thẻ `<img>` như ảnh thường. Sửa nội dung sơ đồ thì sửa ở đó và render lại, không vẽ tay.
- Thông số HSL 4X trên trang lấy từ `D:\Github\hsl-dau-day-video\research\hardware-facts.md` (KiCad + firmware + Tool): P15 / P17 là DATA, P16 / P18 là CLK; mạch chỉ chạy 5V; tối đa 8.192 LED (4 cổng × 2.048, từ firmware build 2611293 + Tool 4.2.4; firmware cũ 4.096). Cổng trên 1.024 LED = chế độ Ultra Power HSL, luôn ghi kèm nhắc tản nhiệt.

## 7. Cảnh 3D trang chủ (`src/components/scene3d`, làm 2026-12-03)
- **Hero** (`Hero.tsx` + `scene3d/heroEngine.ts`): bo HSL 4X thật (cùng GLB, cùng cách đổi vật liệu với `board3d/engine.ts`), 4 dải LED nối từ 4 cổng P15–P18 (toạ độ pad lấy từ `boards.ts`). HTML tĩnh (SSR) = ảnh chờ + chữ, section cao 1 màn hình. Máy chạy được 3D thì section dài ra (`220svh` điện thoại / `260svh` máy tính), khung dính `h-svh`: cuộn thì máy quay bay vào chip (chú thích 1) rồi sang 4 cổng (chú thích 2). Phần thấy ở màn đầu giống hệt giữa 2 chế độ nên không nhảy bố cục.
  - Engine ghi thẳng `opacity` / `transform` vào các phần tử chữ (qua ref, không render lại React) và đặt `--hero-intro` (0..1) + `data-intro` lên section; lớp tối sau chữ và thanh hiệu ứng trên điện thoại đọc 2 giá trị đó bằng CSS. Phần tử engine ghi `transform` không được có lớp `translate-*` / `-translate-*` của Tailwind: bọc bằng một div định vị bên ngoài.
  - Điện thoại: chữ ở nửa trên, bo nằm thấp (`offY` âm ở mốc đầu), thanh hiệu ứng nằm ngay dưới menu và chỉ hiện khi chữ đã mờ, chú thích ở đáy chừa phải 72px. Góc phải dưới là chỗ nút Zalo + nút lên đầu trang: không đặt gì ở đó.
  - Chữ trên chú thích chỉ ghi điều đã xác minh (mục 6). Nhắc Ultra Power HSL thì luôn kèm nhắc tản nhiệt.
- **POI** (`PoiLightDemo.tsx` + `scene3d/poiEngine.ts`, trong thẻ POI của `InteractiveAppShowcase`): vệt sáng của gậy quay ghép thành hình (Logo HSL / Hoa văn / Xoắn ốc), thanh tốc độ quay. Khung vuông (1 gậy) trên điện thoại, 16:9 (2 gậy) từ `sm`. Kéo xoay góc nhìn chỉ khi có chuột (OrbitControls đặt `touch-action: none`, trên màn cảm ứng sẽ chặn vuốt trang). Engine chỉ tải khi khung còn cách màn hình 300px.
- **Quy tắc chung:** `support.ts` (không import three) quyết định: `canRun3D()` sai khi không WebGL, bật "giảm chuyển động", bật tiết kiệm dữ liệu, ≤ 2 nhân hoặc ≤ 2 GB RAM → chỉ hiện ảnh chờ. `qualityTier()`: `high` (có chuột, rộng ≥ 900px, ≥ 4 nhân: bloom) / `low` (không bloom, ít LED, độ phân giải thấp hơn); hero tự bỏ bloom nếu 120 khung đầu chậm hơn 40 khung/giây. Thử từng nhánh trên máy tính bằng `?q=high`, `?q=low`, `?q=off`. Engine chỉ nạp bằng `import()` động; không import `scene3d/*Engine` / `common.ts` ở nơi khác. Ngoài màn hình hoặc tab ẩn thì không vẽ.
- **Ảnh chờ** `public/img/home/hero-3d.webp` (1600×900), `hero-3d-mobile.webp` (750×1500), `poi-light.webp` (1280×720), `poi-light-square.webp` (720×720) chụp từ chính engine: `python scripts/scene3d-posters-save.py`, `npm run dev`, mở `/scripts/scene3d-posters.html`, chạy `await shootAll()` trong console. Đổi cảnh thì chụp lại (ảnh chờ lệch thì lúc chuyển sang 3D sẽ thấy nhảy).
- **Thẻ sản phẩm** (`ProductMedia.tsx`): ảnh 16:9 đầu thẻ, nghiêng theo chuột chỉ khi có chuột và không "giảm chuyển động"; nút "Xoay 3D" cho sản phẩm trong `board3d/products3d.ts` (`PRODUCTS_WITH_3D`, dùng chung với trang chi tiết) → `/san-pham/<id>/#3d`.
- **Sơ đồ Hệ sinh thái** (`ecosystemFlow.ts`): canvas 2D vẽ đè lên các nút (không nhận chuột), vị trí đo từ chính các nút DOM; chỉ chạy khi phần đó đang hiện; "giảm chuyển động" thì vẽ một khung tĩnh.
