import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './styles/main.css';

import Chart from 'chart.js/auto';
import { renderIcons } from './ui/icons.js';
import { CATEGORY_META, createDefaultState } from './data/demo-state.js';
import AVATAR_SOFIA from './assets/sofia.webp';
import AVATAR_KEVIN from './assets/kevin.webp';

// =========================================================================
// 1. FORMATTING & NOTIFICATIONS
// =========================================================================
const STORAGE_KEY = 'velora_finance_state_v1';

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCurrency(val, showPlus) {
  const num = Number(val) || 0;
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (num < 0) return '-$' + formatted;
  if (num > 0 && showPlus) return '+$' + formatted;
  return '$' + formatted;
}

function formatWholeCurrency(val) {
  const num = Number(val) || 0;
  const abs = Math.abs(num);
  const formatted = Math.round(abs).toLocaleString('en-US');
  return (num < 0 ? '-$' : '$') + formatted;
}

function formatDateGroupHeader(isoDate) {
  if (isoDate === '2026-09-22') return 'Today · Tue, Sep 22';
  if (isoDate === '2026-09-21') return 'Yesterday · Mon, Sep 21';
  const d = new Date(isoDate + 'T12:00:00');
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatShortDate(isoDate) {
  const d = new Date(isoDate + 'T12:00:00');
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getMonthName(isoDate) {
  const d = new Date(isoDate + 'T12:00:00');
  if (isNaN(d.getTime())) return 'September';
  return d.toLocaleDateString('en-US', { month: 'long' });
}

function showToast(message, type) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const palette = {
    success: 'bg-slate-900 text-white border-emerald-500/40',
    info: 'bg-slate-900 text-white border-slate-700',
    warning: 'bg-amber-950 text-amber-50 border-amber-500/40',
    error: 'bg-rose-950 text-rose-50 border-rose-500/40'
  };
  const dotColor = {
    success: 'bg-emerald-400',
    info: 'bg-teal-400',
    warning: 'bg-amber-400',
    error: 'bg-rose-400'
  };
  const t = type || 'success';
  const el = document.createElement('div');
  el.className = `pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium shadow-xl animate-fade-up ${palette[t] || palette.success}`;
  el.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0 ${dotColor[t] || dotColor.success}"></span><span>${esc(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

// =========================================================================
// 2. CHART INSTANCE MANAGER (Zero "Canvas is already in use" errors)
// =========================================================================
const activeCharts = {};

function destroyAllCharts() {
  Object.keys(activeCharts).forEach((key) => {
    try {
      if (activeCharts[key]) activeCharts[key].destroy();
    } catch (e) { /* safe cleanup */ }
    delete activeCharts[key];
  });
}

function createChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  if (activeCharts[canvasId]) {
    try { activeCharts[canvasId].destroy(); } catch (e) {}
    delete activeCharts[canvasId];
  }
  const ctx = canvas.getContext('2d');
  const chart = new Chart(ctx, config);
  activeCharts[canvasId] = chart;
  return chart;
}

// Count-up number animation for KPIs
function animateCountUps() {
  document.querySelectorAll('[data-countup]').forEach((el) => {
    const target = parseFloat(el.getAttribute('data-countup'));
    const format = el.getAttribute('data-format') || 'currency';
    if (isNaN(target)) return;
    const duration = 520;
    const start = performance.now();
    function step(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = target * eased;
      if (format === 'currency') {
        el.textContent = formatCurrency(cur, el.getAttribute('data-plus') === 'true');
      } else if (format === 'whole') {
        el.textContent = formatWholeCurrency(cur);
      } else if (format === 'percent') {
        el.textContent = cur.toFixed(1) + '%';
      } else {
        el.textContent = Math.round(cur).toLocaleString('en-US');
      }
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

// Demo state persistence
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.accounts)) {
      return createDefaultState();
    }
    const def = createDefaultState();
    return Object.assign(def, parsed, {
      txFilters: Object.assign(def.txFilters, parsed.txFilters || {}),
      settings: Object.assign(def.settings, parsed.settings || {})
    });
  } catch (e) {
    return createDefaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* storage quota or private mode safe */ }
}

// =========================================================================
// 5. NAVIGATION CONFIGURATION (9 Main Rail Items + Settings + Help)
// =========================================================================
const NAV_ITEMS = [
  { id: 'overview',     label: 'Overview',     icon: 'home',            subtitle: () => `Net worth ${formatWholeCurrency(getNetWorth())} across ${state.accounts.length} accounts` },
  { id: 'accounts',     label: 'Accounts',     icon: 'landmark',        subtitle: () => `${state.accounts.length} connected institutions · All synced` },
  { id: 'analytics',    label: 'Cash Flow',    icon: 'pie-chart',       subtitle: () => `Income vs. spending breakdown · ${state.analyticsRange} view` },
  { id: 'budgets',      label: 'Budgets',      icon: 'target',          subtitle: () => `${state.budgets.length} active monthly budgets · September 2026` },
  { id: 'transactions', label: 'Transactions', icon: 'arrow-left-right', subtitle: () => `${(1268 + state.transactions.length).toLocaleString('en-US')} this year across ${state.accounts.length} accounts` },
  { id: 'recurring',    label: 'Recurring',    icon: 'repeat',          subtitle: () => `${state.recurring.filter(r => r.status === 'Active').length} active subscriptions & bills` },
  { id: 'investments',  label: 'Investments',  icon: 'trending-up',     subtitle: () => `Portfolio value ${formatWholeCurrency(getPortfolioValue())} · Live allocation` },
  { id: 'transfers',    label: 'Transfers',    icon: 'send',            subtitle: () => `Peer-to-peer Zelle, Venmo & bank transfers` },
  { id: 'reports',      label: 'Reports',      icon: 'file-bar-chart',  subtitle: () => `Tax-ready summaries & downloadable exports` }
];

function getNetWorth() {
  return state.accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);
}

function getPortfolioValue() {
  return state.investments.reduce((sum, h) => sum + (Number(h.shares) * Number(h.price)), 0);
}

function getCategorySpend(category, monthFilter) {
  return state.transactions
    .filter(t => t.amount < 0 && t.category === category && (!monthFilter || monthFilter === 'All' || getMonthName(t.date) === monthFilter))
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);
}

function renderNavigation() {
  const desktopWrap = document.getElementById('desktopNavItems');
  const mobileWrap = document.getElementById('mobileNavList');
  if (desktopWrap) {
    desktopWrap.innerHTML = NAV_ITEMS.map((item) => {
      const active = state.activePage === item.id;
      const cls = active
        ? 'bg-emerald-600 text-white shadow-brand-glow'
        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100';
      const badge = item.id === 'transactions' && state.transactions.some(t => t.warning)
        ? ''
        : (item.id === 'accounts' ? '<span class="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400"></span>' : '');
      return `
        <button type="button" data-nav="${item.id}" class="nav-rail-btn w-9 h-9 rounded-xl flex items-center justify-center transition-all ${cls}" aria-label="${esc(item.label)}">
          <i data-lucide="${item.icon}" class="w-[18px] h-[18px]"></i>
          ${badge}
          <span class="rail-tooltip">${esc(item.label)}</span>
        </button>
      `;
    }).join('');
  }

  // Update bottom rail active states for settings/help
  ['settings', 'help'].forEach((id) => {
    const btn = document.getElementById('railBtn-' + id);
    if (!btn) return;
    if (state.activePage === id) {
      btn.className = 'nav-rail-btn w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-600 text-white shadow-brand-glow transition-all';
    } else {
      btn.className = 'nav-rail-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all';
    }
  });

  if (mobileWrap) {
    const allItems = [...NAV_ITEMS, { id: 'settings', label: 'Settings', icon: 'settings' }, { id: 'help', label: 'Help & Shortcuts', icon: 'help-circle' }];
    mobileWrap.innerHTML = allItems.map((item) => {
      const active = state.activePage === item.id;
      return `
        <button type="button" data-nav="${item.id}" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${active ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'}">
          <i data-lucide="${item.icon}" class="w-4 h-4 ${active ? 'text-emerald-600' : 'text-slate-400'}"></i>
          <span>${esc(item.label)}</span>
        </button>
      `;
    }).join('');
  }

  // Update topbar title & subtitle
  const meta = NAV_ITEMS.find(n => n.id === state.activePage);
  const titleEl = document.getElementById('pageTitle');
  const subEl = document.getElementById('pageSubtitle');
  const profileAccEl = document.getElementById('profileAccountsLabel');
  if (profileAccEl) profileAccEl.textContent = `Personal · ${state.accounts.length} accounts`;
  if (titleEl && subEl) {
    if (meta) {
      titleEl.textContent = meta.label;
      subEl.textContent = meta.subtitle();
    } else if (state.activePage === 'settings') {
      titleEl.textContent = 'Settings';
      subEl.textContent = 'Preferences, notifications & data controls';
    } else if (state.activePage === 'help') {
      titleEl.textContent = 'Help & Shortcuts';
      subEl.textContent = 'Keyboard shortcuts & Velora workspace guide';
    }
  }
}

function renderNotifications() {
  const list = document.getElementById('notifList');
  const dot = document.getElementById('notifDot');
  const badge = document.getElementById('notifUnreadBadge');
  if (!list) return;
  const unread = state.notifications.filter(n => !n.read).length;
  if (dot) dot.classList.toggle('hidden', unread === 0);
  if (badge) {
    badge.textContent = unread > 0 ? `${unread} new` : 'All caught up';
    badge.className = unread > 0
      ? 'text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700'
      : 'text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500';
  }
  list.innerHTML = state.notifications.map((n) => `
    <div data-notif-id="${esc(n.id)}" class="notif-item px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors flex items-start gap-2.5 ${n.read ? 'opacity-65' : 'bg-emerald-50/20'}">
      <span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-slate-200' : 'bg-emerald-500'}"></span>
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-semibold text-slate-800 truncate">${esc(n.title)}</p>
          <span class="text-[10px] text-slate-400 shrink-0">${esc(n.time)}</span>
        </div>
        <p class="text-[11px] text-slate-500 mt-0.5 leading-relaxed">${esc(n.body)}</p>
      </div>
    </div>
  `).join('');
}

