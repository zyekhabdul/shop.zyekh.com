# PLAN: Migrasi shop.zyekh.com Menjadi Sovereign Standalone Store

Dokumen perencanaan implementasi migrasi toko `shop.zyekh.com` dari ketergantungan Shopify SaaS ke platform mandiri (Sovereign Standalone) berbasis Node.js 22 LTS, Vanilla HTML5/CSS3/ES6+, dan terintegrasi langsung dengan `zyekh-ai-core`.

---

## 1. Status Safeguard (SUDAH DIVERIFIKASI)
- [x] Kredensial Shopify diamankan di `/home/fuckadmin/.vault_backup/shopify/.shopify_env.backup` (izin 0600).
- [x] Riwayat Liquid Theme dibekukan di Git branch `backup-shopify-liquid-theme`.
- [x] Backend Digital Commerce Engine terverifikasi aktif di `zyekh-ai-core` (Port 3000: `/api/store/products`, `/api/store/checkout`, `/api/store/order/:id`).

---

## 2. Hyper-Granular Task Breakdown

### Chunk 1: Standalone Runtime & Docker Scaffolding
- **Target Files**:
  - `/home/fuckadmin/Projects/shop.zyekh.com/package.json`
  - `/home/fuckadmin/Projects/shop.zyekh.com/server.js`
  - `/home/fuckadmin/Projects/shop.zyekh.com/Dockerfile`
  - `/home/fuckadmin/Projects/shop.zyekh.com/.dockerignore`
- **Spesifikasi Teknis**:
  - Runtime: Node.js 22 Bookworm Slim.
  - Express.js minimalis melayani static files dan proxy fallback ke `http://zyekh-ai-core:3000` / `http://localhost:3000`.
  - Port container: `3002` (mencegah tabrakan dengan 3000 `zyekh-ai-core` dan 3001 `chat.zyekh.com`).
  - Health check route: `GET /health` returns HTTP 200 `{ status: "ok", service: "shop.zyekh.com" }`.
- **Definition of Done (DoD)**:
  - `npm test` atau `node -c server.js` exit code 0.
  - Express server berjalan di port 3002 dan merespons `/health`.

### Chunk 2: Sovereign Storefront Core UI (`index.html` & CSS Tokens)
- **Target Files**:
  - `/home/fuckadmin/Projects/shop.zyekh.com/public/index.html`
  - `/home/fuckadmin/Projects/shop.zyekh.com/public/css/style.css`
  - Mengadaptasi token CSS Bagisto/Velocity yang sudah ada di `critical.css` & `css-variables.liquid`.
- **Spesifikasi Teknis**:
  - Header: Logo Zyekh Store, Category Navigation Pill Bar, Search Input, Quick Cart/Help.
  - Hero Section: Slate Glass Mesh Gradient banner promosi akun AI & produk digital.
  - Category Carousel: Filter dinamis (Semua, AI Tools, VPN & Keamanan, Streaming, Nokos OTP, Developer).
  - Product Grid: Dynamic rendering dari `GET /api/store/products` (37 produk aktif).
  - Product Card: Gambar produk, badge diskon/promo, status stok real-time, tombol "Beli Sekarang".
  - Semantic HTML5, Zero Emoji, WCAG 2.1 AA compliant.
- **Definition of Done (DoD)**:
  - Validasi HTML & CSS linter 0 error.
  - Render katalog 37 produk berhasil dimuat via API secara asinkron.

### Chunk 3: 1-Click Dynamic QRIS Checkout & Realtime Polling Modal
- **Target Files**:
  - `/home/fuckadmin/Projects/shop.zyekh.com/public/js/store.js`
  - `/home/fuckadmin/Projects/shop.zyekh.com/public/js/checkout.js`
- **Spesifikasi Teknis**:
  - Modal Buy Box:
    - Pilihan varian produk + kalkulasi harga real-time.
    - Form minimalis: Nama Pelanggan & No. WhatsApp (zero form alamat/kode pos fisik).
  - Integrasi Checkout:
    - `POST /api/store/checkout` -> menerima data order, total harga + unique code, serta payload QRIS (Sovereign/Pakasir).
  - Layar Pembayaran QRIS:
    - Menampilkan gambar QRIS interaktif, nominal pembayaran persis, timer countdown 15 menit.
    - Tombol Download QRIS & Salin Nominal.
  - Real-Time Payment Polling:
    - Polling interval setiap 3 detik ke `GET /api/store/order/:orderId?token=:token`.
    - Saat status berubah `COMPLETED`: Transisi mulus ke Layar Sukses (Menampilkan kredensial akun digital seketika + konfirmasi bahwa detail telah dikirim ke WhatsApp pembeli).
- **Definition of Done (DoD)**:
  - Lifecycle test script `test-checkout-flow.js` sukses mengeksekusi simulasi order hingga QRIS dihasilkan.

### Chunk 4: Integrasi AI CS Widget & SEO Metadata
- **Target Files**:
  - `/home/fuckadmin/Projects/shop.zyekh.com/public/index.html`
  - Embed `chat-widget.js` dari `chat.zyekh.com` / `zyekh-ai-core` (`data-persona="cs_store"`).
  - OpenGraph, JSON-LD Schema Microdata (Product & Organization), `robots.txt`, `sitemap.xml`.
- **Definition of Done (DoD)**:
  - Widget AI CS muncul di pojok kanan bawah dan dapat diajak mengobrol seputar stok.

### Chunk 5: Build, Dokploy Containerization & Verifikasi Lokal
- **Target Tasks**:
  - Build docker image secara lokal `docker build -t shop-zyekh-com:latest .`.
  - Jalankan container uji coba di port `3002`.
  - Uji curl endpoint: `/`, `/health`, `/api/store/products`.
  - Update Obsidian RAG (`00-AGY-Memory/shop-zyekh-com/` STATE & DECISIONS).
- **Definition of Done (DoD)**:
  - Container berjalan sehat (`healthy`), HTTP 200, 0 error.

### Chunk 6: Cutover DNS & Domain Activation (User Step)
- Panduan teknis untuk mengarahkan DNS `shop.zyekh.com` dari Shopify ke IP VPS Zyekh (Cloudflare A record / Dokploy domain binding) setelah pengujian lokal 100% tuntas.
