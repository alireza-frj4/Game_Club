import { countLabel, formatNumber, languageCode, languages, translate } from './languages.mjs';
import { DAY_MS, calendarMonthDays, calendarParts, calendarToIso, monthNames, tehranLocalIso, tehranTimestamp } from './calendar.mjs';
import { DEFAULT_CURRENCY, currencies, currencyScale, majorAmount } from './currency.mjs';

const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const toastBox = document.querySelector('#toast');
const types = {
  ps5: { label: 'PS5', name: 'پلی‌استیشن ۵', icon: 'gamepad', color: '#b59cff' },
  ps4: { label: 'PS4', name: 'پلی‌استیشن ۴', icon: 'gamepad', color: '#81baff' },
  pc: { label: 'PC', name: 'کامپیوتر', icon: 'monitor', color: '#6bd6d6' }
};
const modes = { online: 'آنلاین', offline: 'آفلاین' };
const payments = {
  cash: { label: 'نقدی', icon: 'cash' },
  terminal: { label: 'کارت‌خوان', icon: 'card' },
  transfer: { label: 'کارت‌به‌کارت', icon: 'transfer' }
};
const icons = {
  gamepad: '<path d="M7.5 6h9a4 4 0 0 1 4 3l1.2 5.2c.9 3.4-1.6 5.8-4 3.5l-2-2H8.3l-2 2c-2.4 2.3-4.9-.1-4-3.5L3.5 9a4 4 0 0 1 4-3Z"/><path d="M7.7 8.9v5m-2.5-2.5h5m5.5-1.5h.1m3 2.8h.1"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8M3 13h18"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  chart: '<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="#1e202b"/><circle cx="16" cy="17" r="2.5" fill="#1e202b"/>',
  logout: '<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m7-12 4 4-4 4m4-4H9"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h.01m4 0h.01m4 0h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.8"/><path d="m15 15 5 5"/>',
  activity: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play: '<path d="M8 5a.7.7 0 0 0-1 .6v12.8a.7.7 0 0 0 1 .6l10.5-6.4a.7.7 0 0 0 0-1.2L8 5Z"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.2"/><path d="M6 12h.01m12 0h.01"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
  transfer: '<path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4"/>',
  bag: '<path d="M5 8h14l1.5 12H3.5L5 8Zm4 1V6a3 3 0 0 1 6 0v3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  receipt: '<path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2V3Z M9 9h6m-6 4h6"/>',
  print: '<path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zm10-2h.01"/>'
};

const icon = name => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const encode = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const formNumbers = value => String(value).replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit));
function amountValue(value) {
  const digits = formNumbers(value).trim().replace(/[٬,]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}
let language = languageCode(localStorage.getItem('game-net-language'));
const t = (source, values) => translate(language, source, values);
const digit = value => formatNumber(language, value);
const quantityLabel = (value, units) => countLabel(language, value, units);
const unit = currency => currency === DEFAULT_CURRENCY ? t(currencies[currency].label) : currency;
const moneyLabel = (label, currency) => `${t(label)} (${unit(currency)})`;
const amountText = (value, currency) => digit(majorAmount(value, currency));
const money = (value, currency) => `<span class="money">${amountText(value, currency)} <small>${unit(currency)}</small></span>`;
const moneyInputMode = currency => currencies[currency].digits ? 'decimal' : 'numeric';
const moneyInputValue = (value, currency) => value == null ? '' :
  majorAmount(value, currency).toFixed(currencies[currency].digits).replace('.', language === 'ru' ? ',' : '.');

function moneyValue(value, currency) {
  const digits = formNumbers(value).trim().replace(/[\s٬]/g, '').replace('٫', '.');
  const normalized = language === 'ru' ? digits.replace(',', '.')
    : digits.replace(/^\d{1,3}(?:,\d{3})+(?=\.|$)/, whole => whole.replaceAll(',', ''));
  const match = /^(\d+)(?:\.(\d+))?$/.exec(normalized);
  const places = currencies[currency].digits;
  if (!match || (match[2]?.length ?? 0) > places) return NaN;
  return Number(match[1]) * currencyScale(currency) + Number((match[2] ?? '').padEnd(places, '0'));
}

function currencySelect(selected) {
  return `<select name="currency">${Object.entries(currencies).map(([code, info]) =>
    `<option value="${code}" ${code === selected ? 'selected' : ''}>${t(info.label)}${code === DEFAULT_CURRENCY ? '' : ` (${code})`}</option>`).join('')}</select>`;
}
const labelDevice = value => `${types[value.type].label} ${String(value.number).padStart(2, '0')}`;
const deviceSelect = (devices, selected) => `<select name="deviceId">${Object.entries(types).map(([type, info]) =>
  `<optgroup label="${t(info.name)}">${devices.filter(device => device.type === type).map(device =>
    `<option value="${device.id}" ${device.id === selected ? 'selected' : ''}>${labelDevice(device)}</option>`).join('')}</optgroup>`).join('')}</select>`;
const playLabel = ({ mode, type, players }) => type === 'pc' && players === 1
  ? t(modes[mode])
  : `${t(modes[mode])} · ${quantityLabel(players, type === 'pc' ? 'نفر' : 'دسته')}`;
const dateFormats = Object.fromEntries(Object.entries(languages).map(([code, configuration]) => {
  const date = options => new Intl.DateTimeFormat(configuration.locale, { timeZone: 'Asia/Tehran', calendar: configuration.calendar, ...options });
  return [code, {
    full: date({ dateStyle: 'full' }),
    timestamp: date({ dateStyle: 'medium', timeStyle: 'short' }),
    time: date({ hour: '2-digit', minute: '2-digit' }),
    short: date({ month: 'numeric', day: 'numeric' })
  }];
}));
const dateText = (format, value) => dateFormats[language][format].format(value);
const nowTehran = (ago = 0) => tehranLocalIso(Date.now() + timeOffset - ago * DAY_MS);
const today = (ago = 0) => nowTehran(ago).slice(0, 10);
const pageNames = { dashboard: 'دستگاه‌ها', visits: 'صف و رزرو', reports: 'گزارش‌ها', settings: 'تنظیمات' };
const pageIcons = { dashboard: 'grid', visits: 'calendar', reports: 'chart', settings: 'settings' };
const state = {
  user: null, shop: 'گیم‌نت', currency: DEFAULT_CURRENCY, data: null, type: 'all', status: 'all', search: '',
  settingsTab: 'rates', settings: null, report: null, setup: false,
  visitsTab: 'queue', visitDate: null, queueType: '', visits: null
};
let viewVersion = 0;
let timeOffset = 0;
let toastTimeout;

async function api(path, method = 'GET', body) {
  const headers = { 'X-Game-Net-Language': language };
  const options = method === 'GET' ? { headers } : { method, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) };
  const response = await fetch(`/api${path}`, options);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

function updateLanguage() {
  document.documentElement.lang = language;
  document.documentElement.dir = languages[language].direction;
  document.title = `${state.setup ? t('گیم‌نت') : state.shop} | ${t('پنل مدیریت')}`;
}

function languagePicker() {
  return `<select class="language-picker" aria-label="${t('زبان')}" data-language>
    ${Object.entries(languages).map(([code, configuration]) => `<option value="${code}" lang="${code}" dir="${configuration.direction}" ${code === language ? 'selected' : ''}>${configuration.name}</option>`).join('')}
  </select>`;
}

function route() {
  const page = location.hash.slice(1);
  if (page === 'visits') return page;
  return state.user?.role === 'owner' && ['reports', 'settings'].includes(page) ? page : 'dashboard';
}

function art() {
  return `<span class="hero-art" aria-hidden="true"><span class="art-orb">${icon('gamepad')}</span>
    <span class="art-plus one">+</span><span class="art-plus two">+</span><span class="art-plus three">+</span></span>`;
}

function button(text, symbol, attributes = '', extra = '') {
  return `<button class="button ${extra}" type="button" ${attributes}>${symbol ? icon(symbol) : ''}${text}</button>`;
}

function field(label, input, extra = '') {
  return `<label class="field ${extra}"><span>${label}</span>${input}</label>`;
}

const errorSlot = '<p class="form-error" role="alert" hidden></p>';
const empty = (symbol, title, copy = '') => `<div class="empty">${icon(symbol)}<strong>${title}</strong>${copy ? `<p>${copy}</p>` : ''}</div>`;
const theme = type => `style="--tone:${types[type].color}"`;

function notify(message, failed = false) {
  toastBox.textContent = message;
  toastBox.classList.toggle('bad', failed);
  toastBox.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { toastBox.hidden = true; }, 4000);
}

function fail(error, container) {
  if (error.status === 401 && state.user) {
    showSignedOut();
    return;
  }
  const errorBox = container?.querySelector('.form-error');
  if (errorBox) {
    errorBox.textContent = error.message || t('ارتباط با برنامه برقرار نشد.');
    errorBox.hidden = false;
  } else {
    notify(error.message || t('ارتباط با برنامه برقرار نشد.'), true);
  }
}

function bindForm(form, action) {
  form.noValidate = true;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled || form.getAttribute('aria-busy') === 'true') return;
    const localError = form.querySelector('.form-error');
    if (localError) localError.hidden = true;
    const invalid = [...form.elements].find(control => control.willValidate && !control.validity.valid);
    if (invalid) {
      fail(new Error(t('فیلدهای فرم را به‌درستی تکمیل کنید.')), form);
      invalid.focus();
      return;
    }
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    try { await action(new FormData(form)); }
    catch (error) { fail(error, form); }
    finally {
      form.removeAttribute('aria-busy');
      submit.disabled = false;
    }
  });
}

async function withButton(target, action, container) {
  if (target.disabled) return;
  target.disabled = true;
  try { await action(); }
  catch (error) { fail(error, container); }
  finally { target.disabled = false; }
}

function dialog(title, content) {
  modal.innerHTML = `<header class="modal-head"><h2 id="modal-title">${title}</h2>
    <button type="button" class="icon-button" aria-label="${t('بستن')}">${icon('close')}</button></header>${content}`;
  modal.querySelector('.modal-head button').onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  return modal.querySelector('.modal-body');
}

function authScreen(setup) {
  state.setup = setup;
  updateLanguage();
  const title = setup ? t('راه‌اندازی گیم‌نت') : t('ورود به حساب');
  const details = setup ? t('نام مجموعه و حساب مالک را برای شروع ثبت کنید.') : t('با حساب مالک یا کارمند وارد شوید.');
  app.innerHTML = `<main class="auth-layout">
    <section class="auth-side"><div class="brand-mark">${icon('gamepad')}</div>
      <h1><bdi>${encode(setup ? t('گیم‌نت') : state.shop)}</bdi></h1><p>${t('مدیریت بازی، بوفه و تسویهٔ گیم‌نت')}</p>${art()}</section>
    <section class="auth-main"><div class="auth-language">${languagePicker()}</div><form class="auth-form">
      <header><h2>${title}</h2><p class="hint">${details}</p></header>
      ${setup ? field(t('نام گیم‌نت'), `<input name="shop" maxlength="80" autocomplete="organization" placeholder="${t('نام مجموعه')}" required>`) : ''}
      ${setup ? field(t('نام مالک'), `<input name="name" maxlength="80" autocomplete="name" placeholder="${t('نام شما')}" required>`) : ''}
      ${setup ? field(t('واحد پول گیم‌نت'), currencySelect(state.currency)) : ''}
      ${field(t('نام کاربری'), '<input name="username" dir="ltr" autocomplete="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._\\-]{3,30}" placeholder="admin" required>')}
      ${field(t('رمز ورود'), `<input name="password" dir="ltr" type="password" minlength="8" maxlength="128" autocomplete="${setup ? 'new-password' : 'current-password'}" placeholder="${setup ? t('حداقل ۸ نویسه') : '••••••••'}" required>`)}
      ${errorSlot}<button class="button primary" type="submit">${setup ? t('ساخت حساب مالک') : t('ورود به پنل')}</button>
    </form></section></main>`;
  bindForm(app.querySelector('form'), async values => {
    const result = await api(setup ? '/setup' : '/login', 'POST', Object.fromEntries(values));
    state.user = result.user;
    state.shop = result.shop;
    state.currency = result.currency;
    state.setup = false;
    updateLanguage();
    renderPage();
  });
}

