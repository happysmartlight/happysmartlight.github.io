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
│       ├── /scene3d      - Cảnh 3D trang chủ (hero bo HSL 4X, POI vẽ bằng ánh sáng, 8.192 điểm sáng phần Giới thiệu, bàn xoay 4 sản phẩm, xưởng 6 trạm phần Tính năng, sơ đồ truyền dẫn phần Hệ sinh thái; stage.ts / useLazyEngine.ts dùng chung), xem mục 7.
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
- **Hero** (`Hero.tsx` + `scene3d/heroEngine.ts`): bo HSL 4X + bo HSL 2X PRO thật (cùng GLB, cùng cách đổi vật liệu với `board3d/engine.ts`), mỗi cổng một dải LED vòng: 4X 4 dải từ P15–P18, 2X PRO 2 dải từ P15–P16 (toạ độ pad lấy từ `boards.ts`, danh sách `UNITS`). 2X PRO nằm sau, bên phải bo 4X (`DUO_POS`), giữa các vòng LED lớn của 4X. HTML tĩnh (SSR) = ảnh chờ + chữ, section cao 1 màn hình. Máy chạy được 3D thì section dài ra (`340svh` điện thoại / `400svh` máy tính), khung dính `h-svh`: cuộn thì máy quay bay vào chip 4X (chú thích 1), sang 4 cổng (chú thích 2), lùi ra (`arc`) sang bo 2X PRO (chú thích 3), rồi nhịp cuối (thẻ `FinaleCard`, 2 nút sang trang sản phẩm). Phần thấy ở màn đầu giống hệt giữa 2 chế độ nên không nhảy bố cục.
  - Nhịp cuối ("Hai bộ điều khiển, một nhịp sáng"): từ `SYNC_FROM` tới `SYNC_TO` (vị trí cuộn) độ lệch pha giữa 6 dải co về 0 (`ledColor(..., sync)`), nên các dải khớp nhịp dần theo tay cuộn, rồi cùng loé theo chu kỳ `BEAT`; tia sáng liền (không chấm, để khỏi lẫn với dải LED) nối hai ăng-ten IPEX (điểm `ant` trong `boards.ts`), hạt sáng chạy hai chiều, vòng sóng loé ra từ ăng-ten cùng nhịp. Chữ trên thẻ chỉ nói điều Tool / site đã có: chạy chung một show qua xLights, Art-Net, Tab Timecode.
  - Mốc máy quay (`KEYFRAMES`) có `por` = giá trị riêng cho màn dọc: ở mốc đầu nhìn thấp và xa hơn để 4X (trái) và 2X PRO (phải) cùng nằm trong dải dưới khối chữ. Màn ngang hẹp hơn 16:9 thì mở rộng góc nhìn (không thì 2X PRO ở mép phải bị cắt): thử ở 1280×720 và 1440×900 sau khi đổi mốc đầu. Ở mốc 2X PRO phải nhìn thấp từ phía pad: vòng LED lớn của 4X đi ngang phía trên bo 2X PRO.
  - Hàng "Hỗ trợ đầy đủ giao thức" trên điện thoại nằm đè lên bo 3D: đặt trong dải nền tối riêng, các giao thức chạy ngang (`motion-safe:max-sm:[animation:marquee_…]`). Không dùng lớp `anim-marquee` ở chỗ cần tắt theo cỡ màn: lớp đó nằm ngoài layer nên thắng mọi lớp `sm:` của Tailwind.
  - Engine ghi thẳng `opacity` / `transform` vào các phần tử chữ (qua ref, không render lại React) và đặt `--hero-intro` (0..1) + `data-intro` lên section; lớp tối sau chữ và thanh hiệu ứng trên điện thoại đọc 2 giá trị đó bằng CSS. Phần tử engine ghi `transform` không được có lớp `translate-*` / `-translate-*` của Tailwind: bọc bằng một div định vị bên ngoài.
  - Điện thoại: chữ ở nửa trên, bo nằm thấp (`offY` âm ở mốc đầu), thanh hiệu ứng nằm ngay dưới menu và chỉ hiện khi chữ đã mờ, chú thích ở đáy chừa phải 72px. Góc phải dưới là chỗ nút Zalo + nút lên đầu trang: không đặt gì ở đó.
  - Chữ trên chú thích chỉ ghi điều đã xác minh (mục 6). Nhắc Ultra Power HSL thì luôn kèm nhắc tản nhiệt.
