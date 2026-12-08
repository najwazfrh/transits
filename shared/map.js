// =====================================================================
//  Peta (Leaflet + OpenStreetMap, gratis tanpa API key)
// =====================================================================
import L from 'leaflet'
import { icons } from './ui.js'

// Titik tengah Kampus ITS Sukolilo
export const PUSAT_ITS = [-7.2833, 112.7945]

export function buatPeta(el, { pusat = PUSAT_ITS, zoom = 16 } = {}) {
  const peta = L.map(el, { zoomControl: false, attributionControl: true, tap: true }).setView(pusat, zoom)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(peta)
  L.control.zoom({ position: 'bottomright' }).addTo(peta)
  setTimeout(() => peta.invalidateSize(), 250)
  return peta
}

const ikonDiv = (html, ukuran, jangkar) =>
  L.divIcon({ html, className: 'mk', iconSize: ukuran, iconAnchor: jangkar || [ukuran[0] / 2, ukuran[1] / 2] })

export const ikon = {
  A: () => ikonDiv('<div class="mk-a"><span>A</span></div>', [34, 34], [17, 40]),
  B: () => ikonDiv('<div class="mk-b"><span>B</span></div>', [34, 34], [17, 40]),
  motor: () => ikonDiv(`<div class="mk-live">${icons.motor}</div>`, [42, 42]),
  buggy: () => ikonDiv(`<div class="mk-live buggy">${icons.bus}</div>`, [42, 42]),
  saya: () => ikonDiv('<div class="mk-me"></div>', [20, 20]),
  shelter: (n, aktif = false, jumlah = 0) =>
    ikonDiv(`<div class="mk-shelter ${aktif ? 'on' : ''}">${n}${jumlah ? `<b>${jumlah}</b>` : ''}</div>`, [30, 30])
}

// Geser penanda dengan halus (animasi) ke posisi baru
export function geserHalus(penanda, ke, ms = 1000) {
  const dari = penanda.getLatLng()
  const mulai = performance.now()
  cancelAnimationFrame(penanda._anim)
  const langkah = (t) => {
    const k = Math.min(1, (t - mulai) / ms)
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    penanda.setLatLng([dari.lat + (ke[0] - dari.lat) * e, dari.lng + (ke[1] - dari.lng) * e])
    if (k < 1) penanda._anim = requestAnimationFrame(langkah)
  }
  penanda._anim = requestAnimationFrame(langkah)
}

// Atur zoom supaya semua titik terlihat
export function pasKan(peta, titik, jarak = 50) {
  const ada = titik.filter(Boolean)
  if (!ada.length) return
  if (ada.length === 1) peta.flyTo(ada[0], 17, { duration: 0.8 })
  else peta.flyToBounds(L.latLngBounds(ada), { padding: [jarak, jarak], maxZoom: 17, duration: 0.8 })
}

// Tautan navigasi Google Maps (untuk pengemudi)
export const tautanGmaps = (lat, lng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`

export { L }
