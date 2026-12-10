// =====================================================================
//  Alamat ketiga web transITS — dipakai untuk pilihan "Masuk sebagai".
//  Di laptop (npm run dev) otomatis pakai port 5173/5174/5175.
//  Kalau nanti punya domain sendiri, isi VITE_URL_PENUMPANG, VITE_URL_RIDE,
//  dan VITE_URL_SHUTTLE di .env / Environment Variables Vercel.
// =====================================================================
const env = import.meta.env

const ONLINE = {
  penumpang:      env.VITE_URL_PENUMPANG || 'https://transits-penumpang.vercel.app',
  driver_ride:    env.VITE_URL_RIDE      || 'https://transits-ride.vercel.app',
  driver_shuttle: env.VITE_URL_SHUTTLE   || 'https://transits-buggy.vercel.app'
}
const PORT = { penumpang: 5173, driver_ride: 5174, driver_shuttle: 5175 }

// Sedang dijalankan di laptop / jaringan lokal (bukan link online)?
const lokal = location.port !== '' && Object.values(PORT).includes(+location.port)

export function urlPeran(peran, hash = '') {
  const dasar = lokal ? `${location.protocol}//${location.hostname}:${PORT[peran]}` : ONLINE[peran]
  return dasar.replace(/\/$/, '') + '/' + (hash ? '#' + hash : '')
}