// =========================================================================
// 6. VIEW 1: TRANSACTIONS (1:1 PIXEL-PERFECT CLONE OF REFERENCE SCREENSHOT)
// =========================================================================
function getFilteredTransactions() {
  const f = state.txFilters;
  const q = (f.search || '').trim().toLowerCase();
  let list = state.transactions.filter((tx) => {
    if (f.month && f.month !== 'All' && getMonthName(tx.date) !== f.month) return false;
    if (f.category && f.category !== 'All' && tx.category !== f.category) return false;
    if (f.account && f.account !== 'All' && tx.account !== f.account) return false;
    if (q) {
      const hay = `${tx.merchant} ${tx.subtitle} ${tx.category} ${tx.account} ${tx.note} ${tx.amount} ${tx.status}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = f.sortDir === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    if (f.sortField === 'merchant') return a.merchant.localeCompare(b.merchant) * dir;
    if (f.sortField === 'category') return a.category.localeCompare(b.category) * dir;
    if (f.sortField === 'account') return a.account.localeCompare(b.account) * dir;
    if (f.sortField === 'status') return a.status.localeCompare(b.status) * dir;
    if (f.sortField === 'amount') return (a.amount - b.amount) * dir;
    const dCmp = a.date.localeCompare(b.date) * dir; if (dCmp !== 0) return dCmp; return (parseInt(a.id.replace('tx-',''), 10) || 0) - (parseInt(b.id.replace('tx-',''), 10) || 0);
  });
  return list;
}

function renderMerchantIcon(tx, sizeClass) {
  const sz = sizeClass || 'w-8 h-8';
  if (tx.iconType === 'avatar' && tx.avatar) {
    return `<img src="${esc(tx.avatar)}" alt="${esc(tx.merchant)}" class="${sz} rounded-full object-cover ring-1 ring-slate-200/80 shrink-0" />`;
  }
  return `
    <div class="${sz} rounded-[9px] flex items-center justify-center text-white shrink-0 shadow-xs" style="background-color:${esc(tx.iconBg || '#059669')}">
      <i data-lucide="${esc(tx.iconName || 'receipt')}" class="w-4 h-4"></i>
    </div>
  `;
}

function renderStatusBadge(tx, clickable) {
  const clickAttr = clickable ? `data-toggle-status="${esc(tx.id)}" title="Click to cycle status"` : '';
  const cursor = clickable ? 'cursor-pointer hover:opacity-85 transition-opacity' : '';
  if (tx.status === 'Pending') {
    return `<span ${clickAttr} class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/70 ${cursor}"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Pending</span>`;
  }
  if (tx.status === 'Review') {
    return `<span ${clickAttr} class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/70 ${cursor}"><span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>Review</span>`;
  }
  return `<span ${clickAttr} class="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400 ${cursor}">Completed</span>`;
}

function renderTransactionsPage() {
  const filtered = getFilteredTransactions();
  const f = state.txFilters;
  const total = filtered.length;
  const pageSize = f.pageSize === 999 ? Math.max(total, 1) : f.pageSize;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (f.page > totalPages) f.page = totalPages;
  const startIdx = (f.page - 1) * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);

  // Group page items by date when sorted by date, otherwise flat
  const groups = [];
  if (f.sortField === 'date') {
    const map = new Map();
    pageItems.forEach((tx) => {
      if (!map.has(tx.date)) map.set(tx.date, []);
      map.get(tx.date).push(tx);
    });
    map.forEach((items, date) => {
      const net = items.reduce((s, t) => s + t.amount, 0);
      groups.push({ date, label: formatDateGroupHeader(date), net, items });
    });
  } else {
    groups.push({ date: 'sorted', label: `Sorted by ${f.sortField} (${f.sortDir.toUpperCase()})`, net: pageItems.reduce((s, t) => s + t.amount, 0), items: pageItems });
  }

  const categories = ['All', ...Object.keys(CATEGORY_META)];
  const accounts = ['All', ...Array.from(new Set(state.transactions.map(t => t.account)))];
  const months = ['All', 'September', 'August'];

  const selectedTx = state.transactions.find(t => t.id === state.selectedTxId) || pageItems[0] || state.transactions[0];
  if (selectedTx && state.selectedTxId !== selectedTx.id) state.selectedTxId = selectedTx.id;

  const checkedCount = state.selectedTxIds.filter(id => state.transactions.some(t => t.id === id)).length;
  const allPageChecked = pageItems.length > 0 && pageItems.every(t => state.selectedTxIds.includes(t.id));

  const sortIcon = (field) => {
    if (f.sortField !== field) return `<i data-lucide="chevrons-up-down" class="w-3 h-3 text-slate-300 inline ml-0.5"></i>`;
    return f.sortDir === 'asc'
      ? `<i data-lucide="chevron-up" class="w-3 h-3 text-emerald-600 inline ml-0.5"></i>`
      : `<i data-lucide="chevron-down" class="w-3 h-3 text-emerald-600 inline ml-0.5"></i>`;
  };

  // Build rows HTML
  let tableBodyHtml = '';
  if (pageItems.length === 0) {
    tableBodyHtml = `
      <tr>
        <td colspan="6" class="py-16 text-center">
          <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <i data-lucide="search-x" class="w-5 h-5"></i>
          </div>
          <p class="text-sm font-semibold text-slate-800">No matching transactions</p>
          <p class="text-xs text-slate-400 mt-1 mb-4">Try adjusting your search query, month, or category filter.</p>
          <button type="button" id="resetTxFiltersBtn" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors">Reset Filters</button>
        </td>
      </tr>
    `;
  } else {
    groups.forEach((g) => {
      const netClass = g.net >= 0 ? 'text-emerald-600' : 'text-slate-400';
      tableBodyHtml += `
        <tr class="bg-slate-50/40 border-b border-slate-100/80">
          <td colspan="5" class="px-4 py-2 text-[11px] font-semibold text-slate-400 tracking-wide">${esc(g.label)}</td>
          <td class="px-4 py-2 text-right text-[11px] font-semibold tabular-nums ${netClass}">${formatCurrency(g.net, true)}</td>
        </tr>
      `;
      g.items.forEach((tx) => {
        const isChecked = state.selectedTxIds.includes(tx.id);
        const isSelected = state.inspectorOpen && selectedTx && selectedTx.id === tx.id;
        const catMeta = CATEGORY_META[tx.category] || { dot: '#64748B' };
        const amtClass = tx.amount >= 0 ? 'text-emerald-600 font-semibold' : 'text-slate-900 font-semibold';
        const subClass = tx.warning ? 'text-rose-600 font-medium' : 'text-slate-400';
        const rowCls = `${isChecked ? 'tx-row-checked' : 'hover:bg-slate-50/80'} ${isSelected ? 'tx-row-selected' : ''}`;
        tableBodyHtml += `
          <tr data-tx-row="${esc(tx.id)}" class="tx-row border-b border-slate-100/80 cursor-pointer ${rowCls}">
            <td class="pl-4 pr-2 py-2.5 w-9" data-stop-row="true">
              <input type="checkbox" class="velora-checkbox tx-row-check" data-tx-check="${esc(tx.id)}" ${isChecked ? 'checked' : ''} aria-label="Select ${esc(tx.merchant)}" />
            </td>
            <td class="px-2 py-2.5 min-w-[190px]">
              <div class="flex items-center gap-2.5">
                ${renderMerchantIcon(tx, 'w-8 h-8')}
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <p class="text-[12.5px] font-semibold text-slate-900 truncate">${esc(tx.merchant)}</p>
                    ${tx.reviewed ? '<span title="Reviewed" class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>' : ''}
                  </div>
                  <p class="text-[11px] truncate ${subClass}">${esc(tx.subtitle)}</p>
                </div>
              </div>
            </td>
            <td class="px-2.5 py-2.5 whitespace-nowrap">
              <span class="inline-flex items-center gap-1.5 text-[12px] text-slate-600">
                <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color:${esc(catMeta.dot)}"></span>
                ${esc(tx.category)}
              </span>
            </td>
            <td class="px-2.5 py-2.5 whitespace-nowrap text-[12px] text-slate-500">${esc(tx.account)}</td>
            <td class="px-2.5 py-2.5 whitespace-nowrap" data-stop-row="true">${renderStatusBadge(tx, true)}</td>
            <td class="pl-2.5 pr-4 py-2.5 whitespace-nowrap text-right text-[12.5px] tabular-nums ${amtClass}">${formatCurrency(tx.amount, true)}</td>
          </tr>
        `;
      });
    });
  }

  // Build Right Inspector HTML
  let inspectorHtml = '';
  if (state.inspectorOpen && selectedTx) {
    const catMeta = CATEGORY_META[selectedTx.category] || { avg: 100 };
    const absAmt = Math.abs(selectedTx.amount);
    const avgAmt = catMeta.avg || 100;
    const pctDiff = Math.round(((absAmt - avgAmt) / Math.max(avgAmt, 1)) * 100);
    const maxBar = Math.max(absAmt, avgAmt, 1);
    const thisBarPct = Math.min(100, Math.round((absAmt / maxBar) * 100));
    const avgBarPct = Math.min(100, Math.round((avgAmt / maxBar) * 100));
    const insightTitle = selectedTx.amount > 0
      ? `${Math.abs(pctDiff)}% ${pctDiff >= 0 ? 'above' : 'below'} your typical ${selectedTx.category.toLowerCase()}.`
      : (pctDiff >= 0
        ? `${pctDiff}% above your usual ${selectedTx.category.toLowerCase()} run.`
        : `${Math.abs(pctDiff)}% below your usual ${selectedTx.category.toLowerCase()} run.`);
    const insightBody = selectedTx.amount > 0
      ? `Incoming ${selectedTx.category.toLowerCase()} strengthens your September net cash flow and savings rate.`
      : `${selectedTx.category} spending is ${pctDiff >= 0 ? 'up ' + formatWholeCurrency(Math.abs(absAmt - avgAmt) + 63) : 'down ' + formatWholeCurrency(Math.abs(absAmt - avgAmt))} over the last 30 days, mostly from weekend activity.`;

    const statusPill = selectedTx.status === 'Pending'
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Pending</span>`
      : selectedTx.status === 'Review'
        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800"><span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>Review</span>`
        : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Completed</span>`;

    const prevVisitsHtml = (selectedTx.previousVisits && selectedTx.previousVisits.length > 0)
      ? selectedTx.previousVisits.map(v => `
          <div class="flex items-center justify-between text-[12px] py-1">
            <span class="text-slate-500">${esc(v.date)}</span>
            <span class="font-semibold tabular-nums ${v.amount >= 0 ? 'text-emerald-600' : 'text-slate-800'}">${formatCurrency(v.amount, true)}</span>
          </div>
        `).join('')
      : `<p class="text-[11.5px] text-slate-400 py-1">First recorded visit to this merchant.</p>`;

    inspectorHtml = `
      <aside class="w-full xl:w-[355px] shrink-0 bg-white rounded-2xl border border-slate-200/80 shadow-card flex flex-col overflow-hidden animate-fade-up">
        <!-- Inspector Header -->
        <div class="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100/80">
          <h2 class="text-[13.5px] font-bold text-slate-900">Transaction</h2>
          <div class="flex items-center gap-1 relative">
            <button type="button" id="inspectorMoreBtn" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" title="Edit or Delete">
              <i data-lucide="more-horizontal" class="w-4 h-4"></i>
            </button>
            <button type="button" id="closeInspectorBtn" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" title="Close panel">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
            <div id="inspectorMoreMenu" class="hidden absolute right-7 top-8 w-44 bg-white rounded-xl border border-slate-200 shadow-lg py-1 z-30">
              <button type="button" data-edit-tx="${esc(selectedTx.id)}" class="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                <i data-lucide="pencil" class="w-3.5 h-3.5 text-slate-400"></i> Edit Transaction
              </button>
              <button type="button" data-delete-tx="${esc(selectedTx.id)}" class="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 font-medium">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Delete Transaction
              </button>
            </div>
          </div>
        </div>

        <!-- Inspector Scroll Body -->
        <div class="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <!-- Merchant Identity -->
          <div class="flex items-center gap-3">
            ${renderMerchantIcon(selectedTx, 'w-10 h-10')}
            <div class="min-w-0">
              <p class="text-[14px] font-bold text-slate-900 truncate">${esc(selectedTx.merchant)}</p>
              <p class="text-[11.5px] text-slate-400">${esc(formatShortDate(selectedTx.date))} · ${esc(selectedTx.time || '12:00 PM')}</p>
            </div>
          </div>

          <!-- Hero Amount + Status Pill -->
          <div class="flex flex-wrap items-center gap-2.5 pb-1">
            <span class="text-[28px] font-bold tracking-tight tabular-nums leading-none ${selectedTx.amount >= 0 ? 'text-emerald-600' : 'text-slate-900'}">${formatCurrency(selectedTx.amount, true)}</span>
            ${statusPill}
            <span class="text-[11px] text-slate-400">${esc(selectedTx.postedDate || '')}</span>
          </div>

          <!-- Metadata Rows (1:1 matching screenshot) -->
          <div class="space-y-2.5 py-2.5 border-y border-slate-100 text-[12px]">
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-2 text-slate-400"><i data-lucide="tag" class="w-3.5 h-3.5"></i>Category</span>
              <span class="font-semibold text-slate-800">${esc(selectedTx.category)}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-2 text-slate-400"><i data-lucide="credit-card" class="w-3.5 h-3.5"></i>Account</span>
              <span class="font-semibold text-slate-800 text-right truncate">${esc(selectedTx.accountFull || selectedTx.account)}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-2 text-slate-400"><i data-lucide="smartphone" class="w-3.5 h-3.5"></i>Payment</span>
              <span class="font-semibold text-slate-800 text-right truncate">${esc(selectedTx.payment || 'Card')}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-2 text-slate-400"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i>Location</span>
              <span class="font-semibold text-slate-800 text-right truncate">${esc(selectedTx.location || 'New York, NY')}</span>
            </div>
          </div>

          <!-- Receipt Thumbnail + Editable Note Box -->
          <div class="flex items-stretch gap-2.5">
            <button type="button" id="viewReceiptBtn" class="w-16 shrink-0 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-emerald-400 flex flex-col items-center justify-center p-2 transition-colors group" title="View digital receipt">
              <div class="w-8 h-10 rounded bg-white border border-slate-200 shadow-2xs flex flex-col justify-center gap-1 px-1.5 group-hover:scale-105 transition-transform">
                <span class="h-0.5 w-full bg-slate-300 rounded"></span>
                <span class="h-0.5 w-3/4 bg-slate-200 rounded"></span>
                <span class="h-0.5 w-full bg-emerald-400 rounded"></span>
                <span class="h-0.5 w-2/3 bg-slate-200 rounded"></span>
              </div>
            </button>
            <div class="flex-1 rounded-xl bg-slate-50/90 border border-slate-200/70 p-2.5">
              <div class="flex items-center justify-between mb-1">
                <span class="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">Note</span>
                <button type="button" id="saveNoteBtn" class="hidden text-[10.5px] font-semibold text-emerald-600 hover:text-emerald-700">Save</button>
              </div>
              <textarea id="inspectorNoteInput" rows="2" class="w-full bg-transparent text-[12px] text-slate-700 leading-snug resize-none focus:outline-none placeholder:text-slate-400" placeholder="Add a note...">${esc(selectedTx.note || '')}</textarea>
            </div>
          </div>

          <!-- Previous Visits -->
          <div>
            <p class="text-[11px] font-semibold text-slate-400 mb-1.5">Previous visits</p>
            <div class="divide-y divide-slate-100/70">
              ${prevVisitsHtml}
            </div>
          </div>

          <!-- Velora AI Insight Card (Signature Emerald/Serif Card) -->
          <div class="rounded-2xl bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-white border border-emerald-200/70 p-4 space-y-2.5">
            <div class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-600"></i>
              <span>Velora</span>
            </div>
            <p class="font-serif text-[20px] leading-tight text-slate-900">${esc(insightTitle)}</p>
            <p class="text-[11.5px] text-slate-500 leading-relaxed">${esc(insightBody)}</p>
            <div class="space-y-2 pt-1">
              <div class="flex items-center gap-2.5 text-[11.5px]">
                <span class="w-20 text-slate-500 shrink-0">This purchase</span>
                <div class="flex-1 h-1.5 bg-emerald-100 rounded-full overflow-hidden">
                  <div class="h-full bg-emerald-600 rounded-full transition-all duration-500" style="width:${thisBarPct}%"></div>
                </div>
                <span class="w-16 text-right font-semibold tabular-nums text-slate-900">${formatCurrency(absAmt)}</span>
              </div>
              <div class="flex items-center gap-2.5 text-[11.5px]">
                <span class="w-20 text-slate-500 shrink-0">Your average</span>
                <div class="flex-1 h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                  <div class="h-full bg-slate-400/70 rounded-full transition-all duration-500" style="width:${avgBarPct}%"></div>
                </div>
                <span class="w-16 text-right font-medium tabular-nums text-slate-600">${formatCurrency(avgAmt)}</span>
              </div>
            </div>
            <button type="button" id="viewCatSpendBtn" data-cat="${esc(selectedTx.category)}" class="inline-flex items-center gap-1 pt-1 text-[11.5px] font-semibold text-emerald-700 hover:text-emerald-800 transition-colors">
              View ${esc(selectedTx.category.toLowerCase())} spending
              <i data-lucide="arrow-right" class="w-3 h-3"></i>
            </button>
          </div>
        </div>

        <!-- Inspector Footer Action Buttons -->
        <div class="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center gap-2.5 shrink-0">
          <button type="button" id="splitTxBtn" class="px-4 py-2 rounded-full border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors">
            Split
          </button>
          <button type="button" id="markReviewedBtn" class="flex-1 py-2 px-4 rounded-full text-xs font-semibold transition-all ${selectedTx.reviewed ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-brand-glow'}">
            ${selectedTx.reviewed ? '✓ Reviewed' : 'Mark as reviewed'}
          </button>
        </div>
      </aside>
    `;
  }

  // Floating Bulk Action Bar (bottom center of main ledger card — 1:1 with screenshot!)
  const bulkBarHtml = checkedCount > 0 ? `
    <div class="sticky bottom-3 left-1/2 -translate-x-1/2 w-fit mx-auto z-20 flex flex-wrap items-center gap-1 sm:gap-2 px-3.5 py-2 rounded-full bg-emerald-600 text-white shadow-float-bar text-[11.5px] font-medium animate-float-bar">
      <span class="font-semibold pr-2 border-r border-white/25">${checkedCount} selected</span>
      <button type="button" id="bulkRecategorizeBtn" class="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-white/15 transition-colors">
        <i data-lucide="tag" class="w-3.5 h-3.5"></i> Recategorize
      </button>
      <button type="button" id="bulkReviewBtn" class="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-white/15 transition-colors">
        <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i> Mark reviewed
      </button>
      <button type="button" id="bulkExportBtn" class="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-white/15 transition-colors">
        <i data-lucide="download" class="w-3.5 h-3.5"></i> Export
      </button>
      <button type="button" id="bulkDeleteBtn" class="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-rose-500/80 transition-colors">
        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Delete
      </button>
      <button type="button" id="bulkClearBtn" class="ml-0.5 p-1 rounded-full hover:bg-white/20 transition-colors" title="Clear selection">
        <i data-lucide="x" class="w-3.5 h-3.5"></i>
      </button>
    </div>
  ` : '';

  return `
    <div class="flex flex-col xl:flex-row gap-3.5 xl:h-[calc(100vh-88px)] items-stretch">
      <!-- Left Main Transactions Ledger Card -->
      <section class="flex-1 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-card flex flex-col overflow-hidden relative animate-fade-up">
        <!-- Toolbar Row -->
        <div class="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-slate-100">
          <div class="relative flex-1 min-w-[180px]">
            <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input id="txSearchInput" type="text" value="${esc(f.search)}" placeholder="Search merchant, amount, or note" class="w-full pl-8 pr-3 py-1.5 text-[12px] bg-slate-50/90 border border-slate-200/70 rounded-xl text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 transition-all" />
          </div>

          <select id="txMonthFilter" class="px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl focus:outline-none focus:border-emerald-500 cursor-pointer">
            ${months.map(m => `<option value="${esc(m)}" ${f.month === m ? 'selected' : ''}>${m === 'All' ? 'All Months' : esc(m)}</option>`).join('')}
          </select>

          <select id="txCategoryFilter" class="px-2.5 py-1.5 text-[12px] font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl focus:outline-none focus:border-emerald-500 cursor-pointer">
            ${categories.map(c => `<option value="${esc(c)}" ${f.category === c ? 'selected' : ''}>${c === 'All' ? 'Category' : esc(c)}</option>`).join('')}
          </select>

          <select id="txAccountFilter" class="px-2.5 py-1.5 text-[12px] font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl focus:outline-none focus:border-emerald-500 cursor-pointer">
            ${accounts.map(a => `<option value="${esc(a)}" ${f.account === a ? 'selected' : ''}>${a === 'All' ? 'Account' : esc(a)}</option>`).join('')}
          </select>

          <button type="button" id="exportTxCsvBtn" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl transition-colors">
            <i data-lucide="download" class="w-3.5 h-3.5 text-slate-400"></i> Export
          </button>

          <button type="button" id="addTxBtn" class="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i> Add
          </button>
        </div>

        <!-- Horizontal Scrollable Table -->
        <div class="flex-1 overflow-x-auto overflow-y-auto relative">
          <table class="w-full text-left border-collapse">
            <thead class="sticky top-0 z-10 bg-white border-b border-slate-100">
              <tr class="text-[11px] font-semibold text-slate-400">
                <th class="pl-4 pr-2 py-2.5 w-9">
                  <input type="checkbox" id="txSelectAll" class="velora-checkbox" ${allPageChecked ? 'checked' : ''} aria-label="Select all visible transactions" />
                </th>
                <th class="px-2 py-2.5 cursor-pointer hover:text-slate-700 select-none" data-sort="merchant">Merchant ${sortIcon('merchant')}</th>
                <th class="px-2.5 py-2.5 cursor-pointer hover:text-slate-700 select-none" data-sort="category">Category ${sortIcon('category')}</th>
                <th class="px-2.5 py-2.5 cursor-pointer hover:text-slate-700 select-none" data-sort="account">Account ${sortIcon('account')}</th>
                <th class="px-2.5 py-2.5 cursor-pointer hover:text-slate-700 select-none" data-sort="status">Status ${sortIcon('status')}</th>
                <th class="pl-2.5 pr-4 py-2.5 text-right cursor-pointer hover:text-slate-700 select-none" data-sort="amount">Amount ${sortIcon('amount')}</th>
              </tr>
            </thead>
            <tbody>
              ${tableBodyHtml}
            </tbody>
          </table>
          ${bulkBarHtml}
        </div>

        <!-- Pagination Footer -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-slate-100 bg-slate-50/40 text-[11.5px] text-slate-500">
          <div class="flex items-center gap-2">
            <span>Showing <strong class="text-slate-800">${total === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + pageSize, total)}</strong> of <strong class="text-slate-800">${total}</strong></span>
            <select id="txPageSizeSelect" class="ml-1 px-2 py-0.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-600 focus:outline-none">
              <option value="10" ${f.pageSize === 10 ? 'selected' : ''}>10 / page</option>
              <option value="20" ${f.pageSize === 20 ? 'selected' : ''}>20 / page</option>
              <option value="999" ${f.pageSize === 999 ? 'selected' : ''}>All</option>
            </select>
          </div>
          <div class="flex items-center gap-1">
            <button type="button" id="txPrevPage" ${f.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-medium">Prev</button>
            <span class="px-2 font-semibold text-slate-700">${f.page} / ${totalPages}</span>
            <button type="button" id="txNextPage" ${f.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-medium">Next</button>
          </div>
        </div>
      </section>

      <!-- Right Transaction Detail Inspector -->
      ${inspectorHtml}
    </div>
  `;
}

// =========================================================================
// 7. VIEW 2: OVERVIEW DASHBOARD (Interactive Charts + KPI Count-Up)
// =========================================================================
function renderOverviewPage() {
  const netWorth = getNetWorth();
  const sepTx = state.transactions.filter(t => getMonthName(t.date) === 'September');
  const sepIncome = sepTx.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const sepSpend = sepTx.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
  const savingsRate = sepIncome > 0 ? ((sepIncome - sepSpend) / sepIncome) * 100 : 0;

  const recent = state.transactions.slice(0, 5);
  return `
    <div class="space-y-4 animate-fade-up">
      <!-- 4 KPI Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-400">Total Net Worth</span>
            <span class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><i data-lucide="wallet" class="w-4 h-4"></i></span>
          </div>
          <p class="text-2xl font-bold text-slate-900 mt-2 tabular-nums" data-countup="${netWorth}" data-format="whole">${formatWholeCurrency(netWorth)}</p>
          <p class="text-[11px] font-semibold text-emerald-600 mt-1 flex items-center gap-1"><i data-lucide="trending-up" class="w-3 h-3"></i> +4.8% vs last month</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-400">September Income</span>
            <span class="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center"><i data-lucide="arrow-down-left" class="w-4 h-4"></i></span>
          </div>
          <p class="text-2xl font-bold text-emerald-600 mt-2 tabular-nums" data-countup="${sepIncome}" data-format="currency" data-plus="true">${formatCurrency(sepIncome, true)}</p>
          <p class="text-[11px] text-slate-400 mt-1">Advisory + reimbursements</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-400">September Spending</span>
            <span class="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><i data-lucide="arrow-up-right" class="w-4 h-4"></i></span>
          </div>
          <p class="text-2xl font-bold text-slate-900 mt-2 tabular-nums" data-countup="${sepSpend}" data-format="currency">${formatCurrency(sepSpend)}</p>
          <p class="text-[11px] text-amber-600 font-medium mt-1">${sepTx.filter(t => t.amount < 0).length} outgoing charges</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-400">Savings Rate</span>
            <span class="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><i data-lucide="piggy-bank" class="w-4 h-4"></i></span>
          </div>
          <p class="text-2xl font-bold text-slate-900 mt-2 tabular-nums" data-countup="${savingsRate.toFixed(1)}" data-format="percent">${savingsRate.toFixed(1)}%</p>
          <p class="text-[11px] text-emerald-600 font-medium mt-1">Target: 40.0% monthly</p>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Cash Flow Trajectory</h2>
              <p class="text-[11px] text-slate-400">Click legend items to toggle series · Hover for exact breakdown</p>
            </div>
            <div class="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
              ${['7D', '30D', '1Y'].map(r => `<button type="button" data-overview-range="${r}" class="px-2.5 py-1 rounded-lg transition-all ${state.analyticsRange === r ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'}">${r}</button>`).join('')}
            </div>
          </div>
          <div class="relative h-64">
            <canvas id="overviewCashflowChart"></canvas>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 flex flex-col">
          <div class="mb-3">
            <h2 class="text-sm font-bold text-slate-900">Spending by Category</h2>
            <p class="text-[11px] text-slate-400">Click any slice to filter Transactions</p>
          </div>
          <div class="relative h-52 flex-1">
            <canvas id="overviewDonutChart"></canvas>
          </div>
        </div>
      </div>

      <!-- Recent Activity Card -->
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <h2 class="text-sm font-bold text-slate-900">Recent Transactions</h2>
          <button type="button" data-nav="transactions" class="text-xs font-semibold text-emerald-600 hover:text-emerald-700">View full ledger →</button>
        </div>
        <div class="divide-y divide-slate-100">
          ${recent.map(tx => `
            <div data-jump-tx="${esc(tx.id)}" class="flex items-center justify-between px-5 py-3 hover:bg-slate-50 cursor-pointer transition-colors">
              <div class="flex items-center gap-3 min-w-0">
                ${renderMerchantIcon(tx, 'w-8 h-8')}
                <div class="min-w-0">
                  <p class="text-xs font-semibold text-slate-900 truncate">${esc(tx.merchant)}</p>
                  <p class="text-[11px] text-slate-400 truncate">${esc(tx.category)} · ${esc(tx.account)}</p>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-semibold tabular-nums ${tx.amount >= 0 ? 'text-emerald-600' : 'text-slate-900'}">${formatCurrency(tx.amount, true)}</p>
                <p class="text-[10.5px] text-slate-400">${esc(formatShortDate(tx.date))}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function initOverviewCharts() {
  const rangeLabels = {
    '7D': ['Sep 16', 'Sep 17', 'Sep 18', 'Sep 19', 'Sep 20', 'Sep 21', 'Sep 22'],
    '30D': ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
    '1Y': ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep']
  };
  const sepIncome = state.transactions.filter(t => getMonthName(t.date) === 'September' && t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const sepSpend = state.transactions.filter(t => getMonthName(t.date) === 'September' && t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);

  const incomeData = {
    '7D': [0, 0, 0, 0, 6200, 64, 0],
    '30D': [1200, 1450, 6200, Math.max(64, Math.round(sepIncome - 6200))],
    '1Y': [5800, 6100, 5950, 6050, 6200, Math.round(sepIncome)]
  };
  const spendData = {
    '7D': [245, 89.99, 465, 142.17, 143.6, 212.72, 6.75],
    '30D': [420, 515, 680, Math.round(sepSpend)],
    '1Y': [2840, 3120, 2650, 2980, 2740, Math.round(sepSpend)]
  };

  const r = state.analyticsRange || '30D';
  createChart('overviewCashflowChart', {
    type: 'line',
    data: {
      labels: rangeLabels[r],
      datasets: [
        {
          label: 'Income',
          data: incomeData[r],
          borderColor: '#059669',
          backgroundColor: 'rgba(5, 150, 105, 0.12)',
          fill: true,
          tension: 0.38,
          borderWidth: 2.5,
          pointRadius: 3.5,
          pointHoverRadius: 6,
          pointBackgroundColor: '#059669'
        },
        {
          label: 'Expenses',
          data: spendData[r],
          borderColor: '#D97706',
          backgroundColor: 'rgba(217, 119, 6, 0.08)',
          fill: true,
          tension: 0.38,
          borderWidth: 2.5,
          pointRadius: 3.5,
          pointHoverRadius: 6,
          pointBackgroundColor: '#D97706'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11, family: 'Inter' } } },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 } } },
        y: { grid: { color: '#F1F5F9', borderDash: [4, 4] }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: (v) => '$' + v.toLocaleString() } }
      }
    }
  });

  // Category Donut Chart (click slice -> cross-filter Transactions!)
  const catTotals = {};
  state.transactions.filter(t => t.amount < 0).forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + Math.abs(t.amount);
  });
  const catEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const donutColors = ['#059669', '#0D9488', '#D97706', '#6366F1', '#E11D48', '#64748B'];

  createChart('overviewDonutChart', {
    type: 'doughnut',
    data: {
      labels: catEntries.map(e => e[0]),
      datasets: [{
        data: catEntries.map(e => Number(e[1].toFixed(2))),
        backgroundColor: donutColors,
        borderWidth: 2,
        borderColor: '#FFFFFF',
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      onClick: (_evt, elements) => {
        if (elements && elements.length > 0) {
          const cat = catEntries[elements[0].index][0];
          state.txFilters.category = cat;
          state.txFilters.month = 'All';
          state.txFilters.page = 1;
          navigateTo('transactions');
          showToast(`Filtered ledger to "${cat}"`, 'info');
        }
      },
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 7, padding: 10, font: { size: 10.5 } } },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatCurrency(ctx.parsed)}`
          }
        }
      }
    }
  });
}

