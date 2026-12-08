// =====================================================================
//  Halaman web Pengemudi BuggyCar (ITS Shuttle)
// =====================================================================
import { sb } from '../../../shared/supabase.js'
import { esc, icons, toast, sibuk, pesanError, kosong, skeleton, jarak, lalu, getar, $ } from '../../../shared/ui.js'
import { buatPeta, ikon, geserHalus, pasKan, L } from '../../../shared/map.js'
import { hitungJarak, estimasiMenit } from '../../../shared/geo.js'
import { ilustrasiBuggy } from '../../../shared/art.js'
import { auth, presensi } from './ctx.js'

const uid = () => auth.state.session.user.id

async function ambilShelter() {
  const { data } = await sb.from('shelters').select('*').order('urutan')
  return data || []
}
async function ambilPermintaan() {
  const { data } = await sb.from('shuttle_requests').select('*').in('status', ['menunggu', 'diakui']).order('created_at')
  return data || []
}

function kartuOnline(box) {
  function gambar(info = {}) {
    const on = presensi.online
    box.innerHTML = `
      <div class="online-card ${on ? 'on' : ''}">
        <div><h2>${on ? 'BuggyCar beroperasi' : 'BuggyCar tidak aktif'}</h2>
          <p>${on ? (info.error ? esc(info.error) : 'Posisimu tampil di peta penumpang.') : 'Nyalakan saat mulai berkeliling.'}</p></div>
        <button class="switch" role="switch" aria-checked="${on}" aria-label="Status beroperasi" id="saklar"></button>
      </div>`
    $('#saklar', box).onclick = async (e) => {
      e.currentTarget.disabled = true
      try {
        if (presensi.online) { await presensi.matikan(); toast('BuggyCar tidak aktif.') }
        else { await presensi.nyalakan(uid()); toast('BuggyCar beroperasi! Posisimu dibagikan.', 'ok'); getar(80) }
      } catch (err) { toast(err.message, 'err') }
      gambar()
    }
  }
  gambar()
  return presensi.dengar(gambar)
}

// ---------------------------------------------------------------------
//  BERANDA: saklar online + peta rute + shelter terdekat
// ---------------------------------------------------------------------
export async function beranda({ el, masihAktif }) {
  const p = auth.state.profil || {}
  el.innerHTML = `
    <section class="hero" style="margin-top:6px;min-height:170px">
      <p class="hero-hi">Halo, ${esc((p.full_name || '').split(' ')[0])}</p>
      <h1 class="hero-title" style="font-size:26px">${esc(p.vehicle_plate || 'BuggyCar')}</h1>
      <p class="hero-sub">Rute Asrama → Kantin Pusat</p>
      <div class="hero-art">${ilustrasiBuggy()}</div>
    </section>
    <div id="saklar" class="mt-4"></div>
    <div class="map-card mt-4"><div class="map tall" id="peta"></div>
      <div class="map-badge" id="badge">Memuat…</div></div>
    <div id="terdekat" class="mt-4"></div>`

  const lepasSaklar = kartuOnline($('#saklar', el))
  const peta = buatPeta($('#peta', el))
  const [shelters, minta] = await Promise.all([ambilShelter(), ambilPermintaan()])
  if (!masihAktif()) { peta.remove(); lepasSaklar(); return }
  let daftarMinta = minta

  L.polyline(shelters.map((s) => [s.lat, s.lng]), { color: '#0033a0', weight: 6, opacity: 0.85, lineJoin: 'round' }).addTo(peta)
  const penanda = shelters.map((s) => L.marker([s.lat, s.lng], { icon: ikon.shelter(s.urutan) }).addTo(peta))
  pasKan(peta, shelters.map((s) => [s.lat, s.lng]), 30)
  let saya = null

  function gambar() {
    // Jumlah penumpang menunggu di tiap shelter
    shelters.forEach((s, i) => {
      const n = daftarMinta.filter((r) => r.shelter_id === s.id).length
      penanda[i].setIcon(ikon.shelter(s.urutan, n > 0, n))
    })
    const total = daftarMinta.length
    $('#badge', el).innerHTML = total
      ? `<span class="dot live" style="color:var(--err)"></span>${total} penumpang menunggu`
      : `<span class="dot" style="color:var(--ok)"></span>Tidak ada yang menunggu`

    const pos = presensi.posisi
    if (pos) { if (saya) geserHalus(saya, [pos.lat, pos.lng]); else saya = L.marker([pos.lat, pos.lng], { icon: ikon.buggy(), zIndexOffset: 1000 }).addTo(peta) }
    else if (saya) { saya.remove(); saya = null }

    // Shelter terdekat yang ada penumpangnya
    const box = $('#terdekat', el)
    if (!pos) { box.innerHTML = `<div class="note">${icons.info}<span>Nyalakan status beroperasi agar shelter terdekat bisa dihitung.</span></div>`; return }
    const urut = shelters.map((s) => ({ s, m: hitungJarak(pos, s), n: daftarMinta.filter((r) => r.shelter_id === s.id).length })).sort((a, b) => a.m - b.m)
    const tujuan = urut.find((x) => x.n > 0) || urut[0]
    box.innerHTML = `
      <div class="card row pop">
        <span class="num ${tujuan.n ? 'y' : ''}" style="width:46px;height:46px;font-size:15px">${String(tujuan.s.urutan).padStart(2, '0')}</span>
        <span style="flex:1"><small class="muted strong">${tujuan.n ? 'SHELTER TERDEKAT DENGAN PENUMPANG' : 'SHELTER TERDEKAT'}</small>
          <b style="display:block;font-size:16px">${esc(tujuan.s.nama)}</b>
          <span class="small muted">${jarak(tujuan.m)} · ±${estimasiMenit(tujuan.m, 12)} menit${tujuan.n ? ` · ${tujuan.n} orang menunggu` : ''}</span></span>
        ${tujuan.n ? `<a class="btn btn-primary btn-sm" href="#permintaan">Lihat</a>` : ''}
      </div>`
  }

  const lepas = presensi.dengar(gambar)
  const kanal = sb.channel('minta-peta-' + Math.random())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_requests' }, async () => { daftarMinta = await ambilPermintaan(); if (masihAktif()) gambar() })
    .subscribe()
  gambar()
  return () => { lepas(); lepasSaklar(); sb.removeChannel(kanal); peta.remove() }
}

