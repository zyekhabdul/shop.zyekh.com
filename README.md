# shop.zyekh.com — Sovereign Standalone Digital Commerce Storefront

Toko digital mandiri (Sovereign Standalone) berkecepatan tinggi, zero-framework, anti-FOUC, dan terintegrasi langsung dengan `zyekh-ai-core`.

---

## Arsitektur & Teknologi

- **Runtime**: Node.js 22 LTS (Bookworm Slim).
- **Frontend**: Vanilla HTML5, CSS Variables (Bagisto 2.4.x / Velocity tokens), ES6+ DOM manipulation (Zero npm frontend bloat).
- **Backend API**: Reverse proxy terisolasi ke `zyekh-ai-core` (Port 3000) dengan **Sanitization Gate** aktif (membersihkan data internal supplier).
- **Checkout & Pembayaran**: 1-Click Dynamic QRIS (Sovereign / Pakasir Engine) dengan nomor WhatsApp & nama.
- **Fulfillment**: Otomasi pengiriman kredensial akun instan via WhatsApp Baileys socket (`bot-whatsapp`) dalam < 2 detik pasca pembayaran.
- **Port Internal Container**: `3002`.

---

## Struktur Direktori

```
├── Dockerfile             # Container image berbasis Node 22 slim
├── package.json           # Minimal dependencies (express, cors, dotenv)
├── server.js              # Express proxy & data sanitization gate
├── public/                # Static storefront web assets
│   ├── index.html         # Semantic HTML5 storefront
│   ├── css/style.css      # Bagisto Bento UI & responsive design
│   ├── js/store.js        # Dynamic catalog & category filtering
│   ├── js/checkout.js     # 1-Click QRIS modal & real-time polling
│   └── assets/            # Local images, banners, icons
└── DEVELOPMENT.md         # Standar operasional developer & aturan repo
```

---

## Perintah Kerja Lokal

```bash
# Install dependensi
npm install

# Jalankan server lokal
npm start # Berjalan di http://localhost:3002

# Uji sintaksis
npm test
```
