// =====================================================================
//  WEB PENGEMUDI ITS RIDE — titik awal
// =====================================================================
import { jalankanApp } from '../../../shared/app.js'
import { halamanProfil } from '../../../shared/profil.js'
import { toast } from '../../../shared/ui.js'
import { auth, presensi } from './ctx.js'
import { beranda, tugas, riwayat } from './pages.js'

jalankanApp({
  auth,
  sub: 'Pengemudi ITS Ride',
  awal: 'beranda',
  routes: {
    beranda,
    tugas,
    riwayat,
    profil: halamanProfil(auth, { kolomKendaraan: true })
  },
  navItems: [
    { href: 'beranda', icon: 'home', label: 'Pesanan', cocok: ['beranda'] },
    { href: 'tugas', icon: 'route', label: 'Tugas', cocok: ['tugas'] },
    { href: 'riwayat', icon: 'wallet', label: 'Pendapatan', cocok: ['riwayat'] },
    { href: 'profil', icon: 'user', label: 'Profil', cocok: ['profil'] }
  ],
  setelahSiap: () => {
    // Kalau sebelumnya online, nyalakan lagi otomatis
    if (auth.status() === 'ok' && presensi.ingatOnline()) {
      presensi.nyalakan(auth.state.session.user.id).catch((e) => toast(e.message, 'err'))
    }
    auth.onChange((ev) => { if (ev === 'SIGNED_OUT') presensi.matikan() })
  }
})