function showSignedOut() {
  viewVersion++;
  state.user = null;
  state.data = null;
  state.settings = null;
  state.report = null;
  state.visits = null;
  state.visitDate = null;
  if (modal.open) modal.close();
  history.replaceState(null, '', '/');
  authScreen(false);
}

function frame(page) {
  const pages = state.user.role === 'owner' ? Object.keys(pageNames) : ['dashboard', 'visits'];
  app.innerHTML = `<div class="shell">
    <aside class="sidebar">
      <a class="brand" href="#dashboard" aria-label="${encode(t('داشبورد {name}', { name: state.shop }))}">
        <span class="brand-mark">${icon('gamepad')}</span><span class="brand-copy"><strong><bdi>${encode(state.shop)}</bdi></strong><small>${t('پنل مدیریت')}</small></span>
      </a>
      <nav class="nav" aria-label="${t('بخش‌های پنل')}">
        ${pages.map(key => `<a href="#${key}" aria-label="${t(pageNames[key])}" ${key === page ? 'aria-current="page"' : ''}>
          ${icon(pageIcons[key])}<span class="side-label">${t(pageNames[key])}</span></a>`).join('')}
      </nav>
      <div class="sidebar-foot">
        <button type="button" class="logout" data-logout aria-label="${t('خروج از حساب')}">${icon('logout')}<span class="side-label">${t('خروج از حساب')}</span></button>
        <div class="user-pill"><span class="avatar">${encode([...state.user.name][0])}</span>
          <div><strong>${encode(state.user.name)}</strong><small>${state.user.role === 'owner' ? t('مالک') : t('کارمند')} · <bdi dir="ltr">${encode(state.user.username)}</bdi></small></div></div>
      </div>
    </aside>
    <div class="main-column">
      <header class="topbar"><div class="breadcrumbs"><span>${t('پنل مدیریت')}</span><span class="divider">/</span><strong>${t(pageNames[page])}</strong></div>
        <div class="topbar-tools"><div class="local-date">${icon('calendar')}<span data-local-date>${dateText('full', Date.now() + timeOffset)}</span></div>
          ${languagePicker()}
          <button type="button" class="icon-button mobile-logout" data-logout aria-label="${t('خروج از حساب')}">${icon('logout')}</button>
        </div>
      </header>
      <main class="workspace" id="workspace"><p class="loading" aria-busy="true">${t('در حال بارگذاری…')}</p></main>
    </div></div>`;
  for (const logout of app.querySelectorAll('[data-logout]')) {
    logout.onclick = () => withButton(logout, async () => { await api('/logout', 'POST'); showSignedOut(); });
  }
  return app.querySelector('#workspace');
}

async function renderPage() {
  if (!state.user) return;
  const version = ++viewVersion;
  const page = route();
  const workspace = frame(page);
  try {
    if (page === 'dashboard') {
      const data = await api('/dashboard');
      if (version !== viewVersion) return;
      acceptDashboard(data);
      renderDashboard(workspace);
    }
    if (page === 'visits') {
      state.visitDate ??= today();
      renderVisits(workspace);
    }
    if (page === 'settings') {
      const data = await api('/settings');
      if (version !== viewVersion) return;
      state.settings = data;
      state.currency = data.currency;
      renderSettings(workspace);
    }
    if (page === 'reports') {
      const { now, currency, devices } = await api('/reports/stations');
      if (version !== viewVersion) return;
      timeOffset = now - Date.now();
      if (!state.report) state.report = { from: today(), to: today(), type: '', device: '', currency };
      renderReports(workspace, devices);
    }
  } catch (error) {
    if (version !== viewVersion) return;
    if (error.status === 401) return fail(error);
    workspace.innerHTML = `<div class="panel">${empty('info', t('بارگذاری انجام نشد'), encode(error.message))}
      ${button(t('تلاش دوباره'), null, 'id="retry-page"')}</div>`;
    workspace.querySelector('#retry-page').onclick = renderPage;
  }
}

function acceptDashboard(data) {
  timeOffset = data.now - Date.now();
  state.shop = data.shop;
  state.currency = data.currency;
  state.data = data;
}

function metric(label, value, symbol, color = '#b59cff') {
  return `<div class="metric" style="--tone:${color}"><span class="metric-icon">${icon(symbol)}</span>
    <div><span class="label">${label}</span><strong class="value">${value}</strong></div></div>`;
}

function renderDashboard(workspace) {
  workspace.innerHTML = `<section class="hero"><div><h1>${t('مدیریت دستگاه‌ها')}</h1>
    <p>${t('شروع بازی، ثبت بوفه و تسویه از روی دستگاه شماره‌دار')}</p></div>
    ${button(t('ثبت دستی بازی'), 'plus', 'id="manual"', 'primary')}${art()}</section>
    <section class="metrics" id="device-metrics" aria-label="${t('وضعیت دستگاه‌ها')}"></section>
    <div id="rate-notice"></div>
    <section aria-labelledby="devices-heading">
      <div class="section-title"><h2 id="devices-heading">${t('فهرست دستگاه‌ها')}</h2></div>
      <div class="filters">
        <div class="tabs" aria-label="${t('نوع دستگاه')}">
          ${Object.entries({ all: t('همه'), ps5: 'PS5', ps4: 'PS4', pc: 'PC' }).map(([key, name]) =>
            `<button type="button" class="tab" data-type="${key}" aria-pressed="${state.type === key}">${name}<small></small></button>`).join('')}
        </div>
        <label class="search">${icon('search')}<input id="device-search" type="search" aria-label="${t('جست‌وجوی دستگاه')}" placeholder="${t('جست‌وجوی شماره دستگاه')}" value="${encode(state.search)}"></label>
        <select id="device-status" aria-label="${t('فیلتر وضعیت')}">
          <option value="all">${t('همهٔ وضعیت‌ها')}</option><option value="active">${t('در حال بازی')}</option>
          <option value="reserved">${t('رزرو شده')}</option><option value="free">${t('آزاد')}</option>
        </select>
      </div>
      <div id="device-groups"></div>
    </section>`;
  const manual = workspace.querySelector('#manual');
  manual.onclick = () => withButton(manual, async () => { await refreshDashboard(); if (state.user) showManual(); });
  workspace.querySelector('.tabs').onclick = event => {
    const tab = event.target.closest('[data-type]');
    if (!tab) return;
    state.type = tab.dataset.type;
    for (const other of workspace.querySelectorAll('[data-type]')) other.setAttribute('aria-pressed', other === tab);
    renderCards();
  };
  const status = workspace.querySelector('#device-status');
  status.value = state.status;
  status.onchange = () => { state.status = status.value; renderCards(); };
  workspace.querySelector('#device-search').oninput = event => { state.search = event.target.value; renderCards(); };
  workspace.querySelector('#device-groups').onclick = event => {
    const card = event.target.closest('[data-device]');
    if (!card) return;
    const station = state.data.devices.find(device => device.id === Number(card.dataset.device));
    if (station.play_id) withButton(card, () => showActive(station.play_id));
    else withButton(card, async () => {
      await refreshDashboard();
      const current = state.data?.devices.find(device => device.id === station.id);
      if (!current) return;
      if (current.play_id) await showActive(current.play_id);
      else showStart(current);
    });
  };
  updateDashboard();
}

function updateDashboard() {
  const metrics = app.querySelector('#device-metrics');
  if (!metrics) return;
  const { devices, rates } = state.data;
  const active = devices.filter(device => deviceStatus(device) === 'active').length;
  const available = devices.filter(device => deviceStatus(device) === 'free').length;
  const online = devices.filter(device => device.mode === 'online').length;
  for (const tab of app.querySelectorAll('[data-type]')) {
    const type = tab.dataset.type;
    tab.querySelector('small').textContent = digit(type === 'all' ? devices.length : devices.filter(device => device.type === type).length);
  }
  metrics.innerHTML = [
    metric(t('کل دستگاه‌ها'), digit(devices.length), 'grid'),
    metric(t('در حال بازی'), digit(active), 'activity', '#65e2b3'),
    metric(t('دستگاه آزاد'), digit(available), 'check', '#80b9ff'),
    metric(t('بازی آنلاین'), digit(online), 'gamepad', '#ffcc8d')
  ].join('');
  const link = state.user.role === 'owner' ? `<a href="#settings">${t('در تنظیمات وارد کنید')}</a>` : t('با مالک هماهنگ کنید');
  app.querySelector('#rate-notice').innerHTML = rates.length ? '' : `<div class="notice">${icon('info')}
    <span>${t('برای ثبت بازی، ابتدا تعرفه‌ها را {link}.', { link })}</span></div>`;
  renderCards();
}

const deviceStatus = device => device.play_id ? 'active' : device.reserved_now ? 'reserved' : 'free';

function renderCards() {
  const target = app.querySelector('#device-groups');
  if (!target) return;
  const focus = target.contains(document.activeElement) ? document.activeElement.dataset.device : null;
  const search = formNumbers(state.search).trim().toLowerCase();
  const visible = state.data.devices.filter(device => {
    const searchable = `${labelDevice(device)} ${device.number} ${t(types[device.type].name)}`.toLowerCase();
    return (state.type === 'all' || device.type === state.type)
      && (state.status === 'all' || state.status === deviceStatus(device))
      && searchable.includes(search);
  });
  target.innerHTML = Object.entries(types).map(([type, info]) => {
    const group = visible.filter(device => device.type === type);
    if (!group.length) return '';
    return `<section class="device-group" ${theme(type)}><div class="group-heading">${icon(info.icon)}<h3>${t(info.name)}</h3>
      <small>${quantityLabel(group.length, 'دستگاه')}</small></div><div class="device-grid">${group.map(deviceCard).join('')}</div></section>`;
  }).join('') || empty('search', t('دستگاهی پیدا نشد'), t('فیلتر وضعیت یا عبارت جست‌وجو را تغییر دهید.'));
  if (focus) target.querySelector(`[data-device="${focus}"]`)?.focus({ preventScroll: true });
  updateClocks();
}