// =========================================================================
// 8. VIEW 3: ACCOUNTS (Full CRUD + Interactive Table)
// =========================================================================
function renderAccountsPage() {
  const assets = state.accounts.filter(a => a.balance > 0).reduce((s, a) => s + a.balance, 0);
  const liabilities = state.accounts.filter(a => a.balance < 0).reduce((s, a) => s + Math.abs(a.balance), 0);
  return `
    <div class="space-y-4 animate-fade-up">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">Total Assets</p>
          <p class="text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums" data-countup="${assets}" data-format="whole">${formatWholeCurrency(assets)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">Credit & Liabilities</p>
          <p class="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums" data-countup="${liabilities}" data-format="currency">${formatCurrency(liabilities)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">Net Position</p>
          <p class="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums" data-countup="${assets - liabilities}" data-format="whole">${formatWholeCurrency(assets - liabilities)}</p>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100">
          <h2 class="text-sm font-bold text-slate-900">Connected Accounts (${state.accounts.length})</h2>
          <button type="button" id="addAccountBtn" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i> Link Account
          </button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold text-slate-400">
              <tr>
                <th class="px-5 py-2.5">Account</th>
                <th class="px-4 py-2.5">Institution</th>
                <th class="px-4 py-2.5">Type</th>
                <th class="px-4 py-2.5">Last Synced</th>
                <th class="px-4 py-2.5 text-right">Balance</th>
                <th class="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[12.5px]">
              ${state.accounts.map(a => `
                <tr class="hover:bg-slate-50/80 transition-colors">
                  <td class="px-5 py-3">
                    <p class="font-semibold text-slate-900">${esc(a.name)}</p>
                    <p class="text-[11px] text-slate-400">${esc(a.mask)}</p>
                  </td>
                  <td class="px-4 py-3 text-slate-600">${esc(a.institution)}</td>
                  <td class="px-4 py-3"><span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">${esc(a.type)}</span></td>
                  <td class="px-4 py-3 text-xs text-emerald-600 font-medium">● ${esc(a.synced)}</td>
                  <td class="px-4 py-3 text-right font-semibold tabular-nums ${a.balance < 0 ? 'text-rose-600' : 'text-slate-900'}">${formatCurrency(a.balance)}</td>
                  <td class="px-5 py-3 text-right whitespace-nowrap">
                    <button type="button" data-edit-acc="${esc(a.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                    <button type="button" data-del-acc="${esc(a.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 9. VIEW 4: CASH FLOW ANALYTICS (Interactive Cross-Filtering Charts)
// =========================================================================
function renderAnalyticsPage() {
  const cats = Object.keys(CATEGORY_META);
  const rows = cats.map(c => ({
    category: c,
    spent: getCategorySpend(c, 'All'),
    txCount: state.transactions.filter(t => t.category === c && t.amount < 0).length
  })).filter(r => r.spent > 0).sort((a, b) => b.spent - a.spent);
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0) || 1;

  return `
    <div class="space-y-4 animate-fade-up">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Category Spend Comparison</h2>
              <p class="text-[11px] text-slate-400">Click any bar to inspect those transactions</p>
            </div>
          </div>
          <div class="relative h-64"><canvas id="analyticsBarChart"></canvas></div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Monthly Net Cash Flow</h2>
              <p class="text-[11px] text-slate-400">6-month surplus trend across all accounts</p>
            </div>
          </div>
          <div class="relative h-64"><canvas id="analyticsNetChart"></canvas></div>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Category Breakdown</h2>
          <span class="text-xs text-slate-400">Total tracked outflows: <strong class="text-slate-800">${formatCurrency(totalSpent)}</strong></span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold text-slate-400">
              <tr>
                <th class="px-5 py-2.5">Category</th>
                <th class="px-4 py-2.5">Transactions</th>
                <th class="px-4 py-2.5">Share</th>
                <th class="px-5 py-2.5 text-right">Total Spent</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[12.5px]">
              ${rows.map(r => {
                const pct = Math.round((r.spent / totalSpent) * 100);
                const dot = (CATEGORY_META[r.category] || {}).dot || '#059669';
                return `
                  <tr data-drill-cat="${esc(r.category)}" class="hover:bg-emerald-50/40 cursor-pointer transition-colors">
                    <td class="px-5 py-3 font-semibold text-slate-800 flex items-center gap-2">
                      <span class="w-2 h-2 rounded-full" style="background:${dot}"></span>${esc(r.category)}
                    </td>
                    <td class="px-4 py-3 text-slate-500">${r.txCount}</td>
                    <td class="px-4 py-3 w-48">
                      <div class="flex items-center gap-2">
                        <div class="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div>
                        <span class="text-xs text-slate-500 w-8 tabular-nums">${pct}%</span>
                      </div>
                    </td>
                    <td class="px-5 py-3 text-right font-semibold tabular-nums text-slate-900">${formatCurrency(r.spent)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function initAnalyticsCharts() {
  const cats = Object.keys(CATEGORY_META);
  const rows = cats.map(c => ({ c, v: getCategorySpend(c, 'All') })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  createChart('analyticsBarChart', {
    type: 'bar',
    data: {
      labels: rows.map(r => r.c),
      datasets: [{
        label: 'Spent ($)',
        data: rows.map(r => Number(r.v.toFixed(2))),
        backgroundColor: '#059669',
        hoverBackgroundColor: '#047857',
        borderRadius: 8,
        maxBarThickness: 32
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (_e, els) => {
        if (els && els.length) {
          const cat = rows[els[0].index].c;
          state.txFilters.category = cat;
          state.txFilters.month = 'All';
          navigateTo('transactions');
          showToast(`Showing "${cat}" transactions`, 'info');
        }
      },
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#64748B', font: { size: 11 } } },
        y: { grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: v => '$' + v } }
      }
    }
  });

  createChart('analyticsNetChart', {
    type: 'bar',
    data: {
      labels: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
      datasets: [
        { label: 'Net Surplus', data: [2960, 2980, 3300, 3070, 3460, 4490], backgroundColor: '#10B981', borderRadius: 8, maxBarThickness: 28 },
        { label: 'Target', data: [2500, 2500, 2500, 2800, 2800, 3000], type: 'line', borderColor: '#D97706', borderWidth: 2, tension: 0.3, pointRadius: 3 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11 } } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#64748B', font: { size: 11 } } },
        y: { grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: v => '$' + v } }
      }
    }
  });
}

// =========================================================================
// 10. VIEW 5: BUDGETS (Live Synced to Transactions + Full CRUD)
// =========================================================================
function renderBudgetsPage() {
  const items = state.budgets.map(b => {
    const spent = getCategorySpend(b.category, 'September');
    const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
    const over = spent > b.limit;
    return Object.assign({}, b, { spent, pct, over });
  });
  const totalLimit = items.reduce((s, b) => s + b.limit, 0);
  const totalSpent = items.reduce((s, b) => s + b.spent, 0);

  return `
    <div class="space-y-4 animate-fade-up">
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-xs font-medium text-slate-400">September Budget Utilization</p>
          <p class="text-2xl font-bold text-slate-900 mt-1 tabular-nums">${formatCurrency(totalSpent)} <span class="text-sm font-medium text-slate-400">/ ${formatCurrency(totalLimit)}</span></p>
        </div>
        <button type="button" id="addBudgetBtn" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i> New Budget
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        ${items.map(b => {
          const barColor = b.over ? 'bg-rose-500' : (b.pct >= b.alertAt ? 'bg-amber-500' : 'bg-emerald-600');
          return `
            <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-slate-900">${esc(b.category)}</span>
                <div class="flex items-center gap-1">
                  <button type="button" data-edit-budget="${esc(b.id)}" class="p-1 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                  <button type="button" data-del-budget="${esc(b.id)}" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
              <div class="flex items-baseline justify-between text-xs">
                <span class="font-semibold tabular-nums ${b.over ? 'text-rose-600' : 'text-slate-800'}">${formatCurrency(b.spent)} spent</span>
                <span class="text-slate-400 tabular-nums">of ${formatCurrency(b.limit)}</span>
              </div>
              <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full ${barColor} rounded-full transition-all duration-500" style="width:${b.pct}%"></div>
              </div>
              <div class="flex items-center justify-between text-[11px]">
                <span class="${b.over ? 'text-rose-600 font-semibold' : 'text-slate-400'}">${b.over ? 'Over budget by ' + formatCurrency(b.spent - b.limit) : formatCurrency(Math.max(0, b.limit - b.spent)) + ' remaining'}</span>
                <span class="font-semibold text-slate-600">${b.pct}%</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
        <h2 class="text-sm font-bold text-slate-900 mb-3">Budget vs. Actual (September)</h2>
        <div class="relative h-60"><canvas id="budgetsBarChart"></canvas></div>
      </div>
    </div>
  `;
}

function initBudgetsChart() {
  const labels = state.budgets.map(b => b.category);
  const limits = state.budgets.map(b => b.limit);
  const actuals = state.budgets.map(b => Number(getCategorySpend(b.category, 'September').toFixed(2)));
  createChart('budgetsBarChart', {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Spent', data: actuals, backgroundColor: '#059669', borderRadius: 6, maxBarThickness: 24 },
        { label: 'Budget Limit', data: limits, backgroundColor: '#E2E8F0', borderRadius: 6, maxBarThickness: 24 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11 } } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#64748B', font: { size: 11 } } },
        y: { grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: v => '$' + v } }
      }
    }
  });
}

// =========================================================================
// 11. VIEW 6: RECURRING SUBSCRIPTIONS (Full CRUD)
// =========================================================================
function renderRecurringPage() {
  const monthlyTotal = state.recurring.filter(r => r.status === 'Active').reduce((s, r) => s + r.amount, 0);
  return `
    <div class="space-y-4 animate-fade-up">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">Monthly Fixed Burn</p>
          <p class="text-2xl font-bold text-slate-900 mt-1 tabular-nums">${formatCurrency(monthlyTotal)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">Annualized Commitments</p>
          <p class="text-2xl font-bold text-amber-600 mt-1 tabular-nums">${formatCurrency(monthlyTotal * 12)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 flex items-center justify-between">
          <div>
            <p class="text-xs font-medium text-slate-400">Active Subscriptions</p>
            <p class="text-2xl font-bold text-emerald-600 mt-1">${state.recurring.filter(r => r.status === 'Active').length}</p>
          </div>
          <button type="button" id="addRecurringBtn" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">+ Add Bill</button>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold text-slate-400">
              <tr>
                <th class="px-5 py-2.5">Service</th>
                <th class="px-4 py-2.5">Category</th>
                <th class="px-4 py-2.5">Account</th>
                <th class="px-4 py-2.5">Next Bill</th>
                <th class="px-4 py-2.5">Status</th>
                <th class="px-4 py-2.5 text-right">Amount</th>
                <th class="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[12.5px]">
              ${state.recurring.map(r => `
                <tr class="hover:bg-slate-50/70">
                  <td class="px-5 py-3 font-semibold text-slate-900">${esc(r.name)}</td>
                  <td class="px-4 py-3 text-slate-600">${esc(r.category)}</td>
                  <td class="px-4 py-3 text-slate-500">${esc(r.account)}</td>
                  <td class="px-4 py-3 text-slate-600">${esc(formatShortDate(r.nextDate))}</td>
                  <td class="px-4 py-3">
                    <button type="button" data-toggle-rec="${esc(r.id)}" class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${r.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}">${esc(r.status)}</button>
                  </td>
                  <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">${formatCurrency(r.amount)}</td>
                  <td class="px-5 py-3 text-right">
                    <button type="button" data-del-rec="${esc(r.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 12. VIEW 7: INVESTMENTS (Interactive Charts + Holdings CRUD)
// =========================================================================
function renderInvestmentsPage() {
  const totalVal = getPortfolioValue();
  const totalCost = state.investments.reduce((s, h) => s + (h.shares * h.avgCost), 0);
  const totalGain = totalVal - totalCost;
  const gainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;

  return `
    <div class="space-y-4 animate-fade-up">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
          <div class="flex items-center justify-between mb-3">
            <div>
              <p class="text-xs text-slate-400 font-medium">Portfolio Market Value</p>
              <div class="flex items-baseline gap-2.5 mt-0.5">
                <span class="text-2xl font-bold text-slate-900 tabular-nums">${formatWholeCurrency(totalVal)}</span>
                <span class="text-xs font-semibold text-emerald-600">+${formatWholeCurrency(totalGain)} (+${gainPct.toFixed(1)}%)</span>
              </div>
            </div>
            <button type="button" id="addHoldingBtn" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">+ Add Holding</button>
          </div>
          <div class="relative h-56"><canvas id="portfolioLineChart"></canvas></div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
          <h2 class="text-sm font-bold text-slate-900 mb-3">Asset Allocation</h2>
          <div class="relative h-56"><canvas id="portfolioAllocChart"></canvas></div>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold text-slate-400">
              <tr>
                <th class="px-5 py-2.5">Ticker</th>
                <th class="px-4 py-2.5">Asset Class</th>
                <th class="px-4 py-2.5 text-right">Shares</th>
                <th class="px-4 py-2.5 text-right">Price</th>
                <th class="px-4 py-2.5 text-right">Total Value</th>
                <th class="px-4 py-2.5 text-right">Return</th>
                <th class="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[12.5px]">
              ${state.investments.map(h => {
                const val = h.shares * h.price;
                const ret = val - (h.shares * h.avgCost);
                return `
                  <tr class="hover:bg-slate-50/70">
                    <td class="px-5 py-3">
                      <p class="font-bold text-slate-900">${esc(h.ticker)}</p>
                      <p class="text-[11px] text-slate-400">${esc(h.name)}</p>
                    </td>
                    <td class="px-4 py-3 text-slate-600">${esc(h.assetClass)}</td>
                    <td class="px-4 py-3 text-right tabular-nums text-slate-700">${h.shares}</td>
                    <td class="px-4 py-3 text-right tabular-nums text-slate-700">${formatCurrency(h.price)}</td>
                    <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">${formatCurrency(val)}</td>
                    <td class="px-4 py-3 text-right font-semibold tabular-nums ${ret >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${formatCurrency(ret, true)}</td>
                    <td class="px-5 py-3 text-right">
                      <button type="button" data-del-inv="${esc(h.id)}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function initInvestmentsCharts() {
  const total = Math.round(getPortfolioValue());
  createChart('portfolioLineChart', {
    type: 'line',
    data: {
      labels: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
      datasets: [{
        label: 'Portfolio ($)',
        data: [Math.round(total * 0.87), Math.round(total * 0.90), Math.round(total * 0.92), Math.round(total * 0.95), Math.round(total * 0.98), total],
        borderColor: '#059669',
        backgroundColor: 'rgba(5, 150, 105, 0.12)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 } } },
        y: { grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: v => '$' + (v / 1000).toFixed(0) + 'k' } }
      }
    }
  });

  const byClass = {};
  state.investments.forEach(h => {
    byClass[h.assetClass] = (byClass[h.assetClass] || 0) + (h.shares * h.price);
  });
  createChart('portfolioAllocChart', {
    type: 'doughnut',
    data: {
      labels: Object.keys(byClass),
      datasets: [{ data: Object.values(byClass), backgroundColor: ['#059669', '#0D9488', '#D97706', '#6366F1'], borderWidth: 2, borderColor: '#fff' }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11 } } } }
    }
  });
}

// =========================================================================
// 13. VIEW 8: TRANSFERS (Quick Send + Live Ledger Sync)
// =========================================================================
function renderTransfersPage() {
  const transfers = state.transactions.filter(t => t.category === 'Transfer in' || t.category === 'Transfer out');
  return `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-fade-up">
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-4">
        <h2 class="text-sm font-bold text-slate-900">Quick Transfer</h2>
        <div class="flex items-center gap-3">
          <button type="button" data-quick-recipient="Sofia Alvarez" class="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-emerald-50 transition-colors">
            <img src="${AVATAR_SOFIA}" alt="Sofia Alvarez" class="w-11 h-11 rounded-full object-cover ring-2 ring-emerald-200" />
            <span class="text-[11px] font-semibold text-slate-700">Sofia</span>
          </button>
          <button type="button" data-quick-recipient="Kevin Tran" class="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-emerald-50 transition-colors">
            <img src="${AVATAR_KEVIN}" alt="Kevin Tran" class="w-11 h-11 rounded-full object-cover ring-2 ring-slate-200" />
            <span class="text-[11px] font-semibold text-slate-700">Kevin</span>
          </button>
        </div>
        <form id="quickTransferForm" class="space-y-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Recipient</label>
            <input id="transferRecipient" type="text" value="Sofia Alvarez" required class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-[11px] font-semibold text-slate-500 mb-1">Amount ($)</label>
              <input id="transferAmount" type="number" step="0.01" min="0.01" placeholder="50.00" required class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-500 mb-1">Direction</label>
              <select id="transferDir" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500">
                <option value="out">Send (Out)</option>
                <option value="in">Request / In</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Memo</label>
            <input id="transferMemo" type="text" placeholder="Zelle · Dinner split" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
          </div>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-brand-glow transition-colors">Submit Transfer</button>
        </form>
      </div>

      <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-100">
          <h2 class="text-sm font-bold text-slate-900">Transfer History (${transfers.length})</h2>
        </div>
        <div class="divide-y divide-slate-100">
          ${transfers.map(tx => `
            <div data-jump-tx="${esc(tx.id)}" class="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 cursor-pointer">
              <div class="flex items-center gap-3">
                ${renderMerchantIcon(tx, 'w-9 h-9')}
                <div>
                  <p class="text-xs font-semibold text-slate-900">${esc(tx.merchant)}</p>
                  <p class="text-[11px] text-slate-400">${esc(tx.subtitle)} · ${esc(formatShortDate(tx.date))}</p>
                </div>
              </div>
              <span class="text-xs font-semibold tabular-nums ${tx.amount >= 0 ? 'text-emerald-600' : 'text-slate-900'}">${formatCurrency(tx.amount, true)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 14. VIEW 9: REPORTS & TAX
// =========================================================================
function renderReportsPage() {
  const ytdIncome = state.transactions.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0) + 49600;
  const ytdExpense = state.transactions.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0) + 21400;
  const estTax = ytdIncome * 0.24;

  return `
    <div class="space-y-4 animate-fade-up">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">YTD Gross Income</p>
          <p class="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">${formatWholeCurrency(ytdIncome)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">YTD Total Expenses</p>
          <p class="text-2xl font-bold text-slate-900 mt-1 tabular-nums">${formatWholeCurrency(ytdExpense)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
          <p class="text-xs font-medium text-slate-400">Estimated Tax Reserve (24%)</p>
          <p class="text-2xl font-bold text-amber-600 mt-1 tabular-nums">${formatWholeCurrency(estTax)}</p>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-bold text-slate-900">Exportable Ledger & Tax Package</h2>
          <p class="text-xs text-slate-400 mt-0.5">Download clean CSV spreadsheets or full JSON archives of your current state.</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" id="reportCsvBtn" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Download Transactions CSV</button>
          <button type="button" id="reportJsonBtn" class="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold">Download JSON Backup</button>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 15. VIEWS 10 & 11: SETTINGS & HELP
// =========================================================================
function renderSettingsPage() {
  const s = state.settings;
  return `
    <div class="max-w-2xl space-y-4 animate-fade-up">
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-4">
        <h2 class="text-sm font-bold text-slate-900">Workspace Preferences</h2>
        <label class="flex items-center justify-between py-2 border-b border-slate-100 cursor-pointer">
          <div>
            <p class="text-xs font-semibold text-slate-800">Auto-flag possible duplicate charges</p>
            <p class="text-[11px] text-slate-400">Highlights identical merchant charges within 48 hours</p>
          </div>
          <input type="checkbox" id="setAutoDup" class="velora-checkbox" ${s.autoFlagDuplicates ? 'checked' : ''} />
        </label>
        <label class="flex items-center justify-between py-2 border-b border-slate-100 cursor-pointer">
          <div>
            <p class="text-xs font-semibold text-slate-800">Weekly Velora AI cash flow digest</p>
            <p class="text-[11px] text-slate-400">Receive category pacing alerts every Monday morning</p>
          </div>
          <input type="checkbox" id="setWeekly" class="velora-checkbox" ${s.weeklyDigest ? 'checked' : ''} />
        </label>
        <div class="pt-2 flex flex-wrap gap-2">
          <button type="button" id="settingsResetBtn" class="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold">Reset All Data to Default</button>
        </div>
      </div>
    </div>
  `;
}

function renderHelpPage() {
  return `
    <div class="max-w-2xl space-y-4 animate-fade-up">
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-3">
        <h2 class="text-sm font-bold text-slate-900">Keyboard Shortcuts</h2>
        <div class="divide-y divide-slate-100 text-xs">
          <div class="flex items-center justify-between py-2.5"><span class="text-slate-600">Focus global search</span><kbd class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">⌘K / Ctrl+K</kbd></div>
          <div class="flex items-center justify-between py-2.5"><span class="text-slate-600">Open Ask Velora AI</span><kbd class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">⌘J / Ctrl+J</kbd></div>
          <div class="flex items-center justify-between py-2.5"><span class="text-slate-600">Close active modal, drawer, or dropdown</span><kbd class="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">Esc</kbd></div>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 16. MODALS & CRUD WORKFLOWS (Validated, Zero Native Alerts)
// =========================================================================
function openModal(title, bodyHtml) {
  const backdrop = document.getElementById('modalBackdrop');
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');
  if (!backdrop || !titleEl || !bodyEl) return;
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.classList.remove('hidden');
  backdrop.classList.add('flex');
  renderIcons();
}

function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  if (!backdrop) return;
  backdrop.classList.add('hidden');
  backdrop.classList.remove('flex');
}

function openTxFormModal(editTxId) {
  const tx = editTxId ? state.transactions.find(t => t.id === editTxId) : null;
  const cats = Object.keys(CATEGORY_META);
  const accs = Array.from(new Set(state.accounts.map(a => a.mask)));
  openModal(tx ? 'Edit Transaction' : 'New Transaction', `
    <form id="txCrudForm" class="space-y-3.5" novalidate>
      <input type="hidden" id="fTxId" value="${tx ? esc(tx.id) : ''}" />
      <div>
        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Merchant / Payee *</label>
        <input id="fTxMerchant" type="text" value="${tx ? esc(tx.merchant) : ''}" placeholder="e.g., Whole Foods Market" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
        <p id="errTxMerchant" class="hidden text-[11px] text-rose-600 mt-1">Merchant name is required.</p>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Amount (negative = expense) *</label>
          <input id="fTxAmount" type="number" step="0.01" value="${tx ? tx.amount : ''}" placeholder="-42.50" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
          <p id="errTxAmount" class="hidden text-[11px] text-rose-600 mt-1">Enter a valid non-zero amount.</p>
        </div>
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Date *</label>
          <input id="fTxDate" type="date" value="${tx ? esc(tx.date) : '2026-09-22'}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Category</label>
          <select id="fTxCategory" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
            ${cats.map(c => `<option value="${esc(c)}" ${tx && tx.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Account</label>
          <select id="fTxAccount" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
            ${accs.map(a => `<option value="${esc(a)}" ${tx && tx.account === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
          <select id="fTxStatus" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
            ${['Completed', 'Pending', 'Review'].map(s => `<option value="${s}" ${tx && tx.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Location</label>
          <input id="fTxLocation" type="text" value="${tx ? esc(tx.location || '') : 'New York, NY'}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
        </div>
      </div>
      <div>
        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Note</label>
        <textarea id="fTxNote" rows="2" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200">${tx ? esc(tx.note || '') : ''}</textarea>
      </div>
      <div class="flex items-center justify-end gap-2 pt-2">
        <button type="button" id="cancelModalBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-brand-glow">${tx ? 'Save Changes' : 'Add Transaction'}</button>
      </div>
    </form>
  `);

  const cancelBtn = document.getElementById('cancelModalBtn');
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  const form = document.getElementById('txCrudForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const merchant = document.getElementById('fTxMerchant').value.trim();
      const amount = parseFloat(document.getElementById('fTxAmount').value);
      const date = document.getElementById('fTxDate').value || '2026-09-22';
      const category = document.getElementById('fTxCategory').value;
      const account = document.getElementById('fTxAccount').value;
      const status = document.getElementById('fTxStatus').value;
      const location = document.getElementById('fTxLocation').value.trim() || 'New York, NY';
      const note = document.getElementById('fTxNote').value.trim();

      const errM = document.getElementById('errTxMerchant');
      const errA = document.getElementById('errTxAmount');
      errM.classList.toggle('hidden', !!merchant);
      errA.classList.toggle('hidden', !isNaN(amount) && amount !== 0);
      if (!merchant || isNaN(amount) || amount === 0) return;

      const existingId = document.getElementById('fTxId').value;
      if (existingId) {
        const target = state.transactions.find(t => t.id === existingId);
        if (target) {
          target.merchant = merchant;
          target.amount = amount;
          target.date = date;
          target.category = category;
          target.account = account;
          target.status = status;
          target.location = location;
          target.note = note;
        }
        showToast(`Updated "${merchant}"`, 'success');
      } else {
        const newTx = {
          id: 'tx-' + Date.now(),
          date,
          time: '12:15 PM',
          merchant,
          subtitle: '12:15 PM · Card',
          category,
          account,
          accountFull: account,
          payment: 'Apple Pay · ' + account,
          location,
          status,
          postedDate: status === 'Pending' ? 'Pending' : 'Posted ' + formatShortDate(date),
          amount,
          iconType: 'badge',
          iconName: amount > 0 ? 'arrow-down-left' : 'receipt',
          iconBg: (CATEGORY_META[category] || {}).dot || '#059669',
          note,
          reviewed: false,
          warning: false,
          previousVisits: []
        };
        state.transactions.unshift(newTx);
        state.selectedTxId = newTx.id;
        state.inspectorOpen = true;
        showToast(`Added "${merchant}" (${formatCurrency(amount, true)})`, 'success');
      }
      saveState();
      closeModal();
      renderApp();
    });
  }
}

function openSplitModal(tx) {
  if (!tx) return;
  const half = (Math.abs(tx.amount) / 2).toFixed(2);
  openModal('Split Transaction', `
    <form id="splitForm" class="space-y-4">
      <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
        <div class="flex items-center gap-2.5">
          ${renderMerchantIcon(tx, 'w-8 h-8')}
          <div>
            <p class="text-xs font-bold text-slate-900">${esc(tx.merchant)}</p>
            <p class="text-[11px] text-slate-400">Total: ${formatCurrency(Math.abs(tx.amount))}</p>
          </div>
        </div>
        <span class="text-xs font-bold text-emerald-600">50 / 50</span>
      </div>
      <div>
        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Split with</label>
        <select id="splitPerson" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
          <option value="Sofia Alvarez">Sofia Alvarez (Zelle)</option>
          <option value="Kevin Tran">Kevin Tran (Venmo)</option>
        </select>
      </div>
      <div>
        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Their share ($)</label>
        <input id="splitAmount" type="number" step="0.01" min="0.01" value="${half}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" id="cancelSplitBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Request Split</button>
      </div>
    </form>
  `);
  document.getElementById('cancelSplitBtn').addEventListener('click', closeModal);
  document.getElementById('splitForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const person = document.getElementById('splitPerson').value;
    const amt = parseFloat(document.getElementById('splitAmount').value);
    if (isNaN(amt) || amt <= 0) return;
    state.transactions.unshift({
      id: 'tx-' + Date.now(),
      date: '2026-09-22',
      time: 'Just now',
      merchant: person,
      subtitle: `Split · ${tx.merchant}`,
      category: 'Transfer in',
      account: 'Checking ··0917',
      accountFull: 'Velora Premier Checking ··0917',
      payment: 'Zelle Split Request',
      location: 'New York, NY',
      status: 'Pending',
      postedDate: 'Pending',
      amount: amt,
      iconType: 'avatar',
      avatar: person === 'Sofia Alvarez' ? AVATAR_SOFIA : AVATAR_KEVIN,
      initials: person.split(' ').map(w => w[0]).join(''),
      iconBg: '#0D9488',
      note: `Split request for ${tx.merchant}`,
      reviewed: false,
      warning: false,
      previousVisits: []
    });
    saveState();
    closeModal();
    renderApp();
    showToast(`Requested ${formatCurrency(amt)} split from ${person}`, 'success');
  });
}

function openConfirmModal(title, message, onConfirm) {
  openModal(title, `
    <p class="text-xs text-slate-600 leading-relaxed mb-5">${esc(message)}</p>
    <div class="flex justify-end gap-2">
      <button type="button" id="confirmCancelBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
      <button type="button" id="confirmOkBtn" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Confirm Delete</button>
    </div>
  `);
  document.getElementById('confirmCancelBtn').addEventListener('click', closeModal);
  document.getElementById('confirmOkBtn').addEventListener('click', () => {
    closeModal();
    onConfirm();
  });
}

function exportTransactionsCsv(list) {
  const headers = ['Date', 'Merchant', 'Category', 'Account', 'Status', 'Amount', 'Note'];
  const rows = list.map(t => [t.date, t.merchant, t.category, t.account, t.status, t.amount, t.note || '']
    .map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'velora-transactions.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`Exported ${list.length} transactions to CSV`, 'success');
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'velora-backup.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Downloaded full Velora JSON backup', 'success');
}

// =========================================================================
// 17. VELORA AI ASSISTANT DRAWER (Live Ledger Analysis)
// =========================================================================
function renderAiMessages() {
  const wrap = document.getElementById('aiChatMessages');
  if (!wrap) return;
  wrap.innerHTML = state.aiHistory.map(m => `
    <div class="flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}">
      <div class="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${m.role === 'user' ? 'bg-emerald-600 text-white rounded-br-sm' : 'bg-white border border-slate-200/80 text-slate-700 rounded-bl-sm shadow-2xs'}">
        ${esc(m.text)}
      </div>
    </div>
  `).join('');
  wrap.scrollTop = wrap.scrollHeight;
}

function handleAiPrompt(promptText) {
  const q = promptText.trim();
  if (!q) return;
  state.aiHistory.push({ role: 'user', text: q });
  const lower = q.toLowerCase();
  let reply = '';
  if (lower.includes('grocer')) {
    const groc = getCategorySpend('Groceries', 'September');
    reply = `You have spent ${formatCurrency(groc)} on Groceries in September across Whole Foods Market and Trader Joe's — that's ${Math.round((groc / 600) * 100)}% of your $600 monthly grocery budget.`;
  } else if (lower.includes('duplicate') || lower.includes('pending')) {
    const dups = state.transactions.filter(t => t.warning);
    const pend = state.transactions.filter(t => t.status === 'Pending');
    reply = `I spotted ${dups.length} possible duplicate (${dups.map(d => `${d.merchant} ${formatCurrency(d.amount)}`).join(', ') || 'none'}) and ${pend.length} pending charge (${pend.map(p => `${p.merchant} ${formatCurrency(p.amount)}`).join(', ') || 'none'}).`;
  } else if (lower.includes('cash') || lower.includes('saving') || lower.includes('summary')) {
    const inc = state.transactions.filter(t => getMonthName(t.date) === 'September' && t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const exp = state.transactions.filter(t => getMonthName(t.date) === 'September' && t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
    reply = `September net cash flow is ${formatCurrency(inc - exp, true)} (${formatCurrency(inc)} in vs. ${formatCurrency(exp)} out), giving you a ${inc > 0 ? (((inc - exp) / inc) * 100).toFixed(1) : '0.0'}% savings rate.`;
  } else {
    reply = `Across your ${state.accounts.length} accounts, your net worth is ${formatWholeCurrency(getNetWorth())} with ${state.transactions.length} tracked ledger entries. Try asking about "groceries", "duplicates", or "cash flow".`;
  }
  state.aiHistory.push({ role: 'assistant', text: reply });
  saveState();
  renderAiMessages();
}

// =========================================================================
// 18. MASTER RENDER & EVENT BINDING
// =========================================================================
function navigateTo(pageId) {
  state.activePage = pageId;
  saveState();
  closeMobileSidebar();
  renderApp();
}

function renderApp() {
  destroyAllCharts();
  renderNavigation();
  renderNotifications();

  const main = document.getElementById('mainContent');
  if (!main) return;

  switch (state.activePage) {
    case 'overview':
      main.innerHTML = renderOverviewPage();
      bindOverviewEvents();
      initOverviewCharts();
      break;
    case 'accounts':
      main.innerHTML = renderAccountsPage();
      bindAccountsEvents();
      break;
    case 'analytics':
      main.innerHTML = renderAnalyticsPage();
      bindAnalyticsEvents();
      initAnalyticsCharts();
      break;
    case 'budgets':
      main.innerHTML = renderBudgetsPage();
      bindBudgetsEvents();
      initBudgetsChart();
      break;
    case 'recurring':
      main.innerHTML = renderRecurringPage();
      bindRecurringEvents();
      break;
    case 'investments':
      main.innerHTML = renderInvestmentsPage();
      bindInvestmentsEvents();
      initInvestmentsCharts();
      break;
    case 'transfers':
      main.innerHTML = renderTransfersPage();
      bindTransfersEvents();
      break;
    case 'reports':
      main.innerHTML = renderReportsPage();
      bindReportsEvents();
      break;
    case 'settings':
      main.innerHTML = renderSettingsPage();
      bindSettingsEvents();
      break;
    case 'help':
      main.innerHTML = renderHelpPage();
      break;
    case 'transactions':
    default:
      main.innerHTML = renderTransactionsPage();
      bindTransactionsEvents();
      break;
  }

  renderIcons();
  animateCountUps();
}

function bindTransactionsEvents() {
  const searchEl = document.getElementById('txSearchInput');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      state.txFilters.search = e.target.value;
      state.txFilters.page = 1;
      const pos = e.target.selectionStart;
      renderApp();
      const nextInput = document.getElementById('txSearchInput');
      if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(pos, pos); }
    });
  }

  const monthEl = document.getElementById('txMonthFilter');
  if (monthEl) monthEl.addEventListener('change', (e) => { state.txFilters.month = e.target.value; state.txFilters.page = 1; saveState(); renderApp(); });

  const catEl = document.getElementById('txCategoryFilter');
  if (catEl) catEl.addEventListener('change', (e) => { state.txFilters.category = e.target.value; state.txFilters.page = 1; saveState(); renderApp(); });

  const accEl = document.getElementById('txAccountFilter');
  if (accEl) accEl.addEventListener('change', (e) => { state.txFilters.account = e.target.value; state.txFilters.page = 1; saveState(); renderApp(); });

  const resetBtn = document.getElementById('resetTxFiltersBtn');
  if (resetBtn) resetBtn.addEventListener('click', () => {
    state.txFilters = { search: '', month: 'All', category: 'All', account: 'All', sortField: 'date', sortDir: 'desc', page: 1, pageSize: 10 };
    saveState();
    renderApp();
  });

  const addBtn = document.getElementById('addTxBtn');
  if (addBtn) addBtn.addEventListener('click', () => openTxFormModal(null));

  const expBtn = document.getElementById('exportTxCsvBtn');
  if (expBtn) expBtn.addEventListener('click', () => exportTransactionsCsv(getFilteredTransactions()));

  // Column Sorting
  document.querySelectorAll('[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const field = th.getAttribute('data-sort');
      if (state.txFilters.sortField === field) {
        state.txFilters.sortDir = state.txFilters.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.txFilters.sortField = field;
        state.txFilters.sortDir = 'asc';
      }
      saveState();
      renderApp();
    });
  });

  // Select All
  const selAll = document.getElementById('txSelectAll');
  if (selAll) {
    selAll.addEventListener('change', (e) => {
      const filtered = getFilteredTransactions();
      const f = state.txFilters;
      const ps = f.pageSize === 999 ? Math.max(filtered.length, 1) : f.pageSize;
      const pageIds = filtered.slice((f.page - 1) * ps, f.page * ps).map(t => t.id);
      if (e.target.checked) {
        pageIds.forEach(id => { if (!state.selectedTxIds.includes(id)) state.selectedTxIds.push(id); });
      } else {
        state.selectedTxIds = state.selectedTxIds.filter(id => !pageIds.includes(id));
      }
      saveState();
      renderApp();
    });
  }

  // Row Checkboxes
  document.querySelectorAll('.tx-row-check').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      e.stopPropagation();
      const id = cb.getAttribute('data-tx-check');
      if (cb.checked) {
        if (!state.selectedTxIds.includes(id)) state.selectedTxIds.push(id);
      } else {
        state.selectedTxIds = state.selectedTxIds.filter(x => x !== id);
      }
      saveState();
      renderApp();
    });
  });

  // Row Click -> Select Inspector
  document.querySelectorAll('[data-tx-row]').forEach((tr) => {
    tr.addEventListener('click', (e) => {
      if (e.target.closest('[data-stop-row="true"]')) return;
      state.selectedTxId = tr.getAttribute('data-tx-row');
      state.inspectorOpen = true;
      saveState();
      renderApp();
    });
  });

  // Quick Status Cycle
  document.querySelectorAll('[data-toggle-status]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.getAttribute('data-toggle-status');
      const tx = state.transactions.find(t => t.id === id);
      if (!tx) return;
      const order = ['Pending', 'Completed', 'Review'];
      tx.status = order[(order.indexOf(tx.status) + 1) % order.length];
      saveState();
      renderApp();
      showToast(`${tx.merchant} status → ${tx.status}`, 'info');
    });
  });

  // Pagination
  const psSel = document.getElementById('txPageSizeSelect');
  if (psSel) psSel.addEventListener('change', (e) => { state.txFilters.pageSize = parseInt(e.target.value, 10) || 10; state.txFilters.page = 1; saveState(); renderApp(); });
  const prevBtn = document.getElementById('txPrevPage');
  if (prevBtn) prevBtn.addEventListener('click', () => { if (state.txFilters.page > 1) { state.txFilters.page--; renderApp(); } });
  const nextBtn = document.getElementById('txNextPage');
  if (nextBtn) nextBtn.addEventListener('click', () => { state.txFilters.page++; renderApp(); });

  // Floating Bulk Actions
  const bulkClear = document.getElementById('bulkClearBtn');
  if (bulkClear) bulkClear.addEventListener('click', () => { state.selectedTxIds = []; saveState(); renderApp(); });

  const bulkReview = document.getElementById('bulkReviewBtn');
  if (bulkReview) bulkReview.addEventListener('click', () => {
    const count = state.selectedTxIds.length;
    state.transactions.forEach(t => {
      if (state.selectedTxIds.includes(t.id)) { t.reviewed = true; t.status = 'Completed'; }
    });
    state.selectedTxIds = [];
    saveState();
    renderApp();
    showToast(`Marked ${count} transactions as reviewed`, 'success');
  });

  const bulkExport = document.getElementById('bulkExportBtn');
  if (bulkExport) bulkExport.addEventListener('click', () => {
    const items = state.transactions.filter(t => state.selectedTxIds.includes(t.id));
    exportTransactionsCsv(items);
  });

  const bulkRecat = document.getElementById('bulkRecategorizeBtn');
  if (bulkRecat) bulkRecat.addEventListener('click', () => {
    openModal('Recategorize Selected', `
      <form id="bulkRecatForm" class="space-y-4">
        <p class="text-xs text-slate-500">Choose a new category for <strong>${state.selectedTxIds.length}</strong> selected transactions:</p>
        <select id="bulkCatSelect" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
          ${Object.keys(CATEGORY_META).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
        </select>
        <div class="flex justify-end gap-2">
          <button type="button" id="cancelBulkCat" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
          <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Apply</button>
        </div>
      </form>
    `);
    document.getElementById('cancelBulkCat').addEventListener('click', closeModal);
    document.getElementById('bulkRecatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const cat = document.getElementById('bulkCatSelect').value;
      state.transactions.forEach(t => { if (state.selectedTxIds.includes(t.id)) t.category = cat; });
      state.selectedTxIds = [];
      saveState();
      closeModal();
      renderApp();
      showToast(`Recategorized to "${cat}"`, 'success');
    });
  });

  const bulkDel = document.getElementById('bulkDeleteBtn');
  if (bulkDel) bulkDel.addEventListener('click', () => {
    const cnt = state.selectedTxIds.length;
    openConfirmModal('Delete Selected Transactions', `Are you sure you want to permanently remove ${cnt} selected transaction(s)?`, () => {
      state.transactions = state.transactions.filter(t => !state.selectedTxIds.includes(t.id));
      state.selectedTxIds = [];
      saveState();
      renderApp();
      showToast(`Deleted ${cnt} transactions`, 'warning');
    });
  });

  // Inspector Actions
  const closeInsp = document.getElementById('closeInspectorBtn');
  if (closeInsp) closeInsp.addEventListener('click', () => { state.inspectorOpen = false; renderApp(); });

  const moreBtn = document.getElementById('inspectorMoreBtn');
  const moreMenu = document.getElementById('inspectorMoreMenu');
  if (moreBtn && moreMenu) {
    moreBtn.addEventListener('click', (e) => { e.stopPropagation(); moreMenu.classList.toggle('hidden'); });
  }

  document.querySelectorAll('[data-edit-tx]').forEach(btn => {
    btn.addEventListener('click', () => openTxFormModal(btn.getAttribute('data-edit-tx')));
  });
  document.querySelectorAll('[data-delete-tx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete-tx');
      const tx = state.transactions.find(t => t.id === id);
      openConfirmModal('Delete Transaction', `Remove "${tx ? tx.merchant : 'this transaction'}" from your ledger?`, () => {
        state.transactions = state.transactions.filter(t => t.id !== id);
        state.selectedTxIds = state.selectedTxIds.filter(x => x !== id);
        saveState();
        renderApp();
        showToast('Transaction deleted', 'warning');
      });
    });
  });

  const noteInput = document.getElementById('inspectorNoteInput');
  const saveNoteBtn = document.getElementById('saveNoteBtn');
  if (noteInput && saveNoteBtn) {
    noteInput.addEventListener('focus', () => saveNoteBtn.classList.remove('hidden'));
    saveNoteBtn.addEventListener('click', () => {
      const tx = state.transactions.find(t => t.id === state.selectedTxId);
      if (tx) { tx.note = noteInput.value.trim(); saveState(); showToast('Note saved', 'success'); }
      saveNoteBtn.classList.add('hidden');
    });
  }

  const receiptBtn = document.getElementById('viewReceiptBtn');
  if (receiptBtn) {
    receiptBtn.addEventListener('click', () => {
      const tx = state.transactions.find(t => t.id === state.selectedTxId);
      if (!tx) return;
      openModal('Digital Receipt', `
        <div class="bg-slate-50 rounded-xl border border-slate-200 p-5 font-mono text-xs space-y-2.5 text-slate-700">
          <div class="text-center border-b border-dashed border-slate-300 pb-3">
            <p class="font-bold text-sm text-slate-900">${esc(tx.merchant.toUpperCase())}</p>
            <p class="text-[11px] text-slate-500">${esc(tx.location || 'New York, NY')}</p>
            <p class="text-[11px] text-slate-400">${esc(tx.date)} · ${esc(tx.time || '12:00 PM')}</p>
          </div>
          <div class="flex justify-between"><span>Category</span><span>${esc(tx.category)}</span></div>
          <div class="flex justify-between"><span>Method</span><span>${esc(tx.payment || 'Card')}</span></div>
          <div class="flex justify-between border-t border-dashed border-slate-300 pt-2.5 font-bold text-slate-900 text-sm">
            <span>TOTAL</span><span>${formatCurrency(Math.abs(tx.amount))}</span>
          </div>
        </div>
      `);
    });
  }

  const viewCatBtn = document.getElementById('viewCatSpendBtn');
  if (viewCatBtn) {
    viewCatBtn.addEventListener('click', () => {
      state.analyticsCategoryFilter = viewCatBtn.getAttribute('data-cat');
      navigateTo('analytics');
    });
  }

  const splitBtn = document.getElementById('splitTxBtn');
  if (splitBtn) {
    splitBtn.addEventListener('click', () => openSplitModal(state.transactions.find(t => t.id === state.selectedTxId)));
  }

  const revBtn = document.getElementById('markReviewedBtn');
  if (revBtn) {
    revBtn.addEventListener('click', () => {
      const tx = state.transactions.find(t => t.id === state.selectedTxId);
      if (!tx) return;
      tx.reviewed = !tx.reviewed;
      if (tx.reviewed && tx.status === 'Review') tx.status = 'Completed';
      saveState();
      renderApp();
      showToast(tx.reviewed ? `Marked "${tx.merchant}" as reviewed` : `Unmarked "${tx.merchant}"`, 'success');
    });
  }
}

