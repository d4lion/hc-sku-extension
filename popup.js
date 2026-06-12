/* =========================================================
   SIC – Popup Logic (with Tabs)
   ========================================================= */

const API_BASE    = 'https://www.homecenter.com.co/s/products/v1/soco';
const ZONE_ID     = '166';
const PRICE_GROUP = '1';
const IMG_BASE    = 'https://media.falabella.com/sodimacCO/';

// ── Default service entries (pre-loaded on first install) ─
const DEFAULT_SERVICES = [
  { serviceId: '316420', serviceName: 'Armado De Mueble', cachedPrice: '83.900', symbol: '$' }
];

// ── DOM: Search tab ───────────────────────────────────────
const skuInput         = document.getElementById('skuInput');
const searchBtn        = document.getElementById('searchBtn');
const btnIconIdle      = searchBtn.querySelector('.btn-icon-idle');
const btnIconLoading   = searchBtn.querySelector('.btn-icon-loading');
const errorMsg         = document.getElementById('errorMsg');
const productCard      = document.getElementById('productCard');
const emptyState       = document.getElementById('emptyState');
const autoDetectBanner = document.getElementById('autoDetectBanner');
const autoDetectText   = document.getElementById('autoDetectText');
const productImage     = document.getElementById('productImage');
const productName      = document.getElementById('productName');
const productBrand     = document.getElementById('productBrand');
const priceNormal      = document.getElementById('priceNormal');
const priceM2          = document.getElementById('priceM2');
const availBadges      = document.getElementById('availabilityBadges');
const servicesList     = document.getElementById('servicesList');

// ── DOM: Instalaciones tab ────────────────────────────────
const addServiceManualBtn  = document.getElementById('addServiceManualBtn');
const installAddForm       = document.getElementById('installAddForm');
const installSkuInput      = document.getElementById('installSkuInput');
const installAddConfirmBtn = document.getElementById('installAddConfirmBtn');
const installAddCancelBtn  = document.getElementById('installAddCancelBtn');
const installFormError     = document.getElementById('installFormError');
const installRefreshBanner = document.getElementById('installRefreshBanner');
const installList          = document.getElementById('installList');
const installEmpty         = document.getElementById('installEmpty');
const installSearchInput   = document.getElementById('installSearchInput');

// Holds the full list so search can filter without re-fetching
let _installFullList = [];

// ── DOM: Directorio tab ───────────────────────────────────
const addContactBtn    = document.getElementById('addContactBtn');
const contactAddForm   = document.getElementById('contactAddForm');
const contactName      = document.getElementById('contactName');
const contactPhone     = document.getElementById('contactPhone');
const contactNotes     = document.getElementById('contactNotes');
const contactSaveBtn   = document.getElementById('contactSaveBtn');
const contactCancelBtn = document.getElementById('contactCancelBtn');
const contactFormError = document.getElementById('contactFormError');
const contactList      = document.getElementById('contactList');
const contactEmpty     = document.getElementById('contactEmpty');

// ── Tab switching ─────────────────────────────────────────
const tabBtns   = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabBtns.forEach(b => b.classList.toggle('active', b === btn));
    tabPanels.forEach(p => {
      if (p.id === target) p.removeAttribute('hidden');
      else p.setAttribute('hidden', '');
    });
    if (target === 'tabInstall') loadInstallTab();
    if (target === 'tabPhone')   loadPhoneTab();
  });
});

// ── Shipping labels ───────────────────────────────────────
const SHIPPING_LABELS = {
  homeDelivery:  '🚚 Domicilio',
  pickupInStore: '🏪 Retirar en tienda',
  buyAtStore:    '🛒 Compra en tienda',
};

// ── Shared helpers ────────────────────────────────────────
function buildImageUrl(v) {
  return v && v.startsWith('http') ? v : `${IMG_BASE}${v}/public`;
}

