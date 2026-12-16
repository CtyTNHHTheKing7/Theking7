/* THE KING 7 – App chấm công & quản lý công việc (giao diện chạy trên GitHub Pages) */
(function () {
  'use strict';

  const CFG = window.TK7_CONFIG || {};
  const DEMO = !CFG.API_URL || !CFG.GOOGLE_CLIENT_ID;
  const $app = document.getElementById('app');
  const $toast = document.getElementById('toast');
  const $sheetWrap = document.getElementById('sheet');
  const $sheet = $sheetWrap.querySelector('.sheet');

  const S = { token: null, me: null, route: 'cham-cong', installEvt: null, cache: {} };
  const STATUS = ['Cần làm', 'Đang làm', 'Chờ duyệt', 'Xong'];
  const REQ_TYPES = { nghi_phep: 'Nghỉ phép', tam_ung: 'Tạm ứng', vat_tu: 'Vật tư', phu_cap: 'Phụ cấp xăng/điện thoại' };
  const ROLE = { admin: 'Giám đốc', quanly: 'Chỉ huy trưởng / Quản lý', vanphong: 'Văn phòng', tho: 'Thợ / Đội thi công' };

  /* ---------------- Tiện ích ---------------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ';
  const pad = (n) => String(n).padStart(2, '0');
  const ym = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } }
  };
  const ICON = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    tasks: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
    diary: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5z"/><path d="M9 11h6M9 15h6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>',
    money: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    qr: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
    admin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/></svg>',
    logout: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
    install: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
  };

  function toast(msg, kind, ms) {
    $toast.textContent = msg;
    $toast.className = kind || '';
    $toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { $toast.hidden = true; }, ms || 3800);
  }

  function openSheet(html, onMount) {
    $sheet.innerHTML = html;
    $sheetWrap.hidden = false;
    if (onMount) onMount($sheet);
  }
  function closeSheet() { $sheetWrap.hidden = true; $sheet.innerHTML = ''; }
  $sheetWrap.addEventListener('click', (e) => { if (e.target === $sheetWrap) closeSheet(); });

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + (label || 'Đang xử lý…'); }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
  }

  /* ---------------- Gọi máy chủ ---------------- */
  async function api(action, data) {
    if (DEMO) return window.TK7_MOCK.handle(action, data || {}, S.demoRole);
    let res;
    try {
      res = await fetch(CFG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // tránh preflight CORS với Apps Script
        body: JSON.stringify({ action, data: data || {}, idToken: S.token })
      });
    } catch (e) {
      throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    }
    const out = await res.json().catch(() => ({ ok: false, error: 'Máy chủ trả về dữ liệu lỗi.' }));
    if (!out.ok) {
      if (/đăng nhập/i.test(out.error || '')) { logout(true); }
      throw new Error(out.error || 'Có lỗi xảy ra.');
    }
    return out.data;
  }

  /* ---------------- Ảnh: nén trước khi gửi ---------------- */
  function pickImages(opts) {
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      if (opts && opts.selfie) inp.setAttribute('capture', 'user');
      if (opts && opts.multiple) inp.multiple = true;
      inp.onchange = () => resolve(Array.from(inp.files || []));
      inp.click();
    });
  }
  function compress(file, max, q) {
    max = max || 1280; q = q || 0.72;
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', q));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh.')); };
      img.src = url;
    });
  }

  function getLocation() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }
  function distance(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector('script[src="' + src + '"]')) return resolve();
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = resolve; s.onerror = () => reject(new Error('Không tải được thư viện.'));
      document.head.appendChild(s);
    });
  }

  /* ---------------- Cài đặt app (PWA) ---------------- */
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; document.querySelectorAll('[data-install]').forEach((b) => { b.hidden = false; }); });
  window.addEventListener('appinstalled', () => { S.installEvt = null; toast('Đã cài THE KING 7 lên máy.', 'ok'); document.querySelectorAll('[data-install]').forEach((b) => { b.hidden = true; }); });
  async function doInstall() {
    if (S.installEvt) { S.installEvt.prompt(); await S.installEvt.userChoice.catch(() => null); S.installEvt = null; return; }
    const ios = isIOS();
    openSheet(`<h3>Cài app lên máy</h3>
      ${ios ? `<div class="card"><b>iPhone / iPad (dùng Safari)</b><ol style="margin:0;padding-left:18px;line-height:1.9">
        <li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) ở thanh dưới Safari</li>
        <li>Kéo xuống, chọn <b>Thêm vào MH chính</b></li><li>Bấm <b>Thêm</b> ở góc trên bên phải</li></ol></div>`
      : `<div class="card"><b>Android (Chrome)</b><ol style="margin:0;padding-left:18px;line-height:1.9">
        <li>Bấm dấu <b>⋮</b> góc trên bên phải Chrome</li><li>Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b></li></ol></div>
        <div class="card"><b>Máy tính (Chrome, Edge)</b><div class="muted">Bấm biểu tượng cài đặt (màn hình có mũi tên) ở cuối thanh địa chỉ, rồi chọn <b>Cài đặt</b>.</div></div>`}
      <button class="btn ghost block" data-close>Đóng</button>`, (el) => el.querySelector('[data-close]').onclick = closeSheet);
  }
  const installBtn = (cls, iconOnly) => isStandalone() ? '' : `<button class="${cls}" data-install aria-label="Cài app lên máy">${ICON.install}${iconOnly ? '' : ' Cài app'}</button>`;

  /* ---------------- Đăng nhập ---------------- */
  function parseJwt(t) {
    try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
  }
  function tokenValid(t) { const p = t && parseJwt(t); return !!(p && p.exp * 1000 > Date.now() + 60000); }

  function renderLogin(msg) {
    $app.innerHTML = `<section class="login">
      <div class="login-top">
        <img src="icons/logo-k.jpg" alt="Logo THE KING 7">
        <h1>THE KING 7</h1><div class="tag">BUILD · INTERIOR</div>
        <p>Chấm công và quản lý công việc<br>cho đội ngũ THE KING 7</p>
      </div>
      <div class="login-mid">
        ${DEMO ? `<div class="demo-box"><div><b>Chế độ dùng thử</b></div>
            <div class="login-note">Chưa kết nối Google Sheet. Dữ liệu là mẫu, không lưu thật. Chọn vai trò để xem:</div>
            <button class="btn yellow" data-demo="admin">Vào với vai trò Giám đốc</button>
            <button class="btn ghost" data-demo="tho">Vào với vai trò Thợ</button></div>`
          : `<div id="gbtn" class="gbtn"></div>
             <div class="login-note">Chỉ email đã được công ty thêm vào danh sách nhân sự mới đăng nhập được.</div>`}
        ${msg ? `<div class="note" style="background:#3a1013;color:#ffd5d8">${esc(msg)}</div>` : ''}
      </div>
      <div>${installBtn('btn yellow')}</div>
    </section>`;
    $app.querySelectorAll('[data-install]').forEach((b) => b.onclick = doInstall);
    if (DEMO) {
      $app.querySelectorAll('[data-demo]').forEach((b) => b.onclick = () => { S.demoRole = b.dataset.demo; S.token = 'demo'; boot(); });
      return;
    }
    loadScript('https://accounts.google.com/gsi/client').then(() => {
      google.accounts.id.initialize({
        client_id: CFG.GOOGLE_CLIENT_ID,
        callback: (r) => { S.token = r.credential; store.set('tk7_token', r.credential); boot(); },
        auto_select: true,
        ux_mode: 'popup'
      });
      google.accounts.id.renderButton(document.getElementById('gbtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'vi', width: 300 });
      google.accounts.id.prompt();
    }).catch(() => toast('Không tải được nút đăng nhập Google. Kiểm tra mạng.', 'err'));
  }

  function logout(expired) {
    store.del('tk7_token');
    S.token = null; S.me = null;
    try { if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); } catch (e) { /* bỏ qua */ }
    renderLogin(expired ? 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.' : '');
  }

  async function boot() {
    $app.innerHTML = '<div class="splash"><img src="icons/logo-k.jpg" alt="" width="120" height="120"><p><span class="spinner"></span> Đang tải dữ liệu…</p></div>';
    try {
      S.me = await api('me');
      if (!location.hash) location.hash = '#cham-cong';
      route();
    } catch (e) {
      store.del('tk7_token'); S.token = null;
      renderLogin(e.message);
    }
  }

  /* ---------------- Khung app ---------------- */
  const NAV = [
    ['cham-cong', 'Chấm công', 'clock'], ['cong-viec', 'Công việc', 'tasks'], ['nhat-ky', 'Nhật ký', 'diary'],
    ['de-xuat', 'Đề xuất', 'check'], ['luong', 'Lương', 'money']
  ];
  const TITLES = { 'cham-cong': null, 'cong-viec': 'Công việc', 'nhat-ky': 'Nhật ký công trường', 'de-xuat': 'Đề xuất & duyệt', luong: 'Lương của tôi', 'quan-tri': 'Quản trị' };

  function shell(content) {
    const me = S.me.user;
    const now = new Date();
    const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const title = TITLES[S.route] || ('Chào ' + me.hoTen);
    $app.innerHTML = `<header class="top">
        <img src="icons/icon-192.png" alt="THE KING 7">
        <div class="t-main">
          <span class="t-sub">${days[now.getDay()]}, ${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}${DEMO ? ' · DÙNG THỬ' : ''}</span>
          <span class="t-title">${esc(title)}</span>
          <span class="t-role">${esc(ROLE[me.vaiTro] || me.vaiTro)}${me.doi ? ' · ' + esc(me.doi) : ''}</span>
        </div>
        ${installBtn('icon-btn', true)}
        ${S.me.canManage ? `<a class="icon-btn" href="#quan-tri" aria-label="Quản trị">${ICON.admin}</a>` : ''}
        <button class="icon-btn" data-logout aria-label="Đăng xuất">${ICON.logout}</button>
      </header>
      <main class="view">${content}</main>
      <nav class="bottom" aria-label="Menu chính">${NAV.map(([r, label, ic]) => `<a href="#${r}" class="${S.route === r ? 'on' : ''}">${ICON[ic]}${label}</a>`).join('')}</nav>`;
    $app.querySelector('[data-logout]').onclick = () => { if (confirm('Đăng xuất khỏi app?')) { if (DEMO) { S.token = null; renderLogin(); } else logout(); } };
    $app.querySelectorAll('[data-install]').forEach((b) => b.onclick = doInstall);
    return $app.querySelector('main');
  }

  function loading() { return '<div class="empty"><span class="spinner"></span> Đang tải…</div>'; }

  async function route() {
    if (!S.me) return;
    const r = (location.hash.replace(/^#\/?/, '') || 'cham-cong').split('?')[0];
    S.route = VIEWS[r] ? r : 'cham-cong';
    if (S.route === 'quan-tri' && !S.me.canManage) S.route = 'cham-cong';
    closeSheet();
    const main = shell(loading());
    try { await VIEWS[S.route](main); }
    catch (e) { main.innerHTML = `<div class="card"><b>Không tải được</b><div class="muted">${esc(e.message)}</div><button class="btn dark" data-retry>Thử lại</button></div>`; main.querySelector('[data-retry]').onclick = route; }
  }
  window.addEventListener('hashchange', route);

  /* ================= CHẤM CÔNG ================= */
  async function viewCheckin(main) {
    S.me = await api('me');
    const me = S.me;
    shell('');
    main = $app.querySelector('main');
    const sites = me.sites;
    if (!sites.length) { main.innerHTML = '<div class="card"><b>Chưa có công trình</b><div class="muted">Giám đốc cần thêm công trình vào tab CongTrinh của Google Sheet.</div></div>'; return; }
    const st = { mode: store.get('tk7_mode') || 'gps', site: store.get('tk7_site') || sites[0].maCT, loc: null };
    if (!sites.some((s) => s.maCT === st.site)) st.site = sites[0].maCT;
    const next = me.today.next;
    const caName = next.ca === 'sang' ? 'sáng' : 'chiều';
    const label = next.loai === 'xong' ? `ĐÃ CHẤM ĐỦ CA ${caName.toUpperCase()}` : `CHẤM CÔNG ${next.loai === 'vao' ? 'VÀO' : 'RA'} · CA ${caName.toUpperCase()}`;
    const sh = me.shifts;

    main.innerHTML = `<div class="card">
        <label class="f">Công trình hôm nay
          <select data-site>${sites.map((s) => `<option value="${esc(s.maCT)}" ${s.maCT === st.site ? 'selected' : ''}>${esc(s.tenCT)}</option>`).join('')}</select>
        </label>
        <div class="row"><span class="muted" data-dist>Đang lấy vị trí…</span><span class="badge b-gray" data-zone>GPS</span></div>
        <div class="seg" role="tablist"><button data-mode="gps" class="${st.mode === 'gps' ? 'on' : ''}">GPS + Selfie</button><button data-mode="qr" class="${st.mode === 'qr' ? 'on' : ''}">Quét QR</button></div>
        <div data-modebox></div>
        <button class="big-btn ${next.loai === 'ra' ? 'out' : ''}" data-go ${next.loai === 'xong' ? 'disabled' : ''}>${label}</button>
        <div class="muted" style="text-align:center">T2–T7 · Ca sáng ${esc(sh.sangVao)}–${esc(sh.sangRa)} · Ca chiều ${esc(sh.chieuVao)}–${esc(sh.chieuRa)}</div>
      </div>
      <div class="grid3">
        <div class="stat"><div class="k">Công tháng</div><div class="v">${String(me.stats.ngayCong).replace('.', ',')}</div></div>
        <div class="stat"><div class="k">Trễ/sớm</div><div class="v" style="color:${me.stats.viPham >= 3 ? 'var(--red)' : 'inherit'}">${me.stats.viPham}</div></div>
        <div class="stat"><div class="k">Việc đang mở</div><div class="v">${me.stats.viecDangMo}</div></div>
      </div>
      <h2 class="sec">Hôm nay</h2>
      <div class="card">${me.today.records.length ? me.today.records.map((r) => `<div class="rec"><span>${r.loai === 'vao' ? 'Vào' : 'Ra'} ca ${r.ca === 'sang' ? 'sáng' : 'chiều'} · ${esc(r.gio)}</span><span>${r.viPham ? '<span class="badge b-red">' + (r.loai === 'vao' ? 'Trễ ' : 'Sớm ') + r.treSom + ' phút</span>' : '<span class="badge b-green">Đúng giờ</span>'}</span></div>`).join('') : '<div class="muted">Chưa chấm công hôm nay.</div>'}</div>
      <div class="note">Đi trễ hoặc về sớm quá ${sh.phutChoPhep} phút: trừ 100.000 đ/lần. 3 lần/tháng nhắc nhở, 5 lần cảnh báo, 7 lần cho nghỉ việc.</div>`;

    const $dist = main.querySelector('[data-dist]'), $zone = main.querySelector('[data-zone]'), $box = main.querySelector('[data-modebox]');
    const curSite = () => sites.find((s) => s.maCT === st.site);
    function showDist() {
      const s = curSite();
      if (!st.loc) { $dist.textContent = 'Chưa lấy được vị trí. Hãy bật định vị (GPS).'; $zone.className = 'badge b-amber'; $zone.textContent = 'Không có GPS'; return; }
      if (!s.lat || !s.lng) { $dist.textContent = 'Công trình chưa có tọa độ, hãy dùng QR.'; $zone.className = 'badge b-amber'; $zone.textContent = 'Dùng QR'; return; }
      const d = distance(st.loc, s);
      const ok = d <= s.banKinh;
      $dist.textContent = `Cách công trình ${d.toLocaleString('vi-VN')} m (sai số ~${st.loc.acc} m)`;
      $zone.className = 'badge ' + (ok ? 'b-green' : 'b-red');
      $zone.textContent = ok ? `Trong vùng ${s.banKinh} m` : 'Ngoài vùng';
    }
    function showMode() {
      main.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
      $box.innerHTML = st.mode === 'gps'
        ? `<div class="cam-hint">${ICON.camera} Bấm nút bên dưới, app sẽ mở camera trước để chụp selfie rồi gửi kèm vị trí.</div>`
        : `<div id="qr-reader"></div><div class="cam-hint" data-qrhint>${ICON.qr} Bấm nút bên dưới để mở camera, đưa mã QR dán tại công trình vào khung.</div>`;
    }
    main.querySelector('[data-site]').onchange = (e) => { st.site = e.target.value; store.set('tk7_site', st.site); showDist(); };
    main.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { st.mode = b.dataset.mode; store.set('tk7_mode', st.mode); stopQr(); showMode(); });
    showMode();
    getLocation().then((loc) => {
      st.loc = loc;
      if (loc && !store.get('tk7_site')) { // tự chọn công trình gần nhất
        const near = sites.filter((s) => s.lat && s.lng).sort((a, b) => distance(loc, a) - distance(loc, b))[0];
        if (near) { st.site = near.maCT; main.querySelector('[data-site]').value = near.maCT; }
      }
      showDist();
    });

    const $go = main.querySelector('[data-go]');
    $go.onclick = async () => {
      if (st.mode === 'gps') {
        const files = await pickImages({ selfie: true });
        if (!files.length) return;
        busy($go, true, 'Đang gửi chấm công…');
        try {
          const selfie = await compress(files[0], 720, 0.7);
          const loc = (await getLocation()) || st.loc;
          if (!loc && !DEMO) throw new Error('Không lấy được vị trí. Hãy bật định vị và cấp quyền vị trí cho trình duyệt.');
          const r = await api('checkin', { maCT: st.site, method: 'gps', lat: loc ? loc.lat : null, lng: loc ? loc.lng : null, accuracy: loc ? loc.acc : null, selfie });
          toast(r.message, r.viPham ? 'err' : 'ok', 6000);
          route();
        } catch (e) { toast(e.message, 'err', 6000); busy($go, false); }
      } else {
        startQr($go);
      }
    };

    let qr = null;
    function stopQr() { if (qr) { qr.stop().catch(() => {}).finally(() => { try { qr.clear(); } catch (e) { /* bỏ qua */ } qr = null; }); } }
    S.cleanup = stopQr;
    async function startQr(btn) {
      busy(btn, true, 'Đang mở camera…');
      try {
        await loadScript('vendor/html5-qrcode.min.js');
        const hint = main.querySelector('[data-qrhint]'); if (hint) hint.hidden = true;
        qr = new Html5Qrcode('qr-reader');
        await qr.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, async (text) => {
          stopQr();
          busy(btn, true, 'Đang gửi chấm công…');
          try {
            const loc = st.loc || (await getLocation());
            const r = await api('checkin', { maCT: st.site, method: 'qr', qr: text, lat: loc ? loc.lat : null, lng: loc ? loc.lng : null });
            toast(r.message, r.viPham ? 'err' : 'ok', 6000);
            route();
          } catch (e) { toast(e.message, 'err', 6000); busy(btn, false); showMode(); }
        }, () => {});
        busy(btn, false);
        btn.disabled = true;
        btn.textContent = 'ĐANG QUÉT MÃ QR…';
      } catch (e) {
        busy(btn, false);
        showMode();
        toast('Không mở được camera. Hãy cho phép trình duyệt dùng camera rồi thử lại.', 'err', 6000);
      }
    }
  }

  /* ================= CÔNG VIỆC ================= */
  async function viewTasks(main) {
    const data = await api('tasks.list', {});
    const st = { f: S.cache.taskFilter || 'all' };
    const badge = (s) => ({ 'Cần làm': 'b-gray', 'Đang làm': 'b-amber', 'Chờ duyệt': 'b-blue', 'Xong': 'b-green' }[s] || 'b-gray');
    function draw() {
      const list = data.tasks.filter((t) => st.f === 'all' || t.trangThai === st.f);
      main.innerHTML = `${S.me.canManage ? `<button class="btn yellow block" data-new>${ICON.plus} Giao việc mới</button>` : ''}
        ${data.progress.length ? `<div class="card">${data.progress.map((p) => `<div><div class="row small"><span>${esc(p.tenCT)}</span><b>${p.phanTram}%</b></div><div class="bar"><div style="width:${p.phanTram}%"></div></div></div>`).join('')}</div>` : ''}
        <div class="chips">${['all'].concat(STATUS).map((k) => `<button class="chip ${st.f === k ? 'on' : ''}" data-f="${esc(k)}">${k === 'all' ? 'Tất cả' : esc(k)} (${k === 'all' ? data.tasks.length : data.tasks.filter((t) => t.trangThai === k).length})</button>`).join('')}</div>
        ${list.length ? list.map((t, i) => `<button class="item" data-i="${data.tasks.indexOf(t)}">
            <div class="row" style="align-items:flex-start"><span class="title">${esc(t.tenViec)}</span><span class="badge ${badge(t.trangThai)}">${esc(t.trangThai)}</span></div>
            <div class="row muted small"><span>${esc(t.tenCT)} · ${esc(t.tenNguoiLam)}</span><span>${t.hanChot ? 'Hạn ' + esc(fmtDate(t.hanChot)) : ''}</span></div>
            <div class="bar"><div style="width:${t.trangThai === 'Xong' ? 100 : t.tienDo}%"></div></div>
          </button>`).join('') : '<div class="empty">Không có công việc.</div>'}`;
      main.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { st.f = b.dataset.f; S.cache.taskFilter = st.f; draw(); });
      main.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => taskSheet(data.tasks[Number(b.dataset.i)]));
      const nb = main.querySelector('[data-new]'); if (nb) nb.onclick = newTaskSheet;
    }
    draw();
  }

  function fmtDate(s) { const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] : s; }

  function newTaskSheet() {
    const me = S.me;
    openSheet(`<h3>Giao việc mới</h3>
      <label class="f">Tên công việc<input data-k="tenViec" placeholder="Ví dụ: Trát tường tầng 2"></label>
      <label class="f">Công trình<select data-k="maCT">${me.sites.map((s) => `<option value="${esc(s.maCT)}">${esc(s.tenCT)}</option>`).join('')}</select></label>
      <label class="f">Người làm<select data-k="nguoiLam">${me.staff.map((n) => `<option value="${esc(n.maNV)}">${esc(n.hoTen)}${n.doi ? ' · ' + esc(n.doi) : ''}</option>`).join('')}</select></label>
      <label class="f">Hạn hoàn thành<input type="date" data-k="hanChot"></label>
      <div class="fgrid"><button class="btn ghost" data-close>Hủy</button><button class="btn dark" data-save>Giao việc</button></div>`, (el) => {
      el.querySelector('[data-close]').onclick = closeSheet;
      el.querySelector('[data-save]').onclick = async (e) => {
        const d = {}; el.querySelectorAll('[data-k]').forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!d.tenViec) return toast('Cần nhập tên công việc.', 'err');
        const btn = e.currentTarget; busy(btn, true);
        try { await api('tasks.create', d); toast('Đã giao việc.', 'ok'); route(); } catch (err) { toast(err.message, 'err'); busy(btn, false); }
      };
    });
  }

  function taskSheet(t) {
    const manager = S.me.canManage;
    const choices = manager ? STATUS : STATUS.filter((s) => s !== 'Xong');
    const photos = [];
    openSheet(`<h3>${esc(t.tenViec)}</h3>
      <div class="muted">${esc(t.tenCT)} · ${esc(t.tenNguoiLam)}${t.hanChot ? ' · Hạn ' + esc(fmtDate(t.hanChot)) : ''}</div>
      <div class="chips">${choices.map((s) => `<button class="chip ${t.trangThai === s ? 'on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <label class="f">Tiến độ: <span data-pv>${t.tienDo}%</span><input type="range" min="0" max="100" step="5" value="${t.tienDo}" data-p></label>
      ${t.anh && t.anh.length ? `<div class="thumbs">${t.anh.map((a) => `<a href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.thumb)}" alt="Ảnh nghiệm thu" loading="lazy"></a>`).join('')}</div>` : ''}
      <button class="btn dashed" data-photo>${ICON.camera} Thêm ảnh nghiệm thu</button>
      <div class="muted small" data-pc></div>
      ${manager ? '' : '<div class="note">Làm xong hãy chọn "Chờ duyệt" và gửi ảnh. Quản lý sẽ xác nhận Xong.</div>'}
      <div class="fgrid"><button class="btn ghost" data-close>Đóng</button><button class="btn dark" data-save>Lưu cập nhật</button></div>`, (el) => {
      let status = t.trangThai;
      el.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { status = b.dataset.s; el.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b)); });
      const $p = el.querySelector('[data-p]'); $p.oninput = () => { el.querySelector('[data-pv]').textContent = $p.value + '%'; };
      el.querySelector('[data-photo]').onclick = async () => {
        const files = await pickImages({ multiple: true });
        for (const f of files.slice(0, 6)) photos.push(await compress(f));
        el.querySelector('[data-pc]').textContent = photos.length ? `Đã chọn ${photos.length} ảnh` : '';
      };
      el.querySelector('[data-close]').onclick = closeSheet;
      el.querySelector('[data-save]').onclick = async (e) => {
        const btn = e.currentTarget; busy(btn, true);
        try { await api('tasks.update', { maViec: t.maViec, trangThai: status, tienDo: Number($p.value), anh: photos }); toast('Đã cập nhật công việc.', 'ok'); route(); }
        catch (err) { toast(err.message, 'err'); busy(btn, false); }
      };
    });
  }

  /* ================= NHẬT KÝ ================= */
  async function viewDiary(main) {
    const me = S.me;
    const st = { site: S.cache.diarySite || '' };
    async function draw() {
      main.innerHTML = loading();
      const list = await api('diary.list', { maCT: st.site });
      main.innerHTML = `<label class="f">Công trình<select data-site><option value="">Tất cả công trình</option>${me.sites.map((s) => `<option value="${esc(s.maCT)}" ${s.maCT === st.site ? 'selected' : ''}>${esc(s.tenCT)}</option>`).join('')}</select></label>
        ${me.canManage ? `<button class="btn yellow block" data-new>${ICON.plus} Viết nhật ký hôm nay</button>` : ''}
        ${list.length ? list.map((r) => `<div class="card">
            <div class="row small"><b>${esc(fmtDate(r.ngay))} · ${esc(r.thoiTiet || '—')} · ${esc(r.nhanCong || 0)} người</b>${r.suCo ? '<span class="badge b-red">Có sự cố</span>' : ''}</div>
            <div class="muted small">${esc(r.tenCT)} · ${esc(r.nguoiViet)}</div>
            <div style="font-size:14px;line-height:1.5;white-space:pre-line">${esc(r.noiDung)}${r.suCo ? '\n⚠ ' + esc(r.suCo) : ''}</div>
            ${r.anh.length ? `<div class="thumbs">${r.anh.map((a) => `<a href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.thumb)}" alt="Ảnh công trường" loading="lazy"></a>`).join('')}</div>` : ''}
          </div>`).join('') : '<div class="empty">Chưa có nhật ký.</div>'}`;
      main.querySelector('[data-site]').onchange = (e) => { st.site = e.target.value; S.cache.diarySite = st.site; draw(); };
      const nb = main.querySelector('[data-new]'); if (nb) nb.onclick = () => diarySheet(st.site);
    }
    await draw();
  }

  function diarySheet(site) {
    const photos = [];
    openSheet(`<h3>Nhật ký hôm nay</h3>
      <label class="f">Công trình<select data-k="maCT">${S.me.sites.map((s) => `<option value="${esc(s.maCT)}" ${s.maCT === site ? 'selected' : ''}>${esc(s.tenCT)}</option>`).join('')}</select></label>
      <div class="fgrid"><label class="f">Thời tiết<select data-k="thoiTiet"><option>Nắng</option><option>Mây</option><option>Mưa nhỏ</option><option>Mưa lớn</option></select></label>
      <label class="f">Số nhân công<input type="number" min="0" inputmode="numeric" data-k="nhanCong" value="0"></label></div>
      <label class="f">Nội dung công việc, vật tư về<textarea data-k="noiDung" placeholder="Ví dụ: Trát tường tầng 2, nhận 50 bao xi măng"></textarea></label>
      <label class="f">Sự cố, phát sinh (nếu có)<input data-k="suCo"></label>
      <button class="btn dashed" data-photo>${ICON.camera} Thêm ảnh (tối đa 8)</button>
      <div class="muted small" data-pc></div>
      <div class="fgrid"><button class="btn ghost" data-close>Hủy</button><button class="btn dark" data-save>Lưu nhật ký</button></div>`, (el) => {
      el.querySelector('[data-close]').onclick = closeSheet;
      el.querySelector('[data-photo]').onclick = async () => {
        const files = await pickImages({ multiple: true });
        for (const f of files) { if (photos.length < 8) photos.push(await compress(f)); }
        el.querySelector('[data-pc]').textContent = photos.length ? `Đã chọn ${photos.length} ảnh` : '';
      };
      el.querySelector('[data-save]').onclick = async (e) => {
        const btn = e.currentTarget;
        const d = { anh: photos }; el.querySelectorAll('[data-k]').forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!d.noiDung) return toast('Cần nhập nội dung.', 'err');
        busy(btn, true, 'Đang tải ảnh lên…');
        try { await api('diary.create', d); toast('Đã lưu nhật ký.', 'ok'); route(); } catch (err) { toast(err.message, 'err'); busy(btn, false); }
      };
    });
  }

  /* ================= ĐỀ XUẤT ================= */
  async function viewRequests(main) {
    const isAdmin = S.me.isAdmin;
    const st = { tab: S.cache.reqTab || (isAdmin ? 'pending' : 'mine') };
    const badge = (s) => ({ 'Chờ duyệt': 'b-amber', 'Đã duyệt': 'b-green', 'Từ chối': 'b-gray' }[s] || 'b-gray');
    async function draw() {
      main.innerHTML = loading();
      const list = await api('requests.list', { scope: st.tab });
      main.innerHTML = `<button class="btn yellow block" data-new>${ICON.plus} Tạo đề xuất</button>
        ${isAdmin ? `<div class="seg" style="background:#fff"><button data-t="mine" class="${st.tab === 'mine' ? 'on' : ''}">Của tôi</button><button data-t="pending" class="${st.tab === 'pending' ? 'on' : ''}">Chờ duyệt</button><button data-t="all" class="${st.tab === 'all' ? 'on' : ''}">Tất cả</button></div>` : ''}
        ${list.length ? list.map((r) => `<div class="card">
            <div class="row"><span class="small" style="font-weight:700;color:var(--gold-dark)">${esc((r.tenLoai || '').toUpperCase())}</span><span class="badge ${badge(r.trangThai)}">${esc(r.trangThai)}</span></div>
            <div style="font-weight:600;line-height:1.4">${esc(r.noiDung)}</div>
            <div class="muted small">${esc(r.hoTen)} · ${esc(r.ngayTao)}${r.soTien ? ' · ' + money(r.soTien) : ''}${r.soNgay ? ' · ' + r.soNgay + ' ngày' : ''}${r.ngayApDung ? ' · áp dụng ' + esc(fmtDate(r.ngayApDung)) : ''}</div>
            ${r.ghiChu ? `<div class="muted small">Ghi chú: ${esc(r.ghiChu)}</div>` : ''}
            ${isAdmin && r.trangThai === 'Chờ duyệt' ? `<div class="fgrid"><button class="btn ghost" data-no="${esc(r.maDX)}">Từ chối</button><button class="btn dark" data-ok="${esc(r.maDX)}">Duyệt</button></div>` : ''}
          </div>`).join('') : `<div class="empty">${st.tab === 'pending' ? 'Không có đề xuất chờ duyệt.' : 'Chưa có đề xuất.'}</div>`}`;
      main.querySelector('[data-new]').onclick = requestSheet;
      main.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { st.tab = b.dataset.t; S.cache.reqTab = st.tab; draw(); });
      const decide = async (btn, maDX, q) => {
        let ghiChu = '';
        if (q === 'tuchoi') { ghiChu = prompt('Lý do từ chối (có thể để trống):') ; if (ghiChu === null) return; }
        busy(btn, true);
        try { await api('requests.decide', { maDX, quyetDinh: q, ghiChu }); toast(q === 'duyet' ? 'Đã duyệt.' : 'Đã từ chối.', 'ok'); draw(); }
        catch (e) { toast(e.message, 'err'); busy(btn, false); }
      };
      main.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => decide(b, b.dataset.ok, 'duyet'));
      main.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => decide(b, b.dataset.no, 'tuchoi'));
    }
    await draw();
  }

  async function requestSheet() {
    let myTasks = [];
    try { myTasks = (await api('tasks.list', {})).tasks; } catch (e) { /* bỏ qua */ }
    const today = new Date(); const iso = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
    openSheet(`<h3>Tạo đề xuất</h3>
      <label class="f">Loại đề xuất<select data-k="loai">${Object.keys(REQ_TYPES).map((k) => `<option value="${k}">${REQ_TYPES[k]}</option>`).join('')}</select></label>
      <label class="f">Nội dung<textarea data-k="noiDung" placeholder="Ghi rõ lý do, vật tư, số lượng…"></textarea></label>
      <div data-extra></div>
      <div class="fgrid"><button class="btn ghost" data-close>Hủy</button><button class="btn dark" data-save>Gửi đề xuất</button></div>`, (el) => {
      const $loai = el.querySelector('[data-k=loai]'), $extra = el.querySelector('[data-extra]');
      function extra() {
        const l = $loai.value;
        $extra.innerHTML = (l === 'tam_ung' || l === 'phu_cap' ? `<label class="f">Số tiền (đồng)<input type="number" min="0" step="1000" inputmode="numeric" data-k="soTien"></label>` : '')
          + (l === 'nghi_phep' ? `<div class="fgrid"><label class="f">Ngày nghỉ<input type="date" data-k="ngayApDung" value="${iso}"></label><label class="f">Số ngày<input type="number" min="0.5" step="0.5" value="1" data-k="soNgay"></label></div>` : '')
          + (l === 'phu_cap' ? `<label class="f">Công việc<select data-k="maViec">${myTasks.length ? myTasks.map((t) => `<option value="${esc(t.maViec)}">${esc(t.tenViec)} · ${esc(t.tenCT)}</option>`).join('') : '<option value="">Chưa có công việc được giao</option>'}</select></label><div class="note">Phụ cấp xăng, điện thoại không cố định: gửi theo từng việc. Giám đốc duyệt xong sẽ tự cộng vào lương tháng.</div>` : '')
          + (l === 'tam_ung' ? '<div class="note">Tạm ứng đã duyệt sẽ tự trừ vào lương tháng.</div>' : '');
      }
      $loai.onchange = extra; extra();
      el.querySelector('[data-close]').onclick = closeSheet;
      el.querySelector('[data-save]').onclick = async (e) => {
        const btn = e.currentTarget;
        const d = {}; el.querySelectorAll('[data-k]').forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!d.noiDung) return toast('Cần nhập nội dung.', 'err');
        busy(btn, true);
        try { await api('requests.create', d); toast('Đã gửi đề xuất, chờ Giám đốc duyệt.', 'ok'); S.cache.reqTab = 'mine'; route(); }
        catch (err) { toast(err.message, 'err'); busy(btn, false); }
      };
    });
  }

  /* ================= LƯƠNG ================= */
  function calendarHtml(p) {
    const first = p.lich.length ? p.lich[0].thu : 1;
    const lead = (first + 6) % 7; // lịch bắt đầu từ Thứ Hai
    const cells = Array.from({ length: lead }, () => '<div class="blank"></div>')
      .concat(p.lich.map((d) => `<div class="${d.trangThai}" title="Ngày ${d.ngay}">${d.ngay}</div>`));
    return `<div class="cal-head"><div>T2</div><div>T3</div><div>T4</div><div>T5</div><div>T6</div><div>T7</div><div>CN</div></div>
      <div class="cal">${cells.join('')}</div>
      <div class="legend"><span><i style="background:var(--charcoal)"></i>Đủ công</span><span><i style="background:var(--yellow)"></i>Nửa công</span><span><i style="background:#F2C4C7"></i>Nghỉ</span><span><i style="background:var(--bg);border:1px solid var(--line)"></i>Chủ nhật / chưa tới</span></div>`;
  }

  async function viewPayroll(main) {
    const now = new Date();
    const months = [0, 1, 2].map((k) => ym(new Date(now.getFullYear(), now.getMonth() - k, 1)));
    const st = { thang: S.cache.payMonth || months[0] };
    async function draw() {
      main.innerHTML = loading();
      const p = await api('payroll.mine', { thang: st.thang });
      const isMonthly = p.kieuLuong === 'thang';
      const warn = p.mucCanhBao ? `<div class="note" style="background:${p.mucCanhBao === 'Cho nghỉ việc' ? 'var(--red-bg);color:var(--red)' : 'var(--amber-bg);color:var(--amber)'}"><b>${esc(p.mucCanhBao)}</b>: ${p.soLanViPham} lần đi trễ/về sớm trong tháng.</div>` : '';
      main.innerHTML = `<div class="chips">${months.map((m) => `<button class="chip ${m === st.thang ? 'on' : ''}" data-m="${m}">Tháng ${m.slice(5)}/${m.slice(0, 4)}</button>`).join('')}</div>
        ${warn}
        <div class="card">${calendarHtml(p)}</div>
        <div class="card">
          <div class="money"><span>Ngày công</span><b>${String(p.ngayCong).replace('.', ',')}${isMonthly ? ' / ' + p.ngayChuan : ''}</b></div>
          ${p.kieuLuong === 'ngay' ? `<div class="money"><span>${String(p.ngayCong).replace('.', ',')} công × ${money(p.donGia)}</span><b>${money(p.luongChinh)}</b></div>` : ''}
          ${isMonthly ? `<div class="money"><span>Lương tháng${p.nghiQuaPhep ? ` – nghỉ quá phép ${String(p.nghiQuaPhep).replace('.', ',')} ngày` : ''}</span><b>${money(p.luongChinh)}</b></div>` : ''}
          ${p.kieuLuong === 'codinh' ? `<div class="money"><span>Lương cố định</span><b>${money(p.luongChinh)}</b></div>` : ''}
          <div class="money"><span>Tăng ca ${String(p.gioTangCa).replace('.', ',')} giờ × 1,5</span><b>${money(p.tienTangCa)}</b></div>
          <div class="money"><span>Phụ cấp xăng, điện thoại</span><b>${money(p.phuCap)}</b></div>
          <div class="money"><span>Trễ/sớm ${p.soLanViPham} lần × 100.000</span><b>– ${money(p.tienPhat)}</b></div>
          <div class="money"><span>Tạm ứng đã duyệt</span><b>– ${money(p.tamUng)}</b></div>
          <div class="money total"><span>Thực nhận ${st.thang === months[0] ? '(tạm tính)' : ''}</span><b>${money(p.thucNhan)}</b></div>
        </div>
        <div class="note">Chốt công ngày ${esc(p.ngayChot || 5)}, trả lương ngày ${esc(p.ngayTra || 10)} tháng sau. ${isMonthly ? 'Văn phòng được nghỉ phép 1 ngày/tháng, không cộng dồn.' : '1 ca đủ vào và ra = 0,5 công.'}</div>`;
      main.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { st.thang = b.dataset.m; S.cache.payMonth = st.thang; draw(); });
    }
    await draw();
  }

  /* ================= QUẢN TRỊ ================= */
  async function viewAdmin(main) {
    const isAdmin = S.me.isAdmin;
    const tabs = [['today', 'Hôm nay']].concat(isAdmin ? [['payroll', 'Bảng lương'], ['qr', 'Mã QR']] : []);
    const st = { tab: S.cache.adminTab && tabs.some((t) => t[0] === S.cache.adminTab) ? S.cache.adminTab : 'today' };
    async function draw() {
      const head = `<div class="seg no-print" style="background:#fff">${tabs.map(([k, l]) => `<button data-t="${k}" class="${st.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      main.innerHTML = head + loading();
      const bindTabs = () => main.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { st.tab = b.dataset.t; S.cache.adminTab = st.tab; draw(); });
      if (st.tab === 'today') {
        const rows = await api('admin.today', {});
        const done = rows.filter((r) => r.records.length).length;
        main.innerHTML = head + `<div class="card"><div class="row"><b>Đã chấm công hôm nay</b><span class="badge b-green">${done}/${rows.length} người</span></div></div>`
          + rows.map((r) => `<div class="card"><div class="row"><b>${esc(r.hoTen)}</b><span class="muted small">${esc(r.doi || '')}</span></div>
            ${r.records.length ? r.records.map((x) => `<div class="rec small"><span>${x.loai === 'vao' ? 'Vào' : 'Ra'} ${x.ca === 'sang' ? 'sáng' : 'chiều'} ${esc(x.gio)} · ${esc(x.tenCT)} · ${esc(x.cachCham)}${x.khoangCach !== '' && x.khoangCach != null ? ' · ' + x.khoangCach + ' m' : ''}</span><span>${x.viPham ? '<span class="badge b-red">Vi phạm</span>' : ''}${x.anh ? ` <a href="${esc(x.anh)}" target="_blank" rel="noopener">Ảnh</a>` : ''}</span></div>`).join('') : '<div class="muted small">Chưa chấm công</div>'}</div>`).join('');
      } else if (st.tab === 'payroll') {
        const now = new Date();
        const months = [0, 1, 2].map((k) => ym(new Date(now.getFullYear(), now.getMonth() - k, 1)));
        st.thang = st.thang || months[1];
        const data = await api('admin.payroll', { thang: st.thang });
        const total = data.rows.reduce((a, r) => a + r.thucNhan, 0);
        const warned = data.rows.filter((r) => r.mucCanhBao);
        main.innerHTML = head + `<div class="chips">${months.map((m) => `<button class="chip ${m === st.thang ? 'on' : ''}" data-m="${m}">Tháng ${m.slice(5)}/${m.slice(0, 4)}</button>`).join('')}</div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nhân sự</th><th>Kiểu</th><th class="num">Công</th><th class="num">Lương chính</th><th class="num">Tăng ca</th><th class="num">Phụ cấp</th><th class="num">Phạt</th><th class="num">Tạm ứng</th><th class="num">Thực nhận</th><th>Mức</th></tr></thead>
          <tbody>${data.rows.map((r) => `<tr><td>${esc(r.hoTen)}</td><td>${r.kieuLuong === 'ngay' ? 'Ngày' : r.kieuLuong === 'thang' ? 'Tháng' : 'Cố định'}</td><td class="num">${String(r.ngayCong).replace('.', ',')}</td><td class="num">${money(r.luongChinh)}</td><td class="num">${money(r.tienTangCa)}</td><td class="num">${money(r.phuCap)}</td><td class="num">${r.tienPhat ? '– ' + money(r.tienPhat) : '0 đ'}</td><td class="num">${r.tamUng ? '– ' + money(r.tamUng) : '0 đ'}</td><td class="num"><b>${money(r.thucNhan)}</b></td><td>${r.mucCanhBao ? `<span class="badge ${r.mucCanhBao === 'Cho nghỉ việc' ? 'b-red' : 'b-amber'}">${esc(r.mucCanhBao)}</span>` : ''}</td></tr>`).join('')}</tbody>
          </table></div>
          <div class="card"><div class="money total"><span>Tổng thực nhận</span><b>${money(total)}</b></div>
            <button class="btn dark" data-close-pay>Chốt bảng lương tháng ${st.thang.slice(5)}/${st.thang.slice(0, 4)}</button>
            <div class="muted small">Chốt sẽ ghi bảng lương vào tab BangLuong của Google Sheet (ghi đè bản chốt cũ của tháng này). App không tự chuyển tiền.</div></div>
          ${warned.length ? `<h2 class="sec">Thông báo nháp – Giám đốc duyệt rồi tự gửi</h2>` + warned.map((r, i) => `<div class="card"><div class="row"><b>${esc(r.hoTen)}</b><span class="badge ${r.mucCanhBao === 'Cho nghỉ việc' ? 'b-red' : 'b-amber'}">${esc(r.mucCanhBao)} · ${r.soLanViPham} lần</span></div><pre class="draft">${esc(r.thongBaoNhap)}</pre><button class="btn ghost" data-copy="${i}">Sao chép nội dung</button></div>`).join('') : ''}`;
        main.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { st.thang = b.dataset.m; draw(); });
        main.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
          try { await navigator.clipboard.writeText(warned[Number(b.dataset.copy)].thongBaoNhap); toast('Đã sao chép. Anh/chị tự dán và gửi qua Zalo.', 'ok'); }
          catch (e) { toast('Không sao chép được, hãy chọn chữ và sao chép tay.', 'err'); }
        });
        main.querySelector('[data-close-pay]').onclick = async (e) => {
          if (!confirm(`Chốt bảng lương tháng ${st.thang.slice(5)}/${st.thang.slice(0, 4)} cho ${data.rows.length} người, tổng ${money(total)}?`)) return;
          const btn = e.currentTarget; busy(btn, true);
          try { await api('admin.closePayroll', { thang: st.thang }); toast('Đã chốt bảng lương vào Google Sheet.', 'ok'); busy(btn, false); }
          catch (err) { toast(err.message, 'err'); busy(btn, false); }
        };
      } else {
        const sites = await api('admin.sites', {});
        main.innerHTML = head + `<div class="row no-print"><span class="muted">In và dán mã QR tại từng công trình.</span><button class="btn dark" onclick="window.print()">In mã QR</button></div>
          <div class="qr-grid">${sites.map((s, i) => `<div class="qr-card"><div class="qr" data-qr="${i}"></div><b>${esc(s.tenCT)}</b><span class="muted small">${esc(s.maCT)} · ${s.coToaDo ? 'Có tọa độ GPS' : 'Chưa có tọa độ'}</span><span class="small">Quét để chấm công · THE KING 7</span></div>`).join('')}</div>`;
        try {
          await loadScript('vendor/qrcode-generator.js');
          main.querySelectorAll('[data-qr]').forEach((el) => {
            const s = sites[Number(el.dataset.qr)];
            if (!s.maQR) { el.innerHTML = '<div class="muted small">Chưa có MaQR trong Sheet</div>'; return; }
            const q = qrcode(0, 'M'); q.addData(s.maQR); q.make();
            el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
          });
        } catch (e) { toast(e.message, 'err'); }
      }
      bindTabs();
    }
    await draw();
  }

  const VIEWS = { 'cham-cong': viewCheckin, 'cong-viec': viewTasks, 'nhat-ky': viewDiary, 'de-xuat': viewRequests, luong: viewPayroll, 'quan-tri': viewAdmin };
  window.addEventListener('hashchange', () => { if (S.cleanup) { S.cleanup(); S.cleanup = null; } });

  /* ---------------- Khởi động ---------------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* bản xem trước không hỗ trợ: bỏ qua */ });
  }
  const saved = store.get('tk7_token');
  if (!DEMO && tokenValid(saved)) { S.token = saved; boot(); }
  else renderLogin();
})();
