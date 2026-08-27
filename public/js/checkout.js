/**
 * Sovereign 1-Click Dynamic QRIS Checkout Engine for shop.zyekh.com
 */

let currentOrder = null;
let pollingInterval = null;
let countdownInterval = null;

function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(num);
}

window.openCheckoutModal = function (item) {
  currentOrder = {
    ...item,
    quantity: 1
  };

  const modal = document.getElementById('checkoutModal');
  const body = document.getElementById('modalBody');
  const title = document.getElementById('modalTitle');

  if (!modal || !body) return;

  title.textContent = 'Beli ' + item.productName;
  renderFormStep();

  modal.classList.add('active');
};

function closeModal() {
  const modal = document.getElementById('checkoutModal');
  if (modal) modal.classList.remove('active');
  stopPolling();
  stopCountdown();
  currentOrder = null;
}

function stopPolling() {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}

function stopCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
}

function renderFormStep() {
  const body = document.getElementById('modalBody');
  if (!body || !currentOrder) return;

  body.innerHTML = `
    <div class="order-summary-box">
      <div class="order-summary-row">
        <span>Produk:</span>
        <strong>${escapeHtml(currentOrder.productName)}</strong>
      </div>
      <div class="order-summary-row">
        <span>Varian:</span>
        <span>${escapeHtml(currentOrder.variantName)}</span>
      </div>
      <div class="order-summary-row total">
        <span>Total Tagihan:</span>
        <span>${formatRupiah(currentOrder.price)}</span>
      </div>
    </div>

    <form id="checkoutForm" style="display: flex; flex-direction: column; gap: var(--space-md);">
      <div class="form-group">
        <label class="form-label" for="customerName">Nama Lengkap / Panggilan:</label>
        <input type="text" id="customerName" class="form-input" placeholder="Contoh: Budi Santoso" required>
      </div>

      <div class="form-group">
        <label class="form-label" for="customerPhone">Nomor WhatsApp Aktif:</label>
        <input type="tel" id="customerPhone" class="form-input" placeholder="Contoh: 08123456789 atau 628123456789" required>
        <span class="form-hint">Kredensial akun digital dan panduan garansi akan dikirim otomatis ke nomor ini.</span>
      </div>

      <button type="submit" id="btnSubmitOrder" class="btn-submit-order">
        <span>Lanjut ke Pembayaran QRIS</span>
      </button>
    </form>
  `;

  const form = document.getElementById('checkoutForm');
  if (form) {
    form.addEventListener('submit', handleCheckoutSubmit);
  }
}

async function handleCheckoutSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('btnSubmitOrder');
  const nameInput = document.getElementById('customerName');
  const phoneInput = document.getElementById('customerPhone');

  let phone = phoneInput.value.replace(/[^0-9]/g, '');
  if (phone.startsWith('0')) {
    phone = '62' + phone.slice(1);
  }

  if (phone.length < 10) {
    alert('Mohon masukkan nomor WhatsApp yang valid.');
    phoneInput.focus();
    return;
  }

  btn.disabled = true;
  btn.innerHTML = `<div class="spinner"></div> Menyiapkan QRIS Dinamis...`;

  try {
    const res = await fetch('/api/store/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: currentOrder.productId,
        variantName: currentOrder.variantName,
        customerName: nameInput.value.trim(),
        customerPhone: phone,
        quantity: currentOrder.quantity
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Gagal membuat invoice QRIS.');
    }

    renderQRISStep(data.order, data.qris);
  } catch (err) {
    alert('Terjadi kesalahan: ' + err.message);
    btn.disabled = false;
    btn.innerHTML = 'Lanjut ke Pembayaran QRIS';
  }
}