- **POI** (`PoiLightDemo.tsx` + `scene3d/poiEngine.ts`, trong thẻ POI của `InteractiveAppShowcase`): vệt sáng của gậy quay ghép thành hình (Logo HSL / Hoa văn / Xoắn ốc), thanh tốc độ quay. Khung vuông (1 gậy) trên điện thoại, 16:9 (2 gậy) từ `sm`. Kéo xoay góc nhìn chỉ khi có chuột (OrbitControls đặt `touch-action: none`, trên màn cảm ứng sẽ chặn vuốt trang). Engine dựng khi khung còn cách màn hình 1 màn, huỷ khi đã cuộn xa (`useLazyEngine`).
- **Giới thiệu** (`About.tsx` + `scene3d/aboutEngine.ts`, làm 2026-12-04, chuyển sang khung dính full màn hình cùng ngày): `440svh` điện thoại / `500svh` máy tính, khung `h-svh`; hàng số liệu (CountUp) nằm sau khung dính. 8.192 điểm sáng (= số LED tối đa một mạch HSL 4X, 4 cổng × 2.048; giữ đúng con số này, nhắc tới thì kèm Ultra Power HSL + tản nhiệt như dòng `LedNote`) mở đầu là thiên hà xoắn 4 nhánh cùng tiêu đề phần; mốc 1–4 = 4 thẻ, các điểm bay sang hình của thẻ: chip ESP32-S3 + đường mạch fan-out (Công nghệ), quỹ đạo thiết bị + sóng WiFi (Hệ sinh thái mở), ma trận 128 × 64 cong chạy phổ nhạc / plasma / gợn sóng (Sáng tạo), khiên tổ ong + vòng bảo vệ (Bền bỉ). Đường bay gắn với vị trí cuộn (`s = 1 - intro + f`, mỗi điểm trễ theo khoảng cách tới tâm hình mới, cuộn ngược thì bay ngược). Mốc cuộn ở `scene3d/aboutSteps.ts` (không import three).
  - Mỗi hình có `fit` (nửa bề ngang) và `fitY` (nửa chiều cao, cho hình dẹt): máy quay lùi đủ xa cho hai giá trị này vừa phần màn hình trống của `stage.ts` rồi dời khung chiếu vào giữa phần đó. Dòng thông số cuối thẻ (`hud` trong `About.tsx`) chỉ ghi điều trang đã có. Điện thoại: khối tiêu đề không hiện dòng `LedNote` (chừa chỗ cho thiên hà).
  - Bản tĩnh (SSR, `?q=off`, máy yếu, "giảm chuyển động"): tiêu đề + lưới 2 × 2 thẻ, mỗi thẻ ảnh `about-3d-1..4.webp` (960×540, chụp đúng mốc, không dời cảnh) + hàng số liệu. Ảnh chờ của khung dính: `about-3d.webp` (1600×900) + `about-3d-m.webp` (750×1500). Chụp: `await shootAbouts()`.
