// =====================================================================
//  Halaman web Pengemudi ITS Ride
// =====================================================================
import { sb } from '../../../shared/supabase.js'
import { esc, icons, toast, sibuk, pesanError, konfirmasi, kosong, skeleton, kartuRute, rupiah, jarak, jam, tanggal, lalu, inisial, getar, kode, $ } from '../../../shared/ui.js'
import { buatPeta, ikon, geserHalus, pasKan, tautanGmaps, L } from '../../../shared/map.js'
import { gambarRute } from '../../../shared/rute.js'
import { hitungJarak, estimasiMenit } from '../../../shared/geo.js'
import { auth, presensi, TUGAS_AKTIF } from './ctx.js'

const uid = () => auth.state.session.user.id

// Kartu saklar online (dipakai di beberapa halaman)
function kartuOnline(box, { setelahBerubah } = {}) {
  function gambar(info = {}) {
    const on = presensi.online
    box.innerHTML = `
      <div class="online-card ${on ? 'on' : ''}">
        <div><h2>${on ? 'Kamu sedang online' : 'Kamu offline'}</h2>
          <p>${on ? (info.error ? esc(info.error) : 'Lokasimu dibagikan. Pesanan baru akan muncul di bawah.') : 'Nyalakan untuk mulai menerima pesanan.'}</p></div>
        <button class="switch" role="switch" aria-checked="${on}" aria-label="Status online" id="saklar"></button>
      </div>`
    $('#saklar', box).onclick = async (e) => {
      const s = e.currentTarget
      s.disabled = true
      try {
        if (presensi.online) { await presensi.matikan(); toast('Kamu sekarang offline.') }
        else { await presensi.nyalakan(uid()); toast('Kamu online! Siap menerima pesanan.', 'ok'); getar(80) }
      } catch (err) { toast(err.message, 'err') }
      gambar(); setelahBerubah?.()
    }
  }
  gambar()
  return presensi.dengar(gambar)
}

