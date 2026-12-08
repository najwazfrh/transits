// =====================================================================
//  Lokasi & perhitungan jarak / tarif / waktu
// =====================================================================

// Jarak dua titik dalam meter (rumus haversine)
export function hitungJarak(a, b) {
  if (!a || !b) return 0
  const R = 6371000
  const rad = (x) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// RUMUS TARIF: harus sama dengan fungsi fare_for di supabase/schema.sql
export const estimasiTarif = (meter) => Math.max(5000, Math.ceil((3000 + (meter / 1000) * 2500) / 500) * 500)

// Perkiraan waktu tempuh (menit). Motor ~20 km/jam di kampus, BuggyCar ~12 km/jam
export const estimasiMenit = (meter, kmPerJam = 20) => Math.max(1, Math.round((meter / 1000 / kmPerJam) * 60))

export function pesanGps(err) {
  if (!('geolocation' in navigator)) return 'Perangkat ini tidak mendukung GPS.'
  if (err?.code === 1) return 'Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser, lalu coba lagi.'
  if (err?.code === 2) return 'Lokasi belum bisa ditemukan. Pastikan GPS menyala.'
  if (err?.code === 3) return 'Mencari lokasi terlalu lama. Coba lagi di tempat terbuka.'
  return 'Lokasi tidak tersedia.'
}

const ubah = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: p.coords.accuracy, heading: p.coords.heading })

// Ambil lokasi sekali
export function lokasiSaya() {
  return new Promise((ok, gagal) => {
    if (!('geolocation' in navigator)) return gagal(new Error(pesanGps()))
    navigator.geolocation.getCurrentPosition((p) => ok(ubah(p)), (e) => gagal(new Error(pesanGps(e))), {
      enableHighAccuracy: true, timeout: 15000, maximumAge: 10000
    })
  })
}

// Pantau lokasi terus-menerus. Mengembalikan fungsi untuk berhenti.
export function pantauLokasi(onPos, onErr) {
  if (!('geolocation' in navigator)) { onErr?.({ code: 0 }); return () => {} }
  const id = navigator.geolocation.watchPosition((p) => onPos(ubah(p)), (e) => onErr?.(e), {
    enableHighAccuracy: true, timeout: 20000, maximumAge: 3000
  })
  return () => navigator.geolocation.clearWatch(id)
}