- **Sản phẩm** (`Products.tsx` + `scene3d/showroomEngine.ts`, làm 2026-12-04, thay lưới 4 thẻ cũ và khung phòng trưng bày cũ): khung dính full màn hình như hero (`440svh` điện thoại / `500svh` máy tính, khung `h-svh`). Bàn xoay 4 bệ: HSL 2X PRO, HSL 4X (GLB thật), màn ma trận LED, thanh Super LED APA102 thật (GLB `thanh-led-apa102`, bản mạch đen, cắm nghiêng như gậy POI, quay chậm để thấy hai mặt cùng sáng). Mở đầu nhìn toàn cảnh từ trên cao (bàn xoay lệch 45°, cả 4 sản phẩm quay mặt ra máy quay) cùng tiêu đề phần; cuộn tiếp thì bàn xoay lần lượt đưa từng bệ ra trước, thẻ tóm tắt của sản phẩm đó hiện theo (tên, 3 thông số chính, giá, nút "Xem chi tiết" → `/san-pham/<id>`, "Báo giá & Setup", "Xoay 3D" cho sản phẩm trong `PRODUCTS_WITH_3D`). Giữa hai sản phẩm máy quay lùi ra, ngẩng lên một chút. Bệ quay ra sau thu nhỏ (để không lấp bệ đang xem).
  - Thứ tự bệ (`SHOWROOM_ITEMS`) và mốc cuộn (`SHOWROOM_STOPS`, `SHOWROOM_HOLD`, `SHOWROOM_INTRO`) ở `scene3d/showroomSteps.ts` (không import three), dùng chung cho thứ tự `PRODUCTS` trong component, thanh số 01–04 (bấm thì cuộn tới đúng sản phẩm) và engine. Thẻ cuối giữ tới hết phần.
  - Máy quay tự canh: engine đo khung của khối tiêu đề (`introBox`), từng thẻ tóm tắt (phần tử cha của thẻ) và thanh số, lấy phần màn hình trống lớn nhất còn lại, dời khung chiếu (`setViewOffset`) để sản phẩm nằm giữa phần đó và lùi đủ xa cho `hw` / `hh` của sản phẩm (bảng `SHOT`) vừa phần đó. Nên đổi cỡ / vị trí thẻ không cần chỉnh máy quay. Màn ngang: thẻ bên trái, thanh số bên phải; màn dọc: thanh số dưới menu (ẩn khi tiêu đề còn hiện), thẻ dưới đáy chừa phải 72px, sản phẩm to hơn (không thấy bệ bên cạnh), điện thoại không hiện hàng giao thức trong thẻ.
  - Chữ trong thẻ (`PRODUCTS`) chỉ ghi điều đã có trên trang chi tiết (mục 6); HSL 4X ghi "Tới 8.192 LED" luôn kèm dòng nhắc Ultra Power HSL + tản nhiệt. Bản tĩnh (SSR, `?q=off`, máy yếu, "giảm chuyển động"): tiêu đề + 4 hàng, mỗi hàng ảnh dựng 3D của sản phẩm (`ProductMedia`, cùng ảnh trang chi tiết) + cùng thẻ tóm tắt. Ảnh chờ của khung dính: `products-3d.webp` (1600×900) + `products-3d-m.webp` (750×1500, màn dọc), chụp: `await shootShowrooms()`.
- **Hệ sinh thái** (`Ecosystem.tsx` + `scene3d/ecoEngine.ts`, làm 2026-12-04, chuyển sang khung dính full màn hình cùng ngày): `480svh` điện thoại / `540svh` máy tính, khung `h-svh`. Sơ đồ truyền dẫn 3D: laptop (xLights / LedFx / Art-Net) hoặc điện thoại (ARGB HSL Mobile App) với màn hình vẽ giao diện giả lập bằng canvas 2D → router Wi-Fi phát sóng → dòng gói dữ liệu → bo HSL 4X thật (cạnh 4 cổng quay ra máy quay) → 4 dải LED toả quạt, mỗi phần mềm một hiệu ứng (xLights chớp theo phách, LedFx cột phổ nhạc, ứng dụng dải màu trôi, Art-Net khối DMX đổi cảnh). Mở đầu nhìn chéo toàn sơ đồ + tiêu đề; mốc 1–4 = 4 phần mềm (cuộn qua giữa hai mốc thì đổi phần mềm, đổi laptop ↔ điện thoại thì thiết bị mới nở ra, màu chủ đạo chuyển dần), máy quay vòng quanh sơ đồ; mốc 5 sà vào bo + dải LED, thẻ "Kiến thức chuyên môn" về bộ chuyển mức Level Shifter (nội dung cũ của hộp chú thích). Mốc cuộn + thứ tự phần mềm ở `scene3d/ecoSteps.ts` (không import three).
  - Nhãn là phần tử HTML trong `Ecosystem.tsx` (chữ nhãn phần mềm đổi theo `onSoftware`), engine đặt `transform` theo hình chiếu mỗi khung, kẹp trong phần màn hình trống, ẩn khi điểm neo ra ngoài phần đó. Máy quay: mỗi mốc một `Key` (yaw, độ ngẩng, tâm nhìn, các điểm biên `pts`); khoảng cách = nhỏ nhất mà mọi điểm biên nằm trong phần trống (tìm nhị phân), rồi dời khung chiếu cho khối điểm biên nằm giữa phần đó. Sương mù giảm theo khoảng cách máy quay (điện thoại lùi xa hơn, không thì sơ đồ chìm).
  - Bản tĩnh (SSR, `?q=off`, máy yếu, "giảm chuyển động"): danh sách phần mềm bấm để mở + sơ đồ 2D cũ (`ecosystemFlow.ts`) + hộp Level Shifter. Ảnh chờ của khung dính: `eco-3d.webp` (1600×900) + `eco-3d-m.webp` (750×1500), chụp: `await shootEcos()`. Điện thoại: mô tả trong thẻ cắt 3 dòng (bản tĩnh / màn rộng hiện đủ).