// ---------------------------------------------------------------------
//  BERANDA: daftar pesanan masuk
// ---------------------------------------------------------------------
export async function beranda({ el, masihAktif }) {
  const nama = auth.state.profil?.full_name?.split(' ')[0] || ''
  el.innerHTML = `
    <header class="page-head"><h1>Halo, ${esc(nama)}</h1><p>${esc(auth.state.profil?.vehicle_name || 'Motor')} · <span class="plate">${esc(auth.state.profil?.vehicle_plate || '-')}</span></p></header>
    <div id="saklar"></div>
    <div id="tugasAktif"></div>
    <div class="row-between" style="margin:26px 0 12px"><h2 class="section-title m-0">Pesanan masuk</h2><span class="badge gray" id="jumlah">0</span></div>
    <div id="daftar"></div>`

  const lepasSaklar = kartuOnline($('#saklar', el), { setelahBerubah: muat })
  const sudahLihat = new Set()
  let pertama = true

  async function muat() {
    const box = $('#daftar', el)
    // Tugas yang sedang berjalan
    const { data: aktif } = await sb.from('ride_orders').select('id,status,pickup_name').eq('driver_id', uid()).in('status', TUGAS_AKTIF).limit(1).maybeSingle()
    if (!masihAktif()) return
    $('#tugasAktif', el).innerHTML = aktif ? `
      <a class="card card-tap row mt-4 pop" href="#tugas" style="border:2px solid var(--navy)">
        <span class="service-ic" style="width:46px;height:46px">${icons.route}</span>
        <span style="flex:1"><b style="display:block">Kamu punya tugas berjalan</b><span class="small muted">Jemput di ${esc(aktif.pickup_name)}</span></span>
        <span class="go">${icons.arrow}</span></a>` : ''

    if (!presensi.online) {
      $('#jumlah', el).textContent = '–'
      box.innerHTML = kosong('power', 'Kamu sedang offline', 'Nyalakan status online di atas agar pesanan penumpang muncul di sini.')
      return
    }
    if (pertama) box.innerHTML = skeleton(2, 150)
    const { data, error } = await sb.from('ride_orders').select('*').eq('status', 'menunggu').order('created_at')
    if (!masihAktif()) return
    if (error) { box.innerHTML = `<p class="note err">${icons.alert}${esc(pesanError(error))}</p>`; return }
    const baru = (data || []).filter((o) => !sudahLihat.has(o.id))
    if (!pertama && baru.length) { toast('Ada pesanan baru!', 'ok'); getar([200, 100, 200]) }
    $('#jumlah', el).textContent = data.length
    box.innerHTML = data.length
      ? data.map((o) => kartuPesanan(o, !pertama && baru.includes(o), !!aktif)).join('')
      : kosong('bell', 'Belum ada pesanan', 'Tetap online. Pesanan baru akan muncul otomatis dan HP akan bergetar.')
    data.forEach((o) => sudahLihat.add(o.id))
    pertama = false
  }

  function kartuPesanan(o, baru, sibukTugas) {
    const pos = presensi.posisi
    const keJemput = pos ? hitungJarak(pos, { lat: o.pickup_lat, lng: o.pickup_lng }) : null
    return `
      <div class="order-card ${baru ? 'new' : ''}" data-id="${o.id}">
        <div class="row-between" style="margin-bottom:12px"><span class="small muted">${kode(o.id)} · ${lalu(o.created_at)}</span><b style="font-size:18px;color:var(--navy)">${rupiah(o.fare)}</b></div>
        ${kartuRute(o)}
        <div class="order-meta">
          ${keJemput != null ? `<span class="badge">${icons.pin.replace('class="ic"', 'class="ic" style="width:14px;height:14px"')} ${jarak(keJemput)} ke penjemputan</span>` : ''}
          <span class="badge gray">Perjalanan ${jarak(o.distance_m)}</span>
        </div>
        <div class="grid-2">
          <button class="btn btn-ghost" data-tolak="${o.id}">Tolak</button>
          <button class="btn btn-primary" data-terima="${o.id}" ${sibukTugas ? 'disabled title="Selesaikan tugas dulu"' : ''}>Terima</button>
        </div>
      </div>`
  }

  $('#daftar', el).onclick = async (e) => {
    const t = e.target.closest('[data-terima]'), r = e.target.closest('[data-tolak]')
    if (t) {
      sibuk(t, true, 'Menerima...')
      const { error } = await sb.rpc('accept_ride', { p_id: t.dataset.terima })
      if (error) { sibuk(t, false); toast(pesanError(error), 'err'); muat(); return }
      toast('Pesanan diterima. Segera menuju titik jemput!', 'ok')
      location.hash = 'tugas'
    }
    if (r) {
      if (!(await konfirmasi({ judul: 'Tolak pesanan ini?', teks: 'Pesanan tidak akan muncul lagi untukmu. Pengemudi lain masih bisa menerimanya.', ya: 'Tolak', bahaya: true }))) return
      sibuk(r, true, 'Menolak...')
      const { error } = await sb.rpc('reject_ride', { p_id: r.dataset.tolak })
      if (error) { sibuk(r, false); return toast(pesanError(error), 'err') }
      const kartu = r.closest('.order-card')
      kartu.style.transition = 'all .35s'; kartu.style.opacity = '0'; kartu.style.transform = 'translateX(-30px)'
      setTimeout(muat, 350)
    }
  }

  // Dengarkan pesanan baru secara langsung (+ cek ulang tiap 15 detik)
  const kanal = sb.channel('ride-masuk-' + Math.random())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_orders' }, () => muat())
    .subscribe()
  const timer = setInterval(muat, 15000)
  await muat()

  return () => { lepasSaklar(); clearInterval(timer); sb.removeChannel(kanal) }
}

// ---------------------------------------------------------------------
//  TUGAS: perjalanan yang sedang dikerjakan
// ---------------------------------------------------------------------
const LANJUT = {
  diterima: { ke: 'tiba', label: 'Saya sudah tiba di titik jemput', judul: 'Menuju titik jemput', sub: 'Jemput penumpang di titik A.' },
  tiba: { ke: 'dalam_perjalanan', label: 'Penumpang naik — mulai perjalanan', judul: 'Menunggu penumpang', sub: 'Kamu sudah di titik jemput.' },
  dalam_perjalanan: { ke: 'selesai', label: 'Selesaikan perjalanan', judul: 'Antar ke tujuan', sub: 'Antar penumpang ke titik B.' }
}

