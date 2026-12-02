import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Head } from "vite-react-ssg";
import { ArrowRight, Box, Cable, CircuitBoard, Layers, Loader2, Rows3, Sparkles, Zap } from "lucide-react";
import ArticleLayout, { SectionHeading, InfoCard, FeatureCard, ArtQuote, Callout } from "../ArticleLayout";
import ArticleImageGallery from "../ArticleImageGallery";

// three.js chỉ được nạp qua lazy() (xem AI_CLAUDE.md, mục 6).
const Board3DViewer = lazy(() => import("../board3d/Board3DViewer"));

const SITE = "https://happysmartlight.com";
const PAGE_PATH = "/post-news/thanh-led-super-led-apa102-hai-mat/";
const IMG = "/img/post-news/thanh-led-apa102";
const BANNER = `${IMG}/banner.webp`;
const TITLE = "Thanh LED Hai Mặt Super LED APA102 Dài 430 mm: 2 × 160 LED, Pad Mạ Vàng, Bản Mạch Đen Và Trắng";
const DESCRIPTION =
  "Thanh LED hai mặt Happy Smart Light dài 430 mm: 160 Super LED APA102 mỗi mặt, bước 2,6 mm, mỗi LED một tụ lọc 100nF, pad đấu dây mạ vàng ở cả hai mặt, có bản mạch đen và trắng. Xem mô hình 3D xoay được ngay trên trang.";

const VIEWER_CHIP = "bg-neon-blue/20 text-neon-blue-bright border border-neon-blue/40";

const FEATURES = [
  {
    icon: <Sparkles className="w-4 h-4 text-neon-blue-bright shrink-0" />,
    title: "320 LED, hai mặt cùng một hình",
    desc: "160 Super LED APA102 mỗi mặt. LED mặt sau nối song song với mặt trước, nên người xem đứng phía nào cũng thấy trọn hình.",
  },
  {
    icon: <Rows3 className="w-4 h-4 text-neon-blue-bright shrink-0" />,
    title: "LED dày, bước 2,6 mm",
    desc: "Dải LED dài khoảng 415 mm, khoảng 385 LED mỗi mét, cho hình mịn khi quay POI hoặc vẽ sáng theo chuyển động.",
  },
  {
    icon: <Zap className="w-4 h-4 text-neon-blue-bright shrink-0" />,
    title: "Tụ lọc riêng cho từng LED",
    desc: "Mỗi LED có một tụ 100nF đặt sát bên. Mạch 4 lớp có riêng một lớp nguồn 5V và một lớp GND chạy suốt chiều dài thanh.",
  },
  {
    icon: <Cable className="w-4 h-4 text-neon-blue-bright shrink-0" />,
    title: "Pad mạ vàng, hàn mặt nào cũng được",
    desc: "4 pad +5V, DIN, CIN, GND có ở cả hai mặt, cùng thứ tự, trùng vị trí và nối thẳng với nhau.",
  },
];

const SPECS = [
  { label: "Kích thước", value: "430 × 23 mm, dày 1,6 mm" },
  { label: "Bản mạch", value: "4 lớp, có lớp nguồn 5V và lớp GND riêng bên trong" },
  { label: "Màu bản mạch", value: "Đen hoặc Trắng" },
  { label: "Loại LED", value: "Super LED APA102, cỡ 2020 (2 × 2 mm)" },
  { label: "Số LED", value: "160 LED mỗi mặt, tổng 320 LED trên hai mặt" },
  { label: "Khoảng cách LED", value: "2,6 mm (khoảng 385 LED mỗi mét)" },
  { label: "Tín hiệu", value: "2 dây: DIN (dữ liệu) và CIN (xung nhịp), chuẩn APA102" },
  { label: "Nguồn cấp", value: "5V" },
  { label: "Tụ lọc", value: "100nF cho từng LED" },
  { label: "Pad đấu dây", value: "+5V, DIN, CIN, GND ở một đầu thanh, có ở cả hai mặt, mạ vàng ENIG" },
];

const VARIANT_IMAGES = [
  { src: `${IMG}/pcb-den-phoi-canh.webp`, alt: "Thanh LED Super LED APA102 bản mạch đen, nhìn phối cảnh từ đầu pad", caption: "Bản mạch đen" },
  { src: `${IMG}/pcb-trang-phoi-canh.webp`, alt: "Thanh LED Super LED APA102 bản mạch trắng, nhìn phối cảnh từ đầu pad", caption: "Bản mạch trắng" },
];