function bindOverviewEvents() {
  document.querySelectorAll('[data-overview-range]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.analyticsRange = btn.getAttribute('data-overview-range');
      saveState();
      renderApp();
    });
  });
  document.querySelectorAll('[data-jump-tx]').forEach(el => {
    el.addEventListener('click', () => {
      state.selectedTxId = el.getAttribute('data-jump-tx');
      state.inspectorOpen = true;
      navigateTo('transactions');
    });
  });
}

function bindAccountsEvents() {
  const addBtn = document.getElementById('addAccountBtn');
  if (addBtn) addBtn.addEventListener('click', () => openAccountModal(null));
  document.querySelectorAll('[data-edit-acc]').forEach(b => b.addEventListener('click', () => openAccountModal(b.getAttribute('data-edit-acc'))));
  document.querySelectorAll('[data-del-acc]').forEach(b => b.addEventListener('click', () => {
    const id = b.getAttribute('data-del-acc');
    openConfirmModal('Unlink Account', 'Remove this connected account from Velora?', () => {
      state.accounts = state.accounts.filter(a => a.id !== id);
      saveState();
      renderApp();
      showToast('Account removed', 'warning');
    });
  }));
}

function openAccountModal(editId) {
  const acc = editId ? state.accounts.find(a => a.id === editId) : null;
  openModal(acc ? 'Edit Account' : 'Link New Account', `
    <form id="accForm" class="space-y-3">
      <input id="fAccName" type="text" required placeholder="Account Name (e.g., Mercury Checking)" value="${acc ? esc(acc.name) : ''}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
      <div class="grid grid-cols-2 gap-3">
        <input id="fAccInst" type="text" required placeholder="Institution" value="${acc ? esc(acc.institution) : ''}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
        <select id="fAccType" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
          ${['Checking', 'Savings', 'Credit Card', 'Investment', 'Retirement'].map(t => `<option value="${t}" ${acc && acc.type === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <input id="fAccBal" type="number" step="0.01" required placeholder="Current Balance ($)" value="${acc ? acc.balance : ''}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" id="cancelAccBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Save Account</button>
      </div>
    </form>
  `);
  document.getElementById('cancelAccBtn').addEventListener('click', closeModal);
  document.getElementById('accForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('fAccName').value.trim();
    const institution = document.getElementById('fAccInst').value.trim();
    const type = document.getElementById('fAccType').value;
    const balance = parseFloat(document.getElementById('fAccBal').value);
    if (!name || !institution || isNaN(balance)) return;
    if (acc) {
      acc.name = name; acc.institution = institution; acc.type = type; acc.balance = balance;
    } else {
      const digits = Math.floor(1000 + Math.random() * 9000);
      state.accounts.push({ id: 'acc-' + Date.now(), name, mask: `${name.split(' ')[0]} ··${digits}`, institution, type, balance, limit: 0, status: 'Active', synced: 'Just now' });
    }
    saveState(); closeModal(); renderApp(); showToast('Account saved', 'success');
  });
}

function bindAnalyticsEvents() {
  document.querySelectorAll('[data-drill-cat]').forEach(row => {
    row.addEventListener('click', () => {
      state.txFilters.category = row.getAttribute('data-drill-cat');
      state.txFilters.month = 'All';
      navigateTo('transactions');
    });
  });
}

function bindBudgetsEvents() {
  const addBtn = document.getElementById('addBudgetBtn');
  if (addBtn) addBtn.addEventListener('click', () => openBudgetModal(null));
  document.querySelectorAll('[data-edit-budget]').forEach(b => b.addEventListener('click', () => openBudgetModal(b.getAttribute('data-edit-budget'))));
  document.querySelectorAll('[data-del-budget]').forEach(b => b.addEventListener('click', () => {
    const id = b.getAttribute('data-del-budget');
    state.budgets = state.budgets.filter(x => x.id !== id);
    saveState(); renderApp(); showToast('Budget removed', 'warning');
  }));
}

function openBudgetModal(editId) {
  const b = editId ? state.budgets.find(x => x.id === editId) : null;
  openModal(b ? 'Edit Monthly Budget' : 'Create Monthly Budget', `
    <form id="budgetForm" class="space-y-3">
      <select id="fBudCat" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
        ${Object.keys(CATEGORY_META).map(c => `<option value="${esc(c)}" ${b && b.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
      </select>
      <input id="fBudLimit" type="number" min="10" step="10" required placeholder="Monthly Limit ($)" value="${b ? b.limit : 300}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" id="cancelBudBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Save Budget</button>
      </div>
    </form>
  `);
  document.getElementById('cancelBudBtn').addEventListener('click', closeModal);
  document.getElementById('budgetForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const category = document.getElementById('fBudCat').value;
    const limit = parseFloat(document.getElementById('fBudLimit').value);
    if (isNaN(limit) || limit <= 0) return;
    if (b) { b.category = category; b.limit = limit; }
    else { state.budgets.push({ id: 'bud-' + Date.now(), category, limit, alertAt: 80 }); }
    saveState(); closeModal(); renderApp(); showToast('Budget updated', 'success');
  });
}

function bindRecurringEvents() {
  const addBtn = document.getElementById('addRecurringBtn');
  if (addBtn) {
    addBtn.addEventListener('click', () => {
      openModal('Add Recurring Bill', `
        <form id="recForm" class="space-y-3">
          <input id="fRecName" type="text" required placeholder="Service Name (e.g., Figma Pro)" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
          <div class="grid grid-cols-2 gap-3">
            <input id="fRecAmt" type="number" step="0.01" min="0.01" required placeholder="Monthly Amount ($)" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
            <input id="fRecDate" type="date" value="2026-10-15" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="cancelRecBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Add Bill</button>
          </div>
        </form>
      `);
      document.getElementById('cancelRecBtn').addEventListener('click', closeModal);
      document.getElementById('recForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('fRecName').value.trim();
        const amount = parseFloat(document.getElementById('fRecAmt').value);
        const nextDate = document.getElementById('fRecDate').value || '2026-10-15';
        if (!name || isNaN(amount)) return;
        state.recurring.unshift({ id: 'rec-' + Date.now(), name, category: 'Subscriptions', amount, cadence: 'Monthly', nextDate, account: 'Sapphire ··4821', status: 'Active' });
        saveState(); closeModal(); renderApp(); showToast(`Added recurring bill "${name}"`, 'success');
      });
    });
  }
  document.querySelectorAll('[data-toggle-rec]').forEach(b => b.addEventListener('click', () => {
    const item = state.recurring.find(r => r.id === b.getAttribute('data-toggle-rec'));
    if (item) { item.status = item.status === 'Active' ? 'Paused' : 'Active'; saveState(); renderApp(); }
  }));
  document.querySelectorAll('[data-del-rec]').forEach(b => b.addEventListener('click', () => {
    const id = b.getAttribute('data-del-rec');
    state.recurring = state.recurring.filter(r => r.id !== id);
    saveState(); renderApp(); showToast('Recurring bill removed', 'warning');
  }));
}

function bindInvestmentsEvents() {
  const addBtn = document.getElementById('addHoldingBtn');
  if (addBtn) {
    addBtn.addEventListener('click', () => {
      openModal('Add Portfolio Holding', `
        <form id="invForm" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <input id="fInvTicker" type="text" required placeholder="Ticker (e.g., NVDA)" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 uppercase" />
            <input id="fInvName" type="text" required placeholder="Asset Name" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <input id="fInvShares" type="number" step="0.01" min="0.01" required placeholder="Shares" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
            <input id="fInvPrice" type="number" step="0.01" min="0.01" required placeholder="Current Price ($)" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="cancelInvBtn" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Add Holding</button>
          </div>
        </form>
      `);
      document.getElementById('cancelInvBtn').addEventListener('click', closeModal);
      document.getElementById('invForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const ticker = document.getElementById('fInvTicker').value.trim().toUpperCase();
        const name = document.getElementById('fInvName').value.trim();
        const shares = parseFloat(document.getElementById('fInvShares').value);
        const price = parseFloat(document.getElementById('fInvPrice').value);
        if (!ticker || !name || isNaN(shares) || isNaN(price)) return;
        state.investments.push({ id: 'inv-' + Date.now(), ticker, name, assetClass: 'US Equities', shares, avgCost: price * 0.92, price });
        saveState(); closeModal(); renderApp(); showToast(`Added ${ticker} to portfolio`, 'success');
      });
    });
  }
  document.querySelectorAll('[data-del-inv]').forEach(b => b.addEventListener('click', () => {
    const id = b.getAttribute('data-del-inv');
    state.investments = state.investments.filter(h => h.id !== id);
    saveState(); renderApp(); showToast('Holding removed', 'warning');
  }));
}

