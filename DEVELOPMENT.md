# DEVELOPMENT.md — shop.zyekh.com

Standard Operating Protocol untuk AI agents dan developer di repositori ini.

---

## 1. Aturan Baku (Non-Negotiable)

1. **Zero Framework Bloat**:
   - Dilarang memasang React, Vue, Next.js, Tailwind, atau bundler berat lainnya.
   - Tetap gunakan Vanilla HTML5, CSS Variables, dan ES6+ DOM manipulation murni.
2. **Data Sanitization Gate**:
   - Semua respons dari `/api/store/*` yang dikirimkan ke client browser WAJIB melewati sanitasi di `server.js`.
   - Dilarang membocorkan `admin_metadata`, `modal_price`, `profit`, atau `best_supplier` ke publik.
3. **Zero Emoji Standard**:
   - Dilarang menyematkan graphical emojis dalam kode, komentar, dokumentasi, maupun UI storefront.
4. **Port Allocation**:
   - Port runtime internal adalah `3002`. Jangan gunakan port 3000 (`zyekh-ai-core`) atau 3001 (`chat.zyekh.com`).

---

## 2. Riwayat Keputusan Teknis

### KF-001: Sovereign Standalone Architecture
- **Tanggal**: 2026-08-27
- **Konteks**: Toko digital mandiri terpisah 100% dari Shopify SaaS untuk memangkas biaya $39/bulan dan menghilangkan form checkout fisik yang tidak relevan.
- **Keputusan**: Menggunakan Node.js 22 LTS + Express proxy di port 3002, terhubung ke `zyekh-ai-core`.

### KF-002: Repository Separation
- **Tanggal**: 2026-08-27
- **Konteks**: Repositori Shopify Liquid lama dipisahkan ke `shop-shopify-archive` agar repositori `shop.zyekh.com` murni dan berukuran kecil (< 2 MB).