const PAD_IMAGES = [
  { src: `${IMG}/pcb-den-dau-pad-mat-tren.webp`, alt: "Đầu pad mặt trước thanh LED bản đen: +5V, DIN, CIN, GND", caption: "Bản đen, mặt trước" },
  { src: `${IMG}/pcb-den-dau-pad-mat-duoi.webp`, alt: "Đầu pad mặt sau thanh LED bản đen: +5V, DIN, CIN, GND", caption: "Bản đen, mặt sau" },
  { src: `${IMG}/pcb-trang-dau-pad-mat-tren.webp`, alt: "Đầu pad mặt trước thanh LED bản trắng: +5V, DIN, CIN, GND", caption: "Bản trắng, mặt trước" },
  { src: `${IMG}/pcb-trang-dau-pad-mat-duoi.webp`, alt: "Đầu pad mặt sau thanh LED bản trắng: +5V, DIN, CIN, GND", caption: "Bản trắng, mặt sau" },
];

const WIRING = [
  { pad: "+5V", to: "Nguồn 5V", note: "Dây nguồn dương." },
  { pad: "DIN", to: "P15 (DATA)", note: "Dây dữ liệu của LED." },
  { pad: "CIN", to: "P16 (CLK)", note: "Dây xung nhịp của LED." },
  { pad: "GND", to: "GND", note: "Mát chung với mạch điều khiển và nguồn." },
];

const PRODUCT_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Thanh LED hai mặt Super LED APA102 430 mm (2 × 160 LED)",
  description: DESCRIPTION,
  image: [`${SITE}${BANNER}`, `${SITE}${IMG}/pcb-den-phoi-canh.webp`, `${SITE}${IMG}/pcb-trang-phoi-canh.webp`],
  brand: { "@type": "Brand", name: "Happy Smart Light" },
  url: `${SITE}${PAGE_PATH}`,
};