export async function tugas({ el, masihAktif }) {
  el.innerHTML = skeleton(1, 130) + skeleton(1, 280)
  let { data: o } = await sb.from('ride_orders').select('*').eq('driver_id', uid()).in('status', TUGAS_AKTIF).limit(1).maybeSingle()
  if (!masihAktif()) return
  if (!o) {
    el.innerHTML = `<header class="page-head"><h1>Tugas</h1><p>Perjalanan yang sedang kamu kerjakan.</p></header>` +
      kosong('route', 'Belum ada tugas', 'Terima pesanan di halaman Pesanan untuk memulai.', '<a class="btn btn-primary" href="#beranda">Lihat pesanan masuk</a>')
    return
  }
  const { data: penumpang } = await sb.from('profiles').select('full_name,phone').eq('id', o.passenger_id).maybeSingle()
  if (!masihAktif()) return

  el.innerHTML = `
    <div id="kepala"></div>
    <div id="peringatan"></div>
    <div class="map-card mt-4"><div class="map tall" id="peta"></div></div>
    <div class="card mt-4"><div class="person">
      <div class="avatar">${esc(inisial(penumpang?.full_name))}</div>
      <div style="flex:1"><small class="muted strong">PENUMPANG</small><b style="display:block;font-size:16px">${esc(penumpang?.full_name || 'Penumpang')}</b>
        ${penumpang?.phone ? `<span class="small muted">${esc(penumpang.phone)}</span>` : ''}</div>
      ${penumpang?.phone ? `<a class="icon-btn" href="tel:${esc(penumpang.phone)}" title="Telepon">${icons.phone}</a>` : ''}
    </div></div>
    <div class="card mt-4">${kartuRute(o)}
      <div class="summary" style="margin-bottom:0"><div class="stat"><small>Jarak</small><b>${jarak(o.distance_m)}</b></div>
      <div class="stat"><small>Diterima</small><b>${o.accepted_at ? jam(o.accepted_at) : '-'}</b></div>
      <div class="stat hl"><small>Tarif tunai</small><b>${rupiah(o.fare)}</b></div></div></div>
    <div id="aksi" class="mt-4"></div>`

  const peta = buatPeta($('#peta', el))
  L.marker([o.pickup_lat, o.pickup_lng], { icon: ikon.A() }).addTo(peta)
  L.marker([o.dest_lat, o.dest_lng], { icon: ikon.B() }).addTo(peta)
  gambarRute(peta, [{ lat: o.pickup_lat, lng: o.pickup_lng }, { lat: o.dest_lat, lng: o.dest_lng }])
  let saya = null
  pasKan(peta, [presensi.posisi && [presensi.posisi.lat, presensi.posisi.lng], [o.pickup_lat, o.pickup_lng], [o.dest_lat, o.dest_lng]])

  function gambar() {
    const p = presensi.posisi
    if (p) { if (saya) geserHalus(saya, [p.lat, p.lng]); else saya = L.marker([p.lat, p.lng], { icon: ikon.motor(), zIndexOffset: 1000 }).addTo(peta) }

    if (o.status === 'dibatalkan') {
      $('#kepala', el).innerHTML = `<div class="status-hero err"><small>PESANAN DIBATALKAN</small><h2>Penumpang membatalkan</h2><p>Tidak perlu menuju titik jemput.</p></div>`
      $('#aksi', el).innerHTML = `<a class="btn btn-primary btn-lg" href="#beranda">Kembali ke pesanan masuk</a>`
      return
    }
    if (o.status === 'selesai') {
      $('#kepala', el).innerHTML = `<div class="status-hero ok"><small>PERJALANAN SELESAI</small><h2>${rupiah(o.fare)}</h2><p>Terima pembayaran tunai dari penumpang. Kerja bagus!</p></div>`
      $('#aksi', el).innerHTML = `<a class="btn btn-primary btn-lg" href="#beranda">Cari pesanan berikutnya</a>`
      return
    }
    const L1 = LANJUT[o.status]
    const target = o.status === 'dalam_perjalanan' ? { lat: o.dest_lat, lng: o.dest_lng } : { lat: o.pickup_lat, lng: o.pickup_lng }
    const m = p ? hitungJarak(p, target) : null
    $('#kepala', el).innerHTML = `
      <div class="status-hero"><small>${kode(o.id)}</small><h2>${L1.judul}</h2><p>${L1.sub}</p>
        ${m != null ? `<div class="eta"><b>${estimasiMenit(m)}</b><span>menit · ${jarak(m)}</span></div>` : ''}</div>`
    $('#peringatan', el).innerHTML = presensi.online ? '' :
      `<div class="note warn mt-3">${icons.alert}<span>Kamu offline — penumpang tidak bisa melihat posisimu. <button class="link-btn" id="on">Nyalakan online</button></span></div>`
    const on = $('#on', el)
    if (on) on.onclick = () => presensi.nyalakan(uid()).then(() => toast('Kamu online.', 'ok')).catch((e) => toast(e.message, 'err'))
    if (!$('#lanjut', el) || $('#lanjut', el).dataset.s !== o.status) {
      $('#aksi', el).innerHTML = `
        <a class="btn btn-soft" target="_blank" rel="noopener" href="${tautanGmaps(target.lat, target.lng)}">${icons.nav} Navigasi ke ${o.status === 'dalam_perjalanan' ? 'tujuan' : 'titik jemput'}</a>
        <button class="btn btn-primary btn-lg mt-3" id="lanjut" data-s="${o.status}">${L1.label}</button>`
      $('#lanjut', el).onclick = async (e) => {
        const b = e.currentTarget
        if (L1.ke === 'selesai' && !(await konfirmasi({ judul: 'Selesaikan perjalanan?', teks: `Pastikan penumpang sudah sampai dan membayar ${rupiah(o.fare)}.`, ya: 'Ya, selesai' }))) return
        sibuk(b, true, 'Menyimpan...')
        const { data, error } = await sb.rpc('advance_ride', { p_id: o.id, p_status: L1.ke })
        if (error) { sibuk(b, false); return toast(pesanError(error), 'err') }
        o = data; getar(80); gambar()
      }
    }
  }

  const lepas = presensi.dengar(gambar)
  const kanal = sb.channel('tugas-' + o.id + Math.random())
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ride_orders', filter: `id=eq.${o.id}` }, (p) => {
      if (p.new.status === 'dibatalkan' && o.status !== 'dibatalkan') { toast('Penumpang membatalkan pesanan.', 'err'); getar([300, 100, 300]) }
      o = p.new; gambar()
    }).subscribe()
  gambar()
  return () => { lepas(); sb.removeChannel(kanal); peta.remove() }
}

