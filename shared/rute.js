// =====================================================================
//  Rute lewat JALAN (bukan garis lurus)
//  Memakai layanan rute gratis OSRM (data jalan OpenStreetMap, tanpa API key).
//  Kalau layanan sedang tidak bisa dihubungi, peta tetap menampilkan garis
//  putus-putus lurus sebagai cadangan, jadi web tidak pernah macet.
// =====================================================================
import { L } from './map.js'

const SERVER = 'https://router.project-osrm.org/route/v1/driving/'
const cache = new Map()

// titik: [{lat, lng}, ...] → { garis: [[lat,lng],...], meter } atau null
export async function ambilRute(titik) {
  if (!titik || titik.length < 2) return null
  const kunci = titik.map((p) => `${(+p.lng).toFixed(6)},${(+p.lat).toFixed(6)}`).join(';')
  if (cache.has(kunci)) return cache.get(kunci)
  const ctrl = new AbortController()
  const waktu = setTimeout(() => ctrl.abort(), 8000)
  try {
    const r = await fetch(`${SERVER}${kunci}?overview=full&geometries=geojson`, { signal: ctrl.signal })
    const j = await r.json()
    if (j.code !== 'Ok' || !j.routes?.length) return null
    const rute = j.routes[0]
    const hasil = { garis: rute.geometry.coordinates.map(([lng, lat]) => [lat, lng]), meter: rute.distance }
    cache.set(kunci, hasil)
    return hasil
  } catch {
    return null
  } finally {
    clearTimeout(waktu)
  }
}

// Gambar rute di peta. Muncul dulu sebagai garis putus-putus tipis,
// lalu berubah jadi garis jalan begitu rutenya didapat.
export function gambarRute(peta, titik, { tebal = 5 } = {}) {
  const garis = L.polyline(titik.map((p) => [p.lat, p.lng]), {
    color: '#0033a0', weight: tebal - 1, opacity: 0.35, dashArray: '6 10', lineCap: 'round', lineJoin: 'round'
  }).addTo(peta)
  let batal = false
  const siap = ambilRute(titik).then((h) => {
    if (batal) return null
    if (h) {
      garis.setLatLngs(h.garis)
      garis.setStyle({ weight: tebal, opacity: 0.9, dashArray: null })
      const elGaris = garis.getElement()
      if (elGaris) {
        elGaris.classList.add('rute-jalan')
        elGaris.addEventListener('animationend', () => elGaris.classList.remove('rute-jalan'), { once: true })
      }
    } else {
      garis.setStyle({ opacity: 0.7 })
    }
    return h
  })
  return { garis, siap, hapus() { batal = true; garis.remove() } }
}