/** Chỉ nạp three.js + mô hình khi khung xem sắp lọt vào màn hình. */
function LazyBarViewer() {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const placeholder = (
    <div className="w-full aspect-[16/10] mt-2 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-2.5 text-[10px] font-mono text-slate-300 bg-slate-950/60" role="status">
      <Loader2 className="w-5 h-5 animate-spin text-neon-blue-bright" />
      <span>Đang tải trình xem 3D…</span>
    </div>
  );

  return (
    <div ref={ref}>
      {show ? (
        <Suspense fallback={placeholder}>
          <Board3DViewer
            board="thanh-led-apa102"
            name="thanh LED hai mặt Super LED APA102"
            fallbackImage={`${IMG}/pcb-den-phoi-canh.webp`}
            fallbackNote="Thiết bị này chưa hiển thị được mô hình 3D. Bạn xem ảnh thanh LED ở phần dưới nhé."
            activeChipClass={VIEWER_CHIP}
          />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
}

export default function ArticleThanhLedApa102() {
  return (
    <ArticleLayout
      title={TITLE}
      metaTitle="Thanh LED Hai Mặt Super LED APA102 430 mm | Happy Smart Light"
      description={DESCRIPTION}
      eyebrow="HAPPY SMART LIGHT — THANH LED HAI MẶT"
      bannerImg={BANNER}
      accent="blue"
      path={PAGE_PATH}
      backPath="/post-news/"
      backLabel="TIN TỨC"
    >
      <Head>
        <script type="application/ld+json">{JSON.stringify(PRODUCT_JSON_LD)}</script>
      </Head>

      <Callout icon={<CircuitBoard className="w-5 h-5 text-neon-blue-bright" />}>
        <p>
          <strong className="text-white">Thanh LED hai mặt Happy Smart Light</strong> dài 430 mm, rộng 23 mm, gắn{" "}
          <strong className="text-white">160 Super LED APA102 trên mỗi mặt</strong>. Hai mặt sáng cùng một hình, pad đấu dây mạ vàng
          nằm ở một đầu thanh, có hai màu bản mạch <strong className="text-neon-blue-bright">đen và trắng</strong>. Thanh được làm cho{" "}
          <Link to="/post-news/dao-cu-poi-led-happy-smart-light/" className="text-neon-blue-bright hover:underline">
            đạo cụ POI
          </Link>{" "}
          và các đạo cụ LED cầm tay cần hình sáng ở cả hai phía.
        </p>
      </Callout>

      <section className="space-y-3">
        <SectionHeading accent="blue">Xem Thanh LED Ở Dạng 3D</SectionHeading>
        <p className="text-xs text-slate-400">
          Kéo để xoay, cuộn chuột hoặc chụm hai ngón để phóng to. Bấm <strong className="text-slate-200">Đầu pad</strong> để soi cận chỗ hàn
          dây ở từng mặt, bấm <strong className="text-slate-200">Màu bo</strong> để đổi giữa bản đen và bản trắng. Chạm vào các điểm sáng
          trên thanh để xem chú thích.
        </p>
        <LazyBarViewer />
      </section>

      <section className="space-y-3">
        <SectionHeading accent="blue">Điểm Nổi Bật</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FEATURES.map((f) => (
            <FeatureCard key={f.title} icon={f.icon} title={f.title} desc={f.desc} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="blue">Hai Phiên Bản: Mạch Đen Và Mạch Trắng</SectionHeading>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed">
            Hai bản dùng chung một thiết kế: cùng LED, cùng tụ, cùng vị trí pad, chỉ khác màu lớp phủ bản mạch. Bản{" "}
            <strong className="text-white">đen</strong> cho mặt thanh tối, nhìn gọn khi tắt đèn và làm hình sáng nổi hơn trên nền tối. Bản{" "}
            <strong className="text-white">trắng</strong> cho mặt thanh sáng màu, hợp với vỏ hoặc ống bọc màu sáng. Pad đấu dây của cả hai bản
            đều mạ vàng.
          </p>
        </InfoCard>
        <ArticleImageGallery images={VARIANT_IMAGES} columns={2} />
      </section>

      <section className="space-y-3">
        <SectionHeading accent="blue">Thông Số Kỹ Thuật</SectionHeading>
        <div className="rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
          {SPECS.map((spec) => (
            <div key={spec.label} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 p-3 bg-slate-900/30">
              <span className="text-[11px] font-mono text-neon-blue-bright font-bold uppercase tracking-wide sm:w-44 shrink-0">{spec.label}</span>
              <span className="text-xs text-slate-300">{spec.value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="blue">Hai Mặt Sáng Cùng Một Hình</SectionHeading>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed">
            160 LED mặt sau nhận chung tín hiệu với 160 LED mặt trước: LED thứ nhất của hai mặt sáng cùng màu, LED thứ hai cũng vậy, cứ thế đến
            hết thanh. Vì vậy khi cài đặt mạch điều khiển, bạn <strong className="text-white">khai báo 160 LED</strong> cho một thanh, và hình
            hiện ra giống nhau ở cả hai mặt.
          </p>
        </InfoCard>
        <Callout icon={<Zap className="w-4 h-4 text-amber-400" />} variant="warning">
          <p>
            Tuy chỉ khai báo 160 LED nhưng thanh có <strong className="text-white">320 LED cùng sáng</strong>. Khi chọn nguồn, pin và đặt
            giới hạn dòng cho mạch điều khiển, hãy tính dòng điện cho 320 LED.
          </p>
        </Callout>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="blue">Đấu Dây</SectionHeading>
        <p className="text-xs text-slate-400 leading-relaxed">
          Bốn pad nằm ở một đầu thanh, từ trên xuống là <strong className="text-white">+5V, DIN, CIN, GND</strong>, tên in ngay cạnh từng pad.
          Mặt sau có bốn pad cùng thứ tự, trùng vị trí và nối thẳng với pad mặt trước, nên bạn hàn dây ở mặt nào cũng được.
        </p>
        <div className="rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
          <div className="grid grid-cols-[4.5rem_1fr] sm:grid-cols-[6rem_10rem_1fr] gap-2 sm:gap-4 px-3 py-2 bg-slate-900/60 text-[10px] font-mono uppercase tracking-wide text-slate-500">
            <span>Pad</span>
            <span>Nối tới</span>
            <span className="hidden sm:block">Ghi chú</span>
          </div>
          {WIRING.map((w) => (
            <div key={w.pad} className="grid grid-cols-[4.5rem_1fr] sm:grid-cols-[6rem_10rem_1fr] gap-2 sm:gap-4 p-3 bg-slate-900/30 items-center">
              <span className="text-[11px] font-mono text-neon-blue-bright font-bold">{w.pad}</span>
              <span className="text-xs text-slate-200">{w.to}</span>
              <span className="text-xs text-slate-400 col-start-2 sm:col-start-auto">{w.note}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">
          Chân P15 / P16 trong bảng là của mạch{" "}
          <Link to="/san-pham/hsl2x-pro/" className="text-neon-blue-bright hover:underline">
            ARGB HSL Controller 2X Pro
          </Link>
          , mạch dùng trong đạo cụ POI. Với LED 2 dây như APA102, P15 là chân dữ liệu và P16 là chân xung nhịp.
        </p>
        <ArticleImageGallery images={PAD_IMAGES} columns={2} />
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/post-news/dao-cu-poi-led-happy-smart-light/"
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-neon-blue to-cyan-600 text-white text-xs font-mono font-bold no-underline hover:scale-[1.02] transition-transform"
        >
          <Box className="w-4 h-4" />
          Xem Đạo Cụ POI LED
        </Link>
        <Link
          to="/post-news/su-dung-poi-voi-argb-hsl/"
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900/60 border border-white/10 text-white text-xs font-mono font-bold no-underline hover:border-white/25 transition-colors"
        >
          <Layers className="w-4 h-4" />
          Hướng Dẫn Cài Đặt POI
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </section>

      <ArtQuote accent="blue">
        Một thanh, hai mặt, 320 điểm sáng: hình của bạn hiện trọn vẹn ở cả hai phía sân khấu.
      </ArtQuote>
    </ArticleLayout>
  );
}
