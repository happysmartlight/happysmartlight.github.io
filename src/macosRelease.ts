// Đọc thông tin bản macOS (.dmg) của 1 app từ manifest web riêng của macOS:
//   Tool ARGB HSL  → documents/app_manifest_macos.json
//   POI HSL Studio → documents/poi_app_manifest_macos.json
// CI build-macos.yml (repo Tool-POI-HSL) đăng .dmg lên release rồi tự cập nhật manifest →
// push master → CI web build lại, nên trang web không cần sửa tay khi lên bản mới.
// KHÔNG nhầm với app_manifest.json / poi_app_manifest.json (tự cập nhật của bản Windows).
//
// Mỗi chip một file .dmg riêng (tools/ci_release_macos.py bên repo Tool):
//   builds.arm64  = Mac chip Apple (M1 trở lên)
//   builds.x86_64 = Mac chip Intel
//   latest        = bản chip Apple (manifest đời cũ chỉ có mục này)
// App chưa có bản của chip nào thì trang web không hiện nút của chip đó; chưa có bản macOS
// nào (latest = null, không có builds) thì ẩn hẳn phần macOS.

interface MacManifestEntry {
  version: string;
  url: string;
  size: number;
  sha256: string;
  min_macos?: string;
  arch?: string;
}

interface MacManifest {
  latest: null | MacManifestEntry;
  builds?: Record<string, MacManifestEntry | undefined>;
}

export interface MacRelease {
  /** Link tải .dmg trên GitHub Release. */
  url: string;
  /** "3.15.0" */
  version: string;
  /** "ToolARGB_HSL_macOS_3.15.0_arm64.dmg" */
  file: string;
  /** Dung lượng .dmg, MiB làm tròn: 396480940 → "378 MB". */
  size: string;
  sha256: string;
  /** "14.0" → "14" */
  minOs: string;
  /** "arm64" (chip Apple) | "x86_64" (chip Intel) */
  arch: string;
  /** "chip Apple (M1 trở lên)" | "chip Intel" */
  chip: string;
  /** "chip Apple" | "chip Intel" */
  chipName: string;
  /** Bản ngắn cho dòng thông tin dưới nút tải: "Apple M1+" | "Intel" */
  chipShort: string;
}

// Thứ tự hiện trên web: chip Apple trước (đa số máy Mac đang bán), chip Intel sau.
const ARCH_ORDER = ["arm64", "x86_64"];

function toRelease(entry: MacManifestEntry, arch: string): MacRelease {
  const apple = arch === "arm64";
  return {
    url: entry.url,
    version: entry.version,
    file: entry.url.split("/").pop() ?? "",
    size: `${Math.round(entry.size / 1024 / 1024)} MB`,
    sha256: entry.sha256,
    minOs: (entry.min_macos ?? "14.0").replace(/\.0$/, ""),
    arch,
    chip: apple ? "chip Apple (M1 trở lên)" : "chip Intel",
    chipName: apple ? "chip Apple" : "chip Intel",
    chipShort: apple ? "Apple M1+" : "Intel",
  };
}

/** Mọi bản macOS của app, chip Apple trước rồi chip Intel. Rỗng = app chưa có bản macOS. */
export function readMacBuilds(manifest: MacManifest): MacRelease[] {
  const entries = new Map<string, MacManifestEntry>();
  for (const [arch, entry] of Object.entries(manifest.builds ?? {})) {
    if (entry?.url) entries.set(arch, entry);
  }
  const latest = manifest.latest;
  if (latest?.url) {
    const arch = latest.arch ?? "arm64";
    if (!entries.has(arch)) entries.set(arch, latest);
  }
  return ARCH_ORDER.filter((arch) => entries.has(arch)).map((arch) => toRelease(entries.get(arch)!, arch));
}

/** Bản macOS chính (chip Apple khi có); null = app chưa có bản macOS → ẩn phần macOS. */
export function readMacRelease(manifest: MacManifest): MacRelease | null {
  return readMacBuilds(manifest)[0] ?? null;
}

/** "chip Apple (M1 trở lên) và chip Intel"; `short` → "chip Apple và chip Intel". */
export function macChips(builds: MacRelease[], short = false): string {
  return builds.map((build) => (short ? build.chipName : build.chip)).join(" và ");
}

/** Chữ trên nút tải: một bản thì như cũ, từ 2 bản thì ghi rõ chip để khách chọn đúng file. */
export function macDownloadLabel(build: MacRelease, builds: MacRelease[]): string {
  return builds.length > 1
    ? `TẢI BẢN MACOS · ${build.chipName.toUpperCase()} (${build.size})`
    : `TẢI BẢN MACOS (${build.size})`;
}

/** Cách xem máy Mac dùng chip gì, hiện khi app có bản cho cả 2 chip. */
export const MAC_CHIP_HINT =
  "Chưa rõ máy dùng chip gì: bấm logo Apple góc trái trên → Giới thiệu về máy Mac này. Dòng “Chip: Apple M…” là chip Apple, dòng “Bộ xử lý: Intel…” là chip Intel.";