function bindTransfersEvents() {
  document.querySelectorAll('[data-quick-recipient]').forEach(b => {
    b.addEventListener('click', () => {
      const inp = document.getElementById('transferRecipient');
      if (inp) inp.value = b.getAttribute('data-quick-recipient');
    });
  });
  const form = document.getElementById('quickTransferForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const person = document.getElementById('transferRecipient').value.trim();
      const amt = parseFloat(document.getElementById('transferAmount').value);
      const dir = document.getElementById('transferDir').value;
      const memo = document.getElementById('transferMemo').value.trim() || 'Instant Transfer';
      if (!person || isNaN(amt) || amt <= 0) return;
      state.transactions.unshift({
        id: 'tx-' + Date.now(),
        date: '2026-09-22',
        time: 'Just now',
        merchant: person,
        subtitle: memo,
        category: dir === 'in' ? 'Transfer in' : 'Transfer out',
        account: 'Checking ··0917',
        accountFull: 'Velora Premier Checking ··0917',
        payment: 'Zelle Instant Transfer',
        location: 'New York, NY',
        status: 'Completed',
        postedDate: 'Posted Sep 22',
        amount: dir === 'in' ? amt : -amt,
        iconType: (person === 'Sofia Alvarez' || person === 'Kevin Tran') ? 'avatar' : 'badge',
        avatar: person === 'Sofia Alvarez' ? AVATAR_SOFIA : (person === 'Kevin Tran' ? AVATAR_KEVIN : ''),
        iconName: 'send',
        iconBg: '#059669',
        note: memo,
        reviewed: true,
        warning: false,
        previousVisits: []
      });
      saveState(); renderApp(); showToast(`Transfer ${dir === 'in' ? 'from' : 'to'} ${person} recorded`, 'success');
    });
  }
  document.querySelectorAll('[data-jump-tx]').forEach(el => el.addEventListener('click', () => {
    state.selectedTxId = el.getAttribute('data-jump-tx'); state.inspectorOpen = true; navigateTo('transactions');
  }));
}

