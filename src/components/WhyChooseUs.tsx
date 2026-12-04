import { ShieldAlert, BookOpen, Sparkles, RefreshCw } from "lucide-react";
import { motion } from "motion/react";

/** Màu nhấn từng thẻ: số thứ tự, vạch màu, viền khi rê chuột, quầng biểu tượng. */
const TONES = {
  pink: {
    num: "from-neon-pink-bright to-purple-400",
    bar: "bg-gradient-to-r from-neon-pink-bright to-purple-400",
    hover: "hover:border-neon-pink/40 hover:shadow-[0_0_40px_-12px_rgba(255,45,149,0.55)]",
    icon: "border-neon-pink/30 bg-neon-pink/10 shadow-[0_0_18px_-4px_rgba(255,45,149,0.6)]",
  },
  blue: {
    num: "from-neon-blue-bright to-sky-400",
    bar: "bg-gradient-to-r from-neon-blue-bright to-sky-400",
    hover: "hover:border-neon-blue/40 hover:shadow-[0_0_40px_-12px_rgba(0,229,255,0.5)]",
    icon: "border-neon-blue/30 bg-neon-blue/10 shadow-[0_0_18px_-4px_rgba(0,229,255,0.6)]",
  },
  amber: {
    num: "from-amber-300 to-orange-400",
    bar: "bg-gradient-to-r from-amber-300 to-orange-400",
    hover: "hover:border-amber-400/40 hover:shadow-[0_0_40px_-12px_rgba(251,191,36,0.45)]",
    icon: "border-amber-400/30 bg-amber-400/10 shadow-[0_0_18px_-4px_rgba(251,191,36,0.55)]",
  },
  emerald: {
    num: "from-emerald-300 to-teal-400",
    bar: "bg-gradient-to-r from-emerald-300 to-teal-400",
    hover: "hover:border-emerald-400/40 hover:shadow-[0_0_40px_-12px_rgba(52,211,153,0.45)]",
    icon: "border-emerald-400/30 bg-emerald-400/10 shadow-[0_0_18px_-4px_rgba(52,211,153,0.55)]",
  },
} as const;

const POINTS = [
  {
    num: "01",
    tone: "pink",
    Icon: BookOpen,
    iconClass: "text-neon-pink-bright",
    title: "100% Việt Hóa & Hỗ Trợ Trực Tiếp",
    desc: "Toàn bộ tài liệu hướng dẫn thi công, map sơ đồ nháy xLights được biên soạn chi tiết tiếng Việt. Đội ngũ kỹ sư Happy Smart Light trực tiếp hỗ trợ giải đáp online/offline 24/7, loại bỏ hoàn toàn rào cản kỹ thuật.",
  },
  {
    num: "02",
    tone: "blue",
    Icon: Sparkles,
    iconClass: "text-neon-blue-bright",
    title: "Giá Xuất Xưởng Hỗ Trợ Cộng Đồng",
    desc: "Sản phẩm được nghiên cứu, tối ưu bo mạch PCB và đóng gói trực tiếp tại Việt Nam. Không qua bất kỳ khâu trung gian phân phối thương mại nào, đem lại mức giá hợp lý, dễ tiếp cận cho mọi Maker.",
  },
  {
    num: "03",
    tone: "amber",
    Icon: RefreshCw,
    iconClass: "text-amber-400",
    title: "Công Nghệ Luồng DDP Thực Sự",
    desc: "Phần cứng được cấu hình tối đa hóa tốc độ luồng tin packet DDP (Distributed Display Protocol) không dây. Hình ảnh ma trận hay LED sân khấu truyền tải 60 khung hình/giây cực kỳ mượt mà, không giật lag như luồng dmx cũ kỹ.",
  },
  {
    num: "04",
    tone: "emerald",
    Icon: ShieldAlert,
    iconClass: "text-emerald-400",
    title: "Bảo Vệ Phần Cứng Chuẩn Chỉ",
    desc: "Bo mạch tích hợp tụ lọc nguồn chống nhiễu gai điện áp, cầu chì bảo vệ quá dòng có thể tháo rời, di-ốt chống cắm ngược cực. Giúp bảo vệ an toàn cho mắt dải LED đắt tiền của bạn.",
  },
] as const;

export default function WhyChooseUs() {
  return (
    <section id="why-choose" className="relative py-[65px] overflow-hidden border-t border-white/5">
      <div className="absolute top-1/2 left-1/4 w-80 h-80 bg-neon-pink-bright/5 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute bottom-1/2 right-1/4 w-80 h-80 bg-neon-blue-bright/5 rounded-full blur-[100px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-14" id="why-header">
          <span className="font-mono text-xs text-neon-blue-bright uppercase tracking-widest font-bold">SỰ KHÁC BIỆT THƯƠNG HIỆU</span>
          <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
            Tại Sao Chọn{" "}
            <span className="bg-gradient-to-r from-neon-pink-bright via-purple-300 to-neon-blue-bright bg-clip-text text-transparent text-glow-pink">
              Happy Smart Light?
            </span>
          </h2>
          <p className="mt-4 text-slate-400 text-sm sm:text-base leading-relaxed">
            Chúng tôi không chỉ bán thiết bị phần cứng, chúng tôi đem lại giải pháp ánh sáng nghệ thuật hoàn chỉnh đồng hành cùng các dự án đầy tự hào của người Việt.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 lg:gap-8" id="why-grid">
          {POINTS.map((point, idx) => {
            const tone = TONES[point.tone];
            return (
              <motion.article
                key={point.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-6 sm:p-8 md:backdrop-blur-md transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 ${tone.hover}`}
                id={`why-card-${point.num}`}
              >
                {/* Số thứ tự lớn chìm ở góc phải, như thẻ các phần 3D phía trên. */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute right-5 top-4 select-none bg-gradient-to-br bg-clip-text font-display text-6xl font-extrabold leading-none text-transparent opacity-25 transition-opacity duration-300 group-hover:opacity-60 sm:text-7xl ${tone.num}`}
                >
                  {point.num}
                </span>
                <p className="font-mono text-[11px] uppercase tracking-widest text-slate-400">
                  <span className={`bg-gradient-to-r bg-clip-text font-bold text-transparent ${tone.num}`}>{point.num}</span>
                  <span className="text-slate-600"> / 04</span>
                </p>
                <div className={`mt-3 h-1 w-14 rounded-full transition-[width] duration-500 group-hover:w-24 ${tone.bar}`} />
                <div className="mt-5 flex items-center gap-3 pr-16 sm:pr-20" id={`why-indicators-${point.num}`}>
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${tone.icon}`}>
                    <point.Icon className={`h-5 w-5 ${point.iconClass}`} />
                  </div>
                  <h3 className="font-display text-lg font-semibold leading-snug text-white sm:text-xl">{point.title}</h3>
                </div>
                <p className="mt-4 font-sans text-[13px] leading-relaxed text-slate-300 sm:text-sm" id={`why-content-${point.num}`}>
                  {point.desc}
                </p>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
