import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.ts";

const ORIGIN = "https://happysmartlight.com";
const TOKEN = "TEST-TOKEN";
let calls: { url: string; body: any }[] = [];
let tg: () => Promise<Response>;
beforeEach(() => {
  calls = [];
  tg = async () => new Response("{}");
  globalThis.fetch = (async (url: any, init: any) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return tg(); }) as any;
});
const limiter = (success = true) => ({ limit: async () => ({ success }) });
const env = (o = {}) => ({ ALLOWED_ORIGINS: `${ORIGIN},https://www.happysmartlight.com`, TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: "42", IP_LIMIT: limiter(), TOTAL_LIMIT: limiter(), ...o }) as any;
const good = { name: "Khách Thử", phone: "0912 345 678", message: "Cần poi" };
const send = (body: any = good, e = env(), headers: any = {}, method = "POST") =>
  (worker as any).fetch(new Request("https://w.example/", { method, headers: { Origin: ORIGIN, "Content-Type": "application/json", ...headers }, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined }), e);

test("gửi hợp lệ", async () => {
  const r = await send();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.chat_id, "42");
  assert.match(calls[0].body.text, /Khách Thử[\s\S]*0912 345 678[\s\S]*Cần poi/);
  assert.equal(calls[0].body.parse_mode, undefined);
});
test("chặn origin lạ, giả gần giống và thiếu origin", async () => {
  for (const o of ["https://evil.com", "https://happysmartlight.com.evil.com", "http://happysmartlight.com", "null", ""]) assert.equal((await send(good, env(), { Origin: o })).status, 403, o);
  assert.equal(calls.length, 0);
});
test("preflight và sai method / kiểu", async () => {
  assert.equal((await send(null, env(), {}, "OPTIONS")).status, 204);
  assert.equal((await send(null, env(), {}, "GET")).status, 405);
  assert.equal((await send(good, env(), { "Content-Type": "text/plain" })).status, 415);
});
test("từ chối dữ liệu sai hoặc quá lớn", async () => {
  for (const b of ["{", "[]", "null", { ...good, name: "" }, { ...good, phone: "abc" }, { ...good, name: { a: 1 } }, { ...good, message: "x".repeat(2001) }]) assert.equal((await send(b)).status, 400);
  assert.equal((await send({ ...good, message: "x".repeat(20000) })).status, 413);
  assert.equal(calls.length, 0);
});
test("giới hạn tần suất", async () => {
  assert.equal((await send(good, env({ IP_LIMIT: limiter(false) }))).status, 429);
  assert.equal((await send(good, env({ TOTAL_LIMIT: limiter(false) }))).status, 429);
  assert.equal(calls.length, 0);
});
test("honeypot: báo ok nhưng không gửi", async () => {
  assert.equal((await send({ ...good, website: "spam" })).status, 200);
  assert.equal(calls.length, 0);
});
test("không cho chèn dòng giả qua họ tên", async () => {
  await send({ ...good, name: "A\n📞 SĐT: 000" });
  assert.doesNotMatch(calls[0].body.text, /\n📞 SĐT: 000/);
});
test("tin dài nhất vẫn dưới giới hạn 4096 của Telegram", async () => {
  await send({ name: "n".repeat(100), phone: "0".repeat(15), email: "e".repeat(200), combo: "c".repeat(200), message: "m".repeat(2000) });
  assert.ok(calls[0].body.text.length < 4096);
});
test("lỗi không để lộ token", async () => {
  const log = mock.method(console, "error", () => {});
  tg = async () => { throw new Error(`fail https://api.telegram.org/bot${TOKEN}/x`); };
  const a = await send(); assert.equal(a.status, 502);
  tg = async () => new Response("no", { status: 401 });
  const b = await send(); assert.equal(b.status, 502);
  assert.equal((await send(good, env({ TELEGRAM_BOT_TOKEN: undefined }))).status, 503);
  const all = (await a.text()) + (await b.text()) + JSON.stringify(log.mock.calls.map((c) => c.arguments));
  assert.ok(!all.includes(TOKEN));
});