// ---------------------------------------------------------------------
//  RIWAYAT & PENDAPATAN
// ---------------------------------------------------------------------
export async function riwayat({ el, masihAktif }) {
  el.innerHTML = `<header class="page-head"><h1>Pendapatan</h1><p>Ringkasan perjalanan yang sudah kamu selesaikan.</p></header><div id="isi">${skeleton(1, 110)}${skeleton(3, 90)}</div>`
  const { data } = await sb.from('ride_orders').select('*').eq('driver_id', uid()).eq('status', 'selesai').order('finished_at', { ascending: false }).limit(100)
  if (!masihAktif()) return
  const hariIni = new Date().toDateString()
  const minggu = Date.now() - 7 * 864e5
  const sum = (arr) => arr.reduce((a, o) => a + o.fare, 0)
  const hari = (data || []).filter((o) => new Date(o.finished_at).toDateString() === hariIni)
  const pekan = (data || []).filter((o) => new Date(o.finished_at) > minggu)
  $('#isi', el).innerHTML = `
    <div class="status-hero ok"><small>HARI INI</small><h2>${rupiah(sum(hari))}</h2><p>${hari.length} perjalanan selesai</p></div>
    <div class="summary" style="grid-template-columns:1fr 1fr"><div class="stat"><small>7 hari terakhir</small><b>${rupiah(sum(pekan))}</b></div><div class="stat"><small>Jumlah perjalanan</small><b>${pekan.length}</b></div></div>
    <h2 class="section-title">Perjalanan terakhir</h2>
    ${data?.length ? `<div class="list">${data.slice(0, 30).map((o) => `
      <div class="list-item" style="cursor:default"><span class="num">${icons.check}</span>
        <span><b>${esc(o.pickup_name)} → ${esc(o.dest_name)}</b><small>${tanggal(o.finished_at)} · ${jam(o.finished_at)} · ${jarak(o.distance_m)}</small></span>
        <span class="end"><b style="color:var(--ok)">${rupiah(o.fare)}</b></span></div>`).join('')}</div>`
      : kosong('wallet', 'Belum ada pendapatan', 'Perjalanan yang selesai akan tercatat di sini.')}`
}
