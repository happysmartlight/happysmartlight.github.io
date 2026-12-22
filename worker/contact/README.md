# hsl-contact

Worker nhận form tư vấn của happysmartlight.com và gửi vào Telegram, để token bot không nằm trong code web.

- Test: `npm ci && npm test && npm run check`
- Deploy: `npm run deploy`
- Secret bắt buộc: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (Cloudflare → Workers → hsl-contact → Settings → Variables and Secrets, chọn loại Secret).

Chỉ merge phần sửa form vào `master` sau khi Worker đã chạy và có đủ hai secret.