function deviceCard(device) {
  const status = deviceStatus(device);
  const running = status === 'active';
  const reserved = status === 'reserved';
  const labels = { active: 'در حال بازی', reserved: 'رزرو شده', free: 'آزاد' };
  return `<button type="button" class="device-card ${status}" data-device="${device.id}">
    <span class="device-top"><span class="device-info"><span class="device-icon">${icon(types[device.type].icon)}</span>
      <strong class="device-name latin" dir="ltr">${labelDevice(device)}</strong></span>
      <span class="status${running ? ' running' : reserved ? ' booking' : ''}">${t(labels[status])}</span></span>
    <span class="device-foot">${running
      ? `<span class="timer" data-since="${device.started_at}">00:00:00</span><span class="device-sub">${playLabel(device)}</span>`
      : `<span>${t(reserved ? 'شروع رزرو' : 'شروع بازی')}</span>${icon('play')}`}</span>
    ${device.reservation_id ? `<span class="device-reservation">${icon('calendar')}${t('رزرو: {time}', { time: dateText('timestamp', device.reserved_start) })}</span>` : ''}
  </button>`;
}

function updateClocks() {
  const now = Date.now() + timeOffset;
  for (const clock of document.querySelectorAll('[data-since]')) {
    const seconds = Math.max(0, Math.floor((now - Number(clock.dataset.since)) / 1000));
    clock.textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(value => String(value).padStart(2, '0')).join(':');
  }
  const date = app.querySelector('[data-local-date]');
  if (date) date.textContent = dateText('full', now);
}

async function refreshDashboard(showErrors = true) {
  if (!state.user || route() !== 'dashboard') return;
  const version = viewVersion;
  try {
    const data = await api('/dashboard');
    if (version !== viewVersion) return;
    const changed = JSON.stringify([state.data?.devices, state.data?.rates]) !== JSON.stringify([data.devices, data.rates]);
    acceptDashboard(data);
    if (changed) updateDashboard();
  } catch (error) {
    if (showErrors || error.status === 401) fail(error);
  }
}

function playFields(type) {
  const mode = `<select name="mode"><option value="offline">${t('آفلاین')}</option><option value="online">${t('آنلاین')}</option></select>`;
  if (type === 'pc') return field(t('حالت بازی'), mode, 'wide');
  const players = `<select name="players">${[1, 2, 3, 4].map(number => `<option value="${number}">${digit(number)}</option>`).join('')}</select>`;
  return field(t('حالت بازی'), mode) + field(t('تعداد دسته'), players);
}

function paymentFields() {
  return `<div class="field"><span>${t('روش پرداخت')}</span><div class="payment-options" role="group" aria-label="${t('روش پرداخت')}">
    ${Object.entries(payments).map(([key, info]) => `<label><input type="radio" name="payment" value="${key}" required>
      <span>${icon(info.icon)}${t(info.label)}</span></label>`).join('')}
  </div></div>`;
}

function rateFor(rates, type, mode, players) {
  return rates.find(row => row.type === type && row.mode === mode && row.players === Number(players))?.price;
}

function bill(game, buffet, currency, settlement) {
  return `<div class="bill"><div><span>${t('بازی')}</span><strong>${money(game, currency)}</strong></div>
    <div><span>${t('بوفه')}</span><strong>${money(buffet, currency)}</strong></div>
    <div class="${settlement ? '' : 'total'}"><strong>${t('مبلغ کل')}</strong><strong>${money(game + buffet, currency)}</strong></div>
    ${settlement ? `<div><span>${t('پرداخت‌شده')}</span><strong>${money(settlement.paid, currency)}</strong></div>
      <div class="total"><strong>${t('ماندهٔ حساب')}</strong><strong>${money(settlement.balance, currency)}</strong></div>` : ''}</div>`;
}

function phaseHistory(phases, type, currency, running = false) {
  if (phases.length < 2) return '';
  return `<section class="field"><span>${t('بخش‌های بازی')}</span><div class="items-stack">${phases.map((phase, index) => {
    const end = running && index === phases.length - 1 ? t('در حال بازی') : dateText('time', phase.ended_at);
    return `<div class="item-row"><div><strong>${playLabel({ ...phase, type })}</strong>
      <span class="hint">${dateText('time', phase.started_at)} · ${end} · ${quantityLabel(phase.minutes, 'دقیقه')} · ${t('تعرفهٔ هر ساعت')} ${money(phase.hourly_rate, currency)}</span></div>
      <strong>${money(phase.game_total, currency)}</strong></div>`;
  }).join('')}</div></section>`;
}

const paymentKind = kind => t(kind === 'partial' ? 'پرداخت بخشی' : 'تسویه نهایی');
const switchTitle = type => t(type === 'pc' ? 'تغییر حالت بازی' : 'تغییر حالت یا تعداد دسته');

function paymentHistory(records, currency) {
  if (!records.length) return '';
  return `<section class="field"><span>${t('دریافت‌ها')}</span><div class="items-stack">${records.map(record => `<div class="item-row">
    <div><strong>${paymentKind(record.kind)} · ${t(payments[record.method].label)}</strong>
      <span class="hint">${dateText('timestamp', record.paid_at)}</span></div><strong>${money(record.amount, currency)}</strong></div>`).join('')}</div></section>`;
}

function showStart(device) {
  const { currency, rates } = state.data;
  const reservationId = device.reserved_now ? device.reservation_id : null;
  const form = dialog(`${t(reservationId ? 'شروع رزرو' : 'شروع بازی')} <bdi class="latin">${labelDevice(device)}</bdi>`,
    `<form class="modal-body"><div class="form-grid">${playFields(device.type)}</div><div id="current-rate"></div>
      ${reservationId ? `<p class="callout">${encode(t('رزرو برای {name} تا {time}', { name: device.reservation_name, time: dateText('time', device.reserved_end) }))}</p>` : ''}
      ${errorSlot}<div class="modal-actions"><button class="button primary" type="submit">${icon('play')}${t('شروع زمان‌سنج')}</button></div></form>`);
  const update = () => {
    const rate = rateFor(rates, device.type, form.elements.mode.value, form.elements.players?.value ?? 1);
    form.querySelector('#current-rate').innerHTML = `<p class="callout">${rate === undefined ? t('برای این ترکیب تعرفه ثبت نشده است.') : `${t('تعرفهٔ هر ساعت')} <strong>${money(rate, currency)}</strong>`}</p>`;
    form.querySelector('button[type="submit"]').disabled = rate === undefined;
  };
  form.onchange = update;
  update();
  bindForm(form, async fields => {
    const mode = fields.get('mode');
    const players = Number(fields.get('players') ?? 1);
    const result = await api('/plays', 'POST', {
      deviceId: device.id, mode, players, reservationId, currency, hourlyRate: rateFor(rates, device.type, mode, players)
    });
    await refreshDesk();
    await showActive(result.id);
  });
}

function itemPicker(products, currency) {
  if (!products.length) return `<p class="hint">${t('قلم فعالی در بوفه ثبت نشده است.')}</p>`;
  return `<div class="item-picker"><select name="product" aria-label="${t('انتخاب قلم بوفه')}">
    ${products.map(product => `<option value="${product.id}">${encode(product.name)} · ${amountText(product.price, currency)} ${unit(currency)}</option>`).join('')}</select>
    ${button(t('افزودن'), 'plus', 'data-add-item')}</div>`;
}

function itemRows(items, currency, editable = true) {
  return items.map(item => `<div class="item-row"><div><strong>${encode(item.name)}</strong>
    <span class="hint">${t('هر عدد {price}', { price: money(item.unit_price, currency) })}</span></div>
    ${editable ? `<div class="quantity">
      <button class="icon-button" type="button" data-item="${item.product_id}" data-change="-1" aria-label="${encode(t('کم کردن {name}', { name: item.name }))}">${icon('minus')}</button>
      <strong>${digit(item.quantity)}</strong>
      <button class="icon-button" type="button" data-item="${item.product_id}" data-change="1" aria-label="${encode(t('افزودن {name}', { name: item.name }))}">${icon('plus')}</button>
    </div>` : `<span>${t('{count} عدد', { count: digit(item.quantity) })} · ${money(item.unit_price * item.quantity, currency)}</span>`}
  </div>`).join('');
}

const itemsTotal = items => items.reduce((total, item) => total + item.quantity * item.unit_price, 0);

async function showActive(id) {
  const play = await api(`/plays/${id}`);
  const { currency } = play;
  const currentPhase = play.billing.phases.at(-1);
  const body = dialog(`${t('بازی فعال')} <bdi class="latin">${labelDevice(play)}</bdi>`,
    `<div class="modal-body">
      <div class="session-clock"><div><strong>${playLabel(play)}</strong>
        <p class="hint">${t('شروع {time} · ساعتی {rate}', { time: dateText('time', currentPhase.started_at), rate: money(play.hourly_rate, currency) })}</p></div>
        <strong class="timer" data-since="${play.started_at}">00:00:00</strong></div>
      <div class="session-actions">${button(switchTitle(play.type), 'settings', 'data-switch-play')}
        ${button(t('ثبت پرداخت بخشی'), 'cash', 'data-pay-partial')}</div>
      <div data-phases></div>
      <div class="field"><span>${t('سفارش بوفه')}</span>${itemPicker(play.products, currency)}<div class="items-stack" data-items></div></div>
      <div class="items-stack" data-billing></div>
      ${errorSlot}
      <div class="modal-actions">${button(t('لغو بازی'), null, 'data-cancel-play', 'danger')}
        ${button(t('پیش‌فاکتور و تسویه'), 'receipt', 'data-quote', 'primary')}</div>
    </div>`);
  updateClocks();
  const updateBilling = quote => {
    const { items } = quote;
    const phaseDetails = body.querySelector('[data-phases]');
    phaseDetails.hidden = quote.phases.length < 2;
    phaseDetails.innerHTML = phaseHistory(quote.phases, play.type, currency, true);
    body.querySelector('[data-items]').innerHTML = items.length
      ? `${itemRows(items, currency)}<span class="hint">${t('جمع بوفه')} ${money(itemsTotal(items), currency)}</span>`
      : `<p class="hint">${t('سفارشی برای این بازی ثبت نشده است.')}</p>`;
    body.querySelector('[data-billing]').innerHTML = `<p class="hint">${t('صورت‌حساب تا {time}', { time: dateText('time', quote.endedAt) })}</p>
      ${bill(quote.game, quote.buffet, currency, quote)}${paymentHistory(quote.payments, currency)}`;
    const cancel = body.querySelector('[data-cancel-play]');
    cancel.disabled = Boolean(items.length || quote.payments.length);
    if (quote.payments.length) cancel.title = t('این بازی پرداخت ثبت‌شده دارد و قابل لغو نیست.');
  };
  updateBilling(play.billing);
  body.onclick = event => {
    const target = event.target.closest('button');
    if (!target) return;
    const add = target.hasAttribute('data-add-item');
    if (add || target.dataset.item) {
      withButton(target, async () => {
        const productId = Number(add ? body.querySelector('[name="product"]').value : target.dataset.item);
        const result = await api(`/plays/${id}/items`, 'POST', { productId, change: add ? 1 : Number(target.dataset.change) });
        updateBilling(result);
        body.querySelector('.form-error').hidden = true;
      }, body);
    }
    if (target.hasAttribute('data-quote')) withButton(target, () => showQuote(play), body);
    if (target.hasAttribute('data-switch-play')) withButton(target, async () => showSwitch(await api(`/plays/${id}`)), body);
    if (target.hasAttribute('data-pay-partial')) withButton(target, () => showPartial(play), body);
    if (target.hasAttribute('data-cancel-play')) showCancel(play);
  };
}