// ---------------------------------------------------------------------
//  PERMINTAAN JEMPUT
// ---------------------------------------------------------------------
export async function permintaan({ el, masihAktif }) {
  el.innerHTML = `
    <header class="page-head"><h1>Permintaan jemput</h1><p>Penumpang yang sedang menunggu di shelter.</p></header>
    <div id="isi">${skeleton(3, 120)}</div>`
  const shelters = await ambilShelter()
  if (!masihAktif()) return
  let kenal = null

  async function muat() {
    const data = await ambilPermintaan()
    if (!masihAktif()) return
    if (kenal && data.some((r) => !kenal.has(r.id))) { toast('Ada penumpang baru menunggu!', 'ok'); getar([200, 100, 200]) }
    kenal = new Set(data.map((r) => r.id))
    const pos = presensi.posisi
    const grup = shelters.map((s) => ({ s, list: data.filter((r) => r.shelter_id === s.id) })).filter((g) => g.list.length)
    $('#isi', el).innerHTML = grup.length
      ? grup.map(({ s, list }) => `
        <div class="card pop">
          <div class="row-between" style="margin-bottom:12px">
            <div class="row"><span class="num y">${String(s.urutan).padStart(2, '0')}</span>
              <div><b style="font-size:16px">${esc(s.nama)}</b><p class="small muted">${list.length} penumpang${pos ? ' · ' + jarak(hitungJarak(pos, s)) + ' dari kamu' : ''}</p></div></div>
          </div>
          <div class="stack">${list.map((r, i) => `
            <div class="row-between" style="padding:10px 12px;background:#f6f8fc;border-radius:12px">
              <span><b style="font-size:14px">Penumpang ${i + 1}</b><small class="muted" style="display:block">${lalu(r.created_at)} · ${r.status === 'diakui' ? 'sudah diakui' : 'baru'}</small></span>
              ${r.status === 'menunggu'
                ? `<button class="btn btn-accent btn-sm" data-akui="${r.id}">Akui</button>`
                : `<button class="btn btn-ok btn-sm" data-selesai="${r.id}">${icons.check} Dijemput</button>`}
            </div>`).join('')}</div>
        </div>`).join('')
      : kosong('bell', 'Belum ada yang menunggu', 'Permintaan penumpang akan muncul di sini secara otomatis.')
  }

  $('#isi', el).onclick = async (e) => {
    const a = e.target.closest('[data-akui]'), s = e.target.closest('[data-selesai]')
    const b = a || s
    if (!b) return
    sibuk(b, true, '...')
    const { error } = a
      ? await sb.rpc('ack_shuttle_request', { p_id: a.dataset.akui })
      : await sb.rpc('finish_shuttle_request', { p_id: s.dataset.selesai })
    if (error) { sibuk(b, false); return toast(pesanError(error), 'err') }
    toast(a ? 'Penumpang diberi tahu kamu akan datang.' : 'Penumpang sudah dijemput.', 'ok')
    muat()
  }

  const kanal = sb.channel('minta-' + Math.random())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_requests' }, muat)
    .subscribe()
  const timer = setInterval(muat, 20000)
  await muat()
  return () => { sb.removeChannel(kanal); clearInterval(timer) }
}
