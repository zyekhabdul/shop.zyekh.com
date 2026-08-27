/**
 * Sovereign Storefront Engine for shop.zyekh.com
 * Zero-Framework, Vanilla ES6+, High-Performance DOM Manipulation
 */

let allProducts = [];
let activeCategory = 'all';
let searchQuery = '';

function formatRupiah(num) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(num);
}

// Theme Manager
function initTheme() {
  const saved = localStorage.getItem('zyekh_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeButton(saved);

  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('zyekh_theme', next);
      updateThemeButton(next);
    });
  }
}

function updateThemeButton(theme) {
  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    btn.innerHTML = theme === 'dark' ? '<span class="theme-label">Mode: Terang</span>' : '<span class="theme-label">Mode: Gelap</span>';
  }
}

// Fetch Catalog
async function fetchCatalog() {
  const container = document.getElementById('productsGrid');
  const countEl = document.getElementById('productCount');

  try {
    const res = await fetch('/api/store/products');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    allProducts = data.products || [];
    
    renderCategories(allProducts);
    renderProducts();
  } catch (err) {
    console.error('[CATALOG ERROR]:', err);
    if (container) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem 1rem; color: var(--color-sale);">
          <h3>Gagal memuat katalog produk</h3>
          <p style="color: var(--text-muted); margin-top: 0.5rem;">Sedang menghubungkan ke server zyekh-ai-core...</p>
          <button onclick="fetchCatalog()" class="btn-buy" style="margin-top: 1rem;">Coba Lagi</button>
        </div>
      `;
    }
  }
}

// Render Category Nav
function renderCategories(products) {
  const navEl = document.getElementById('categoryNav');
  if (!navEl) return;

  const categories = {};
  products.forEach((p) => {
    const cat = p.category || 'Lainnya';
    categories[cat] = (categories[cat] || 0) + 1;
  });

  let html = `
    <button class="cat-btn ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">
      Semua (${products.length})
    </button>
  `;

  for (const [cat, count] of Object.entries(categories)) {
    html += `
      <button class="cat-btn ${activeCategory === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">
        ${escapeHtml(cat)} (${count})
      </button>
    `;
  }

  navEl.innerHTML = html;

  navEl.querySelectorAll('.cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navEl.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.getAttribute('data-cat');
      renderProducts();
    });
  });
}

// Render Products Grid
function renderProducts() {
  const container = document.getElementById('productsGrid');
  const countEl = document.getElementById('productCount');
  if (!container) return;

  const filtered = allProducts.filter((p) => {
    const matchCat = activeCategory === 'all' || p.category === activeCategory;
    const matchSearch = !searchQuery || 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchCat && matchSearch;
  });

  if (countEl) {
    countEl.textContent = `Menampilkan ${filtered.length} produk`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 4rem 1rem; color: var(--text-muted);">
        <p style="font-size: 1.125rem; font-weight: 600;">Tidak ada produk yang cocok dengan pencarian.</p>
        <p style="margin-top: 0.25rem;">Coba gunakan kata kunci lain atau pilih kategori Semua.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((p) => renderProductCard(p)).join('');

  // Attach card event listeners
  container.querySelectorAll('.product-card').forEach((card) => {
    const productId = card.getAttribute('data-id');
    const product = allProducts.find((item) => item.id === productId);
    if (!product) return;

    const select = card.querySelector('.variant-select');
    const priceEl = card.querySelector('.price-main');
    const buyBtn = card.querySelector('.btn-buy');

    if (select && priceEl) {
      select.addEventListener('change', () => {
        const variantIndex = parseInt(select.value, 10);
        const variant = product.detailed_variants && product.detailed_variants[variantIndex];
        if (variant && variant.sell_price) {
          priceEl.textContent = formatRupiah(variant.sell_price);
        }
      });
    }

    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        const variantIndex = select ? parseInt(select.value, 10) : 0;
        const selectedVariant = product.detailed_variants && product.detailed_variants[variantIndex];
        const variantName = selectedVariant ? selectedVariant.name : (product.variants && product.variants[0]) || 'Standard';
        const price = selectedVariant ? selectedVariant.sell_price : (product.promo_price || product.price);
        
        window.openCheckoutModal({
          productId: product.id,
          productName: product.name,
          variantName,
          price
        });
      });
    }
  });
}

function renderProductCard(p) {
  const isAvailable = p.is_in_stock || p.stock_status === 'Ready Stock';
  const hasVariants = Array.isArray(p.detailed_variants) && p.detailed_variants.length > 0;
  const initialPrice = hasVariants ? p.detailed_variants[0].sell_price : (p.promo_price || p.price);

  return `
    <div class="product-card" data-id="${escapeHtml(p.id)}">
      <div>
        <div class="card-top">
          <span class="card-cat">${escapeHtml(p.category || 'Digital')}</span>
          <span class="stock-tag ${isAvailable ? '' : 'out'}">
            ${isAvailable ? 'Ready Instan' : 'Pre-Order / Restock'}
          </span>
        </div>
        <h3 class="product-name">${escapeHtml(p.name)}</h3>
        <p class="product-desc">${escapeHtml(p.description || '')}</p>
        
        ${hasVariants ? `
          <div class="variant-picker-wrap">
            <label class="variant-picker-label">Pilih Varian Durasi / Jenis:</label>
            <select class="variant-select">
              ${p.detailed_variants.map((v, i) => `
                <option value="${i}">
                  ${escapeHtml(v.name)} - ${formatRupiah(v.sell_price)}
                </option>
              `).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div class="card-footer">
        <div class="price-box">
          <span class="price-label">Harga Mulai</span>
          <span class="price-main">${formatRupiah(initialPrice)}</span>
        </div>
        <button class="btn-buy" type="button">Beli</button>
      </div>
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

// Search Handler
function initSearch() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderProducts();
    });
  }
}

// DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initSearch();
  fetchCatalog();
});
