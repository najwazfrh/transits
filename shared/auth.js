// =====================================================================
//  Login, daftar, lupa & atur ulang kata sandi — dipakai ketiga web.
//  Tiap web hanya menerima akun dengan peran (role) miliknya sendiri.
// =====================================================================
import { sb } from './supabase.js'
import { esc, icons, logo, toast, sibuk, pesanError, $ } from './ui.js'
import { urlPeran } from './tautan.js'

export const NAMA_PERAN = {
  penumpang: 'Penumpang',
  driver_ride: 'Pengemudi ITS Ride',
  driver_shuttle: 'Pengemudi BuggyCar'
}

const emailValid = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

// 0 = terlalu pendek, 1 = lemah, 2 = sedang, 3 = kuat
export function kekuatan(pw) {
  if (pw.length < 8) return 0
  const n = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length
  return n >= 4 ? 3 : n === 3 ? 2 : 1
}

export function buatAuth({ peran, judulApp }) {
  const state = { session: null, profil: null }
  const pendengar = new Set()
  const pengemudi = peran !== 'penumpang'

  async function muatProfil() {
    if (!state.session) { state.profil = null; return }
    const { data } = await sb.from('profiles').select('*').eq('id', state.session.user.id).maybeSingle()
    state.profil = data
  }

  async function mulai() {
    const { data } = await sb.auth.getSession()
    state.session = data.session
    await muatProfil()
    sb.auth.onAuthStateChange((ev, session) => {
      state.session = session
      // Jangan panggil database langsung di sini (aturan Supabase) — pakai setTimeout
      setTimeout(async () => {
        if (ev === 'SIGNED_OUT') state.profil = null
        else if (ev === 'SIGNED_IN' || ev === 'USER_UPDATED') await muatProfil()
        if (ev === 'PASSWORD_RECOVERY') location.hash = 'reset'
        pendengar.forEach((f) => f(ev))
      }, 0)
    })
  }

  // Status akun: 'tamu' | 'salah-peran' | 'menunggu' | 'ok'
  function status() {
    if (!state.session) return 'tamu'
    if (!state.profil) return 'menunggu'
    if (state.profil.role !== peran) return 'salah-peran'
    if (pengemudi && !state.profil.approved) return 'menunggu'
    return 'ok'
  }

  const keluar = async () => { await sb.auth.signOut(); state.session = null; state.profil = null }

  // ---------- Halaman ----------
  const kepala = (judul, sub) => `
    <div class="auth-top">${logo(judulApp, true)}<h1>${esc(judul)}</h1><p>${esc(sub)}</p></div>`

  // Pilihan "Masuk sebagai / Daftar sebagai" — tiap peran punya web sendiri
  const OPSI_PERAN = [
    { k: 'penumpang', ikon: 'user', label: 'Penumpang', sub: 'Pesan perjalanan' },
    { k: 'driver_ride', ikon: 'motor', label: 'ITS Ride', sub: 'Pengemudi motor' },
    { k: 'driver_shuttle', ikon: 'bus', label: 'BuggyCar', sub: 'Pengemudi shuttle' }
  ]
  const pilihPeran = (judul) => `
    <div class="peran-pilih">
      <p class="peran-judul">${esc(judul)}</p>
      <div class="peran-grid" data-i="${OPSI_PERAN.findIndex((o) => o.k === peran)}">
        <span class="peran-ind"></span>
        ${OPSI_PERAN.map((o) => `
          <a class="peran-opsi ${o.k === peran ? 'on' : ''}" data-peran="${o.k}" href="${o.k === peran ? '#' : esc(urlPeran(o.k))}"
             ${o.k === peran ? 'aria-current="true"' : ''}>
            <span class="peran-ikon">${icons[o.ikon]}</span><b>${esc(o.label)}</b><small>${esc(o.sub)}</small>
          </a>`).join('')}
      </div>
    </div>`
  function pasangPilihPeran(el, hash) {
    el.querySelectorAll('.peran-opsi').forEach((a, i) => a.addEventListener('click', (e) => {
      e.preventDefault()
      if (a.dataset.peran === peran) return
      const grid = a.parentElement
      grid.dataset.i = i
      grid.querySelectorAll('.peran-opsi').forEach((x) => x.classList.toggle('on', x === a))
      el.querySelector('.auth')?.classList.add('pindah')
      setTimeout(() => { location.href = urlPeran(a.dataset.peran, hash) }, 260)
    }))
  }

  function masuk({ el }) {
    el.innerHTML = `
      <div class="auth">
        ${kepala('Selamat datang kembali', pengemudi ? `Masuk sebagai ${NAMA_PERAN[peran]}.` : 'Masuk untuk memesan perjalanan kampusmu.')}
        ${pilihPeran('Masuk sebagai')}
        <form class="card" id="f" novalidate>
          <label class="field"><span>Email</span>
            <input class="input" id="email" type="email" autocomplete="username" placeholder="nama@its.ac.id" required></label>
          <label class="field"><span>Kata sandi</span>
            <div class="input-wrap"><input class="input" id="pw" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi" required>
            <button type="button" class="eye" data-eye>LIHAT</button></div></label>
          <p class="msg bad" id="err" hidden></p>
          <div class="row-between mt-2" style="margin-bottom:16px"><span></span><a href="#lupa" class="small strong">Lupa kata sandi?</a></div>
          <button class="btn btn-primary btn-lg" id="kirim">Masuk</button>
        </form>
        <p class="auth-alt">Belum punya akun? <a href="#daftar" class="strong">Buat akun</a></p>
      </div>`
    pasangMata(el)
    pasangPilihPeran(el, 'masuk')
    $('#f', el).onsubmit = async (e) => {
      e.preventDefault()
      const email = $('#email', el).value.trim(), pw = $('#pw', el).value
      const err = $('#err', el)
      $('#email', el).classList.toggle('bad', !emailValid(email))
      $('#pw', el).classList.toggle('bad', !pw)
      if (!emailValid(email) || !pw) { tampilErr(err, !email || !pw ? 'Email dan kata sandi wajib diisi.' : 'Masukkan alamat email yang valid.'); return }
      await coba(email, pw, $('#kirim', el), err)
    }
    async function coba(email, pw, btn, err) {
      sibuk(btn, true, 'Sedang masuk...')
      const { error } = await sb.auth.signInWithPassword({ email, password: pw })
      if (error) {
        sibuk(btn, false)
        tampilErr(err, pesanError(error))
        $('#pw', el).classList.add('bad')
        return
      }
      state.session = (await sb.auth.getSession()).data.session
      await muatProfil()
      sessionStorage.setItem('transits-toast', 'Berhasil masuk. Selamat datang!')
      location.replace(location.pathname)
    }
  }

  function daftar({ el }) {
    el.innerHTML = `
      <div class="auth">
        ${kepala('Buat akun', pengemudi ? `Daftar sebagai ${NAMA_PERAN[peran]}. Akun akan aktif setelah disetujui admin.` : 'Daftar untuk mulai perjalanan kampusmu bersama transITS.')}
        ${pilihPeran('Daftar sebagai')}
        <form class="card" id="f" novalidate>
          <label class="field"><span>Nama lengkap</span><input class="input" id="nama" autocomplete="name" placeholder="Nama lengkap" required></label>
          <label class="field"><span>Email</span><input class="input" id="email" type="email" autocomplete="email" placeholder="nama@its.ac.id" required>
            <p class="msg bad" id="emailMsg" hidden></p></label>
          <label class="field"><span>Nomor HP (WhatsApp)</span><input class="input" id="hp" type="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" ${pengemudi ? 'required' : ''}></label>
          ${peran === 'driver_ride' ? `
            <div class="grid-2">
              <label class="field"><span>Plat nomor</span><input class="input" id="plat" placeholder="L 1234 AB" required></label>
              <label class="field"><span>Motor</span><input class="input" id="kend" placeholder="Honda Beat" required></label>
            </div>` : ''}
          ${peran === 'driver_shuttle' ? `
            <label class="field"><span>Nomor unit BuggyCar</span><input class="input" id="plat" placeholder="Buggy 01" required></label>` : ''}
          <label class="field"><span>Kata sandi</span>
            <div class="input-wrap"><input class="input" id="pw" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter" required>
            <button type="button" class="eye" data-eye>LIHAT</button></div>
            <div id="pwInfo"><p class="msg">Gunakan minimal 8 karakter.</p></div></label>
          <p class="msg bad" id="err" hidden></p>
          <p class="tiny muted" style="margin:6px 0 16px">Dengan mendaftar, kamu menyetujui Ketentuan Layanan dan Kebijakan Privasi transITS.</p>
          <button class="btn btn-primary btn-lg" id="kirim" disabled>Buat akun</button>
        </form>
        <p class="auth-alt">Sudah punya akun? <a href="#masuk" class="strong">Masuk</a></p>
      </div>`
    pasangMata(el)
    pasangPilihPeran(el, 'daftar')
    const f = $('#f', el), btn = $('#kirim', el)
    const nilai = (id) => ($('#' + id, el)?.value || '').trim()
    const warna = ['', 'var(--err)', 'var(--warn)', 'var(--ok)']
    const label = ['', 'Lemah', 'Sedang', 'Kuat']
    const saran = ['', 'Tambahkan huruf besar, angka, dan simbol.', 'Tambahkan simbol agar kata sandimu lebih kuat.', 'Kombinasi kata sandimu sudah baik.']
    function cek() {
      const pw = $('#pw', el).value
      const k = pw ? kekuatan(pw) : -1
      $('#pwInfo', el).innerHTML =
        k === 0 ? `<p class="msg bad">Kata sandi minimal 8 karakter.</p>`
        : k > 0 ? `<div class="meter">${[1, 2, 3].map((i) => `<i style="${i <= k ? `background:${warna[k]}` : ''}"></i>`).join('')}</div>
                   <p class="msg" style="color:${warna[k]};font-weight:700">Kekuatan kata sandi: ${label[k]}</p><p class="msg">${saran[k]}</p>`
        : `<p class="msg">Gunakan minimal 8 karakter.</p>`
      $('#pw', el).classList.toggle('bad', k === 0)
      const email = nilai('email')
      const emailSalah = email && !emailValid(email)
      $('#emailMsg', el).hidden = !emailSalah
      $('#emailMsg', el).textContent = 'Masukkan alamat email yang valid.'
      $('#email', el).classList.toggle('bad', !!emailSalah)
      const wajib = [...f.querySelectorAll('[required]')].every((i) => i.value.trim())
      btn.disabled = !(wajib && emailValid(email) && k >= 2)
    }
    f.addEventListener('input', cek)
    f.onsubmit = async (e) => {
      e.preventDefault()
      if (btn.disabled) return
      sibuk(btn, true, 'Membuat akun...')
      const { data, error } = await sb.auth.signUp({
        email: nilai('email'),
        password: $('#pw', el).value,
        options: {
          emailRedirectTo: location.origin + location.pathname,
          data: { full_name: nilai('nama'), phone: nilai('hp') || null, role: peran, vehicle_plate: nilai('plat') || null, vehicle_name: nilai('kend') || (peran === 'driver_shuttle' ? 'BuggyCar' : null) }
        }
      })
      if (error) { sibuk(btn, false); tampilErr($('#err', el), pesanError(error)); return }
      // Supabase tidak memberi error kalau email sudah terdaftar, tapi identities-nya kosong
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        sibuk(btn, false); tampilErr($('#err', el), 'Email ini sudah terdaftar. Silakan masuk.'); return
      }
      if (data.session) {
        state.session = data.session
        await muatProfil()
        sessionStorage.setItem('transits-toast', 'Akun berhasil dibuat!')
        location.replace(location.pathname)
      } else {
        location.hash = 'cek-email'
      }
    }
  }

  function cekEmail({ el }) {
    el.innerHTML = `
      <div class="auth">${kepala('Cek emailmu', 'Satu langkah lagi untuk mengaktifkan akun.')}
        <div class="card center"><div class="big-icon info">${icons.mail}</div>
          <h3 class="card-title">Tautan konfirmasi sudah dikirim</h3>
          <p class="muted small mt-2">Buka email dari transITS/Supabase lalu klik tautan konfirmasinya. Setelah itu kamu bisa masuk.</p>
          <a class="btn btn-primary mt-5" href="#masuk">Ke halaman masuk</a></div></div>`
  }

  function lupa({ el }) {
    el.innerHTML = `
      <div class="auth">${kepala('Atur ulang kata sandi', 'Masukkan email terdaftar untuk menerima tautan pemulihan.')}
        <form class="card" id="f" novalidate>
          <label class="field"><span>Email</span><input class="input" id="email" type="email" placeholder="nama@its.ac.id"></label>
          <p class="msg bad" id="err" hidden></p>
          <button class="btn btn-primary btn-lg mt-2" id="kirim">Kirim tautan pemulihan</button>
          <a class="btn btn-ghost mt-3" href="#masuk">Kembali ke Masuk</a>
        </form></div>`
    $('#f', el).onsubmit = async (e) => {
      e.preventDefault()
      const email = $('#email', el).value.trim()
      if (!emailValid(email)) { $('#email', el).classList.add('bad'); tampilErr($('#err', el), 'Masukkan alamat email yang valid.'); return }
      const btn = $('#kirim', el)
      sibuk(btn, true, 'Mengirim...')
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })
      if (error) { sibuk(btn, false); tampilErr($('#err', el), pesanError(error)); return }
      el.innerHTML = `
        <div class="auth">${kepala('Periksa emailmu', 'Permintaan pemulihan kata sandi diterima.')}
          <div class="card center"><div class="big-icon">${icons.check}</div>
          <h3 class="card-title">Tautan pemulihan dikirim</h3>
          <p class="muted small mt-2">Jika email terdaftar, kami mengirim tautan untuk membuat kata sandi baru. Belum ada? Cek folder spam.</p>
          <a class="btn btn-primary mt-5" href="#masuk">Kembali ke Masuk</a></div></div>`
    }
  }

  function reset({ el }) {
    if (!state.session) { location.hash = 'lupa'; return }
    el.innerHTML = `
      <div class="auth">${kepala('Buat kata sandi baru', 'Gunakan kata sandi yang kuat dan mudah kamu ingat.')}
        <form class="card" id="f" novalidate>
          <label class="field"><span>Kata sandi baru</span><input class="input" id="pw" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter"></label>
          <p class="msg bad" id="err" hidden></p>
          <button class="btn btn-primary btn-lg mt-2" id="kirim">Simpan kata sandi</button>
        </form></div>`
    $('#f', el).onsubmit = async (e) => {
      e.preventDefault()
      const pw = $('#pw', el).value
      if (kekuatan(pw) < 2) { tampilErr($('#err', el), 'Kata sandi minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.'); return }
      const btn = $('#kirim', el)
      sibuk(btn, true, 'Menyimpan...')
      const { error } = await sb.auth.updateUser({ password: pw })
      if (error) { sibuk(btn, false); tampilErr($('#err', el), pesanError(error)); return }
      toast('Kata sandi berhasil diganti.', 'ok')
      location.hash = ''
    }
  }

  function salahPeran({ el }) {
    const r = state.profil?.role
    el.innerHTML = `
      <div class="auth">${kepala('Akun untuk aplikasi lain', '')}
        <div class="card center"><div class="big-icon err">${icons.alert}</div>
        <h3 class="card-title">Akun ini terdaftar sebagai ${esc(NAMA_PERAN[r] || 'peran lain')}</h3>
        <p class="muted small mt-2">Web ini khusus untuk ${esc(NAMA_PERAN[peran])}. Kamu akan diarahkan ke web ${esc(NAMA_PERAN[r] || 'yang sesuai')} dan perlu masuk sekali lagi di sana.</p>
        ${NAMA_PERAN[r] ? `<button class="btn btn-primary btn-lg mt-5" id="ke">Buka web ${esc(NAMA_PERAN[r])}</button>` : ''}
        <button class="btn btn-ghost mt-2" id="out">Keluar</button></div></div>`
    const ke = $('#ke', el)
    if (ke) ke.onclick = async () => { sibuk(ke, true, 'Membuka...'); await keluar(); location.href = urlPeran(r, 'masuk') }
    $('#out', el).onclick = async () => { await keluar(); location.hash = 'masuk' }
  }

  function menunggu({ el }) {
    el.innerHTML = `
      <div class="auth">${kepala('Menunggu persetujuan', '')}
        <div class="card center"><div class="big-icon wait">${icons.shield}</div>
        <h3 class="card-title">Akunmu sedang diperiksa admin</h3>
        <p class="muted small mt-2">Setelah disetujui, kamu bisa mulai menerima ${peran === 'driver_ride' ? 'pesanan ITS Ride' : 'permintaan jemput shelter'}.
        Tekan "Cek lagi" setelah admin memberi tahu.</p>
        <button class="btn btn-primary mt-5" id="cek">Cek lagi</button>
        <button class="btn btn-ghost mt-3" id="out">Keluar</button></div></div>`
    $('#cek', el).onclick = async (e) => {
      sibuk(e.currentTarget, true, 'Memeriksa...')
      await muatProfil()
      if (status() === 'ok') { sessionStorage.setItem('transits-toast', 'Akun sudah disetujui!'); location.replace(location.pathname) }
      else { sibuk(e.currentTarget, false); toast('Belum disetujui. Coba lagi nanti.') }
    }
    $('#out', el).onclick = async () => { await keluar(); location.hash = 'masuk' }
  }

  return {
    state, mulai, status, keluar, muatProfil,
    onChange: (f) => pendengar.add(f),
    halaman: { masuk, daftar, 'cek-email': cekEmail, lupa, reset, 'salah-peran': salahPeran, menunggu },
    rutePublik: ['masuk', 'daftar', 'cek-email', 'lupa', 'reset']
  }
}

function tampilErr(el, teks) {
  el.hidden = false
  el.textContent = teks
  const form = el.closest('form')
  form?.classList.remove('shake'); void form?.offsetWidth; form?.classList.add('shake')
}

function pasangMata(el) {
  el.querySelectorAll('[data-eye]').forEach((b) => {
    b.onclick = () => {
      const i = b.previousElementSibling
      i.type = i.type === 'password' ? 'text' : 'password'
      b.textContent = i.type === 'password' ? 'LIHAT' : 'TUTUP'
    }
  })
}
