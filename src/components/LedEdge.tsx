/** Vạch sáng mảnh ở mép trên một thẻ (như một dải LED), sáng hẳn khi rê chuột vào thẻ (thẻ cần class group, relative). */
const VIA = {
  pink: "via-neon-pink-bright/80",
  blue: "via-neon-blue-bright/80",
  emerald: "via-emerald-400/80",
  dual: "via-purple-400/80",
} as const;

export default function LedEdge({ tone }: { tone: keyof typeof VIA }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100 ${VIA[tone]}`}
    />
  );
}
