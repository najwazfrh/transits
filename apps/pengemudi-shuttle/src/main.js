// =====================================================================
//  WEB PENGEMUDI BUGGYCAR (ITS SHUTTLE) — titik awal
// =====================================================================
import { jalankanApp } from '../../../shared/app.js'
import { halamanProfil } from '../../../shared/profil.js'
import { sb } from '../../../shared/supabase.js'
import { toast } from '../../../shared/ui.js'
import { auth, presensi } from './ctx.js'
import { beranda, permintaan } from './pages.js'

jalankanApp({
  auth,
  sub: 'Pengemudi BuggyCar',
  awal: 'beranda',
  routes: {
    beranda,
    permintaan,
    profil: halamanProfil(auth, { kolomKendaraan: true })
  },
  navItems: [
    { href: 'beranda', icon: 'home', label: 'Rute', cocok: ['beranda'] },
    { href: 'permintaan', icon: 'bell', label: 'Permintaan', cocok: ['permintaan'] },
    { href: 'profil', icon: 'user', label: 'Profil', cocok: ['profil'] }
  ],
  setelahSiap: ({ navBar }) => {
    if (auth.status() !== 'ok') return
    if (presensi.ingatOnline()) presensi.nyalakan(auth.state.session.user.id).catch((e) => toast(e.message, 'err'))
    auth.onChange((ev) => { if (ev === 'SIGNED_OUT') presensi.matikan() })
    // Angka merah di menu Permintaan
    const hitung = async () => {
      const { count } = await sb.from('shuttle_requests').select('id', { count: 'exact', head: true }).eq('status', 'menunggu')
      navBar.badge('permintaan', count || 0)
    }
    hitung()
    sb.channel('badge-permintaan').on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_requests' }, hitung).subscribe()
    setInterval(hitung, 30000)
  }
})