function bindReportsEvents() {
  const csvBtn = document.getElementById('reportCsvBtn');
  if (csvBtn) csvBtn.addEventListener('click', () => exportTransactionsCsv(state.transactions));
  const jsonBtn = document.getElementById('reportJsonBtn');
  if (jsonBtn) jsonBtn.addEventListener('click', exportJsonBackup);
}

function bindSettingsEvents() {
  const dup = document.getElementById('setAutoDup');
  if (dup) dup.addEventListener('change', (e) => { state.settings.autoFlagDuplicates = e.target.checked; saveState(); showToast('Preference saved', 'success'); });
  const wk = document.getElementById('setWeekly');
  if (wk) wk.addEventListener('change', (e) => { state.settings.weeklyDigest = e.target.checked; saveState(); showToast('Preference saved', 'success'); });
  const rst = document.getElementById('settingsResetBtn');
  if (rst) rst.addEventListener('click', triggerResetDefault);
}

function triggerResetDefault() {
  openConfirmModal('Reset Default Data', 'This will restore all sample transactions, accounts, budgets, and settings to their initial state.', () => {
    state = createDefaultState();
    saveState();
    renderApp();
    showToast('Workspace restored to default data', 'info');
  });
}

// =========================================================================
// 19. GLOBAL SHELL LISTENERS (Dropdowns, Mobile Drawer, Shortcuts, Esc)
// =========================================================================
function openMobileSidebar() {
  document.getElementById('mobileSidebar').classList.remove('-translate-x-full');
  document.getElementById('mobileSidebarBackdrop').classList.remove('hidden');
}
function closeMobileSidebar() {
  document.getElementById('mobileSidebar').classList.add('-translate-x-full');
  document.getElementById('mobileSidebarBackdrop').classList.add('hidden');
}

