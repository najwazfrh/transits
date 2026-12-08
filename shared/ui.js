// =====================================================================
//  Alat bantu tampilan yang dipakai ketiga web
// =====================================================================

// Mengamankan teks dari pengguna sebelum dimasukkan ke HTML
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export const $ = (sel, root = document) => root.querySelector(sel)
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]

// ---------- Ikon (garis, 24x24) ----------
const svg = (d) =>
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`

export const icons = {
  motor: svg('<circle cx="5.5" cy="16.5" r="2.8"/><circle cx="18.5" cy="16.5" r="2.8"/><path d="M8.3 16.5h6.2l2.4-6h2.6"/><path d="M14.5 5.5h2.2l1.9 5"/><path d="M3.5 11.5h6.3l2.4 5"/><path d="M6 8.5h3.5"/>'),
  bus: svg('<rect x="4.5" y="3.5" width="15" height="14" rx="3"/><path d="M4.5 10.5h15M8 20.5v-3M16 20.5v-3M8.5 14h.01M15.5 14h.01M9 6.5h6"/>'),
  home: svg('<path d="M3.5 10.5 12 4l8.5 6.5V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.8 4.1-5.8 7.5-5.8s6.3 2 7.5 5.8"/>'),
  pin: svg('<path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  locate: svg('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  right: svg('<path d="m9 5 7 7-7 7"/>'),
  left: svg('<path d="m15 5-7 7 7 7"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  phone: svg('<path d="M5 4h3.5l1.8 4.5-2.3 1.5a11 11 0 0 0 6 6l1.5-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
  history: svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>'),
  logout: svg('<path d="M15 4.5h3a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3M10 16.5 14.5 12 10 7.5M14.5 12H4"/>'),
  nav: svg('<path d="M12 3 20 20l-8-4-8 4z"/>'),
  wallet: svg('<rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M16.5 12.5h.01M3.5 9.5h17M6 6l9-2.5 1 2.5"/>'),
  edit: svg('<path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16z"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5h4"/>'),
  mail: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>'),
  lock: svg('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  alert: svg('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17h.01"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  route: svg('<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>'),
  shield: svg('<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>')
}

// ---------- Logo transITS (ikon motor) ----------
export function logo(sub = '', big = false) {
  return `<div class="brand ${big ? 'brand-lg' : ''}">
    <span class="brand-mark">${icons.motor}</span>
    <span><span class="brand-text">trans<b>ITS</b></span>${sub ? `<span class="brand-sub">${esc(sub)}</span>` : ''}</span>
  </div>`
}

// ---------- Format ----------
export const rupiah = (n) => 'Rp' + Math.round(n || 0).toLocaleString('id-ID')
export const jarak = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`)
export const jam = (t) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
export const tanggal = (t) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
export const kode = (id) => '#' + String(id).slice(0, 6).toUpperCase()
export const inisial = (nama) => (nama || '?').trim().split(/\s+/).slice(0, 2).map((s) => s[0]).join('').toUpperCase()
export function lalu(t) {
  const s = (Date.now() - new Date(t)) / 1000
  if (s < 60) return 'baru saja'
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`
  return tanggal(t)
}

// Mengubah pesan error teknis jadi bahasa yang mudah dipahami
export function pesanError(e) {
  const m = String(e?.message || e || '')
  if (/failed to fetch|network|load failed/i.test(m)) return 'Koneksi bermasalah. Periksa internetmu lalu coba lagi.'
  if (/invalid login credentials/i.test(m)) return 'Email atau kata sandi salah.'
  if (/email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Buka email dari Supabase lalu klik tautannya.'
  if (/already registered|already been registered/i.test(m)) return 'Email ini sudah terdaftar. Silakan masuk.'
  if (/rate limit|too many/i.test(m)) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
  if (/password should be at least/i.test(m)) return 'Kata sandi minimal 8 karakter.'
  return m || 'Terjadi kesalahan. Coba lagi.'
}

// ---------- Toast (notifikasi kecil di atas) ----------
export function toast(msg, type = 'info', ms = 3200) {
  let box = $('#toasts')
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.append(box) }
  const t = document.createElement('div')
  t.className = `toast toast-${type}`
  t.setAttribute('role', 'status')
  t.innerHTML = `<span class="toast-dot"></span><span>${esc(msg)}</span>`
  box.append(t)
  setTimeout(() => { t.classList.add('out'); t.addEventListener('animationend', () => t.remove(), { once: true }) }, ms)
}

// ---------- Lembar bawah (sheet) & dialog konfirmasi ----------
export function openSheet(html, { onClose } = {}) {
  const wrap = document.createElement('div')
  wrap.className = 'sheet-wrap'
  wrap.innerHTML = `<div class="sheet-backdrop"></div><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${html}</div>`
  document.body.append(wrap)
  document.body.classList.add('no-scroll')
  const onKey = (e) => { if (e.key === 'Escape') close() }
  function close() {
    if (wrap.classList.contains('closing')) return
    wrap.classList.add('closing')
    removeEventListener('keydown', onKey)
    setTimeout(() => { wrap.remove(); if (!$('.sheet-wrap')) document.body.classList.remove('no-scroll'); onClose?.() }, 240)
  }
  wrap.querySelector('.sheet-backdrop').onclick = close
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close() })
  addEventListener('keydown', onKey)
  return { el: wrap.querySelector('.sheet'), close }
}

export function konfirmasi({ judul, teks, ya = 'Ya, lanjutkan', batal = 'Kembali', bahaya = false, isi = '' }) {
  return new Promise((resolve) => {
    let jawab = false
    const s = openSheet(
      `<h2 class="sheet-title">${esc(judul)}</h2>
       ${teks ? `<p class="muted">${esc(teks)}</p>` : ''}
       ${isi}
       <div class="stack mt-5">
         <button class="btn ${bahaya ? 'btn-danger' : 'btn-primary'} btn-lg" data-ok>${esc(ya)}</button>
         <button class="btn btn-ghost" data-close>${esc(batal)}</button>
       </div>`,
      { onClose: () => resolve(jawab) }
    )
    s.el.querySelector('[data-ok]').onclick = () => { jawab = true; s.close() }
  })
}

// ---------- Tombol loading ----------
export function sibuk(btn, aktif, label = 'Memproses...') {
  if (!btn) return
  if (aktif) {
    btn.dataset.html = btn.innerHTML
    btn.disabled = true
    btn.classList.add('is-busy')
    btn.innerHTML = `<span class="spinner"></span><span>${esc(label)}</span>`
  } else {
    btn.disabled = false
    btn.classList.remove('is-busy')
    if (btn.dataset.html) btn.innerHTML = btn.dataset.html
  }
}

// Efek gelombang saat tombol ditekan
export function aktifkanRipple() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn, .chip, .list-item')
    if (!b || b.disabled) return
    const r = b.getBoundingClientRect()
    const d = Math.max(r.width, r.height) * 2
    const s = document.createElement('span')
    s.className = 'ripple-fx'
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative'
    b.style.overflow = 'hidden'
    b.append(s)
    s.addEventListener('animationend', () => s.remove())
  })
}

export const getar = (pola = 200) => { try { navigator.vibrate?.(pola) } catch {} }

// ---------- Tampilan kosong & skeleton ----------
export const kosong = (ikon, judul, teks, aksi = '') =>
  `<div class="empty pop"><div class="ic-wrap">${icons[ikon] || ''}</div><h3>${esc(judul)}</h3><p>${esc(teks)}</p>${aksi ? `<div class="mt-4">${aksi}</div>` : ''}</div>`
export const skeleton = (n = 3, h = 64) =>
  Array.from({ length: n }, () => `<div class="skel" style="height:${h}px;margin-bottom:10px"></div>`).join('')

// Kartu rute A -> B
export const kartuRute = (o) => `
  <div class="trip">
    <div class="trip-pt"><span class="pin-a">A</span><small>JEMPUT</small><b>${esc(o.pickup_name)}</b>${o.pickup_detail ? `<p>${esc(o.pickup_detail)}</p>` : ''}</div>
    <div class="trip-pt"><span class="pin-b">B</span><small>TUJUAN</small><b>${esc(o.dest_name)}</b>${o.dest_detail ? `<p>${esc(o.dest_detail)}</p>` : ''}</div>
  </div>`

// ---------- Router: pindah halaman lewat #alamat ----------
export function buatRouter({ view, routes, awal, penjaga, setelah }) {
  let bersihkan = null
  let token = 0
  async function jalan() {
    const [nama, ...params] = (location.hash.slice(1) || awal).split('/')
    let rute = routes[nama] ? nama : awal
    if (penjaga) {
      const alih = await penjaga(rute)
      if (alih && alih !== rute) { location.replace('#' + alih); return }
    }
    const saya = ++token
    if (bersihkan) { try { bersihkan() } catch (e) { console.error(e) } bersihkan = null }
    const page = document.createElement('div')
    page.className = 'page'
    view.replaceChildren(page)
    window.scrollTo({ top: 0 })
    setelah?.(rute)
    try {
      const hasil = await routes[rute]({ el: page, params, masihAktif: () => saya === token })
      if (saya !== token) { if (typeof hasil === 'function') hasil(); return }
      bersihkan = typeof hasil === 'function' ? hasil : null
    } catch (e) {
      console.error(e)
      page.innerHTML = kosong('alert', 'Terjadi kesalahan', pesanError(e), `<button class="btn btn-primary" onclick="location.reload()">Muat ulang</button>`)
    }
  }
  addEventListener('hashchange', jalan)
  return { jalan, ke: (r) => (location.hash === '#' + r ? jalan() : (location.hash = r)) }
}

// ---------- Navigasi bawah dengan indikator yang bergeser ----------
export function navBawah(el, items) {
  el.style.setProperty('--n', items.length)
  el.innerHTML =
    `<span class="nav-ind"></span>` +
    items.map((it) => `<a class="nav-item" href="#${it.href}" data-key="${it.href}">${icons[it.icon]}<span>${esc(it.label)}</span></a>`).join('')
  return {
    set(rute) {
      const idx = items.findIndex((it) => it.cocok.includes(rute))
      el.hidden = idx < 0
      el.closest('.shell')?.classList.toggle('no-nav', idx < 0)
      if (idx < 0) return
      el.style.setProperty('--idx', idx)
      $$('.nav-item', el).forEach((a, i) => { a.classList.toggle('active', i === idx); a.toggleAttribute('aria-current', i === idx) })
    },
    badge(href, n) {
      const a = $(`[data-key="${href}"]`, el)
      if (!a) return
      a.querySelector('.nav-badge')?.remove()
      if (n > 0) a.insertAdjacentHTML('beforeend', `<span class="nav-badge">${n > 9 ? '9+' : n}</span>`)
    }
  }
}

// Kerangka aplikasi: header + area halaman + navigasi bawah
export function pasangKerangka(sub) {
  const app = $('#app')
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">${logo(sub)}<div id="topRight"></div></header>
      <main id="view"></main>
      <nav class="bottom-nav" id="nav"></nav>
    </div>`
  const top = $('.topbar')
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 4), { passive: true })
  aktifkanRipple()
  return { view: $('#view'), nav: $('#nav'), topRight: $('#topRight') }
}
