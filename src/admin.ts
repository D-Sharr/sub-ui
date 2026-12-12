import { layout } from './ui'

export const loginHtml = layout('Admin Login', `
<div class="flex items-center justify-center min-h-screen">
  <div class="glass p-8 rounded-xl shadow-lg w-full max-w-md">
    <h2 class="text-2xl font-bold text-center text-slate-800 mb-6">Admin Panel</h2>
    <form id="loginForm" class="space-y-4">
      <div>
        <label class="block text-sm font-medium text-slate-700">Username</label>
        <input type="text" id="username" class="mt-1 w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" required>
      </div>
      <div>
        <label class="block text-sm font-medium text-slate-700">Password</label>
        <input type="password" id="password" class="mt-1 w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" required>
      </div>
      <div id="errorMsg" class="text-red-500 text-sm hidden"></div>
      <button type="submit" class="btn w-full bg-blue-600 text-white font-semibold py-2 rounded-lg hover:bg-blue-700">Login</button>
    </form>
  </div>
</div>
`, `
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  if (res.ok) {
    window.location.href = '/admin';
  } else {
    const errorMsg = document.getElementById('errorMsg');
    errorMsg.textContent = 'Invalid credentials';
    errorMsg.classList.remove('hidden');
  }
});
`)

export const adminHtml = layout('Admin Dashboard', `
<nav class="bg-white shadow sticky top-0 z-30">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <div class="flex justify-between h-16">
      <div class="flex items-center gap-2">
        <button onclick="setDrawerOpen(this.getAttribute('aria-expanded') !== 'true')" id="drawerBtn" class="p-2 -ml-2 rounded-lg hover:bg-slate-100 active:bg-slate-200 transition min-h-[44px] min-w-[44px] flex items-center justify-center" aria-label="Toggle sidebar" aria-controls="drawer" aria-expanded="false">
          <svg class="w-6 h-6 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>
        <h1 class="text-xl font-bold text-blue-600">V2Ray Panel V2</h1>
      </div>
      <div class="flex items-center space-x-4">
        <button onclick="logout()" class="text-sm font-medium text-red-500 hover:text-red-700 min-h-[44px] px-3">Logout</button>
      </div>
    </div>
  </div>
</nav>

<div id="drawerOverlay" onclick="closeDrawer()" class="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 hidden"></div>
<aside id="drawer" aria-label="Sidebar navigation" inert class="fixed inset-y-0 left-0 w-[280px] max-w-[80vw] bg-white shadow-2xl z-50 -translate-x-full transition-transform duration-300 flex flex-col">
  <div class="flex items-center justify-between px-4 h-16 border-b border-slate-100">
    <span class="font-bold text-blue-600">Menu</span>
    <button onclick="closeDrawer()" id="drawerCloseBtn" class="p-2 rounded-lg hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center" aria-label="Close menu">
      <svg class="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
    </button>
  </div>
  <div class="p-4 space-y-2">
    <button onclick="showTab('items'); closeDrawer()" id="drawer-tab-items" aria-current="page" class="w-full text-left px-4 py-3.5 rounded-xl font-medium bg-blue-50 text-blue-700 transition min-h-[48px]">🗝️ Items (Keys)</button>
    <button onclick="showTab('sales'); closeDrawer()" id="drawer-tab-sales" class="w-full text-left px-4 py-3.5 rounded-xl font-medium hover:bg-slate-50 text-slate-600 transition min-h-[48px]">🧾 Sales Management</button>
    <button onclick="showTab('categories'); closeDrawer()" id="drawer-tab-categories" class="w-full text-left px-4 py-3.5 rounded-xl font-medium hover:bg-slate-50 text-slate-600 transition min-h-[48px]">🏷️ Categories</button>
  </div>
</aside>

<div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
  <div>
    <div id="view-items">
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
        <h2 class="text-xl md:text-2xl font-bold">Manage Items</h2>
        <div class="flex items-center gap-2 w-full sm:w-auto">
          <input type="text" id="itemSearch" onkeyup="filterItems()" placeholder="Search Item ID..." class="border rounded-xl px-4 py-3 md:py-2 text-base md:text-sm w-full sm:w-64 focus:ring-2 focus:ring-blue-500 outline-none min-h-[44px]">
          <button onclick="openItemModal()" class="btn bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 md:py-2 rounded-xl text-sm font-semibold shadow whitespace-nowrap min-h-[44px]">+ Add Item</button>
        </div>
      </div>
      <div class="bg-white shadow rounded-xl overflow-hidden ring-1 ring-slate-200 hidden md:block overflow-x-auto">
        <table class="w-full text-sm">
          <thead><tr><th>ID</th><th>Region</th><th>Actions</th></tr></thead>
          <tbody id="itemsList"></tbody>
        </table>
      </div>
      <div id="itemsCards" class="md:hidden space-y-3"></div>
    </div>

    <div id="view-sales" class="hidden">
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
        <h2 class="text-xl md:text-2xl font-bold">Manage Sales</h2>
        <div class="flex items-center gap-2 w-full sm:w-auto">
          <input type="text" id="saleSearch" onkeyup="filterSales()" placeholder="Search Name or Sub Link..." class="border rounded-xl px-4 py-3 md:py-2 text-base md:text-sm w-full sm:w-64 focus:ring-2 focus:ring-emerald-500 outline-none min-h-[44px]">
          <button onclick="openSaleModal()" class="btn bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 md:py-2 rounded-xl text-sm font-semibold shadow whitespace-nowrap min-h-[44px]">+ Add Sale</button>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row sm:items-center gap-2 mb-4 bg-white ring-1 ring-slate-200 rounded-xl px-4 py-3">
        <label for="proxyBaseSelect" class="text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Copy link via</label>
        <select id="proxyBaseSelect" onchange="onProxyBaseChange(this.value)" class="w-full sm:flex-1 border rounded-xl px-3 py-2.5 text-sm min-h-[44px] focus:ring-2 focus:ring-emerald-500 outline-none">
          <option value="">🌐 Default (this origin)</option>
        </select>
      </div>
      <div class="bg-white shadow rounded-xl overflow-hidden ring-1 ring-slate-200 hidden md:block overflow-x-auto">
        <table class="w-full text-sm">
          <thead><tr><th>Customer</th><th>Item ID</th><th>Start</th><th>Expire</th><th>Sub Link</th><th>Actions</th></tr></thead>
          <tbody id="salesList"></tbody>
        </table>
      </div>
      <div id="salesCards" class="md:hidden space-y-3"></div>
    </div>

    <div id="view-categories" class="hidden">
      <div class="flex justify-between items-center mb-4">
        <h2 class="text-2xl font-bold">Manage Categories</h2>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white shadow rounded-xl p-4 ring-1 ring-slate-200">
          <h3 class="font-bold mb-3 text-slate-700">Regions <span class="text-xs font-normal text-slate-500">— HTTPUpgrade template (Reality: no template, direct)</span></h3>
          <form onsubmit="addRegion(event)" class="space-y-2 mb-3">
            <input type="text" id="regionInput" class="w-full border rounded px-2 py-1 text-sm" placeholder="Region name e.g. SG" required>
            <textarea id="regionFormatInput" class="w-full border rounded px-2 py-1 text-xs font-mono" rows="3" placeholder="HTTPUpgrade: vless://{UUID}@104.27.33.240:443?flow=&type=httpupgrade&sni=...#🇸🇬  — Reality: leave empty, direct fetch"></textarea>
            <button class="w-full bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium">Add Region</button>
          </form>
          <ul id="regionsList" class="text-sm space-y-1 divide-y"></ul>
        </div>
        <div class="bg-white shadow rounded-xl p-4 ring-1 ring-slate-200">
          <h3 class="font-bold mb-3 text-slate-700">Proxy URLs <span class="text-xs font-normal text-slate-500">— redirect/front domains used for Copy Link</span></h3>
          <form onsubmit="addProxyUrl(event)" class="space-y-2 mb-3">
            <input type="text" id="proxyLabelInput" class="w-full border rounded px-2 py-1 text-sm" placeholder="Label (optional) e.g. Vercel Front">
            <input type="url" id="proxyUrlInput" class="w-full border rounded px-2 py-1 text-sm" placeholder="https://your-proxy.vercel.app" required>
            <button class="w-full bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded text-sm font-medium">Add Proxy URL</button>
          </form>
          <ul id="proxyUrlsList" class="text-sm space-y-1 divide-y"></ul>
        </div>
        <div class="bg-white shadow rounded-xl p-4 ring-1 ring-slate-200 border-dashed">
          <h4 class="font-semibold text-slate-700 text-sm mb-2">How it works</h4>
          <p class="text-xs text-slate-600 leading-relaxed">1) <b>HTTPUpgrade:</b> Set VLESS format per region — paste preset, <code class="bg-slate-100 px-1 rounded">{UUID}</code> replaced. Ex: <code class="bg-slate-100 px-1 rounded text-[10px]">vless://{UUID}@104.27.33.240:443?type=httpupgrade...</code> 2) <b>Reality:</b> Leave template empty — original URIs fetched direct (security=reality/pbk).<br>3) In Add Item, select the selected region, paste Subscription Link, click <b>⚡ Generate Keys</b> — UUIDs (httpupgrade via template) + reality direct URIs each create one item (<code>SG1, SG2...</code>). Mixed subs are split.</p>
        </div>
      </div>
    </div>
  </div>
</div>

<div id="regionModal" class="hidden fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-end md:items-center p-0 md:p-4 z-50" onclick="if(event.target===this) closeRegionModal()">
  <div class="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl w-full max-w-lg max-h-[92dvh] md:max-h-[90vh] flex flex-col overflow-hidden">
    <div class="px-4 md:px-6 pt-6 pb-3 border-b border-slate-100 shrink-0">
      <h3 class="text-lg font-bold">Edit Region</h3>
    </div>
    <form id="regionForm" class="flex flex-col flex-1 overflow-hidden">
      <div class="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-3 text-sm">
        <div><label class="block text-slate-500 mb-1.5">Region Name</label><input type="text" id="editRegionName" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]" required></div>
        <div><label class="block text-slate-500 mb-1.5">VLESS Format Template</label><textarea id="editRegionFormat" rows="3" class="w-full border rounded-xl px-4 py-3 font-mono text-sm md:text-xs min-h-[88px]" placeholder="vless://{UUID}@...#name"></textarea><p class="text-[11px] text-slate-400 mt-1.5">Use {UUID} placeholder, or paste full vless://uuid@host... (UUID auto-replaced)</p></div>
      </div>
      <div class="flex gap-3 p-4 md:px-6 border-t border-slate-100 bg-white shrink-0">
        <button type="button" onclick="closeRegionModal()" class="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 min-h-[48px]">Cancel</button>
        <button type="submit" class="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold min-h-[48px]">Save</button>
      </div>
    </form>
  </div>
</div>

<div id="itemModal" class="hidden fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-end md:items-center p-0 md:p-4 z-50" onclick="if(event.target===this) closeItemModal()">
  <div class="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92dvh] md:max-h-[90vh] flex flex-col overflow-hidden">
    <div class="px-4 md:px-8 pt-6 pb-4 border-b border-slate-100 shrink-0 flex justify-between items-center">
      <h3 id="itemModalTitle" class="text-xl font-bold">Add Item</h3>
      <button type="button" onclick="closeItemModal()" class="md:hidden p-2 -mr-2 rounded-lg hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center" aria-label="Close"><svg class="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
    </div>
    <form id="itemForm" class="flex flex-col flex-1 overflow-hidden">
      <div class="flex-1 overflow-y-auto px-4 md:px-8 py-4 space-y-4 text-sm overscroll-contain">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label class="block text-slate-500 mb-1.5">Region</label><select id="i-region" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]" required><option value="">Loading...</option></select></div>
          <div>
            <label class="block text-slate-500 mb-1.5">OS Limit (Lock)</label>
            <select id="i-os" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]">
              <option value="">None (Any OS Allowed)</option>
              <option value="Android">Android</option>
              <option value="iOS">iOS / iPhone</option>
              <option value="Windows">Windows</option>
              <option value="Mac">macOS</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block text-slate-500 mb-1.5">Subscription Link URL (fetch client UUIDs)</label>
          <div class="flex gap-2">
            <input type="url" id="i-sub-link" placeholder="https://..." class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]">
            <button type="button" onclick="generateKeysFromSub()" id="genKeysBtn" class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 rounded-xl text-sm font-semibold whitespace-nowrap min-h-[44px] shrink-0">⚡ Generate</button>
          </div>
          <p id="genKeysHint" class="text-xs text-slate-500 mt-1.5"></p>
        </div>
        <div class="border rounded-xl p-3 bg-slate-50">
          <button type="button" onclick="document.getElementById('custom-header-section').classList.toggle('hidden')" class="text-sm font-semibold text-blue-600 hover:text-blue-800 flex justify-between w-full text-left min-h-[44px] items-center">
            <span>+ Add Custom Header (Calculated)</span>
          </button>
          <div id="custom-header-section" class="hidden mt-3 space-y-3 pt-3 border-t">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label class="block text-slate-500 text-xs mb-1">Upload (GB)</label><input type="number" id="ch-upload" step="0.01" class="w-full border rounded-xl px-3 py-3 text-base md:text-sm bg-white min-h-[44px]" placeholder="0"></div>
              <div><label class="block text-slate-500 text-xs mb-1">Download (GB)</label><input type="number" id="ch-download" step="0.01" class="w-full border rounded-xl px-3 py-3 text-base md:text-sm bg-white min-h-[44px]" placeholder="0"></div>
              <div><label class="block text-slate-500 text-xs mb-1">Total (GB)</label><input type="number" id="ch-total" step="0.01" class="w-full border rounded-xl px-3 py-3 text-base md:text-sm bg-white min-h-[44px]" placeholder="100"></div>
              <div><label class="block text-slate-500 text-xs mb-1">Expire (Date)</label><input type="date" id="ch-expire" class="w-full border rounded-xl px-3 py-3 text-base md:text-sm bg-white min-h-[44px]"></div>
            </div>
            <div><label class="block text-slate-500 text-xs mb-1">Raw Output (Read-only)</label><input type="text" id="i-custom-header" readonly class="w-full border shadow-inner rounded-xl px-3 py-3 text-sm bg-slate-100 text-slate-600 focus:outline-none" placeholder="upload=0; download=0; total=107374182400; expire=1700000000"></div>
          </div>
        </div>
        <div>
          <label class="block text-slate-700 font-semibold mb-2">V2Ray Key (vmess/vless/json/etc)</label>
          <textarea id="i-key" placeholder="vmess://..." rows="5" class="w-full border rounded-xl px-4 py-3 font-mono text-sm bg-slate-50 shadow-inner focus:ring-2 focus:ring-blue-500 outline-none transition" required></textarea>
          <p id="regionTemplateHint" class="text-[11px] text-slate-500 mt-1.5"></p>
        </div>
      </div>
      <div class="flex gap-3 p-4 md:px-8 border-t border-slate-100 bg-white shrink-0">
        <button type="button" onclick="closeItemModal()" class="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 min-h-[48px]">Cancel</button>
        <button type="submit" class="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold min-h-[48px]">Save Item</button>
      </div>
    </form>
  </div>
</div>

<div id="saleModal" class="hidden fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-end md:items-center p-0 md:p-4 z-50" onclick="if(event.target===this) closeSaleModal()">
  <div class="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl w-full max-w-lg max-h-[92dvh] md:max-h-[90vh] flex flex-col overflow-hidden">
    <div class="px-4 md:px-6 pt-6 pb-4 border-b border-slate-100 shrink-0 flex justify-between items-center">
      <h3 id="saleModalTitle" class="text-xl font-bold">Add Sale</h3>
      <button type="button" onclick="closeSaleModal()" class="md:hidden p-2 -mr-2 rounded-lg hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center" aria-label="Close"><svg class="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
    </div>
    <form id="saleForm" class="flex flex-col flex-1 overflow-hidden">
      <div class="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-4 text-sm overscroll-contain">
        <div><label class="block text-slate-500 mb-1.5">Customer Name</label><input type="text" id="s-customer" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]" required></div>
        <div><label class="block text-slate-500 mb-1.5">Filter by Region</label><select id="s-filter-region" onchange="updateSaleItemSelect()" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]"><option value="">All Regions</option></select></div>
        <div><label class="block text-slate-500 mb-1.5">Select Item ID</label><select id="s-item" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]" required><option value="">Select Item...</option></select></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label class="block text-slate-500 mb-1.5">Start Date</label><input type="date" id="s-start" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]" required></div>
          <div><label class="block text-slate-500 mb-1.5">Backup expiry date</label><input type="date" id="s-expire" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]"><p class="mt-1 text-xs text-slate-500">Used when the item has no expiry available.</p></div>
        </div>
        <div class="border-t pt-4 space-y-3">
          <h4 class="font-bold text-slate-700 text-xs uppercase tracking-wider">Advanced Sub Headers</h4>
          <div><label class="block text-slate-500 mb-1.5">X-HWID (Hardware ID Lock)</label><input type="text" id="s-hwid" placeholder="Optional HWID" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]"></div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label class="block text-slate-500 mb-1.5">Announce (Notice)</label><input type="text" id="s-announce" placeholder="Message..." class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]"></div>
            <div><label class="block text-slate-500 mb-1.5">Announce URL</label><input type="url" id="s-announce-url" placeholder="https://..." class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]"></div>
          </div>
          <div><label class="block text-slate-500 mb-1.5">Profile-Lock (Optional String)</label><input type="text" id="s-profile-lock" placeholder="PIN/Password to lock profile" class="w-full border rounded-xl px-4 py-3 text-base md:text-sm min-h-[44px]"></div>
          <label class="flex items-center space-x-3 cursor-pointer mt-2 min-h-[44px]">
            <input type="checkbox" id="s-hide-servers" class="rounded text-emerald-600 focus:ring-emerald-500 w-5 h-5">
            <span class="text-slate-600 font-medium">Hide Servers (Hide-Servers)</span>
          </label>
        </div>
      </div>
      <div class="flex gap-3 p-4 md:px-6 border-t border-slate-100 bg-white shrink-0">
        <button type="button" onclick="closeSaleModal()" class="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 min-h-[48px]">Cancel</button>
        <button type="submit" id="saleSubmitBtn" class="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold min-h-[48px]">Create Sale & Sub Link</button>
      </div>
    </form>
  </div>
</div>
`, `
function setDrawerOpen(open) {
  const button = document.getElementById('drawerBtn');
  if ((button.getAttribute('aria-expanded') === 'true') === open) return;
  button.setAttribute('aria-expanded', String(open));
  const drawer = document.getElementById('drawer');
  drawer.inert = !open;
  drawer.classList.toggle('-translate-x-full', !open);
  document.getElementById('drawerOverlay').classList.toggle('hidden', !open);
  document.body.style.overflow = open ? 'hidden' : '';
  (open ? document.getElementById('drawerCloseBtn') : button).focus();
}

function closeDrawer() {
  setDrawerOpen(false);
}
function closeItemModal(){
  const m=document.getElementById('itemModal');
  if(m) m.classList.add('hidden');
  document.body.style.overflow='';
  const f=document.getElementById('itemForm');
  if(f) f.reset();
  editingItemId=null;
  const hint=document.getElementById('genKeysHint');
  if(hint) hint.textContent='';
  const ch=document.getElementById('custom-header-section');
  if(ch) ch.classList.add('hidden');
}
function closeSaleModal(){
  const m=document.getElementById('saleModal');
  if(m) m.classList.add('hidden');
  document.body.style.overflow='';
  const f=document.getElementById('saleForm');
  if(f) f.reset();
  editingSaleId=null;
  const btn=document.getElementById('saleSubmitBtn');
  if(btn) btn.textContent='Create Sale & Sub Link';
  const title=document.getElementById('saleModalTitle');
  if(title) title.innerText='Add Sale';
}
function closeRegionModal(){
  const m=document.getElementById('regionModal');
  if(m) m.classList.add('hidden');
  document.body.style.overflow='';
  editingRegionId=null;
}

function showTab(tab) {
  document.getElementById('view-items').classList.toggle('hidden', tab !== 'items');
  document.getElementById('view-sales').classList.toggle('hidden', tab !== 'sales');
  document.getElementById('view-categories').classList.toggle('hidden', tab !== 'categories');
  for (const name of ['items', 'sales', 'categories']) {
    const button = document.getElementById('drawer-tab-' + name);
    const active = tab === name;
    button.className = 'w-full text-left px-4 py-3.5 rounded-xl font-medium transition min-h-[48px] ' +
      (active ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-600');
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  if(tab === 'items') loadItems();
  if(tab === 'sales') return loadSales();
  if(tab === 'categories') loadCategories();
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/login';
}

function t(d) {
  if (!d) return '-';
  const v = parseInt(d);
  if (isNaN(v)) return d;
  return new Date(v * 1000).toLocaleDateString();
}

let currentItems = [];
let editingItemId = null;

async function loadItems() {
  const res = await fetch('/api/admin/items');
  currentItems = await res.json();
  const tbody = document.getElementById('itemsList');
  tbody.innerHTML = currentItems.map(i => \`
    <tr class="hover:bg-slate-50">
      <td class="text-slate-500">\${i.id.substring(0,8)}</td>
      <td>\${i.region}</td>
      <td class="space-x-2">
        \${i.sale_id 
          ? \`<button onclick="editItemSale('\${i.sale_id}')" class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold" title="View sale">Sold</button>\`
          : \`<button onclick="sellItem('\${i.id}')" class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition">Sell</button>\`
        }
        <button onclick="editItem('\${i.id}')" class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition">Edit</button>
        <button onclick="deleteItem('\${i.id}')" class="px-2.5 py-1 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold transition">Delete</button>
      </td>
    </tr>
  \`).join('') || '<tr><td colspan="3" class="text-center py-4 text-slate-500">No items found</td></tr>';
  const cardsEl = document.getElementById('itemsCards');
  if (cardsEl) {
    cardsEl.innerHTML = currentItems.map(i => \`
      <div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-4 space-y-3">
        <div class="flex justify-between items-start gap-3">
          <div>
            <div class="text-xs text-slate-500">ID</div>
            <div class="font-mono font-bold text-slate-800 text-sm">\${i.id}</div>
          </div>
          <span class="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full text-xs font-bold">\${i.region}</span>
        </div>
        <div class="flex gap-2">
          \${i.sale_id 
            ? \`<button onclick="editItemSale('\${i.sale_id}')" class="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-semibold text-sm min-h-[44px]">Sold</button>\`
            : \`<button onclick="sellItem('\${i.id}')" class="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-semibold text-sm min-h-[44px] active:scale-[0.98]">Sell</button>\`
          }
          <button onclick="editItem('\${i.id}')" class="flex-1 py-3 rounded-xl bg-blue-50 text-blue-700 font-semibold text-sm min-h-[44px]">Edit</button>
          <button onclick="deleteItem('\${i.id}')" class="px-4 py-3 rounded-xl bg-red-50 text-red-600 font-semibold text-sm min-h-[44px]">Delete</button>
        </div>
      </div>
    \`).join('') || '<div class="text-center py-6 text-slate-500 bg-white rounded-2xl ring-1 ring-slate-200">No items found</div>';
  }
  updateSaleItemSelect();
}

function filterItems() {
  const term = document.getElementById('itemSearch').value.toLowerCase();
  const tbody = document.getElementById('itemsList');
  const filteredItems = currentItems.filter(i => i.id.toLowerCase().includes(term));
  
  tbody.innerHTML = filteredItems.map(i => \`
    <tr class="hover:bg-slate-50">
      <td class="text-slate-500">\${i.id.substring(0,8)}</td>
      <td>\${i.region}</td>
      <td class="space-x-2">
        \${i.sale_id 
          ? \`<button onclick="editItemSale('\${i.sale_id}')" class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold" title="View sale">Sold</button>\`
          : \`<button onclick="sellItem('\${i.id}')" class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition">Sell</button>\`
        }
        <button onclick="editItem('\${i.id}')" class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition">Edit</button>
        <button onclick="deleteItem('\${i.id}')" class="px-2.5 py-1 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold transition">Delete</button>
      </td>
    </tr>
  \`).join('') || '<tr><td colspan="3" class="text-center py-4 text-slate-500">No items found matching search</td></tr>';
  const cardsEl = document.getElementById('itemsCards');
  if (cardsEl) {
    cardsEl.innerHTML = filteredItems.map(i => \`
      <div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-4 space-y-3">
        <div class="flex justify-between items-start gap-3">
          <div>
            <div class="text-xs text-slate-500">ID</div>
            <div class="font-mono font-bold text-slate-800 text-sm">\${i.id}</div>
          </div>
          <span class="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full text-xs font-bold">\${i.region}</span>
        </div>
        <div class="flex gap-2">
          \${i.sale_id 
            ? \`<button onclick="editItemSale('\${i.sale_id}')" class="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-semibold text-sm min-h-[44px]">Sold</button>\`
            : \`<button onclick="sellItem('\${i.id}')" class="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-semibold text-sm min-h-[44px]">Sell</button>\`
          }
          <button onclick="editItem('\${i.id}')" class="flex-1 py-3 rounded-xl bg-blue-50 text-blue-700 font-semibold text-sm min-h-[44px]">Edit</button>
          <button onclick="deleteItem('\${i.id}')" class="px-4 py-3 rounded-xl bg-red-50 text-red-600 font-semibold text-sm min-h-[44px]">Delete</button>
        </div>
      </div>
    \`).join('') || '<div class="text-center py-6 text-slate-500 bg-white rounded-2xl ring-1 ring-slate-200">No items found matching search</div>';
  }
}

function sellItem(id) {
  showTab('sales');
  openSaleModal();
  document.getElementById('s-item').value = id;
}

async function editItemSale(saleId) {
  await showTab('sales');
  editSale(saleId);
}

function updateSaleItemSelect() {
  const regionFilter = document.getElementById('s-filter-region').value;
  
  const filtered = currentItems.filter(i => {
    return (!regionFilter || i.region === regionFilter);
  });
  
  const select = document.getElementById('s-item');
  select.innerHTML = '<option value="">Select Item...</option>' + filtered.map(i => \`
    <option value="\${i.id}">\${i.id} (\${i.region})</option>
  \`).join('');
}

let currentSales = [];
let salesLoad;
let itemExpiries = new Map();
let editingSaleId = null;
let happKeyId = '';
let happSettingsLoaded = false;

async function loadHappSettings() {
  if (happSettingsLoaded) return;
  const res = await fetch('/api/admin/subscription-settings');
  if (!res.ok) throw new Error('Failed to load Happ subscription settings');
  const data = await res.json();
  happKeyId = data.happKeyId || '';
  happSettingsLoaded = true;
}

async function loadSales() {
  salesLoad?.abort();
  const { signal } = salesLoad = new AbortController();
  await loadHappSettings();
  if (!proxyUrlsLoaded) await loadProxyUrls();
  else refreshProxyBaseSelect();
  if (signal.aborted) return;

  const res = await fetch('/api/admin/sales');
  const sales = await res.json();
  if (signal.aborted) return;

  currentSales = sales;
  itemExpiries = new Map();
  filterSales();
  void refreshSaleExpiries(signal);
}

async function refreshSaleExpiries(signal) {
  const itemIds = [...new Set(currentSales.map(sale => sale.item_id).filter(Boolean))];
  const expiries = itemExpiries;
  let next = 0;

  async function loadItemExpiries() {
    while (!signal.aborted && next < itemIds.length) {
      const itemId = itemIds[next++];
      let expiry = null;
      try {
        const res = await fetch('/api/admin/items/' + encodeURIComponent(itemId) + '/expire', { signal });
        if (res.ok) expiry = await res.json();
      } catch (_e) {}
      if (!signal.aborted) expiries.set(itemId, expiry);
    }
  }

  await Promise.all(Array.from({ length: Math.min(4, itemIds.length) }, loadItemExpiries));
  if (!signal.aborted && itemIds.length) filterSales();
}

const EXPIRY_WARNING_SECONDS = 7 * 24 * 60 * 60;

function renderSaleExpiry(sale, now) {
  if (sale.item_id && !itemExpiries.has(sale.item_id)) return 'Loading…';
  const expiry = itemExpiries.get(sale.item_id);
  if (expiry?.expire === 0) return '<span class="text-green-700" title="Active">Never</span>';
  const date = expiry?.expireDate || sale.expire_date;
  if (!date) return 'Unavailable';

  // Interpret a backup date at end of day in Asia/Yangon, as the Worker does.
  const expiresAt = expiry?.expire ?? Date.parse(date + 'T23:59:59+06:30') / 1000;
  const [color, status] = expiresAt < now ? ['text-red-700', 'Expired']
    : expiresAt <= now + EXPIRY_WARNING_SECONDS ? ['text-yellow-700', 'Expiring soon']
    : ['text-green-700', 'Active'];
  const label = escHtml(date);
  return '<time datetime="' + label + '" class="' + color + '" title="' + status + '">' + label + '</time>';
}

function filterSales() {
  const term = document.getElementById('saleSearch').value.toLowerCase();
  const tbody = document.getElementById('salesList');
  const now = Math.floor(Date.now() / 1000);
  
  const filteredSales = currentSales.filter(s => {
    const nameMatch = s.customer_name && s.customer_name.toLowerCase().includes(term);
    const subMatch = s.generated_sub_link && s.generated_sub_link.toLowerCase().includes(term);
    return !term || nameMatch || subMatch;
  });
  
  tbody.innerHTML = filteredSales.map(s => \`
    <tr class="hover:bg-slate-50">
      <td class="font-medium text-slate-800">\${s.customer_name}</td>
      <td><span class="bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-xs font-mono">\${s.item_id ? s.item_id.substring(0,8) : 'Unknown'}</span></td>
      <td class="text-slate-500">\${s.start_date}</td>
      <td class="text-slate-500">\${renderSaleExpiry(s, now)}</td>
      <td>
        <div class="flex items-center space-x-2">
          <input type="text" value="\${buildSaleLink(s)}" readonly class="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded border border-slate-200 w-44 focus:outline-blue-500" onclick="this.select()">
          <button onclick="copySaleLink('\${buildSaleLink(s)}')" class="text-blue-600 hover:text-blue-800 text-xs font-semibold min-h-[44px] px-2">Copy</button>
        </div>
      </td>
      <td class="space-x-2 whitespace-nowrap">
          <button onclick="editSale('\${s.id}')" class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition">Edit</button>
          <button onclick="rotateSaleLink('\${s.id}')" class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-semibold transition">Rotate</button>
          <button onclick="deleteSale('\${s.id}')" class="px-2.5 py-1 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold transition">Delete</button>
      </td>
    </tr>
  \`).join('') || '<tr><td colspan="6" class="text-center py-4 text-slate-500">No sales matching search</td></tr>';
  const cardsEl = document.getElementById('salesCards');
  if (cardsEl) {
    cardsEl.innerHTML = filteredSales.map(s => \`
      <div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-4 space-y-3">
        <div class="flex justify-between items-start gap-3">
          <div class="font-bold text-slate-800 text-[15px] leading-tight">\${s.customer_name}</div>
          <span class="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full text-xs font-mono font-bold shrink-0">\${s.item_id ? s.item_id.substring(0,8) : 'Unknown'}</span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="bg-slate-50 rounded-xl px-3 py-2"><div class="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Start</div><div class="font-medium text-slate-700">\${s.start_date || '-'}</div></div>
          <div class="bg-slate-50 rounded-xl px-3 py-2"><div class="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Expire</div><div class="font-medium text-slate-700">\${renderSaleExpiry(s, now)}</div></div>
        </div>
        <div class="flex gap-2">
          <button onclick="copySaleLink('\${buildSaleLink(s)}')" class="flex-1 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm min-h-[44px]">Copy Link</button>
          <button onclick="editSale('\${s.id}')" class="flex-1 py-3 rounded-xl bg-blue-50 text-blue-700 font-semibold text-sm min-h-[44px]">Edit</button>
          <button onclick="rotateSaleLink('\${s.id}')" class="px-4 py-3 rounded-xl bg-amber-50 text-amber-700 font-semibold text-sm min-h-[44px]">Rotate</button>
          <button onclick="deleteSale('\${s.id}')" class="px-4 py-3 rounded-xl bg-red-50 text-red-600 font-semibold text-sm min-h-[44px]">Delete</button>
        </div>
      </div>
    \`).join('') || '<div class="text-center py-6 text-slate-500 bg-white rounded-2xl ring-1 ring-slate-200">No sales matching search</div>';
  }
}

function openItemModal() {
  editingItemId = null;
  document.getElementById('itemForm').reset();
  document.getElementById('custom-header-section').classList.add('hidden');
  const hint = document.getElementById('genKeysHint');
  if (hint) hint.textContent = '';
  document.getElementById('itemModalTitle').innerText = 'Add Item';
  document.getElementById('itemModal').classList.remove('hidden');
  document.body.style.overflow='hidden';
  setTimeout(updateRegionTemplateHint, 50);
}

function editItem(id) {
  const item = currentItems.find(i => i.id === id);
  if (!item) return;
  editingItemId = id;
  document.getElementById('i-region').value = item.region || '';
  document.getElementById('i-os').value = item.os_limit || '';
  document.getElementById('i-sub-link').value = item.subscription_link || '';
  
  // Parse Custom Header
  document.getElementById('i-custom-header').value = item.custom_header || '';
  document.getElementById('ch-upload').value = '';
  document.getElementById('ch-download').value = '';
  document.getElementById('ch-total').value = '';
  document.getElementById('ch-expire').value = '';
  
  if(item.custom_header) {
    const ch = item.custom_header;
    const upM = ch.match(/upload=(\d+)/);
    const dlM = ch.match(/download=(\d+)/);
    const totM = ch.match(/total=(\d+)/);
    const expM = ch.match(/expire=(\d+)/);
    if(upM) document.getElementById('ch-upload').value = parseFloat((parseInt(upM[1]) / 1073741824).toFixed(2));
    if(dlM) document.getElementById('ch-download').value = parseFloat((parseInt(dlM[1]) / 1073741824).toFixed(2));
    if(totM) document.getElementById('ch-total').value = parseFloat((parseInt(totM[1]) / 1073741824).toFixed(2));
    if(expM && parseInt(expM[1]) > 0) {
      document.getElementById('ch-expire').value = new Date(parseInt(expM[1]) * 1000).toISOString().split('T')[0];
    }
    // Expand section if populated
    document.getElementById('custom-header-section').classList.remove('hidden');
  } else {
    document.getElementById('custom-header-section').classList.add('hidden');
  }

  document.getElementById('i-key').value = item.v2ray_key || '';
  const hint = document.getElementById('genKeysHint');
  if (hint) hint.textContent = '';

  document.getElementById('itemModalTitle').innerText = 'Edit Item';
  document.getElementById('itemModal').classList.remove('hidden');
  document.body.style.overflow='hidden';
  setTimeout(updateRegionTemplateHint, 50);
}

function calculateCustomHeader() {
  const upGB = parseFloat(document.getElementById('ch-upload').value) || 0;
  const downGB = parseFloat(document.getElementById('ch-download').value) || 0;
  const totalGB = parseFloat(document.getElementById('ch-total').value) || 0;
  const expireDate = document.getElementById('ch-expire').value;

  const GB = 1073741824;
  const up = Math.floor(upGB * GB);
  const down = Math.floor(downGB * GB);
  const total = Math.floor(totalGB * GB);
  
  let expire = 0;
  if(expireDate) {
    expire = Math.floor(new Date(expireDate).getTime() / 1000);
  }

  if (upGB || downGB || totalGB || expire) {
    document.getElementById('i-custom-header').value = \`upload=\${up}; download=\${down}; total=\${total}; expire=\${expire}\`;
  } else {
    document.getElementById('i-custom-header').value = '';
  }
}

['ch-upload', 'ch-download', 'ch-total', 'ch-expire'].forEach(id => {
  document.getElementById(id).addEventListener('input', calculateCustomHeader);
});


document.getElementById('itemForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Saving...';
  try {
    const region = document.getElementById('i-region').value;
    const os_limit = document.getElementById('i-os').value;
    const subscription_link = document.getElementById('i-sub-link').value;
    const custom_header = document.getElementById('i-custom-header').value;
    const rawKey = document.getElementById('i-key').value.trim();
    const lines = rawKey.split('\\n').map(s => s.trim()).filter(Boolean);

    if (editingItemId) {
      const res = await fetch('/api/admin/items/' + encodeURIComponent(editingItemId), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ region, os_limit, subscription_link, custom_header, v2ray_key: rawKey })
      });
      if (!res.ok) throw new Error(await res.text().catch(() => 'Failed to update item'));
      window.showToast('Item updated', 'success');
    } else {
      if (lines.length > 1) {
        let ok = 0;
        for (const line of lines) {
          const res = await fetch('/api/admin/items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ region, os_limit, subscription_link, custom_header, v2ray_key: line })
          });
          if (res.ok) ok++; else console.error('Failed to create item for line', line, await res.text().catch(()=> ''));
        }
        window.showToast('Created ' + ok + ' item(s) for ' + region);
      } else {
        const res = await fetch('/api/admin/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ region, os_limit, subscription_link, custom_header, v2ray_key: rawKey })
        });
        if (!res.ok) throw new Error(await res.text().catch(() => 'Failed to create item'));
        const data = await res.json().catch(() => ({}));
        window.showToast('Item ' + (data.id || '') + ' created', 'success');
      }
    }
    closeItemModal();
    loadItems();
  } catch (err) {
    window.showToast(err.message || 'Failed to save item');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Item';
  }
});

function openSaleModal() {
  editingSaleId = null;
  document.getElementById('saleForm').reset();
  const today = new Date().toLocaleDateString('en-CA');
  const sStart = document.getElementById('s-start');
  if (sStart) sStart.value = today;
  document.getElementById('saleModalTitle').innerText = 'Add Sale';
  document.getElementById('saleSubmitBtn').innerText = 'Create Sale & Sub Link';
  document.getElementById('saleModal').classList.remove('hidden');
  document.body.style.overflow='hidden';
}

function editSale(id) {
  const sale = currentSales.find(s => s.id === id);
  if (!sale) return;
  editingSaleId = id;
  document.getElementById('s-customer').value = sale.customer_name || '';
  
  // Reset filter to show all items
  document.getElementById('s-filter-region').value = '';
  updateSaleItemSelect();

  document.getElementById('s-item').value = sale.item_id || '';
  document.getElementById('s-start').value = sale.start_date || '';
  document.getElementById('s-expire').value = sale.expire_date || '';
  document.getElementById('s-hwid').value = sale.hwid || '';
  document.getElementById('s-announce').value = sale.announce || '';
  document.getElementById('s-announce-url').value = sale.announce_url || '';
  document.getElementById('s-profile-lock').value = sale.profile_lock || '';
  document.getElementById('s-hide-servers').checked = !!sale.hide_servers;

  document.getElementById('saleModalTitle').innerText = 'Edit Sale';
  document.getElementById('saleSubmitBtn').innerText = 'Save Changes';
  document.getElementById('saleModal').classList.remove('hidden');
  document.body.style.overflow='hidden';
}

document.getElementById('saleForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Processing...';
  try {
    await loadHappSettings();
    const payload = {
      customer_name: document.getElementById('s-customer').value,
      item_id: document.getElementById('s-item').value,
      start_date: document.getElementById('s-start').value,
      expire_date: document.getElementById('s-expire').value,
      hwid: document.getElementById('s-hwid').value,
      announce: document.getElementById('s-announce').value,
      announce_url: document.getElementById('s-announce-url').value,
      profile_lock: document.getElementById('s-profile-lock').value,
      hide_servers: document.getElementById('s-hide-servers').checked
    };

    const res = editingSaleId
      ? await fetch('/api/admin/sales/' + editingSaleId, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      : await fetch('/api/admin/sales', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!res.ok) {
      const err = await res.text().catch(() => res.statusText);
      throw new Error(err || 'Failed to save sale');
    }
    const wasEditing = !!editingSaleId;
    closeSaleModal();
    loadSales();
    loadItems();
    window.showToast(wasEditing ? 'Sale updated' : 'Sale created — sub link ready', 'success');
  } catch (err) {
    window.showToast(err.message || 'Failed to save sale');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Sale';
  }
});

async function deleteItem(id) {
  const ok = await window.showConfirm({
    title: 'Delete item?',
    message: 'Item ' + id + ' will be permanently removed. This cannot be undone.',
    confirmText: 'Delete'
  });
  if (!ok) return;
  try {
    const res = await fetch('/api/admin/items/' + encodeURIComponent(id), { method: 'DELETE' });
    if (!res.ok) throw new Error((await res.text().catch(() => '')) || 'Failed to delete item');
    window.showToast('Item ' + id + ' deleted', 'success');
    loadItems();
  } catch (err) {
    window.showToast(err.message || 'Failed to delete item', 'error');
  }
}

async function deleteSale(id) {
  const ok = await window.showConfirm({
    title: 'Delete sale?',
    message: 'The customer sub link will stop working immediately. This cannot be undone.',
    confirmText: 'Delete'
  });
  if (!ok) return;
  try {
    const res = await fetch('/api/admin/sales/' + encodeURIComponent(id), { method: 'DELETE' });
    if (!res.ok) throw new Error((await res.text().catch(() => '')) || 'Failed to delete sale');
    window.showToast('Sale deleted', 'success');
    loadSales();
    loadItems();
  } catch (err) {
    window.showToast(err.message || 'Failed to delete sale', 'error');
  }
}

async function rotateSaleLink(id) {
  const ok = await window.showConfirm({
    title: 'Rotate sub link?',
    message: 'The old link stops working immediately. The new link will be copied for you to send the customer.',
    confirmText: 'Rotate'
  });
  if (!ok) return;
  try {
    await loadHappSettings();
    const res = await fetch('/api/admin/sales/' + encodeURIComponent(id) + '/rotate', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to rotate link');
    const sale = currentSales.find(s => s.id === id);
    if (sale) sale.generated_sub_link = data.generated_sub_link;
    copySaleLink(buildSaleLink({ generated_sub_link: data.generated_sub_link }));
    window.showToast('Link rotated — new link copied', 'success');
    loadSales();
  } catch (err) {
    window.showToast(err.message || 'Failed to rotate link', 'error');
  }
}

let currentRegions = [];
let editingRegionId = null;

async function loadCategories() {
  const regionsRes = await fetch('/api/admin/regions');
  const regions = await regionsRes.json();
  currentRegions = regions;

  const isReality = (s) => s && (s.toLowerCase().includes('security=reality') || s.toLowerCase().includes('pbk='));
  const renderList = (items) => items.map(i => \`
    <li class="flex flex-col gap-1 py-2 border-b border-slate-100 last:border-0">
      <div class="flex justify-between items-center">
        <span class="font-medium">\${i.name} \${isReality(i.vless_format) ? '<span class="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded ml-1">Reality direct</span>' : (i.vless_format ? '<span class="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded ml-1">HTTPUpgrade ✓</span>' : '<span class="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded ml-1">no template (reality direct)</span>')}</span>
        <span class="space-x-1.5">
          <button onclick="editRegion('\${i.id}')" class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition">Edit</button>
          <button onclick="deleteCategory('\${i.id}', 'regions')" class="px-2 py-0.5 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold transition">Delete</button>
        </span>
      </div>
      \${i.vless_format ? \`<div class="text-[10px] font-mono text-slate-500 break-all bg-slate-50 rounded px-2 py-1">\${i.vless_format.substring(0,120)}\${i.vless_format.length>120?'...':''}</div>\` : '<div class="text-[10px] text-slate-400 italic">Reality: original URIs fetched direct, no template used</div>'}
    </li>
  \`).join('') || '<li class="py-2 text-slate-500 italic">None</li>';

  document.getElementById('regionsList').innerHTML = renderList(regions);

  const renderOptions = (items) => '<option value="">Select...</option>' + items.map(i => \`<option value="\${i.name}">\${i.name}</option>\`).join('');
  document.getElementById('i-region').innerHTML = renderOptions(regions);
  const renderFilterOptions = (items, label) => \`<option value="">All \${label}</option>\` + items.map(i => \`<option value="\${i.name}">\${i.name}</option>\`).join('');
  document.getElementById('s-filter-region').innerHTML = renderFilterOptions(regions, 'Regions');
  updateRegionTemplateHint();
  loadProxyUrls();
}

let currentProxyUrls = [];
let proxyUrlsLoaded = false;

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

async function loadProxyUrls() {
  try {
    const res = await fetch('/api/admin/proxy-urls');
    currentProxyUrls = await res.json();
  } catch (_e) { currentProxyUrls = []; }
  proxyUrlsLoaded = true;
  const list = document.getElementById('proxyUrlsList');
  if (list) {
    list.innerHTML = currentProxyUrls.map(p => \`
      <li class="flex justify-between items-center gap-2 py-2 border-b border-slate-100 last:border-0">
        <div class="min-w-0">
          \${p.label ? \`<div class="font-medium truncate">\${escHtml(p.label)}</div>\` : ''}
          <div class="text-xs font-mono text-slate-500 break-all">\${escHtml(p.url)}</div>
        </div>
        <button onclick="deleteProxyUrl('\${p.id}')" class="px-2 py-0.5 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold transition shrink-0">Delete</button>
      </li>
    \`).join('') || '<li class="py-2 text-slate-500 italic">None — copy link uses this origin</li>';
  }
  refreshProxyBaseSelect();
}

async function addProxyUrl(e) {
  e.preventDefault();
  const urlEl = document.getElementById('proxyUrlInput');
  const labelEl = document.getElementById('proxyLabelInput');
  const url = urlEl.value.trim();
  const label = labelEl.value.trim();
  if (!url) return;
  try {
    const res = await fetch('/api/admin/proxy-urls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, label })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to add proxy URL');
    }
    window.showToast('Proxy URL added', 'success');
  } catch (err) {
    window.showToast(err.message || 'Failed to add proxy URL', 'error');
    return;
  }
  urlEl.value = '';
  labelEl.value = '';
  loadProxyUrls();
}

async function deleteProxyUrl(id) {
  const ok = await window.showConfirm({
    title: 'Delete proxy URL?',
    message: 'The copy-link selector will fall back to this origin for this entry.',
    confirmText: 'Delete'
  });
  if (!ok) return;
  try {
    const res = await fetch(\`/api/admin/proxy-urls/\${encodeURIComponent(id)}\`, { method: 'DELETE' });
    if (!res.ok) throw new Error((await res.text().catch(() => '')) || 'Failed to delete');
    window.showToast('Proxy URL deleted', 'success');
    loadProxyUrls();
  } catch (err) {
    window.showToast(err.message || 'Failed to delete proxy URL', 'error');
  }
}

function getCopyBase() {
  const sel = document.getElementById('proxyBaseSelect');
  const v = sel ? sel.value.trim().replace(/\\/+$/, '') : '';
  return v || window.location.origin;
}

function buildSaleLink(s) {
  const url = new URL(getCopyBase() + '/book/' + s.generated_sub_link);
  if (happKeyId) url.searchParams.set('key', happKeyId);
  return url.toString();
}

function copySaleLink(link) {
  navigator.clipboard.writeText(link);
  window.showToast('Copied!');
}

function refreshProxyBaseSelect() {
  const sel = document.getElementById('proxyBaseSelect');
  if (!sel) return;
  let saved = '';
  try { saved = localStorage.getItem('h2_proxy_base') || ''; } catch (_e) {}
  sel.innerHTML = '<option value="">🌐 Default (this origin)</option>' + currentProxyUrls.map(p => \`
    <option value="\${escHtml(p.url)}">\${escHtml(p.label ? p.label + ' — ' + p.url : p.url)}</option>
  \`).join('');
  if (saved && currentProxyUrls.some(p => p.url === saved)) sel.value = saved;
  else sel.value = '';
}

function onProxyBaseChange(v) {
  try { localStorage.setItem('h2_proxy_base', (v || '').trim()); } catch (_e) {}
  filterSales();
}

async function addRegion(e) {
  e.preventDefault();
  const name = document.getElementById('regionInput').value.trim();
  const vless_format = document.getElementById('regionFormatInput').value.trim();
  if (!name) return;
  try {
    const res = await fetch('/api/admin/regions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, vless_format })
    });
    if (!res.ok) throw new Error((await res.text().catch(() => '')) || 'Failed to add region');
    window.showToast('Region "' + name + '" added', 'success');
  } catch (err) {
    window.showToast(err.message || 'Failed to add region', 'error');
    return;
  }
  document.getElementById('regionInput').value = '';
  document.getElementById('regionFormatInput').value = '';
  loadCategories();
}

function editRegion(id) {
  const r = currentRegions.find(x => x.id === id);
  if (!r) return;
  editingRegionId = id;
  document.getElementById('editRegionName').value = r.name;
  document.getElementById('editRegionFormat').value = r.vless_format || '';
  document.getElementById('regionModal').classList.remove('hidden');
  document.body.style.overflow='hidden';
}

document.getElementById('regionForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('editRegionName').value.trim();
  const vless_format = document.getElementById('editRegionFormat').value.trim();
  if (!name) return;
  const res = await fetch('/api/admin/regions/' + editingRegionId, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, vless_format })
  });
  const data = await res.json().catch(() => ({}));
  closeRegionModal();
  if (data.regenerated && data.regenerated > 0) window.showToast('Template updated — ' + data.regenerated + ' item(s) regenerated');
  else window.showToast('Region saved');
  loadCategories();
  loadItems();
});

// Keep generic addCategory for compatibility (Regions now uses addRegion)
async function addCategory(e, type, inputId, fieldName = 'name') {
  e.preventDefault();
  const input = document.getElementById(inputId);
  const val = input.value.trim();
  if(!val) return;
  const body = {};
  body[fieldName] = val;
  await fetch(\`/api/admin/\${type}\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  input.value = '';
  loadCategories();
}

async function deleteCategory(id, type) {
  const ok = await window.showConfirm({
    title: 'Delete ' + type.replace(/s$/, '') + '?',
    message: 'Items linked to it are not removed, but keys in this ' + type.replace(/s$/, '') + ' may break.',
    confirmText: 'Delete'
  });
  if (!ok) return;
  try {
    const res = await fetch(\`/api/admin/\${type}/\${encodeURIComponent(id)}\`, { method: 'DELETE' });
    if (!res.ok) throw new Error((await res.text().catch(() => '')) || 'Failed to delete');
    window.showToast('Category deleted', 'success');
    loadCategories();
  } catch (err) {
    window.showToast(err.message || 'Failed to delete category', 'error');
  }
}

function updateRegionTemplateHint() {
  const region = document.getElementById('i-region')?.value;
  const hint = document.getElementById('regionTemplateHint');
  if (!hint) return;
  if (!region) { hint.textContent = ''; return; }
  const r = currentRegions.find(x => x.name === region);
  const isReality = (s) => s && (s.toLowerCase().includes('security=reality') || s.toLowerCase().includes('pbk='));
  if (r && r.vless_format) {
    if (isReality(r.vless_format)) {
      hint.textContent = 'Reality template (direct) — {UUID} ignored, original URIs will be used';
      hint.className = 'text-[11px] text-amber-600 mt-1';
    } else {
      hint.textContent = 'Template: ' + r.vless_format.substring(0, 90) + (r.vless_format.length > 90 ? '...' : '') + '  —  {UUID} will be replaced (httpupgrade)';
      hint.className = 'text-[11px] text-emerald-700 mt-1';
    }
  } else {
    hint.textContent = 'No template — Reality direct mode: original URIs fetched from subscription (no template needed)';
    hint.className = 'text-[11px] text-amber-600 mt-1';
  }
}

async function generateKeysFromSub() {
  const region = document.getElementById('i-region').value;
  const link = document.getElementById('i-sub-link').value.trim();
  const btn = document.getElementById('genKeysBtn');
  const hint = document.getElementById('genKeysHint');
  if (!region) { window.showToast('Select a region first'); return; }
  if (!link) { window.showToast('Enter subscription link URL'); return; }
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = '…';
  if (hint) { hint.textContent = 'Fetching subscription…'; hint.className = 'text-xs text-slate-500 mt-1'; }
  try {
    const res = await fetch('/api/admin/generate-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ region, subscription_link: link })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed');
    document.getElementById('i-key').value = data.keys.join('\\n');
    if (hint) {
      if (data.mode === 'reality-direct') {
        hint.textContent = 'Reality direct — ' + data.count + ' URI(s) found — will create ' + data.count + ' item(s) (' + region + '1…' + data.count + ') direct, no template';
        hint.className = 'text-xs text-amber-700 mt-1';
      } else if (data.mode === 'split') {
        hint.textContent = 'Split — HTTPUpgrade ' + (data.httpCount||0) + ' + Reality ' + (data.realityCount||0) + ' = ' + data.count + ' item(s) (' + region + '1…' + data.count + ')';
        hint.className = 'text-xs text-emerald-700 mt-1';
      } else {
        hint.textContent = data.count + ' client(s) found — will create ' + data.count + ' item(s) (' + region + '1…' + data.count + ') on Save';
        hint.className = 'text-xs text-emerald-700 mt-1';
      }
    }
    window.showToast('Generated ' + data.count + ' key(s) — ' + (data.mode || 'ok'));
  } catch (e) {
    if (hint) { hint.textContent = e.message; hint.className = 'text-xs text-red-600 mt-1'; }
    window.showToast(e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

document.getElementById('i-region')?.addEventListener('change', updateRegionTemplateHint);

document.addEventListener('keydown', function(e){
  if(e.key==='Escape'){
    const saleM=document.getElementById('saleModal'), itemM=document.getElementById('itemModal'), regionM=document.getElementById('regionModal');
    if(saleM && !saleM.classList.contains('hidden')) closeSaleModal();
    else if(itemM && !itemM.classList.contains('hidden')) closeItemModal();
    else if(regionM && !regionM.classList.contains('hidden')) closeRegionModal();
    else closeDrawer();
  }
});

// Init
loadCategories();
loadProxyUrls();
loadHappSettings().catch(function(){ window.showToast('Happ encryption is not configured', 'error'); });
loadItems();
`)