- **Khung dính dùng chung** (`scene3d/stage.ts`, không import three; Giới thiệu, Sản phẩm, Hệ sinh thái dùng): vị trí cuộn trong section (làm mượt) → mốc đang xem `f` (số thực), `intro`, `move`; ghi opacity / transform / visibility cho khối tiêu đề, thẻ từng mốc, gợi ý cuộn và `data-intro` lên section; đo khung chữ (khối tiêu đề, phần tử cha của từng thẻ, thanh số) → `free()` = phần màn hình trống lớn nhất cho mốc hiện tại (nội suy giữa hai mốc). Engine chỉ cần đặt cảnh vào `free()`. Thẻ cuối giữ tới hết phần. Huỷ (dispose) thì trả chữ về trạng thái ban đầu (tiêu đề hiện, thẻ ẩn) vì engine có thể được dựng lại.
- **Dựng / huỷ engine theo vị trí cuộn** (`scene3d/useLazyEngine.ts`, mọi cảnh 3D trang chủ: Hero, Giới thiệu, Sản phẩm, Tính năng, Hệ sinh thái, POI): dựng khi section còn cách màn hình 1 màn, huỷ sau 1,5 s khi đã ra xa hơn khoảng đó (trình duyệt điện thoại chỉ giữ vài WebGL context cùng lúc). Ảnh chờ nằm dưới canvas nên lúc dựng lại không thấy khoảng đen.
- **Tính năng** (`Features.tsx` + `scene3d/featuresEngine.ts`, làm 2026-12-04): khung dính full màn hình như hero (`560svh` điện thoại / `640svh` máy tính, khung `h-svh`). Bo HSL 4X thật làm lõi giữa trên bệ lục giác, 2 vòng LED xoay quanh; 6 trạm xếp vòng (bán kính `R`, mỗi trạm cách 60°), nối với lõi bằng bó 3 đường mạch gãy 45° trên sàn (shader `TRACE_FRAG`, gói sáng chạy từ lõi ra; trạm đang xem sáng mạnh hơn). Thứ tự trạm = thứ tự `FEATURES` trong component: 1 Wi-Fi (router + bo HSL 2X PRO thật + 2 điện thoại, tự đổi STA / AP mỗi 4 s, vòm sóng nở từ thiết bị đang phát), 2 đa giao thức (5 cổng ARGB HSL / E1.31 / DDP / Art-Net / TPM2.net xếp vòng cung đổ gói vào chip giải mã), 3 đồng bộ đa điểm (mạch chủ multicast tới 7 cột LED; các cột lệch pha co về 0 theo tay cuộn như nhịp cuối của hero), 4 xLights / LedFx (cây thông LED chạy đúng khối hiệu ứng dưới đầu phát của timeline, cột phổ nhạc), 5 mọi kiểu LED (màn ma trận của `productModels.ts`, gậy POI vẽ vệt lưu ảnh, thanh LED, ô tô khung dây có LED gầm), 6 web dashboard (màn điện thoại vẽ bằng canvas; độ sáng tăng tới khi dòng chạm ngưỡng thì đồng hồ và tấm LED dừng ở ngưỡng; số trên màn chỉ là minh hoạ).
  - Mốc cuộn của 6 trạm nằm ở `scene3d/featuresSteps.ts` (không import three) để `Features.tsx` dùng chung cho thanh số 01–06 (bấm thì cuộn tới đúng trạm). Máy quay: `KEYS` (mỗi trạm 2 mốc giống nhau để đứng yên đọc chữ, `lift` = vòng lên cao khi chuyển trạm, `por` = màn dọc). Màn ngang: chú thích bên trái, thanh số bên phải; màn dọc: thanh số dưới menu (ẩn khi tiêu đề còn hiện), chú thích dưới đáy chừa phải 72px, điện thoại không hiện hàng thẻ trong chú thích (chừa chỗ cho trạm).
  - Chữ trong chú thích lấy từ nội dung cũ của phần này, không thêm thông số chưa xác minh (mục 6). Bản tĩnh (SSR, `?q=off`, máy yếu, "giảm chuyển động"): lưới 6 thẻ, mỗi thẻ ảnh `features-3d-1..6.webp` (800×600, chụp đúng trạm, không dời cảnh). Ảnh chờ của khung dính: `features-3d.webp` (1600×900) + `features-3d-m.webp` (750×1500, màn dọc). Chụp: `await shootFeatures()`.