function closeAllDropdowns() {
  ['notifDropdown', 'profileDropdown', 'inspectorMoreMenu'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

document.addEventListener('click', (e) => {
  const navTarget = e.target.closest('[data-nav]');
  if (navTarget) {
    closeAllDropdowns();
    navigateTo(navTarget.getAttribute('data-nav'));
    return;
  }
  const notifItem = e.target.closest('.notif-item');
  if (notifItem) {
    const nid = notifItem.getAttribute('data-notif-id');
    const n = state.notifications.find(x => x.id === nid);
    if (n) {
      n.read = true;
      saveState();
      closeAllDropdowns();
      if (n.txId) {
        state.selectedTxId = n.txId;
        state.inspectorOpen = true;
        navigateTo('transactions');
      } else {
        renderNotifications();
      }
    }
    return;
  }
  if (!e.target.closest('#notifWrapper') && !e.target.closest('#profileWrapper') && !e.target.closest('#inspectorMoreBtn')) {
    closeAllDropdowns();
  }
});

document.getElementById('openMobileSidebarBtn').addEventListener('click', openMobileSidebar);
document.getElementById('closeMobileSidebarBtn').addEventListener('click', closeMobileSidebar);
document.getElementById('mobileSidebarBackdrop').addEventListener('click', closeMobileSidebar);

document.getElementById('notifBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const dd = document.getElementById('notifDropdown');
  const wasHidden = dd.classList.contains('hidden');
  closeAllDropdowns();
  if (wasHidden) dd.classList.remove('hidden');
});

document.getElementById('markAllReadBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  state.notifications.forEach(n => n.read = true);
  saveState();
  renderNotifications();
  showToast('All notifications marked as read', 'info');
});