function showSwitch(play) {
  const { currency, rates } = play;
  const form = dialog(`${switchTitle(play.type)} <bdi class="latin">${labelDevice(play)}</bdi>`,
    `<form class="modal-body">
      <div class="form-grid">${playFields(play.type)}</div>
      <p class="hint">${t('هر بخش با تعرفهٔ خودش و به ازای هر دقیقهٔ شروع‌شده حساب می‌شود.')}</p>
      <div data-new-rate></div>${errorSlot}
      <div class="modal-actions">${button(t('بازگشت'), null, 'data-back')}
        <button class="button primary" type="submit">${icon('check')}${t('ثبت تغییر')}</button></div>
    </form>`);
  const { mode, players } = form.elements;
  mode.value = play.mode;
  if (players) players.value = play.players;
  const update = () => {
    const count = Number(players?.value ?? 1);
    const rate = rateFor(rates, play.type, mode.value, count);
    const changed = mode.value !== play.mode || count !== play.players;
    form.querySelector('[data-new-rate]').innerHTML = `<p class="callout">${rate === undefined
      ? t('برای این ترکیب تعرفه ثبت نشده است.') : `${t('تعرفهٔ هر ساعت')} <strong>${money(rate, currency)}</strong>`}</p>`;
    form.querySelector('[type="submit"]').disabled = !changed || rate === undefined;
  };
  form.onchange = update;
  update();
  const back = form.querySelector('[data-back]');
  back.onclick = () => withButton(back, () => showActive(play.id), form);
  bindForm(form, async fields => {
    const mode = fields.get('mode');
    const players = Number(fields.get('players') ?? 1);
    await api(`/plays/${play.id}/switch`, 'POST', { mode, players, hourlyRate: rateFor(rates, play.type, mode, players), revision: play.revision });
    await refreshDashboard();
    await showActive(play.id);
  });
}

async function showPartial(play) {
  const quote = await api(`/plays/${play.id}/quote`);
  const { currency } = quote;
  const form = dialog(`${t('ثبت پرداخت بخشی')} <bdi class="latin">${labelDevice(play)}</bdi>`,
    `<form class="modal-body">
      ${bill(quote.game, quote.buffet, currency, quote)}
      ${quote.balance > 0 ? `${field(moneyLabel('مبلغ دریافتی', currency), `<input name="amount" inputmode="${moneyInputMode(currency)}" dir="ltr" maxlength="17" required>`)}
        ${paymentFields()}` : `<p class="callout">${t('ماندهٔ حساب در این لحظه صفر است.')}</p>`}
      ${errorSlot}<div class="modal-actions">${button(t('بازگشت'), null, 'data-back')}
        <button class="button primary" type="submit" ${quote.balance <= 0 ? 'disabled' : ''}>${icon('check')}${t('ثبت پرداخت')}</button></div>
    </form>`);
  const back = form.querySelector('[data-back]');
  back.onclick = () => withButton(back, () => showActive(play.id), form);
  const key = crypto.randomUUID();
  bindForm(form, async fields => {
    await api(`/plays/${play.id}/payments`, 'POST', {
      amount: moneyValue(fields.get('amount'), currency), payment: fields.get('payment'), revision: quote.revision, key
    });
    notify(t('پرداخت بخشی ثبت شد.'));
    await showActive(play.id);
  });
}

function showCancel(play) {
  const form = dialog(`${t('لغو بازی')} <bdi class="latin">${labelDevice(play)}</bdi>`,
    `<form class="modal-body"><p>${t('با لغو بازی، مبلغی ثبت نمی‌شود.')}</p>${errorSlot}
    <div class="modal-actions">${button(t('بازگشت'), null, 'data-back')}<button class="button danger" type="submit">${t('لغو بازی')}</button></div></form>`);
  const back = form.querySelector('[data-back]');
  back.onclick = () => withButton(back, () => showActive(play.id), form);
  bindForm(form, async () => {
    await api(`/plays/${play.id}/cancel`, 'POST');
    modal.close();
    await refreshDesk();
    notify(t('بازی لغو شد.'));
  });
}

async function showQuote(play) {
  const quote = await api(`/plays/${play.id}/quote`);
  const { currency } = quote;
  const form = dialog(`${t('تسویه')} <bdi class="latin">${labelDevice(play)}</bdi>`,
    `<form class="modal-body">
      <p class="hint">${t('{count} دقیقه قابل پرداخت · پایان {time}', { count: digit(quote.minutes), time: dateText('time', quote.endedAt) })}</p>
      ${phaseHistory(quote.phases, play.type, currency)}
      ${quote.items.length ? `<div class="items-stack">${itemRows(quote.items, currency, false)}</div>` : ''}
      ${bill(quote.game, quote.buffet, currency, quote)}
      ${quote.balance > 0 ? paymentFields() : `<p class="callout">${t('ماندهٔ حساب در این لحظه صفر است.')}</p>`}${errorSlot}
      <div class="modal-actions">${button(t('بازگشت'), null, 'data-back')}
        <button class="button primary" type="submit">${icon('check')}${t(quote.balance > 0 ? 'ثبت پرداخت' : 'بستن حساب')}</button></div></form>`);
  const back = form.querySelector('[data-back]');
  back.onclick = () => withButton(back, () => showActive(play.id), form);
  bindForm(form, async fields => {
    const result = await api(`/plays/${play.id}/checkout`, 'POST', {
      payment: fields.get('payment'), revision: quote.revision, endedAt: quote.endedAt
    });
    await refreshDesk();
    showReceipt(result);
  });
}

function showManual() {
  const { currency, devices, rates, products } = state.data;
  const fallback = devices.find(device => state.type === 'all' || device.type === state.type) ?? devices[0];
  if (!fallback) return notify(t('هیچ دستگاه فعالی ثبت نشده است.'), true);
  const localNow = nowTehran();
  const items = new Map();
  const form = dialog(t('ثبت دستی بازی'),
    `<form class="modal-body">
      <div class="form-grid">
        ${field(t('دستگاه'), deviceSelect(devices, fallback.id), 'wide')}
        ${playFields()}
        ${field(t('مدت بازی (دقیقه)'), '<input name="minutes" inputmode="numeric" dir="ltr" value="60" maxlength="6" required>')}
        <div class="date-time-fields wide">
          ${dateField('ended', localNow.slice(0, 10), t('تاریخ پایان'))}
          ${timeField('ended', localNow.slice(11, 16), t('زمان پایان (تهران)'))}
        </div>
      </div>
      <div class="field"><span>${t('بوفه')}</span>${itemPicker(products, currency)}<div class="items-stack" data-items></div></div>
      <div data-manual-total></div>${paymentFields()}${errorSlot}
      <div class="modal-actions"><button class="button primary" type="submit">${icon('check')}${t('ثبت و تسویه')}</button></div>
    </form>`);
  const list = form.querySelector('[data-items]');
  bindDateFields(form);
  const preview = form.querySelector('[data-manual-total]');
  const submit = form.querySelector('[type="submit"]');
  const update = () => {
    const device = devices.find(station => station.id === Number(form.elements.deviceId.value));
    const solo = device.type === 'pc';
    const players = form.elements.players;
    players.disabled = solo;
    players.closest('label').hidden = solo;
    form.elements.mode.closest('label').classList.toggle('wide', solo);
    const rate = rateFor(rates, device.type, form.elements.mode.value, solo ? 1 : players.value);
    const minutes = amountValue(form.elements.minutes.value);
    const valid = Number.isInteger(minutes) && minutes > 0 && minutes <= 1440;
    preview.innerHTML = rate === undefined ? `<p class="callout">${t('برای این ترکیب تعرفه ثبت نشده است.')}</p>`
      : valid ? bill(Math.round(rate * minutes / 60), itemsTotal([...items.values()]), currency)
      : `<p class="callout">${t('مدت را بین ۱ تا ۱۴۴۰ دقیقه وارد کنید.')}</p>`;
    submit.disabled = rate === undefined || !valid;
  };
  const updateList = () => {
    list.innerHTML = itemRows([...items.values()], currency);
    update();
  };
  form.oninput = update;
  form.onclick = event => {
    const target = event.target.closest('button');
    if (!target || (!target.hasAttribute('data-add-item') && !target.dataset.item)) return;
    const add = target.hasAttribute('data-add-item');
    const id = Number(add ? form.elements.product.value : target.dataset.item);
    const product = products.find(row => row.id === id);
    const quantity = (items.get(id)?.quantity || 0) + (add ? 1 : Number(target.dataset.change));
    if (quantity > 999) return fail(new Error(t('حداکثر تعداد هر قلم ۹۹۹ است.')), form);
    if (quantity <= 0) items.delete(id);
    else items.set(id, { product_id: id, quantity, name: product.name, unit_price: product.price });
    updateList();
  };
  updateList();
  bindForm(form, async fields => {
    const device = devices.find(station => station.id === Number(fields.get('deviceId')));
    const mode = fields.get('mode');
    const players = Number(fields.get('players') ?? 1);
    const minutes = amountValue(fields.get('minutes'));
    const rate = rateFor(rates, device.type, mode, players);
    const result = await api('/manual', 'POST', {
      deviceId: device.id, mode, players, minutes, currency,
      endedAt: readLocalTimestamp(fields, 'ended'),
      items: [...items.values()].map(item => ({ productId: item.product_id, quantity: item.quantity })),
      payment: fields.get('payment'),
      expectedTotal: Math.round(rate * minutes / 60) + itemsTotal([...items.values()])
    });
    await refreshDashboard();
    showReceipt(result);
  });
}

function showReceipt(receipt) {
  const { currency } = receipt;
  const body = dialog(t('رسید شمارهٔ {id}', { id: digit(receipt.id) }),
    `<div class="modal-body">
      <div class="receipt-head">${icon('check')}${t(receipt.payments.length ? 'پرداخت ثبت شد' : 'حساب بسته شد.')}</div>
      <div class="receipt-meta">
        <div><small>${t('دستگاه')}</small><strong class="latin" dir="ltr">${labelDevice(receipt)}</strong></div>
        <div><small>${t('روش پرداخت')}</small><strong>${paymentSummary(receipt.payments.map(payment => payment.method))}</strong></div>
        <div><small>${t('بازی')}</small>${receipt.phases.length > 1 ? t('چند بخش') : playLabel(receipt)} · ${quantityLabel(receipt.minutes, 'دقیقه')}</div>
        <div><small>${t('پایان بازی')}</small>${dateText('timestamp', receipt.ended_at)}</div>
        <div><small>${t('ثبت‌کنندهٔ پرداخت')}</small>${encode(receipt.staff_name)}</div>
        <div><small>${t('نوع ثبت')}</small>${receipt.source === 'manual' ? t('دستی') : t('زمان‌سنج')}</div>
      </div>
      ${phaseHistory(receipt.phases, receipt.type, currency)}
      ${receipt.items.length ? `<div class="items-stack">${itemRows(receipt.items, currency, false)}</div>` : ''}
      ${bill(receipt.game_total, receipt.buffet_total, currency, receipt)}${paymentHistory(receipt.payments, currency)}
      <div class="modal-actions">${button(t('چاپ رسید'), 'print', 'data-print')}${button(t('بستن'), 'check', 'data-done', 'primary')}</div>
    </div>`);
  body.querySelector('[data-print]').onclick = () => print();
  body.querySelector('[data-done]').onclick = () => modal.close();
}

