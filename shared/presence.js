// =====================================================================
//  Status online pengemudi + kirim posisi GPS ke database
//  Dipakai web Pengemudi Ride & Pengemudi BuggyCar
// =====================================================================
import { sb } from './supabase.js'
import { pantauLokasi, pesanGps } from './geo.js'

export function buatPresensi(kind) {
  let berhenti = null, detak = null, terakhirKirim = 0
  let uid = null, posisi = null, online = false
  const pendengar = new Set()
  const kabari = (info = {}) => pendengar.forEach((f) => f({ online, posisi, ...info }))
  const KUNCI = 'transits-online-' + kind

  async function kirim() {
    if (!uid || !posisi) return
    terakhirKirim = Date.now()
    const { error } = await sb.from('driver_status').upsert({
      driver_id: uid, kind, is_online: online, lat: posisi.lat, lng: posisi.lng,
      heading: posisi.heading ?? null, updated_at: new Date().toISOString()
    })
    if (error) console.warn('Gagal kirim posisi', error)
  }

  // Menyalakan online: minta izin GPS dulu
  function nyalakan(userId) {
    uid = userId
    return new Promise((ok, gagal) => {
      let pertama = true
      berhenti?.()
      berhenti = pantauLokasi(
        (p) => {
          posisi = p
          if (pertama) { pertama = false; online = true; try { localStorage.setItem(KUNCI, '1') } catch {}; kirim(); ok(p) }
          else if (Date.now() - terakhirKirim > 4000) kirim() // kirim paling sering tiap 4 detik
          kabari()
        },
        (e) => {
          if (pertama) { pertama = false; berhenti?.(); berhenti = null; gagal(new Error(pesanGps(e))) }
          else kabari({ error: pesanGps(e) })
        }
      )
      clearInterval(detak)
      detak = setInterval(() => online && kirim(), 20000) // tetap kirim walau tidak bergerak
    })
  }

  async function matikan() {
    online = false
    berhenti?.(); berhenti = null
    clearInterval(detak)
    try { localStorage.removeItem(KUNCI) } catch {}
    if (uid) await sb.from('driver_status').update({ is_online: false, updated_at: new Date().toISOString() }).eq('driver_id', uid)
    kabari()
  }

  const ingatOnline = () => { try { return localStorage.getItem(KUNCI) === '1' } catch { return false } }

  return {
    nyalakan, matikan, ingatOnline,
    get online() { return online },
    get posisi() { return posisi },
    dengar(f) { pendengar.add(f); return () => pendengar.delete(f) }
  }
}