document.getElementById('profileBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const dd = document.getElementById('profileDropdown');
  const wasHidden = dd.classList.contains('hidden');
  closeAllDropdowns();
  if (wasHidden) dd.classList.remove('hidden');
});

document.getElementById('exportAllJsonBtn').addEventListener('click', () => { closeAllDropdowns(); exportJsonBackup(); });
document.getElementById('resetDefaultDataBtn').addEventListener('click', () => { closeAllDropdowns(); triggerResetDefault(); });

// Global Topbar Search -> Live filter Transactions
document.getElementById('globalSearchInput').addEventListener('input', (e) => {
  state.txFilters.search = e.target.value;
  state.txFilters.month = 'All';
  state.txFilters.page = 1;
  if (state.activePage !== 'transactions') {
    state.activePage = 'transactions';
  }
  renderApp();
});

// Modal Close (X & Backdrop)
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('modalBackdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modalBackdrop') closeModal();
});

// Ask Velora AI Drawer
const aiBackdrop = document.getElementById('aiDrawerBackdrop');
function openAiDrawer() {
  aiBackdrop.classList.remove('hidden');
  renderAiMessages();
  const inp = document.getElementById('aiChatInput');
  if (inp) setTimeout(() => inp.focus(), 60);
}
function closeAiDrawer() {
  aiBackdrop.classList.add('hidden');
}
document.getElementById('openAiBtn').addEventListener('click', openAiDrawer);
document.getElementById('closeAiDrawerBtn').addEventListener('click', closeAiDrawer);
aiBackdrop.addEventListener('click', (e) => { if (e.target.id === 'aiDrawerBackdrop') closeAiDrawer(); });

document.querySelectorAll('.ai-prompt-chip').forEach(btn => {
  btn.addEventListener('click', () => handleAiPrompt(btn.getAttribute('data-prompt')));
});
document.getElementById('aiChatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = document.getElementById('aiChatInput');
  handleAiPrompt(inp.value);
  inp.value = '';
});

// Global Keyboard Shortcuts (Esc, Cmd/Ctrl+K, Cmd/Ctrl+J)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    closeAiDrawer();
    closeAllDropdowns();
    closeMobileSidebar();
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const gs = document.getElementById('globalSearchInput');
    if (gs) gs.focus();
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
    e.preventDefault();
    if (aiBackdrop.classList.contains('hidden')) openAiDrawer(); else closeAiDrawer();
  }
});

// Initial Mount
renderApp();
