// =====================================================================
//  Menyalakan sebuah web: cek .env, login, kerangka, navigasi, router
// =====================================================================
import 'leaflet/dist/leaflet.css'
import './ui.css'
import { siap, layarBelumSiap } from './supabase.js'
import { pasangKerangka, navBawah, buatRouter, toast, skeleton, esc, inisial } from './ui.js'

export async function jalankanApp({ auth, sub, routes, navItems, awal, bolehTamu = [], setelahSiap }) {
  if (!siap) { layarBelumSiap(); return }

  // Tautan dari email (konfirmasi / atur ulang sandi) membawa token di alamat
  const dariReset = /type=recovery/.test(location.hash)
  const adaToken = /access_token|error_description/.test(location.hash)
  const tautanGagal = /error_description/.test(location.hash)

  const { view, nav, topRight } = pasangKerangka(sub)
  view.innerHTML = `<div style="padding-top:20px">${skeleton(4, 90)}</div>`
  await auth.mulai()

  if (dariReset) history.replaceState(null, '', '#reset')
  else if (adaToken) {
    history.replaceState(null, '', '#')
    if (tautanGagal) toast('Tautan sudah kedaluwarsa. Minta tautan baru.', 'err')
    else toast('Email berhasil dikonfirmasi!', 'ok')
  }

  // Pesan yang dititipkan sebelum halaman dimuat ulang
  try { const t = sessionStorage.getItem('transits-toast'); if (t) { sessionStorage.removeItem('transits-toast'); toast(t, 'ok') } } catch {}

  const navBar = navBawah(nav, navItems)
  const semua = { ...auth.halaman, ...routes }

  const router = buatRouter({
    view,
    routes: semua,
    awal,
    penjaga: async (r) => {
      const st = auth.status()
      if (auth.rutePublik.includes(r)) return st === 'ok' && r !== 'reset' ? awal : null
      if (st === 'tamu') return bolehTamu.includes(r) ? null : 'masuk'
      if (st === 'salah-peran') return 'salah-peran'
      if (st === 'menunggu') return 'menunggu'
      if (r === 'salah-peran' || r === 'menunggu') return awal
      return null
    },
    setelah: (r) => { navBar.set(r); gambarPojok(r) }
  })

  // Pojok kanan atas: tombol Masuk atau inisial nama
  let ruteKini = awal
  function gambarPojok(r = ruteKini) {
    ruteKini = r
    const p = auth.state.profil
    topRight.innerHTML = auth.rutePublik.includes(r) ? '' : auth.state.session
      ? `<a href="#profil" class="avatar" style="width:40px;height:40px;border-radius:13px;font-size:14px" title="${esc(p?.full_name || '')}">${esc(inisial(p?.full_name))}</a>`
      : `<a href="#masuk" class="btn btn-primary btn-sm">Masuk</a>`
  }

  auth.onChange((ev) => {
    gambarPojok()
    if (ev === 'SIGNED_OUT') router.ke(bolehTamu.includes(awal) ? awal : 'masuk')
  })

  setelahSiap?.({ router, navBar })
  router.jalan()
  return { router, navBar }
}
