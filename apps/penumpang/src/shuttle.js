// =====================================================================
//  ITS Shuttle (penumpang): peta BuggyCar live + minta jemput di shelter
// =====================================================================
import { sb } from '../../../shared/supabase.js'
import { esc, icons, toast, sibuk, pesanError, konfirmasi, openSheet, skeleton, jarak, lalu, $ } from '../../../shared/ui.js'
import { buatPeta, ikon, geserHalus, pasKan, L } from '../../../shared/map.js'
import { hitungJarak, estimasiMenit } from '../../../shared/geo.js'
import { auth } from './ctx.js'

const BARU = 2 * 60 * 1000 // posisi dianggap basi setelah 2 menit

export async function shuttle({ el, masihAktif }) {
  el.innerHTML = `
    <header class="page-head"><h1>ITS Shuttle</h1><p>BuggyCar keliling 6 shelter kampus. Posisinya tampil langsung di peta.</p></header>
    <div class="map-card"><div class="map" id="peta"></div>
      <div class="map-badge" id="live"><span class="dot" style="color:var(--mute)"></span>Memuat…</div></div>
    <div id="saya" class="mt-4"></div>
    <div class="row-between" style="margin:24px 0 10px"><h2 class="section-title m-0">Daftar shelter</h2><span class="muted small">Ketuk untuk minta jemput</span></div>
    <div class="list" id="daftar">${skeleton(4, 58)}</div>`

  const peta = buatPeta($('#peta', el))
  const { data: shelters, error } = await sb.from('shelters').select('*').order('urutan')
  if (!masihAktif()) { peta.remove(); return }
  if (error) { $('#daftar', el).innerHTML = `<p class="note err">${icons.alert}${esc(pesanError(error))}</p>`; return }

  // Garis rute + penanda shelter
  L.polyline(shelters.map((s) => [s.lat, s.lng]), { color: '#0033a0', weight: 6, opacity: 0.85, lineJoin: 'round', lineCap: 'round' }).addTo(peta)
  let dipilih = null
  const penandaShelter = shelters.map((s) =>
    L.marker([s.lat, s.lng], { icon: ikon.shelter(s.urutan) }).addTo(peta).on('click', () => bukaShelter(s)))
  pasKan(peta, shelters.map((s) => [s.lat, s.lng]), 30)

  // ---------- BuggyCar live ----------
  const buggy = new Map() // driver_id -> { penanda, data }
  function perbaruiBuggy(row) {
    const segar = row.is_online && row.lat != null && Date.now() - new Date(row.updated_at) < BARU
    const ada = buggy.get(row.driver_id)
    if (!segar) { if (ada) { ada.penanda.remove(); buggy.delete(row.driver_id) } return }
    if (ada) { geserHalus(ada.penanda, [row.lat, row.lng]); ada.data = row }
    else buggy.set(row.driver_id, { data: row, penanda: L.marker([row.lat, row.lng], { icon: ikon.buggy(), zIndexOffset: 1000 }).addTo(peta) })
  }
  function gambarStatus() {
    const n = buggy.size
    $('#live', el).innerHTML = n
      ? `<span class="dot live" style="color:var(--ok)"></span>${n} BuggyCar beroperasi`
      : `<span class="dot" style="color:var(--mute)"></span>Belum ada BuggyCar aktif`
    gambarDaftar()
  }
  async function muatBuggy() {
    const { data } = await sb.from('driver_status').select('*').eq('kind', 'shuttle').eq('is_online', true)
      .gte('updated_at', new Date(Date.now() - BARU).toISOString())
    const ids = new Set((data || []).map((d) => d.driver_id))
    buggy.forEach((v, k) => { if (!ids.has(k)) { v.penanda.remove(); buggy.delete(k) } })
    ;(data || []).forEach(perbaruiBuggy)
    gambarStatus()
  }
  const kanalBuggy = sb.channel('buggy-live-' + Math.random())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_status', filter: 'kind=eq.shuttle' }, (p) => {
      if (p.new?.driver_id) { perbaruiBuggy(p.new); gambarStatus() }
    }).subscribe()

  // Perkiraan kedatangan BuggyCar terdekat ke sebuah shelter
  function etaKe(s) {
    let terdekat = Infinity
    buggy.forEach(({ data }) => { terdekat = Math.min(terdekat, hitungJarak(data, s)) })
    return terdekat === Infinity ? null : { m: terdekat, menit: estimasiMenit(terdekat, 12) }
  }

  function gambarDaftar() {
    $('#daftar', el).innerHTML = shelters.map((s, i) => {
      const eta = etaKe(s)
      return `<button class="list-item" data-i="${i}">
        <span class="num ${i === 0 || i === shelters.length - 1 ? 'y' : ''}">${String(s.urutan).padStart(2, '0')}</span>
        <span><b>${esc(s.nama)}</b><small>${esc(s.keterangan)} · ${esc(s.area)}</small></span>
        <span class="end">${eta ? `<b style="font-size:14px;color:var(--navy)">${eta.menit} mnt</b><small>${jarak(eta.m)}</small>` : `<span class="muted">${icons.right}</span>`}</span>
      </button>`
    }).join('')
  }
  $('#daftar', el).onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) bukaShelter(shelters[+b.dataset.i]) }

  function sorot(s) {
    if (dipilih != null) penandaShelter[dipilih].setIcon(ikon.shelter(shelters[dipilih].urutan))
    dipilih = shelters.indexOf(s)
    penandaShelter[dipilih].setIcon(ikon.shelter(s.urutan, true))
    peta.flyTo([s.lat, s.lng], 17, { duration: 0.7 })
  }

  // ---------- Lembar detail shelter ----------
  function bukaShelter(s) {
    sorot(s)
    const eta = etaKe(s)
    const login = !!auth.state.session
    const sh = openSheet(`
      <small class="muted strong">HALTE ${String(s.urutan).padStart(2, '0')} · ${esc(s.keterangan.toUpperCase())}</small>
      <h2 class="sheet-title" style="margin-top:4px">${esc(s.nama)}</h2>
      <p class="muted">${esc(s.area)}, Kampus ITS Sukolilo</p>
      <div class="summary" style="grid-template-columns:1fr 1fr">
        <div class="stat hl"><small>BuggyCar terdekat</small><b>${eta ? eta.menit + ' menit' : '—'}</b></div>
        <div class="stat"><small>Jarak</small><b>${eta ? jarak(eta.m) : 'Belum aktif'}</b></div>
      </div>
      ${login
        ? `<button class="btn btn-primary btn-lg" id="minta">${icons.bell} Minta jemput di sini</button>
           <p class="tiny muted center mt-3">Pengemudi BuggyCar akan tahu kamu menunggu di shelter ini.</p>`
        : `<a class="btn btn-primary btn-lg" href="#masuk" data-close>Masuk untuk minta jemput</a>`}
      <button class="btn btn-ghost mt-3" data-close>Tutup</button>`)
    const b = $('#minta', sh.el)
    if (b) b.onclick = async () => {
      sibuk(b, true, 'Mengirim permintaan...')
      const { error } = await sb.rpc('request_shuttle', { p_shelter_id: s.id })
      if (error) { sibuk(b, false); toast(pesanError(error), 'err'); return }
      sh.close()
      toast('Permintaan jemput terkirim!', 'ok')
      muatSaya()
    }
  }

  // ---------- Permintaan jemput milikku ----------
  let kanalSaya = null
  async function muatSaya() {
    const box = $('#saya', el)
    if (!auth.state.session) {
      box.innerHTML = `<div class="note">${icons.info}<span><a href="#masuk" class="strong">Masuk</a> untuk minta dijemput BuggyCar di shelter.</span></div>`
      return
    }
    const { data: r } = await sb.from('shuttle_requests').select('*').eq('passenger_id', auth.state.session.user.id)
      .in('status', ['menunggu', 'diakui']).order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (!masihAktif()) return
    if (!r) { box.innerHTML = ''; return }
    const s = shelters.find((x) => x.id === r.shelter_id) || {}
    const diakui = r.status === 'diakui'
    box.innerHTML = `
      <div class="status-hero ${diakui ? 'ok' : ''} pop">
        <small>PERMINTAAN JEMPUT · ${esc(lalu(r.created_at).toUpperCase())}</small>
        <h2>${esc(s.nama || 'Shelter')}</h2>
        <p>${diakui ? 'Pengemudi sudah tahu kamu menunggu. Tetap di shelter, ya.' : 'Permintaan terkirim. Menunggu pengemudi BuggyCar merespons.'}</p>
        ${diakui ? '' : `<div class="radar"><i></i><i></i><i></i><span>${icons.bus}</span></div>`}
      </div>
      <button class="btn btn-ghost mt-3" id="batal">Batalkan permintaan</button>`
    $('#batal', box).onclick = async () => {
      if (!(await konfirmasi({ judul: 'Batalkan permintaan jemput?', teks: 'Pengemudi tidak akan menunggumu di shelter ini.', ya: 'Batalkan', bahaya: true }))) return
      const { error } = await sb.rpc('cancel_shuttle_request', { p_id: r.id })
      if (error) return toast(pesanError(error), 'err')
      toast('Permintaan dibatalkan.')
      muatSaya()
    }
  }
  if (auth.state.session) {
    kanalSaya = sb.channel('req-saya-' + Math.random())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'shuttle_requests', filter: `passenger_id=eq.${auth.state.session.user.id}` }, (p) => {
        if (p.new.status === 'diakui') toast('Pengemudi BuggyCar sudah mengakui permintaanmu!', 'ok')
        if (p.new.status === 'selesai') toast('Kamu sudah dijemput. Selamat jalan!', 'ok')
        muatSaya()
      }).subscribe()
  }

  gambarDaftar()
  await Promise.all([muatBuggy(), muatSaya()])
  const timer = setInterval(muatBuggy, 30000)

  return () => {
    clearInterval(timer)
    sb.removeChannel(kanalBuggy)
    if (kanalSaya) sb.removeChannel(kanalSaya)
    peta.remove()
  }
}