function getAttr(attrs, name) {
  if (!Array.isArray(attrs)) return null;
  const a = attrs.find(x => x.name === name);
  return a && a.values && a.values[0] ? a.values[0] : null;
}

function copyText(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.innerHTML;
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
    btn.classList.add('copied');
    setTimeout(() => { btn.innerHTML = orig; btn.classList.remove('copied'); }, 1500);
  });
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

// ── API fetch ─────────────────────────────────────────────
async function fetchProduct(sku) {
  const url = `${API_BASE}?productId=${encodeURIComponent(sku)}&variantId=${encodeURIComponent(sku)}&zoneId=${ZONE_ID}&priceGroup=${PRICE_GROUP}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  const data = await res.json();
  return data.result;
}

/** Extract the NORMAL price from a result.variants[0].price array */
function extractPrice(result) {
  const variant = result && result.variants && result.variants[0];
  const prices  = (variant && variant.price) || result.price || [];
  const p = prices.find(x => x.type === 'NORMAL') || prices[0];
  return p ? { price: p.price, symbol: p.symbol || '$' } : null;
}

// ═══════════════════════════════════════════════════════════
//  TAB: BUSCAR
// ═══════════════════════════════════════════════════════════

function setLoading(on) {
  searchBtn.disabled = on;
  if (on) { btnIconIdle.setAttribute('hidden',''); btnIconLoading.removeAttribute('hidden'); }
  else    { btnIconLoading.setAttribute('hidden',''); btnIconIdle.removeAttribute('hidden'); }
}

function showError(msg) { errorMsg.textContent = msg; errorMsg.removeAttribute('hidden'); }
function hideError()    { errorMsg.setAttribute('hidden',''); errorMsg.textContent = ''; }
function hideCard()     { productCard.setAttribute('hidden',''); emptyState.removeAttribute('hidden'); }

function renderProduct(result) {
  const variant = result.variants && result.variants[0];

  // Image
  let imgSrc = null;
  if (variant && variant.images && variant.images.length > 0) {
    const img = variant.images.find(i => i.name && !i.name.includes('_0')) || variant.images[0];
    imgSrc = buildImageUrl(img.url || img.name);
  } else if (result.defaultImageUrl) {
    imgSrc = buildImageUrl(result.defaultImageUrl);
  }
  if (imgSrc) {
    productImage.src = imgSrc; productImage.style.display = '';
    productImage.onerror = () => { productImage.style.display = 'none'; };
  } else { productImage.style.display = 'none'; }

  productName.textContent  = result.name      || '—';
  productBrand.textContent = result.brandName || '';

  // Price
  const prices = (variant && variant.price) || [];
  const pN = prices.find(p => p.type === 'NORMAL');
  const pM = prices.find(p => p.type === 'M2');
  priceNormal.textContent = pN ? `${pN.symbol}${pN.price}` : 'Precio no disponible';
  priceM2.textContent     = pM ? `${pM.symbol}${pM.price} / ${pM.unit || 'm²'}` : '';

  // Availability
  availBadges.innerHTML = '';
  ((variant && variant.availability) || []).forEach(av => {
    const b = document.createElement('span');
    b.className = `badge ${av.hasStock ? 'badge-stock' : 'badge-nostock'}`;
    b.innerHTML = `<span class="badge-dot"></span>${SHIPPING_LABELS[av.shippingType] || av.shippingType}`;
    availBadges.appendChild(b);
  });

  // Services
  servicesList.innerHTML = '';
  const services = result.serviceDetails || [];
  if (services.length === 0) {
    servicesList.innerHTML = `<div class="no-services">Sin servicios de instalación disponibles</div>`;
  } else {
    services.forEach(svc => {
      const svcVariant = svc.variants && svc.variants[0];
      const svcAttrs   = svcVariant ? svcVariant.attributes : [];
      const svcName    = getAttr(svcAttrs, 'installation_service_name') || svc.name || svc.id || 'Servicio';
      const svcDesc    = getAttr(svcAttrs, 'installation_service_description') || svc.description || '';
      let svcPrice = '';
      if (Array.isArray(svc.price) && svc.price.length > 0) {
        const p = svc.price.find(x => x.type === 'NORMAL') || svc.price[0];
        if (p && p.price) svcPrice = `${p.symbol || '$'}${p.price}`;
      }

      const item = document.createElement('div');
      item.className = 'service-item';
      item.innerHTML = `
        <div class="service-header"><span class="service-name">${svcName}</span></div>
        ${svc.id ? `
        <div class="service-sku-row">
          <span class="service-id">SKU ${svc.id}</span>
          <button class="btn-copy" title="Copiar SKU" data-copy="${svc.id}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          </button>
          <button class="btn-save-service" data-id="${svc.id}" data-name="${svcDesc.replace(/"/g,'&quot;') || svcName.replace(/"/g,'&quot;')}" data-price="${svcPrice}" title="Guardar en Instalaciones">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
            </svg>
          </button>
        </div>` : ''}
        ${svcPrice ? `<div class="service-price">${svcPrice}</div>` : ''}
        ${svcDesc  ? `<div class="service-desc">${svcDesc}</div>`   : ''}
      `;
      servicesList.appendChild(item);

      item.querySelector('.btn-copy')?.addEventListener('click', e => copyText(svc.id, e.currentTarget));
      item.querySelector('.btn-save-service')?.addEventListener('click', e => {
        const btn = e.currentTarget;
        // Use full descriptive name (description field), fallback to short name
        const fullName = btn.dataset.name || svcName;
        const priceVal = (btn.dataset.price || svcPrice).replace(/[^0-9.,]/g,'');
        saveServiceEntry({ serviceId: btn.dataset.id, serviceName: fullName,
                           cachedPrice: priceVal, symbol: '$' }, btn);
      });
    });
  }

  productCard.removeAttribute('hidden');
  emptyState.setAttribute('hidden','');
}

async function handleSearch() {
  const sku = skuInput.value.trim();
  if (!sku) { showError('Por favor ingresa un SKU válido.'); return; }
  hideError(); setLoading(true);
  try {
    const result = await fetchProduct(sku);
    if (!result) { hideCard(); showError('Producto no encontrado.'); return; }
    renderProduct(result);
    chrome.storage.local.set({ lastSku: sku });
  } catch (err) {
    hideCard();
    showError(err.message || 'Error al consultar el producto.');
  } finally { setLoading(false); }
}

function extractSkuFromUrl(url) {
  const m = url && url.match(/\/product\/(\d+)\//);
  return m ? m[1] : null;
}

// ═══════════════════════════════════════════════════════════
//  TAB: INSTALACIONES
// ═══════════════════════════════════════════════════════════

async function loadInstallTab() {
  const { serviceDir = [] } = await chrome.storage.local.get('serviceDir');
  if (serviceDir.length === 0) {
    installList.innerHTML = '';
    installEmpty.removeAttribute('hidden');
    return;
  }
  installEmpty.setAttribute('hidden','');

  // Render with cached prices first
  renderInstallList(serviceDir);

  // Then refresh prices in background
  installRefreshBanner.removeAttribute('hidden');
  const updated = await Promise.all(serviceDir.map(async entry => {
    try {
      const result = await fetchProduct(entry.serviceId);
      const p = extractPrice(result);
      return p ? { ...entry, cachedPrice: p.price, symbol: p.symbol } : entry;
    } catch { return entry; }
  }));
  installRefreshBanner.setAttribute('hidden','');
  await chrome.storage.local.set({ serviceDir: updated });
  _installFullList = updated;
  renderInstallList(updated);
  if (installSearchInput) installSearchInput.value = '';
}

function renderInstallList(list) {
  _installFullList = list;
  _applyInstallFilter();
}

function _applyInstallFilter() {
  const q = (installSearchInput ? installSearchInput.value : '').toLowerCase().trim();
  const filtered = q
    ? _installFullList.filter(e =>
        e.serviceName.toLowerCase().includes(q) ||
        e.serviceId.includes(q))
    : _installFullList;

  installList.innerHTML = '';
  if (filtered.length === 0 && _installFullList.length > 0) {
    installList.innerHTML = `<div class="dir-empty"><p>Sin resultados para "${q}"</p></div>`;
    installEmpty.setAttribute('hidden','');
    return;
  }
  if (filtered.length === 0) { installEmpty.removeAttribute('hidden'); return; }
  installEmpty.setAttribute('hidden','');

  filtered.forEach((entry) => {
    // Find real index in full list for deletion
    const realIdx = _installFullList.findIndex(e => e.serviceId === entry.serviceId);
    const item = document.createElement('div');
    item.className = 'dir-item';
    item.innerHTML = `
      <div class="dir-item-main">
        <div class="dir-item-name">${entry.serviceName}</div>
        <div class="dir-item-meta">
          <span class="service-id">SKU ${entry.serviceId}</span>
          <button class="btn-copy" title="Copiar SKU">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="dir-item-right">
        <span class="dir-price">${entry.symbol}${entry.cachedPrice}</span>
        <button class="btn-delete" title="Eliminar">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    `;
    item.querySelector('.btn-copy').addEventListener('click', e => copyText(entry.serviceId, e.currentTarget));
    item.querySelector('.btn-delete').addEventListener('click', () => deleteServiceEntry(realIdx));
    installList.appendChild(item);
  });
}

async function saveServiceEntry(entry, btn) {
  const { serviceDir = [] } = await chrome.storage.local.get('serviceDir');
  if (serviceDir.some(e => e.serviceId === entry.serviceId)) {
    if (btn) { const orig = btn.title; btn.title = '¡Ya guardado!'; setTimeout(() => btn.title = orig, 1500); }
    return;
  }
  serviceDir.push(entry);
  await chrome.storage.local.set({ serviceDir });
  if (btn) {
    btn.classList.add('saved');
    btn.title = '¡Guardado!';
  }
}

async function deleteServiceEntry(idx) {
  const { serviceDir = [] } = await chrome.storage.local.get('serviceDir');
  serviceDir.splice(idx, 1);
  await chrome.storage.local.set({ serviceDir });
  if (serviceDir.length === 0) {
    installList.innerHTML = '';
    installEmpty.removeAttribute('hidden');
  } else {
    renderInstallList(serviceDir);
  }
}

// Manual add form
addServiceManualBtn.addEventListener('click', () => {
  installAddForm.removeAttribute('hidden');
  installSkuInput.focus();
});
installAddCancelBtn.addEventListener('click', () => {
  installAddForm.setAttribute('hidden','');
  installSkuInput.value = '';
  installFormError.setAttribute('hidden','');
});
installAddConfirmBtn.addEventListener('click', () => addServiceManually());
installSkuInput.addEventListener('keydown', e => { if (e.key === 'Enter') addServiceManually(); });
installSearchInput?.addEventListener('input', () => _applyInstallFilter());

async function addServiceManually() {
  const sku = installSkuInput.value.trim();
  if (!sku) { showInstallFormError('Ingresa un SKU de servicio.'); return; }
  installAddConfirmBtn.disabled = true;
  try {
    const result = await fetchProduct(sku);
    if (!result) { showInstallFormError('SKU no encontrado.'); return; }
    const p    = extractPrice(result);
    const name = result.name || sku;
    await saveServiceEntry({ serviceId: sku, serviceName: name,
                             cachedPrice: p ? p.price : '—', symbol: p ? p.symbol : '$' }, null);
    installAddForm.setAttribute('hidden','');
    installSkuInput.value = '';
    installFormError.setAttribute('hidden','');
    await loadInstallTab();
  } catch (e) {
    showInstallFormError('Error al consultar el SKU.');
  } finally { installAddConfirmBtn.disabled = false; }
}

function showInstallFormError(msg) {
  installFormError.textContent = msg;
  installFormError.removeAttribute('hidden');
}

// ═══════════════════════════════════════════════════════════
//  TAB: DIRECTORIO TELEFÓNICO
// ═══════════════════════════════════════════════════════════

async function loadPhoneTab() {
  const { phoneDir = [] } = await chrome.storage.local.get('phoneDir');
  if (phoneDir.length === 0) {
    contactList.innerHTML = '';
    contactEmpty.removeAttribute('hidden');
  } else {
    renderContactList(phoneDir);
  }
}

function renderContactList(list) {
  contactList.innerHTML = '';
  contactEmpty.setAttribute('hidden','');
  list.forEach((c, idx) => {
    const item = document.createElement('div');
    item.className = 'dir-item';
    item.innerHTML = `
      <div class="dir-item-main">
        <div class="dir-item-name">${c.name}</div>
        <div class="dir-contact-phone">
          <a href="tel:${c.phone}" class="phone-link">${c.phone}</a>
          <button class="btn-copy" title="Copiar número">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          </button>
        </div>
        ${c.notes ? `<div class="dir-notes">${c.notes}</div>` : ''}
      </div>
      <div class="dir-item-right">
        <button class="btn-delete" data-idx="${idx}" title="Eliminar">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    `;
    item.querySelector('.btn-copy').addEventListener('click', e => copyText(c.phone, e.currentTarget));
    item.querySelector('.btn-delete').addEventListener('click', () => deleteContact(idx));
    contactList.appendChild(item);
  });
}

async function deleteContact(idx) {
  const { phoneDir = [] } = await chrome.storage.local.get('phoneDir');
  phoneDir.splice(idx, 1);
  await chrome.storage.local.set({ phoneDir });
  if (phoneDir.length === 0) { contactList.innerHTML = ''; contactEmpty.removeAttribute('hidden'); }
  else renderContactList(phoneDir);
}

addContactBtn.addEventListener('click', () => {
  contactAddForm.removeAttribute('hidden');
  contactName.focus();
});
contactCancelBtn.addEventListener('click', () => resetContactForm());

function resetContactForm() {
  contactAddForm.setAttribute('hidden','');
  contactName.value = ''; contactPhone.value = ''; contactNotes.value = '';
  contactFormError.setAttribute('hidden','');
}

contactSaveBtn.addEventListener('click', async () => {
  const name  = contactName.value.trim();
  const phone = contactPhone.value.trim();
  if (!name || !phone) {
    contactFormError.textContent = 'Nombre y teléfono son requeridos.';
    contactFormError.removeAttribute('hidden'); return;
  }
  const { phoneDir = [] } = await chrome.storage.local.get('phoneDir');
  phoneDir.push({ id: uid(), name, phone, notes: contactNotes.value.trim() });
  await chrome.storage.local.set({ phoneDir });
  resetContactForm();
  renderContactList(phoneDir);
});

// ═══════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════

async function init() {
  // Seed default services on first run
  const { serviceDir } = await chrome.storage.local.get('serviceDir');
  if (!serviceDir) {
    await chrome.storage.local.set({ serviceDir: DEFAULT_SERVICES });
  }

  // Auto-detect SKU from active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || !tab.url) return;
    const sku = extractSkuFromUrl(tab.url);
    if (sku) {
      skuInput.value = sku;
      autoDetectText.textContent = `SKU ${sku} detectado de la página`;
      autoDetectBanner.removeAttribute('hidden');
      handleSearch();
      return;
    }
    // Fallback: restore last SKU
    chrome.storage.local.get('lastSku', ({ lastSku }) => {
      if (lastSku) skuInput.value = lastSku;
    });
  });
}

searchBtn.addEventListener('click', handleSearch);
skuInput.addEventListener('keydown', e => { if (e.key === 'Enter') handleSearch(); });
document.addEventListener('DOMContentLoaded', init);
