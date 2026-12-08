// =====================================================================
//  WEB PENUMPANG — titik awal
// =====================================================================
import { jalankanApp } from '../../../shared/app.js'
import { halamanProfil } from '../../../shared/profil.js'
import { auth } from './ctx.js'
import { beranda } from './beranda.js'
import { shuttle } from './shuttle.js'
import { ride, pesanan, riwayat } from './ride.js'

jalankanApp({
  auth,
  sub: 'Penumpang',
  awal: 'beranda',
  bolehTamu: ['beranda', 'shuttle'], // bisa dibuka tanpa login
  routes: {
    beranda,
    shuttle,
    ride,
    pesanan,
    riwayat,
    profil: halamanProfil(auth, { tautan: [{ href: 'riwayat', icon: 'history', label: 'Riwayat perjalanan' }] })
  },
  navItems: [
    { href: 'beranda', icon: 'home', label: 'Beranda', cocok: ['beranda'] },
    { href: 'shuttle', icon: 'bus', label: 'Shuttle', cocok: ['shuttle'] },
    { href: 'ride', icon: 'motor', label: 'Ride', cocok: ['ride', 'pesanan'] },
    { href: 'profil', icon: 'user', label: 'Profil', cocok: ['profil', 'riwayat'] }
  ]
})