function paymentSummary(methods) {
  return [...new Set(methods)].map(method => t(payments[method].label)).join(' · ') || t('بدون پرداخت');
}

const settingsTabs = {
  rates: 'تعرفه‌های بازی', devices: 'دستگاه‌ها', buffet: 'اقلام بوفه',
  currency: 'واحد پول', staff: 'کارمندان', owner: 'حساب مالک', shop: 'نام مجموعه'
};

function renderSettings(workspace) {
  workspace.innerHTML = `<header class="page-heading"><div><h1>${t('تنظیمات گیم‌نت')}</h1>
    <p>${t('دستگاه‌ها، تعرفهٔ بازی، بوفه و حساب‌ها را مدیریت کنید.')}</p></div></header>
    <div class="tabs settings-tabs" aria-label="${t('بخش تنظیمات')}">${Object.entries(settingsTabs).map(([key, title]) =>
      `<button class="tab" type="button" data-settings="${key}" aria-pressed="${key === state.settingsTab}">${t(title)}</button>`).join('')}</div>
    <section id="settings-content"></section>`;
  workspace.querySelector('.settings-tabs').onclick = event => {
    const tab = event.target.closest('[data-settings]');
    if (!tab) return;
    state.settingsTab = tab.dataset.settings;
    for (const other of workspace.querySelectorAll('[data-settings]')) other.setAttribute('aria-pressed', other === tab);
    settingsContent();
  };
  settingsContent();
}

function settingsContent() {
  const content = app.querySelector('#settings-content');
  if (!content) return;
  content.onclick = null;
  const target = state.settingsTab;
  if (target === 'rates') return settingsRates(content);
  if (target === 'devices') return settingsDevices(content);
  if (target === 'buffet') return settingsBuffet(content);
  if (target === 'currency') return settingsCurrency(content);
  if (target === 'staff') return settingsStaff(content);
  if (target === 'owner') return settingsOwner(content);
  content.innerHTML = `<form class="panel">
    <div class="panel-heading"><h2>${t('نام مجموعه')}</h2></div>
    <div class="inline-form">${field(t('نام گیم‌نت'), `<input name="shop" maxlength="80" required value="${encode(state.shop)}">`)}
      <button class="button primary" type="submit">${t('ذخیرهٔ نام')}</button></div>${errorSlot}
  </form>`;
  bindForm(content.querySelector('form'), async fields => {
    const result = await api('/settings/shop', 'PUT', { shop: fields.get('shop') });
    state.shop = result.shop;
    app.querySelector('.brand-copy strong bdi').textContent = state.shop;
    app.querySelector('.brand').setAttribute('aria-label', t('داشبورد {name}', { name: state.shop }));
    updateLanguage();
    notify(t('نام گیم‌نت ذخیره شد.'));
  });
}

function settingsCurrency(content) {
  const previous = state.settings.currency;
  content.innerHTML = `<form class="panel">
    <header class="panel-heading"><div><h2>${t('واحد پول گیم‌نت')}</h2>
      <p class="hint">${t('واحد پول برای بازی‌های جدید است. تعرفه‌ها و بوفه برای هر واحد جدا ذخیره می‌شوند. بازی‌های فعال و رسیدهای قبلی واحد خود را حفظ می‌کنند.')}</p>
    </div></header>
    <div class="inline-form">${field(t('واحد پول'), currencySelect(previous))}
      <button class="button primary" type="submit">${t('ذخیرهٔ واحد پول')}</button></div>${errorSlot}
  </form>`;
  bindForm(content.querySelector('form'), async fields => {
    const result = await api('/settings/currency', 'PUT', { currency: fields.get('currency'), previous });
    state.currency = result.currency;
    state.data = null;
    if (state.report?.currency === previous) state.report.currency = result.currency;
    await reloadSettings();
    notify(t('واحد پول ذخیره شد.'));
  });
}

function settingsRates(content) {
  const { currency } = state.settings;
  const rowInputs = (type, players) => ['offline', 'online'].map(mode => {
    const price = state.settings.rates.find(row => row.type === type && row.mode === mode && row.players === players)?.price;
    const separator = language === 'fa' ? '، ' : ', ';
    const name = [types[type].label, ...(type === 'pc' ? [] : [quantityLabel(players, 'دسته')]), t(modes[mode])].join(separator);
    return `<input dir="ltr" inputmode="${moneyInputMode(currency)}" maxlength="17" placeholder="—" value="${moneyInputValue(price, currency)}"
      data-rate="${type}:${mode}:${players}" aria-label="${name}">`;
  }).join('');
  content.innerHTML = `<form class="panel">
    <header class="panel-heading"><div><h2>${t('تعرفهٔ هر ساعت')}</h2>
      <p class="hint">${t('مبلغ‌ها به {currency} هستند. خانهٔ خالی یعنی این ترکیب قابل ثبت نیست. عدد صفر یعنی رایگان.', { currency: unit(currency) })}</p></div></header>
    <div class="rate-grid">${Object.entries(types).map(([type, info]) =>
      `<section class="rate-card" ${theme(type)}>
        <h3 class="rate-title">${icon(info.icon)}<span class="latin" dir="ltr">${info.label}</span></h3>
        ${type === 'pc'
          ? `<div class="rate-row compact solo"><span>${t('آفلاین')}</span><span>${t('آنلاین')}</span></div><div class="rate-row solo">${rowInputs(type, 1)}</div>`
          : `<div class="rate-row compact"><span>${t('دسته')}</span><span>${t('آفلاین')}</span><span>${t('آنلاین')}</span></div>
            ${[1, 2, 3, 4].map(players => `<div class="rate-row"><strong>${digit(players)}</strong>${rowInputs(type, players)}</div>`).join('')}`}
      </section>`).join('')}</div>
    ${errorSlot}<div class="modal-actions"><button class="button primary" type="submit">${icon('check')}${t('ذخیرهٔ تعرفه‌ها')}</button></div>
  </form>`;
  const form = content.querySelector('form');
  bindForm(form, async () => {
    const rates = [...form.querySelectorAll('[data-rate]')].map(input => {
      const [type, mode, players] = input.dataset.rate.split(':');
      const value = input.value.trim();
      const price = value ? moneyValue(value, currency) : null;
      if (value && !Number.isSafeInteger(price)) throw new Error(t('مبلغ تعرفه معتبر نیست.'));
      return { type, mode, players: Number(players), price };
    });
    const updated = await api('/settings/rates', 'PUT', { currency, rates });
    state.settings.rates = updated.rates;
    notify(t('تعرفه‌ها ذخیره شدند.'));
  });
}

async function reloadSettings() {
  state.settings = await api('/settings');
  state.currency = state.settings.currency;
  if (route() === 'settings') settingsContent();
}

function settingsDevices(content) {
  content.innerHTML = `<div class="panel">
    <header class="panel-heading"><div><h2>${t('دستگاه‌های گیم‌نت')}</h2>
      <p class="hint">${t('هر نوع دستگاه شماره‌گذاری جداگانه دارد.')}</p></div>
      ${button(t('افزودن دستگاه'), 'plus', 'data-new-device', 'primary')}</header>
    <div class="device-roster">${Object.entries(types).map(([type, info]) => {
      const devices = state.settings.devices.filter(device => device.type === type);
      return `<section class="rate-card" ${theme(type)}>
        <h3 class="rate-title">${icon(info.icon)}${t(info.name)}</h3>
        ${devices.length ? `<div class="device-numbers">${devices.map(device => {
          const label = encode(t('حذف دستگاه {name}', { name: labelDevice(device) }));
          return `<span class="device-number"><bdi class="latin">${labelDevice(device)}</bdi>
            <button type="button" class="device-remove" aria-label="${label}" title="${label}" data-remove-device="${device.id}">${icon('trash')}</button>
          </span>`;
        }).join('')}</div>` : `<p class="hint">${t('دستگاهی ثبت نشده است.')}</p>`}
      </section>`;
    }).join('')}</div>
  </div>`;
  content.querySelector('[data-new-device]').onclick = showDeviceEditor;
  content.onclick = event => {
    const remove = event.target.closest('[data-remove-device]');
    if (remove) showDeviceRemoval(state.settings.devices.find(device => device.id === Number(remove.dataset.removeDevice)));
  };
}

function showDeviceRemoval(device) {
  const name = labelDevice(device);
  const form = dialog(`${t('حذف دستگاه')} <bdi class="latin">${name}</bdi>`, `<form class="modal-body">
    <p>${t('دستگاه از فهرست بازی و رزرو خارج می‌شود. بازی‌های قبلی، رسیدها و گزارش‌ها حفظ می‌شوند.')}</p>
    ${errorSlot}<div class="modal-actions">
      <button class="button" type="button" data-cancel autofocus>${t('انصراف')}</button>
      <button class="button danger" type="submit">${icon('trash')}${t('حذف دستگاه')}</button>
    </div></form>`);
  form.querySelector('[data-cancel]').onclick = () => modal.close();
  bindForm(form, async () => {
    await api(`/settings/devices/${device.id}`, 'DELETE');
    state.data = null;
    modal.close();
    await reloadSettings();
    app.querySelector('[data-new-device]')?.focus();
    notify(t('دستگاه {name} حذف شد.', { name }));
  });
}

function showDeviceEditor() {
  const form = dialog(t('افزودن دستگاه'), `<form class="modal-body">
    ${field(t('نوع دستگاه'), `<select name="type">${Object.entries(types).map(([type, info]) =>
      `<option value="${type}">${info.label} · ${t(info.name)}</option>`).join('')}</select>`)}
    ${field(t('شمارهٔ دستگاه'), '<input name="number" dir="ltr" inputmode="numeric" maxlength="4" required>')}
    ${errorSlot}<div class="modal-actions"><button class="button primary" type="submit">${icon('plus')}${t('افزودن دستگاه')}</button></div>
  </form>`);
  const suggestNumber = () => {
    const taken = new Set(state.settings.devices.filter(device => device.type === form.elements.type.value).map(device => device.number));
    let number = 1;
    while (taken.has(number)) number++;
    form.elements.number.value = number <= 9999 ? number : '';
  };
  form.elements.type.onchange = suggestNumber;
  suggestNumber();
  bindForm(form, async fields => {
    const device = await api('/settings/devices', 'POST', { type: fields.get('type'), number: amountValue(fields.get('number')) });
    state.data = null;
    await reloadSettings();
    modal.close();
    notify(t('دستگاه {name} اضافه شد.', { name: labelDevice(device) }));
  });
}

