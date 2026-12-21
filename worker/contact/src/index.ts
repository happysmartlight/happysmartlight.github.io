// Nhận form tư vấn từ happysmartlight.com rồi gửi vào Telegram.
// Token bot chỉ nằm trong Secret của Cloudflare, không bao giờ trả về trình duyệt.

const MAX_BODY_BYTES = 16 * 1024;
const LIMITS = { name: 100, phone: 30, email: 200, combo: 200, message: 2000 } as const;
type Field = keyof typeof LIMITS;

function reply(status: number, body: { ok: boolean; error?: string }, origin?: string): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
  });
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  return new Response(JSON.stringify(body), { status, headers });
}

/** Đọc body nhưng dừng ngay khi vượt giới hạn; null = quá lớn. */
async function readLimited(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** Lấy các ô của form; null = sai kiểu hoặc quá dài. */
function parseForm(raw: string): (Record<Field, string> & { website: string }) | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const input = data as Record<string, unknown>;
  const out = { name: "", phone: "", email: "", combo: "", message: "", website: "" };
  for (const key of Object.keys(LIMITS) as Field[]) {
    const value = input[key] ?? "";
    if (typeof value !== "string" || value.length > LIMITS[key]) return null;
    // Ô một dòng: bỏ xuống dòng để không giả được các mục khác trong tin nhắn.
    out[key] = key === "message" ? value.trim() : value.replace(/[\s\p{Cc}]+/gu, " ").trim();
  }
  if (typeof input.website === "string") out.website = input.website.trim();
  return out;
}

async function sendTelegram(env: Env, text: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(8000),
    });
    await res.body?.cancel();
    if (!res.ok) console.error(JSON.stringify({ event: "telegram_failed", status: res.status }));
    return res.ok;
  } catch (err) {
    // Chỉ ghi loại lỗi: nội dung lỗi có thể chứa URL có token.
    console.error(JSON.stringify({ event: "telegram_error", type: err instanceof Error ? err.name : "unknown" }));
    return false;
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const origin = request.headers.get("Origin") ?? "";
    if (!env.ALLOWED_ORIGINS.split(",").includes(origin)) return reply(403, { ok: false, error: "forbidden" });

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        },
      });
    }
    if (request.method !== "POST") return reply(405, { ok: false, error: "method_not_allowed" }, origin);
    if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
      return reply(415, { ok: false, error: "unsupported_type" }, origin);
    }

    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    if (!(await env.IP_LIMIT.limit({ key: ip })).success) return reply(429, { ok: false, error: "too_many" }, origin);

    const raw = await readLimited(request);
    if (raw === null) return reply(413, { ok: false, error: "too_large" }, origin);
    const form = parseForm(raw);
    if (!form) return reply(400, { ok: false, error: "invalid" }, origin);

    // Ô ẩn chỉ bot mới điền: báo thành công nhưng không gửi.
    if (form.website) return reply(200, { ok: true }, origin);

    const digits = form.phone.replace(/\D/g, "").length;
    if (!form.name || digits < 8 || digits > 15) return reply(400, { ok: false, error: "invalid" }, origin);

    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
      console.error(JSON.stringify({ event: "missing_secret" }));
      return reply(503, { ok: false, error: "unavailable" }, origin);
    }
    if (!(await env.TOTAL_LIMIT.limit({ key: "all" })).success) return reply(429, { ok: false, error: "too_many" }, origin);

    const text =
      `🔔 YÊU CẦU TƯ VẤN MỚI\n\n` +
      `👤 Họ tên: ${form.name}\n` +
      `📞 SĐT: ${form.phone}\n` +
      (form.email ? `✉️ Email: ${form.email}\n` : "") +
      (form.combo ? `🧩 Combo quan tâm: ${form.combo}\n` : "") +
      `\n📝 Yêu cầu:\n${form.message || "(không có lời nhắn)"}\n` +
      `\n⏰ ${new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`;

    return (await sendTelegram(env, text)) ? reply(200, { ok: true }, origin) : reply(502, { ok: false, error: "send_failed" }, origin);
  },
} satisfies ExportedHandler<Env>;