function renderQRISStep(order, qris) {
  const body = document.getElementById('modalBody');
  const title = document.getElementById('modalTitle');
  if (!body) return;

  title.textContent = 'Scan QRIS untuk Menyelesaikan';

  body.innerHTML = `
    <div class="qris-view">
      <div class="timer-tag" id="countdownTimer">Sisa Waktu: 15:00</div>
      
      <div class="qris-image-container">
        <img src="${qris.qrisUrl}" alt="QRIS Dinamis" class="qris-image" />
      </div>

      <div class="qris-amount-badge">${formatRupiah(order.total_price)}</div>
      <p style="font-size: 0.8125rem; color: var(--text-muted);">
        Nominal sudah termasuk 3 digit kode verifikasi otomatis.<br>
        Pastikan transfer dengan nominal persis hingga digit terakhir.
      </p>

      <div class="polling-indicator">
        <div class="spinner"></div>
        <span>Menunggu pembayaran otomatis terverifikasi...</span>
      </div>

      <div style="display: flex; gap: var(--space-sm); width: 100%;">
        <button type="button" class="cat-btn" id="btnCopyNominal" style="flex: 1; justify-content: center;">
          Salin Nominal
        </button>
        <button type="button" class="cat-btn" id="btnDownloadQR" style="flex: 1; justify-content: center;">
          Unduh QR
        </button>
      </div>
    </div>
  `;

  // Start countdown 15 min
  startCountdown(qris.expiredAt || new Date(Date.now() + 15 * 60 * 1000));

  // Copy nominal
  document.getElementById('btnCopyNominal').addEventListener('click', () => {
    navigator.clipboard.writeText(String(order.total_price));
    alert('Nominal Rp ' + order.total_price + ' berhasil disalin.');
  });

  // Download QR image
  document.getElementById('btnDownloadQR').addEventListener('click', () => {
    window.open(qris.qrisUrl, '_blank');
  });

  // Start polling
  startPolling(order.order_id, order.access_token);
}

function startCountdown(expiryTime) {
  stopCountdown();
  const target = new Date(expiryTime).getTime();

  countdownInterval = setInterval(() => {
    const now = Date.now();
    const distance = target - now;

    if (distance <= 0) {
      stopCountdown();
      const el = document.getElementById('countdownTimer');
      if (el) el.textContent = 'Waktu Pembayaran Habis (Kedaluwarsa)';
      return;
    }

    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);
    const text = `Sisa Waktu: ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    const el = document.getElementById('countdownTimer');
    if (el) el.textContent = text;
  }, 1000);
}

function startPolling(orderId, token) {
  stopPolling();

  pollingInterval = setInterval(async () => {
    try {
      const res = await fetch(`/api/store/order/${encodeURIComponent(orderId)}?token=${encodeURIComponent(token)}`);
      if (!res.ok) return;

      const data = await res.json();
      if (data.isCompleted) {
        stopPolling();
        stopCountdown();
        renderSuccessStep(data.deliveryPayload);
      }
    } catch (e) {
      console.error('[POLLING ERROR]:', e);
    }
  }, 3000);
}

function renderSuccessStep(deliveryPayload) {
  const body = document.getElementById('modalBody');
  const title = document.getElementById('modalTitle');
  if (!body) return;

  title.textContent = 'Pembayaran Berhasil Diterima';

  body.innerHTML = `
    <div class="success-view">
      <div class="success-badge">Pembayaran Lunas & Kredensial Siap</div>
      
      <p style="font-size: 0.95rem; color: var(--text-main);">
        Terima kasih! Pesanan Anda telah selesai diproses secara instan.
      </p>

      ${deliveryPayload && deliveryPayload.credential ? `
        <div style="text-align: left;">
          <label class="form-label" style="margin-bottom: 0.35rem; display: block;">Detail Akun / Lisensi Anda:</label>
          <div class="credential-box">${escapeHtml(deliveryPayload.credential)}</div>
          ${deliveryPayload.instructions ? `
            <p style="font-size: 0.8125rem; color: var(--text-muted); margin-top: 0.5rem;">
              <strong>Panduan:</strong> ${escapeHtml(deliveryPayload.instructions)}
            </p>
          ` : ''}
        </div>
      ` : `
        <p style="font-size: 0.875rem; color: var(--text-muted);">
          Kredensial akun telah dikirim ke nomor WhatsApp Anda. Silakan periksa pesan masuk.
        </p>
      `}

      <button type="button" class="btn-submit-order" onclick="closeModal()" style="margin-top: var(--space-md);">
        Tutup & Selesai
      </button>
    </div>
  `;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', () => {
  const closeBtn = document.getElementById('modalCloseBtn');
  const overlay = document.getElementById('checkoutModal');

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }
});