function settingsOwner(content) {
  content.innerHTML = `<section class="panel">
    <header class="panel-heading"><h2>${t('حساب مالک')}</h2><span class="status running">${t('مالک')}</span></header>
    <div class="form-grid">
      <div class="field"><span>${t('نام مالک')}</span><strong>${encode(state.user.name)}</strong></div>
      <div class="field"><span>${t('نام کاربری')}</span><strong><bdi dir="ltr">${encode(state.user.username)}</bdi></strong></div>
    </div>
  </section>
  <form class="panel owner-password">
    <header class="panel-heading"><h2>${t('تغییر رمز مالک')}</h2></header>
    <div class="password-fields">
      ${field(t('رمز فعلی'), '<input name="currentPassword" type="password" dir="ltr" autocomplete="current-password" maxlength="128" required>')}
      ${field(t('رمز جدید'), `<input name="password" type="password" dir="ltr" autocomplete="new-password" minlength="8" maxlength="128" placeholder="${t('حداقل ۸ نویسه')}" required>`)}
      ${field(t('تکرار رمز جدید'), '<input name="confirmPassword" type="password" dir="ltr" autocomplete="new-password" minlength="8" maxlength="128" required>')}
    </div>
    ${errorSlot}<div class="modal-actions"><button class="button primary" type="submit">${icon('check')}${t('تغییر رمز')}</button></div>
  </form>`;
  const form = content.querySelector('form');
  bindForm(form, async fields => {
    const password = fields.get('password');
    if (password !== fields.get('confirmPassword')) throw new Error(t('رمز جدید و تکرار آن یکسان نیستند.'));
    await api('/settings/password', 'PUT', { currentPassword: fields.get('currentPassword'), password });
    form.reset();
    notify(t('رمز حساب مالک تغییر کرد.'));
  });
}

function settingsBuffet(content) {
  const { currency } = state.settings;
  content.innerHTML = `<div class="panel">
    <header class="panel-heading"><div><h2>${t('اقلام بوفه')}</h2><p class="hint">${t('اقلام فعال هنگام ثبت بازی قابل انتخاب‌اند.')}</p></div>
      ${button(t('افزودن کالا'), 'plus', 'data-new-product', 'primary')}</header>
    ${state.settings.products.length ? `<div class="table-scroll"><table><thead><tr>
      <th>${t('کالا')}</th><th>${moneyLabel('قیمت واحد', currency)}</th><th>${t('وضعیت')}</th><th>${t('عملیات')}</th></tr></thead><tbody>
      ${state.settings.products.map(product => `<tr><td><strong>${encode(product.name)}</strong></td><td>${money(product.price, currency)}</td>
        <td><span class="status ${product.enabled ? 'running' : ''}">${t(product.enabled ? 'فعال' : 'غیرفعال')}</span></td>
        <td>${button(t('ویرایش'), null, `data-product="${product.id}"`, 'small')}</td></tr>`).join('')}
      </tbody></table></div>` : empty('bag', t('بوفه هنوز کالایی ندارد'), t('نام و قیمت محصولات را با گزینهٔ افزودن کالا وارد کنید.'))}
  </div>`;
  content.onclick = event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.hasAttribute('data-new-product')) productEditor();
    if (target.dataset.product) productEditor(state.settings.products.find(product => product.id === Number(target.dataset.product)));
  };
}

function productEditor(product) {
  const { currency } = state.settings;
  const form = dialog(product ? t('ویرایش کالای بوفه') : t('افزودن کالای بوفه'), `<form class="modal-body">
    ${field(t('نام کالا'), `<input name="name" maxlength="80" value="${encode(product?.name)}" placeholder="${t('مثلاً آب معدنی')}" required>`)}
    ${field(moneyLabel('قیمت واحد', currency), `<input name="price" inputmode="${moneyInputMode(currency)}" maxlength="17" dir="ltr" value="${moneyInputValue(product?.price, currency)}" required>`)}
    ${product ? field(t('وضعیت کالا'), `<select name="enabled"><option value="yes" ${product.enabled ? 'selected' : ''}>${t('فعال')}</option>
      <option value="no" ${product.enabled ? '' : 'selected'}>${t('غیرفعال')}</option></select>`) : ''}
    ${errorSlot}<div class="modal-actions"><button class="button primary" type="submit">${t('ذخیرهٔ کالا')}</button></div>
  </form>`);
  bindForm(form, async fields => {
    const value = { currency, name: fields.get('name'), price: moneyValue(fields.get('price'), currency), enabled: fields.get('enabled') === 'yes' };
    await api(product ? `/settings/products/${product.id}` : '/settings/products', product ? 'PUT' : 'POST', value);
    await reloadSettings();
    modal.close();
    notify(t('کالای بوفه ذخیره شد.'));
  });
}

function settingsStaff(content) {
  content.innerHTML = `<div class="panel">
    <header class="panel-heading"><div><h2>${t('حساب کارمندان')}</h2>
      <p class="hint">${t('کارمند می‌تواند بازی، سفارش بوفه و پرداخت را ثبت کند.')}</p></div>
      ${button(t('افزودن کارمند'), 'plus', 'data-new-staff', 'primary')}</header>
    ${state.settings.staff.length ? `<div class="table-scroll"><table><thead><tr>
      <th>${t('نام')}</th><th>${t('نام کاربری')}</th><th>${t('وضعیت')}</th><th>${t('عملیات')}</th></tr></thead><tbody>
      ${state.settings.staff.map(user => `<tr><td><strong>${encode(user.name)}</strong></td><td><bdi>${encode(user.username)}</bdi></td>
        <td><span class="status ${user.enabled ? 'running' : ''}">${t(user.enabled ? 'فعال' : 'غیرفعال')}</span></td>
        <td>${button(t('مدیریت حساب'), null, `data-staff="${user.id}"`, 'small')}</td></tr>`).join('')}
      </tbody></table></div>` : empty('settings', t('حساب کارمندی ثبت نشده است'), t('برای هر کارمند یک نام کاربری جداگانه بسازید.'))}
  </div>`;
  content.onclick = event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.hasAttribute('data-new-staff')) staffEditor();
    if (target.dataset.staff) staffEditor(state.settings.staff.find(user => user.id === Number(target.dataset.staff)));
  };
}

function staffEditor(user) {
  const form = dialog(user ? encode(t('حساب {name}', { name: user.name })) : t('افزودن کارمند'), `<form class="modal-body">
    ${user ? field(t('وضعیت حساب'), `<select name="enabled"><option value="yes" ${user.enabled ? 'selected' : ''}>${t('فعال')}</option>
      <option value="no" ${user.enabled ? '' : 'selected'}>${t('غیرفعال')}</option></select>`)
      : field(t('نام کارمند'), '<input name="name" maxlength="80" required>')
      + field(t('نام کاربری'), '<input name="username" minlength="3" maxlength="30" dir="ltr" autocomplete="off" pattern="[a-zA-Z0-9._\\-]{3,30}" required>')}
    ${field(user ? t('رمز جدید (اختیاری)') : t('رمز ورود'), `<input name="password" dir="ltr" type="password"
      minlength="8" maxlength="128" autocomplete="new-password" placeholder="${t('حداقل ۸ نویسه')}" ${user ? '' : 'required'}>`)}
    ${errorSlot}<div class="modal-actions"><button class="button primary" type="submit">${t('ذخیرهٔ حساب')}</button></div>
  </form>`);
  bindForm(form, async fields => {
    const value = Object.fromEntries(fields);
    if (user) value.enabled = value.enabled === 'yes';
    await api(user ? `/settings/staff/${user.id}` : '/settings/staff', user ? 'PUT' : 'POST', value);
    await reloadSettings();
    modal.close();
    notify(t('حساب کارمند ذخیره شد.'));
  });
}

const plainNumbers = Object.fromEntries(Object.entries(languages).map(([code, configuration]) =>
  [code, new Intl.NumberFormat(configuration.locale, { useGrouping: false })]));
const datePartNames = { year: 'سال', month: 'ماه', day: 'روز' };
const datePartOrder = { fa: ['year', 'month', 'day'], en: ['month', 'day', 'year'], ru: ['day', 'month', 'year'] };
const sequence = (length, start = 1) => Array.from({ length }, (_, index) => start + index);
const partOptions = (part, numbers, chosen) => numbers.map(number => {
  const text = part === 'month' ? monthNames[language][number - 1] : plainNumbers[language].format(number);
  return `<option value="${number}" ${number === chosen ? 'selected' : ''}>${text}</option>`;
}).join('');

function dateField(name, iso, title) {
  const parts = calendarParts(Date.parse(iso), language);
  const earliest = calendarParts(Date.UTC(2000, 0, 1), language).year;
  const latest = Math.max(parts.year, calendarParts(Date.parse(today()), language).year + 1);
  const available = {
    year: sequence(latest - earliest + 1, earliest).reverse(),
    month: sequence(12),
    day: sequence(calendarMonthDays(parts.year, parts.month, language))
  };
  return `<fieldset class="field calendar-field" data-calendar-field="${name}">
    <legend>${title}</legend><div class="calendar-controls">
      ${datePartOrder[language].map(part => `<select name="${name}-${part}" data-part="${part}" aria-label="${t(datePartNames[part])}">
        ${partOptions(part, available[part], parts[part])}</select>`).join('')}
    </div></fieldset>`;
}

function readDateParts(fields, name) {
  return Object.fromEntries(Object.keys(datePartNames).map(part => [part, Number(fields.get(`${name}-${part}`))]));
}

function readDate(fields, name) {
  const iso = calendarToIso(readDateParts(fields, name), language);
  if (!iso || iso < '2000-01-01') throw new Error(t('تاریخ باید معتبر باشد.'));
  return iso;
}

function bindDateFields(form) {
  form.addEventListener('change', event => {
    const date = event.target.closest('[data-calendar-field]');
    if (!date || event.target.dataset.part === 'day') return;
    const parts = readDateParts(new FormData(form), date.dataset.calendarField);
    const days = calendarMonthDays(parts.year, parts.month, language);
    date.querySelector('[data-part="day"]').innerHTML = partOptions('day', sequence(days), Math.min(parts.day, days));
  });
}

function timeField(name, value, title) {
  const [hours, minutes] = value.split(':').map(Number);
  const clockNumbers = new Intl.NumberFormat(languages[language].locale, { minimumIntegerDigits: 2, useGrouping: false });
  const clockOptions = (size, selected) => sequence(size, 0).map(number =>
    `<option value="${number}" ${number === selected ? 'selected' : ''}>${clockNumbers.format(number)}</option>`).join('');
  return `<fieldset class="field calendar-field"><legend>${title}</legend><div class="calendar-controls" dir="ltr">
    <select name="${name}-hour" aria-label="${t('ساعت')}">${clockOptions(24, hours)}</select><span aria-hidden="true">:</span>
    <select name="${name}-minute" aria-label="${t('دقیقه')}">${clockOptions(60, minutes)}</select>
  </div></fieldset>`;
}

function readLocalTimestamp(fields, name) {
  const hour = String(fields.get(`${name}-hour`)).padStart(2, '0');
  const minute = String(fields.get(`${name}-minute`)).padStart(2, '0');
  return tehranTimestamp(readDate(fields, name), `${hour}:${minute}`);
}

const visitTabs = { queue: 'صف انتظار', reservations: 'رزروها' };
const reservationStatus = { booked: 'رزرو شده', ready: 'آمادهٔ شروع', started: 'در حال بازی',
  finished: 'انجام‌شده', cancelled: 'لغوشده', expired: 'زمان رزرو گذشته' };
const typeOptions = (selected = '') => Object.entries(types).map(([type, info]) =>
  `<option value="${type}" ${type === selected ? 'selected' : ''}>${info.label} · ${t(info.name)}</option>`).join('');
let visitRequestVersion = 0;

