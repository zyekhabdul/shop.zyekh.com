import express from 'express';
import path from 'path';
import http from 'http';
import https from 'https';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3002;

// Upstream candidate endpoints for zyekh-ai-core
const UPSTREAM_CANDIDATES = [
  process.env.CORE_API_URL,
  'http://zyekh-ai-core-nblqvy:3000',
  'http://zyekh-ai-core:3000',
  'http://172.17.0.1:3000',
  'http://127.0.0.1:3000',
  'https://api.zyekh.com'
].filter(Boolean);

let activeUpstream = null;

// Middleware
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.removeHeader('X-Powered-By');
  next();
});

// Serve static assets from public/
const PUBLIC_DIR = path.join(__dirname, 'public');
app.use(express.static(PUBLIC_DIR));

// Also serve assets/ fallback if exists
const ASSETS_DIR = path.join(__dirname, 'assets');
app.use('/assets', express.static(ASSETS_DIR));

// === HEALTH CHECK ===
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'shop.zyekh.com',
    port: PORT,
    activeUpstream: activeUpstream || 'discovering',
    timestamp: new Date().toISOString()
  });
});

// === SANITIZATION GATE ===
function sanitizeProduct(product) {
  if (!product || typeof product !== 'object') return product;
  const { admin_metadata, modal_price, profit, ...cleanProduct } = product;

  if (Array.isArray(cleanProduct.detailed_variants)) {
    cleanProduct.detailed_variants = cleanProduct.detailed_variants.map((v) => {
      const { modal_price, profit, best_supplier, ...cleanVariant } = v;
      return cleanVariant;
    });
  }

  return cleanProduct;
}

function sanitizeCatalog(catalog) {
  if (!catalog || typeof catalog !== 'object') return catalog;
  const sanitized = { ...catalog };
  if (Array.isArray(sanitized.products)) {
    sanitized.products = sanitized.products.map(sanitizeProduct);
  }
  return sanitized;
}

// === UPSTREAM HTTP CLIENT ===
async function forwardToCore(endpointPath, method = 'GET', body = null) {
  const candidates = activeUpstream ? [activeUpstream, ...UPSTREAM_CANDIDATES.filter((c) => c !== activeUpstream)] : UPSTREAM_CANDIDATES;

  let lastError = null;

  for (const baseUrl of candidates) {
    try {
      const cleanBase = baseUrl.replace(/\/+$/, '');
      const fullUrl = new URL(`${cleanBase}${endpointPath}`);
      const isHttps = fullUrl.protocol === 'https:';
      const client = isHttps ? https : http;

      const payload = body ? JSON.stringify(body) : null;
      const headers = {
        'Accept': 'application/json'
      };

      if (payload) {
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = Buffer.byteLength(payload);
      }

      const response = await new Promise((resolve, reject) => {
        const req = client.request(
          fullUrl,
          {
            method,
            headers,
            timeout: 5000
          },
          (res) => {
            let data = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => {
              data += chunk;
            });
            res.on('end', () => {
              try {
                const parsed = JSON.parse(data);
                resolve({ statusCode: res.statusCode, data: parsed });
              } catch (parseErr) {
                resolve({ statusCode: res.statusCode, raw: data });
              }
            });
          }
        );

        req.on('timeout', () => {
          req.destroy(new Error(`Timeout after 5000ms connecting to ${baseUrl}`));
        });

        req.on('error', (err) => {
          reject(err);
        });

        if (payload) {
          req.write(payload);
        }
        req.end();
      });

      if (response.statusCode >= 200 && response.statusCode < 500) {
        activeUpstream = baseUrl;
        return response;
      }
    } catch (err) {
      lastError = err;
      continue;
    }
  }

  throw lastError || new Error('Semua upstream target zyekh-ai-core tidak dapat dijangkau.');
}

// === API ROUTES (WITH SANITIZATION GATE) ===

// 1. Get Store Products
app.get('/api/store/products', async (req, res) => {
  try {
    const upstreamRes = await forwardToCore('/api/store/products', 'GET');
    const sanitized = sanitizeCatalog(upstreamRes.data);
    res.status(upstreamRes.statusCode).json(sanitized);
  } catch (err) {
    console.error('[PROXY ERROR /api/store/products]:', err.message);
    res.status(502).json({ success: false, error: 'Gagal mengambil katalog dari core engine.' });
  }
});

// 2. Get Single Product
app.get('/api/store/products/:id', async (req, res) => {
  try {
    const upstreamRes = await forwardToCore(`/api/store/products/${encodeURIComponent(req.params.id)}`, 'GET');
    if (upstreamRes.data && upstreamRes.data.product) {
      upstreamRes.data.product = sanitizeProduct(upstreamRes.data.product);
    }
    res.status(upstreamRes.statusCode).json(upstreamRes.data);
  } catch (err) {
    console.error('[PROXY ERROR /api/store/products/:id]:', err.message);
    res.status(502).json({ success: false, error: 'Gagal mengambil detail produk dari core engine.' });
  }
});

// 3. Checkout (Sovereign Dynamic QRIS)
app.post('/api/store/checkout', async (req, res) => {
  try {
    const upstreamRes = await forwardToCore('/api/store/checkout', 'POST', req.body);
    res.status(upstreamRes.statusCode).json(upstreamRes.data);
  } catch (err) {
    console.error('[PROXY ERROR /api/store/checkout]:', err.message);
    res.status(502).json({ success: false, error: 'Gagal memproses transaksi checkout.' });
  }
});

// 4. Order Polling
app.get('/api/store/order/:orderId', async (req, res) => {
  try {
    const tokenQuery = req.query.token ? `?token=${encodeURIComponent(req.query.token)}` : '';
    const upstreamRes = await forwardToCore(`/api/store/order/${encodeURIComponent(req.params.orderId)}${tokenQuery}`, 'GET');
    res.status(upstreamRes.statusCode).json(upstreamRes.data);
  } catch (err) {
    console.error('[PROXY ERROR /api/store/order]:', err.message);
    res.status(502).json({ success: false, error: 'Gagal memeriksa status pembayaran order.' });
  }
});

// Fallback HTML5 routing
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Start Server
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SHOP] Standalone Storefront aktif di port ${PORT} (http://0.0.0.0:${PORT})`);
  });
}

export default app;