- **Mô hình dùng chung:** `boardModel.ts` (nạp GLB bo thật, đổi vật liệu giống trình xem 3D; `boardMaterials(owned, board, variant)` cho bề mặt pad / màu phiên bản như thanh LED bản mạch đen, `whitePlastic` cho thân LED), `productModels.ts` (màn ma trận LED 64 × 32 tự dựng: tủ nhôm, hạt LED instanced, phổ nhạc + hình pixel tự vẽ + chữ chạy; điểm sáng 2 × 160 LED đúng vị trí trên thanh APA102: x = 10,675 + 2,6·k mm, mặt LED đo từ GLB), `common.ts` (lớp điểm LED `ledLayer` + `ledPointsMaterial`: cỡ điểm tính theo đơn vị cảnh, không theo scale của nhóm cha).
- **Ảnh sản phẩm dựng 3D** (Matrix / POI; thay ảnh cũ `led-props/matrix4.jpg`, `poi-tools/visual-poi/full-poi.jpg`): `scene3d/productShot.ts` (chỉ trang chụp dùng, web không nạp) dựng đúng mô hình trên, mỗi góc trong `SHOT_VIEWS` ra `public/img/products/<id>/<id>-3d-<góc>.webp` (1600×864), góc `hero` thêm ảnh chia sẻ `<id>-og.jpg` (1200×648). Dùng ở bản tĩnh phần Sản phẩm (`media` trong `PRODUCTS` của `Products.tsx`), gallery trang chi tiết (`images` trong `ProductDetailsPage.tsx`) và ảnh chia sẻ / JSON-LD (`ProductDetailsRoute.tsx`). Chụp: `await shootProducts()`, nên mở trang ở màn 2× (khử răng cưa). POI có tab "3D Tương Tác" dùng trình xem thanh LED có sẵn (`model3d: "thanh-led-apa102"`, `PRODUCTS_WITH_3D`).
- **Quy tắc chung:** `support.ts` (không import three) quyết định: `canRun3D()` sai khi không WebGL, bật "giảm chuyển động", bật tiết kiệm dữ liệu, ≤ 2 nhân hoặc ≤ 2 GB RAM → chỉ hiện ảnh chờ. `qualityTier()`: `high` (có chuột, rộng ≥ 900px, ≥ 4 nhân: bloom) / `low` (không bloom, ít LED, độ phân giải thấp hơn); hero tự bỏ bloom nếu 120 khung đầu chậm hơn 40 khung/giây. Thử từng nhánh trên máy tính bằng `?q=high`, `?q=low`, `?q=off`. Engine chỉ nạp bằng `import()` động; không import `scene3d/*Engine` / `common.ts` ở nơi khác (`About.tsx` chỉ import kiểu `AboutEngine`). Ngoài màn hình hoặc tab ẩn thì không vẽ.
- **Ảnh chờ** `public/img/home/hero-3d.webp` (1600×900), `hero-3d-mobile.webp` (750×1500), `poi-light.webp` (1280×720), `poi-light-square.webp` (720×720), `about-3d.webp` / `about-3d-m.webp` + `about-3d-1..4.webp` (960×540) chụp từ chính engine: `python scripts/scene3d-posters-save.py`, `npm run dev`, mở `/scripts/scene3d-posters.html`, chạy `await shootAll()` trong console (gồm cả phần Giới thiệu, Sản phẩm, sơ đồ Hệ sinh thái và phần Tính năng; ảnh sản phẩm chụp riêng bằng `shootProducts()`; server nhận ảnh chỉ ghi đúng các đường dẫn trong `ALLOWED`) (chỉ hero: `await shootHero(1600, 900, "hero-3d.webp", 0.82)` và `await shootHero(750, 1500, "hero-3d-mobile.webp", 0.8)`). Đổi cảnh thì chụp lại (ảnh chờ lệch thì lúc chuyển sang 3D sẽ thấy nhảy).
- **Ảnh sản phẩm** (`ProductMedia.tsx`, bản tĩnh phần Sản phẩm): ảnh 16:9, nghiêng theo chuột chỉ khi có chuột và không "giảm chuyển động"; nút "Xoay 3D" cho sản phẩm trong `board3d/products3d.ts` (`PRODUCTS_WITH_3D`, dùng chung với trang chi tiết) → `/san-pham/<id>/#3d`.
- **Sơ đồ Hệ sinh thái bản tĩnh** (`ecosystemFlow.ts`, chỉ khi không chạy 3D): canvas 2D vẽ đè lên các nút (không nhận chuột), vị trí đo từ chính các nút DOM; chỉ chạy khi phần đó đang hiện; "giảm chuyển động" thì vẽ một khung tĩnh.