function renderVisits(workspace) {
  const queue = state.visitsTab === 'queue';
  workspace.innerHTML = `<header class="page-heading"><div><h1>${t('صف و رزرو')}</h1>
    <p>${t('نوبت مشتریان و رزرو دستگاه‌ها')}</p></div></header>
    <div class="tabs settings-tabs" aria-label="${t('صف و رزرو')}">${Object.entries(visitTabs).map(([key, title]) =>
      `<button class="tab" type="button" data-visit-tab="${key}" aria-pressed="${key === state.visitsTab}">${t(title)}</button>`).join('')}</div>
    <section class="panel">
      <header class="panel-heading"><div><h2>${t(visitTabs[state.visitsTab])}</h2>
        <p class="hint">${t(queue ? 'نوبت‌ها به ترتیب ورود نمایش داده می‌شوند.' : 'ساعت رزروها به وقت تهران است.')}</p></div>
        ${button(t(queue ? 'افزودن به صف' : 'رزرو دستگاه'), 'plus', 'data-new-visit', 'primary')}</header>
      ${queue ? `<div class="visit-toolbar">${field(t('نوع دستگاه'), `<select name="queueType">
        <option value="">${t('همه')}</option>${typeOptions(state.queueType)}</select>`)}</div>`
        : `<form class="period visit-toolbar">${dateField('reservation-day', state.visitDate, t('تاریخ رزرو'))}
          <button type="submit" class="button">${t('نمایش رزروها')}</button>${errorSlot}</form>`}
      <div id="visit-list" aria-live="polite"><p class="empty" aria-busy="true">${t('در حال بارگذاری…')}</p></div>
    </section>`;
  workspace.querySelector('.settings-tabs').onclick = event => {
    const tab = event.target.closest('[data-visit-tab]');
    if (!tab || state.visitsTab === tab.dataset.visitTab) return;
    state.visitsTab = tab.dataset.visitTab;
    renderVisits(workspace);
  };
  const create = workspace.querySelector('[data-new-visit]');
  create.onclick = () => queue ? showQueueEditor() : withButton(create, showReservationEditor);
  if (queue) {
    workspace.querySelector('[name="queueType"]').onchange = event => {
      state.queueType = event.target.value;
      if (state.visits) renderVisitRows(workspace.querySelector('#visit-list'));
    };
  } else {
    const form = workspace.querySelector('form');
    bindDateFields(form);
    bindForm(form, async fields => {
      state.visitDate = readDate(fields, 'reservation-day');
      await refreshVisits(true, form);
    });
  }
  workspace.querySelector('#visit-list').onclick = onVisitAction;
  refreshVisits(true);
}

async function refreshVisits(showErrors = true, form) {
  const list = app.querySelector('#visit-list');
  if (!list) return;
  const version = ++visitRequestVersion;
  try {
    const result = await api(`/visits?date=${encodeURIComponent(state.visitDate)}`);
    if (!list.isConnected || version !== visitRequestVersion) return;
    timeOffset = result.now - Date.now();
    const { queue, reservations } = result;
    const changed = JSON.stringify([state.visits?.queue, state.visits?.reservations]) !== JSON.stringify([queue, reservations]);
    state.visits = { queue, reservations };
    if (showErrors || changed) renderVisitRows(list);
  } catch (error) {
    if (!list.isConnected || version !== visitRequestVersion) return;
    if (showErrors || error.status === 401) {
      list.innerHTML = '';
      fail(error, form);
    }
  }
}

function refreshDesk(showErrors = true) {
  return route() === 'visits' ? refreshVisits(showErrors) : refreshDashboard(showErrors);
}

function renderVisitRows(list) {
  if (state.visitsTab === 'queue') {
    const rows = state.visits.queue.map((entry, index) => ({ ...entry, position: index + 1 }))
      .filter(entry => !state.queueType || entry.device_type === state.queueType);
    list.innerHTML = rows.length ? `<div class="table-scroll"><table><thead><tr>
      <th>${t('نوبت')}</th><th>${t('نام مشتری')}</th><th>${t('شماره تماس')}</th>
      <th>${t('درخواست')}</th><th>${t('زمان ورود')}</th><th>${t('عملیات')}</th></tr></thead><tbody>
      ${rows.map(entry => `<tr><td>${digit(entry.position)}</td><td><strong>${encode(entry.name)}</strong></td>
        <td><bdi dir="ltr">${encode(entry.phone)}</bdi></td><td>${types[entry.device_type].label}</td>
        <td>${dateText('timestamp', entry.arrived_at)}</td><td><div class="row-actions">
          ${button(t('پذیرش شد'), 'check', `data-visit-action="serve" data-visit-id="${entry.id}"`, 'small primary')}
          ${button(t('لغو نوبت'), null, `data-visit-action="cancel-queue" data-visit-id="${entry.id}"`, 'small')}
        </div></td></tr>`).join('')}</tbody></table></div>` : empty('activity', t('صف انتظار خالی است.'));
    return;
  }
  const rows = state.visits.reservations;
  list.innerHTML = rows.length ? `<div class="table-scroll"><table><thead><tr>
    <th>${t('دستگاه')}</th><th>${t('نام مشتری')}</th><th>${t('شماره تماس')}</th><th>${t('بازهٔ رزرو')}</th>
    <th>${t('وضعیت')}</th><th>${t('عملیات')}</th></tr></thead><tbody>
    ${rows.map(row => {
      const start = dateText('timestamp', row.starts_at);
      const end = dateText('full', row.starts_at) === dateText('full', row.ends_at) ? dateText('time', row.ends_at) : dateText('timestamp', row.ends_at);
      const ready = row.display_status === 'ready';
      return `<tr><td><bdi dir="ltr" class="latin">${labelDevice(row)}</bdi></td><td><strong>${encode(row.name)}</strong></td>
        <td><bdi dir="ltr">${encode(row.phone)}</bdi></td><td>${t('{from} تا {to}', { from: start, to: end })}</td>
        <td><span class="status${ready ? ' booking' : row.status === 'started' ? ' running' : ''}">${t(reservationStatus[row.display_status])}</span></td>
        <td><div class="row-actions">
          ${ready && row.device_busy ? `<span class="hint">${t('دستگاه در حال بازی است.')}</span>` : ''}
          ${ready && !row.device_busy ? button(t('شروع رزرو'), 'play', `data-visit-action="start" data-visit-id="${row.id}"`, 'small primary') : ''}
          ${row.status === 'booked' && row.display_status !== 'expired'
            ? button(t('لغو رزرو'), null, `data-visit-action="cancel-reservation" data-visit-id="${row.id}"`, 'small') : ''}
        </div></td></tr>`;
    }).join('')}</tbody></table></div>` : empty('calendar', t('رزروی برای این روز ثبت نشده است.'));
}

const contactFields = () => field(t('نام مشتری'), '<input name="name" maxlength="80" autocomplete="off" required>')
  + field(t('شماره تماس'), '<input name="phone" type="tel" dir="ltr" maxlength="32" autocomplete="off" required>');

function showQueueEditor() {
  const form = dialog(t('افزودن به صف'), `<form class="modal-body">
    ${contactFields()}
    ${field(t('درخواست'), `<select name="type">${typeOptions(state.queueType)}</select>`)}
    ${errorSlot}<div class="modal-actions"><button type="submit" class="button primary">${icon('plus')}${t('ثبت نوبت')}</button></div>
  </form>`);
  bindForm(form, async fields => {
    await api('/queue', 'POST', Object.fromEntries(fields));
    if (state.queueType && state.queueType !== fields.get('type')) {
      state.queueType = '';
      const type = app.querySelector('[name="queueType"]');
      if (type) type.value = '';
    }
    modal.close();
    await refreshVisits();
    notify(t('نوبت ثبت شد.'));
  });
}

async function showReservationEditor() {
  acceptDashboard(await api('/dashboard'));
  if (!state.data.devices.length) throw new Error(t('هیچ دستگاه فعالی ثبت نشده است.'));
  const quarter = 15 * 60_000;
  const next = new Date((Math.floor(Date.parse(nowTehran()) / quarter) + 1) * quarter).toISOString();
  const nextDate = next.slice(0, 10);
  const date = state.visitDate > nextDate ? state.visitDate : nextDate;
  const time = date === nextDate ? next.slice(11, 16) : '15:00';
  const form = dialog(t('رزرو دستگاه'), `<form class="modal-body">
    <div class="form-grid">${contactFields()}
      ${field(t('دستگاه'), deviceSelect(state.data.devices))}
      ${field(t('مدت رزرو (دقیقه)'), '<input name="minutes" inputmode="numeric" dir="ltr" maxlength="4" value="60" required>')}
      <div class="date-time-fields wide">
        ${dateField('reservation', date, t('تاریخ رزرو'))}
        ${timeField('reservation', time, t('ساعت شروع رزرو'))}
      </div>
    </div>
    ${errorSlot}<div class="modal-actions"><button type="submit" class="button primary">${icon('check')}${t('ثبت رزرو')}</button></div>
  </form>`);
  bindDateFields(form);
  bindForm(form, async fields => {
    const saved = await api('/reservations', 'POST', { name: fields.get('name'), phone: fields.get('phone'),
      deviceId: Number(fields.get('deviceId')), minutes: amountValue(fields.get('minutes')), startsAt: readLocalTimestamp(fields, 'reservation') });
    state.visitDate = saved.date;
    modal.close();
    const workspace = app.querySelector('#workspace');
    if (route() === 'visits' && workspace) renderVisits(workspace);
    notify(t('رزرو ثبت شد.'));
  });
}

const visitActions = {
  serve: id => `/queue/${id}/serve`,
  'cancel-queue': id => `/queue/${id}/cancel`,
  'cancel-reservation': id => `/reservations/${id}/cancel`
};

function onVisitAction(event) {
  const target = event.target.closest('button[data-visit-action]');
  if (!target) return;
  const id = Number(target.dataset.visitId);
  const action = target.dataset.visitAction;
  withButton(target, async () => {
    if (action === 'start') {
      const data = await api('/dashboard');
      acceptDashboard(data);
      const device = data.devices.find(device => device.reservation_id === id && device.reserved_now && !device.play_id);
      if (!device) {
        await refreshVisits();
        throw new Error(t('این رزرو برای این دستگاه در حال حاضر آمادهٔ شروع نیست.'));
      }
      showStart(device);
      return;
    }
    await api(visitActions[action](id), 'POST');
    await refreshVisits();
  });
}

function renderReports(workspace, stations) {
  const { from, to, type, currency } = state.report;
  workspace.innerHTML = `<header class="page-heading">
    <div><h1>${t('گزارش عملکرد')}</h1><p>${t('گزارش به وقت تهران')} · ${t(language === 'fa' ? 'تقویم شمسی' : 'تقویم میلادی')}</p></div>
    <a class="button" id="report-download" href="/api/reports.xlsx" download>${icon('download')}${t('خروجی Excel')}</a>
  </header>
  <div class="panel">
    <div class="period-presets">
      ${[ [t('امروز'),0], [t('۷ روز اخیر'),6], [t('۳۰ روز اخیر'),29] ].map(([label, range]) =>
        button(label, null, `data-range="${range}"`, `small ${to === today() && from === today(range) ? 'primary' : ''}`)).join('')}
    </div>
    <form class="period">
      ${dateField('from', from, t('از تاریخ'))}
      ${dateField('to', to, t('تا تاریخ'))}
      ${field(t('نوع دستگاه'), `<select name="type"><option value="">${t('همه')}</option>${Object.entries(types).map(([key, info]) =>
        `<option value="${key}" ${key === type ? 'selected' : ''}>${info.label}</option>`).join('')}</select>`)}
      ${field(t('شماره دستگاه'), '<select name="device"></select>')}
      ${field(t('واحد پول'), currencySelect(currency))}
      <button type="submit" class="button primary">${icon('search')}${t('اعمال فیلتر')}</button>${errorSlot}
    </form>
  </div>
  <div id="report-content"></div>`;
  const form = workspace.querySelector('form');
  const filters = () => ({ type: form.elements.type.value, device: form.elements.device.value, currency: form.elements.currency.value });
  const setDevices = (current = '') => {
    const list = stations.filter(device => !form.elements.type.value || device.type === form.elements.type.value);
    form.elements.device.innerHTML = `<option value="">${t('همه')}</option>`
      + list.map(device => `<option value="${device.id}" ${String(device.id) === current ? 'selected' : ''}>${labelDevice(device)}${device.removed ? ` (${t('حذف‌شده')})` : ''}</option>`).join('');
  };
  setDevices(state.report.device);
  form.elements.type.onchange = () => setDevices();
  bindDateFields(form);
  workspace.querySelector('.period-presets').onclick = event => {
    const target = event.target.closest('[data-range]');
    if (!target) return;
    state.report = { ...filters(), from: today(Number(target.dataset.range)), to: today() };
    renderReports(workspace, stations);
  };
  bindForm(form, async fields => {
    const from = readDate(fields, 'from');
    const to = readDate(fields, 'to');
    const period = Date.parse(to) - Date.parse(from);
    if (period < 0 || period >= 366 * DAY_MS) {
      throw new Error(t('بازه باید بین یک روز تا ۳۶۶ روز باشد.'));
    }
    state.report = { ...filters(), from, to };
    renderReports(workspace, stations);
  });
  loadReport(workspace, form);
}

async function loadReport(workspace, form) {
  const query = new URLSearchParams(state.report);
  const target = workspace.querySelector('#report-content');
  const download = workspace.querySelector('#report-download');
  download.hidden = true;
  target.innerHTML = `<div class="empty" aria-busy="true">${t('در حال بارگذاری گزارش…')}</div>`;
  try {
    const data = await api(`/reports?${query}`);
    if (!target.isConnected) return;
    query.set('lang', language);
    download.href = `/api/reports.xlsx?${query}`;
    download.hidden = false;
    target.innerHTML = reportContent(data);
    target.onclick = event => {
      const button = event.target.closest('[data-receipt]');
      if (button) withButton(button, async () => showReceipt(await api(`/plays/${button.dataset.receipt}/receipt`)));
    };
  } catch (error) {
    if (!target.isConnected) return;
    target.innerHTML = '';
    fail(error, form);
  }
}

function reportContent({ currency, totals, devices, trend, methods, rows, payments: collected }) {
  const paymentCount = methods.reduce((sum, method) => sum + method.count, 0);
  const amountReceived = methods.reduce((sum, method) => sum + method.total, 0);
  return `<section class="metrics" aria-label="${t('خلاصه عملکرد')}">
    ${metric(t('درآمد کل'), money(totals.game + totals.buffet, currency), 'cash')}
    ${metric(t('درآمد بازی'), money(totals.game, currency), 'gamepad', '#80b9ff')}
    ${metric(t('درآمد بوفه'), money(totals.buffet, currency), 'bag', '#65e2b3')}
    ${metric(t('زمان بازی'), `${digit(totals.minutes)} <small>${t('دقیقه')}</small>`, 'clock', '#ffcc8d')}
  </section>
  <div class="report-grid">
    <section class="panel">
      <header class="panel-heading"><div><h2>${t('روند درآمد')}</h2><p class="hint">${t('بر اساس زمان پایان بازی')}</p></div>
        <div class="chart-legend"><span><i></i>${t('بازی')}</span><span><i></i>${t('بوفه')}</span></div></header>
      ${totals.game || totals.buffet ? reportChart(trend, currency) : empty('chart', t('درآمدی در این بازه ثبت نشده است.'))}
    </section>
    <section class="panel"><header class="panel-heading"><div><h2>${t('دریافت‌ها')}</h2>
      <p class="hint">${quantityLabel(paymentCount, 'پرداخت')} · ${t('بر اساس زمان پرداخت')}</p></div><strong>${money(amountReceived, currency)}</strong></header>
      ${Object.entries(payments).map(([key, info]) => {
        const method = methods.find(entry => entry.payment === key);
        return `<div class="method-row">${icon(info.icon)}<span><strong>${t(info.label)}</strong><small>${quantityLabel(method?.count || 0, 'پرداخت')}</small></span>
          <strong>${money(method?.total || 0, currency)}</strong></div>`;
      }).join('')}
    </section>
  </div>
  <section class="panel">
    <header class="panel-heading"><h2>${t('عملکرد هر دستگاه')}</h2></header>
    ${devices.length ? `<div class="table-scroll"><table>
      <thead><tr><th>${t('دستگاه')}</th><th>${t('تعداد بازی')}</th><th>${t('مدت')}</th><th>${t('درآمد بازی')}</th><th>${t('بوفه')}</th><th>${t('جمع')}</th></tr></thead>
      <tbody>${devices.map(device => `<tr><td><bdi class="latin">${labelDevice(device)}</bdi></td><td>${digit(device.count)}</td>
        <td>${quantityLabel(device.minutes, 'دقیقه')}</td><td>${money(device.game, currency)}</td><td>${money(device.buffet, currency)}</td><td>${money(device.game + device.buffet, currency)}</td></tr>`).join('')}</tbody>
      </table></div>` : empty('monitor', t('بازی تسویه‌شده‌ای برای این فیلتر وجود ندارد.'))}
  </section>
  <section class="panel">
    <header class="panel-heading"><div><h2>${t('تراکنش‌ها')}</h2>
      ${totals.count > rows.length ? `<p class="hint">${t('{count} تراکنش اخیر نمایش داده می‌شود. فهرست کامل در خروجی Excel است.', { count: digit(rows.length) })}</p>` : ''}
    </div></header>
    ${rows.length ? `<div class="table-scroll"><table>
      <thead><tr><th>${t('پایان بازی')}</th><th>${t('دستگاه')}</th><th>${t('مدت')}</th><th>${t('روش پرداخت')}</th><th>${t('جمع')}</th><th>${t('رسید')}</th></tr></thead>
      <tbody>${rows.map(row => `<tr><td>${dateText('timestamp', row.ended_at)}</td><td><bdi class="latin">${labelDevice(row)}</bdi></td>
        <td>${quantityLabel(row.minutes, 'دقیقه')}</td><td>${paymentSummary(row.payment_methods)}</td><td>${money(row.game_total + row.buffet_total, currency)}</td>
        <td>${button(t('مشاهده'), 'receipt', `data-receipt="${row.id}"`, 'small')}</td></tr>`).join('')}</tbody>
      </table></div>` : empty('receipt', t('تراکنشی در این بازه ثبت نشده است.'))}
  </section>
  <section class="panel">
    <header class="panel-heading"><div><h2>${t('ریز دریافت‌ها')}</h2>
      ${paymentCount > collected.length ? `<p class="hint">${t('فهرست کامل دریافت‌ها در خروجی Excel است.')}</p>` : ''}
    </div></header>
    ${collected.length ? `<div class="table-scroll"><table>
      <thead><tr><th>${t('زمان پرداخت به وقت تهران')}</th><th>${t('شماره بازی')}</th><th>${t('دستگاه')}</th><th>${t('نوع پرداخت')}</th>
      <th>${t('روش پرداخت')}</th><th>${moneyLabel('مبلغ', currency)}</th><th>${t('ثبت‌کنندهٔ پرداخت')}</th></tr></thead>
      <tbody>${collected.map(payment => `<tr><td>${dateText('timestamp', payment.paid_at)}</td><td>${digit(payment.play_id)}</td>
        <td><bdi class="latin">${labelDevice(payment)}</bdi></td><td>${paymentKind(payment.kind)}</td>
        <td>${t(payments[payment.method].label)}</td><td>${money(payment.amount, currency)}</td>
        <td>${encode(payment.staff_name)}</td></tr>`).join('')}</tbody>
      </table></div>` : empty('cash', t('پرداختی در این بازه ثبت نشده است.'))}
  </section>`;
}

function reportChart(trend, currency) {
  const stride = Math.ceil(trend.length / 28);
  const buckets = [];
  for (let index = 0; index < trend.length; index += stride) {
    const days = trend.slice(index, index + stride);
    const sums = days.reduce((sum, entry) => ({ game: sum.game + entry.game, buffet: sum.buffet + entry.buffet }), { game: 0, buffet: 0 });
    buckets.push({ ...sums, from: dateText('short', Date.parse(days[0].date)), to: dateText('short', Date.parse(days.at(-1).date)) });
  }
  const max = Math.max(...buckets.map(bucket => bucket.game + bucket.buffet), 1);
  return `<div class="chart" role="group" aria-label="${moneyLabel('نمودار درآمد', currency)}">
    ${buckets.map(bucket => {
      const total = bucket.game + bucket.buffet;
      const range = bucket.from === bucket.to ? bucket.from : t('{from} تا {to}', bucket);
      const legend = t('{range}، بازی {game}، بوفه {buffet}', {
        range, game: `${amountText(bucket.game, currency)} ${unit(currency)}`, buffet: `${amountText(bucket.buffet, currency)} ${unit(currency)}`
      });
      return `<div class="chart-col" role="img" aria-label="${legend}" title="${legend}">
        <span class="bars" style="--size:${total / max * 100}%;--game:${total ? bucket.game / total * 100 : 0}%;--buffet:${total ? bucket.buffet / total * 100 : 0}%"><i></i><i></i></span>
        <small aria-hidden="true">${bucket.from}</small></div>`;
    }).join('')}
  </div>`;
}

async function boot() {
  try {
    const result = await api('/me');
    state.user = result.user;
    state.shop = result.shop;
    state.currency = result.currency;
    state.setup = result.setup;
    updateLanguage();
    if (state.user) renderPage();
    else authScreen(result.setup);
  } catch (error) {
    app.innerHTML = `<main class="loading">${languagePicker()}${empty('info', t('ارتباط با برنامه برقرار نشد.'))}
      ${button(t('تلاش دوباره'), null, 'id="retry-start"')}</main>`;
    app.querySelector('#retry-start').onclick = boot;
  }
}

modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });
app.addEventListener('change', event => {
  if (!event.target.matches('[data-language]')) return;
  language = languageCode(event.target.value);
  localStorage.setItem('game-net-language', language);
  toastBox.hidden = true;
  updateLanguage();
  if (state.user) renderPage();
  else if (app.querySelector('.auth-form')) authScreen(state.setup);
  else boot();
  app.querySelector('[data-language]')?.focus({ preventScroll: true });
});
window.addEventListener('hashchange', () => { if (modal.open) modal.close(); renderPage(); });
window.setInterval(() => { if (state.user && !document.hidden) updateClocks(); }, 1000);
window.setInterval(() => { if (!modal.open && !document.hidden) refreshDesk(false); }, 8000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.user) {
    updateClocks();
    if (!modal.open) refreshDesk(false);
  }
});
updateLanguage();
app.querySelector('.loading').textContent = t('در حال بارگذاری…');
boot();
