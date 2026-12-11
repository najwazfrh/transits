// =====================================================================
//  ITS Ride (penumpang): pesan, pantau pengemudi live, riwayat
// =====================================================================
import { sb } from '../../../shared/supabase.js'
import { esc, icons, toast, sibuk, pesanError, konfirmasi, kosong, skeleton, kartuRute, rupiah, jarak, jam, tanggal, kode, inisial, $, $$ } from '../../../shared/ui.js'
import { buatPeta, ikon, geserHalus, pasKan, L } from '../../../shared/map.js'
import { hitungJarak, estimasiTarif, estimasiMenit, lokasiSaya } from '../../../shared/geo.js'
import { gambarRute } from '../../../shared/rute.js'
import { auth, RIDE_AKTIF } from './ctx.js'

// Isian formulir disimpan di sini supaya tidak hilang saat pindah halaman
const form = { mode: 'A', A: null, B: null }
export function setTujuanCepat(p) { form.B = { nama: p.nama, detail: p.detail, lat: p.lat, lng: p.lng }; form.mode = form.A ? 'B' : 'A' }

// ---------------------------------------------------------------------
//  1. FORMULIR PESAN
// ---------------------------------------------------------------------
export async function ride({ el, masihAktif }) {
  const uid = auth.state.session.user.id
  const { data: aktif } = await sb.from('ride_orders').select('id').eq('passenger_id', uid).in('status', RIDE_AKTIF).limit(1).maybeSingle()
  if (aktif) { location.replace('#pesanan/' + aktif.id); return }
  if (!masihAktif()) return

  el.innerHTML = `
    <header class="page-head"><h1>Pesan ITS Ride</h1><p>Ketuk peta atau pilih tempat untuk titik jemput dan tujuan.</p></header>
    <div class="map-card"><div class="map tall" id="peta"></div>
      <button class="icon-btn map-fab" id="saya" title="Pakai lokasi saya">${icons.locate}</button>
      <div class="map-hint" id="hint"></div></div>
    <div class="seg" id="seg"><span class="seg-ind"></span>
      <button data-m="A"><span class="pin-a">A</span>Titik jemput</button>
      <button data-m="B"><span class="pin-b">B</span>Tujuan</button></div>
    <div id="kartuA"></div><div id="kartuB"></div>
    <p class="small strong" style="margin:16px 0 8px">Pilih cepat</p>
    <div class="chips" id="cepat"><span class="skel" style="width:150px;height:36px"></span><span class="skel" style="width:120px;height:36px"></span></div>
    <div class="summary" id="ringkas"></div>
    <p class="vmsg" id="vmsg"></p>
    <button class="btn btn-primary btn-lg" id="pesan">${icons.motor} Pesan ITS Ride</button>
    <p class="tiny muted center mt-3">Bayar tunai ke pengemudi sesuai tarif yang tertera.</p>`

  const peta = buatPeta($('#peta', el))
  const penanda = { A: null, B: null }
  let garis = null, ruteKunci = '', meterJalan = null
  // Jarak yang dipakai: lewat jalan kalau sudah ada, kalau belum pakai garis lurus
  const jarakPakai = () => meterJalan ?? hitungJarak(form.A, form.B)

  // Kartu lokasi A / B
  function kartu(w) {
    const d = form[w]
    $('#kartu' + w, el).innerHTML = `
      <div class="loc-card ${form.mode === w ? 'active' : ''}" data-w="${w}">
        <div class="row-between"><b class="row" style="gap:8px"><span class="${w === 'A' ? 'pin-a' : 'pin-b'}" style="position:static">${w}</span>${w === 'A' ? 'Lokasi jemput' : 'Lokasi tujuan'}</b>
          ${d ? `<button class="link-btn small" data-hapus="${w}">Kosongkan</button>` : `<span class="small muted">Belum dipilih</span>`}</div>
        ${d ? `<input class="input" data-nama="${w}" value="${esc(d.nama)}" placeholder="Nama tempat (contoh: Gedung Informatika)">
               <textarea class="input" rows="2" data-detail="${w}" placeholder="Patokan: pintu, lobi, warna bangunan…">${esc(d.detail || '')}</textarea>`
             : `<p class="small muted">${w === 'A' ? 'Ketuk peta, pilih tempat, atau pakai lokasimu sekarang.' : 'Ketuk peta atau pilih tempat di bawah.'}</p>`}
      </div>`
  }

  function gambarPeta() {
    ;['A', 'B'].forEach((w) => {
      const d = form[w]
      if (!d) { penanda[w]?.remove(); penanda[w] = null; return }
      if (penanda[w]) penanda[w].setLatLng([d.lat, d.lng])
      else penanda[w] = L.marker([d.lat, d.lng], { icon: ikon[w](), draggable: true }).addTo(peta)
        .on('dragend', (e) => { const p = e.target.getLatLng(); form[w].lat = p.lat; form[w].lng = p.lng; gambarPeta(); periksa() })
    })
    const kunci = form.A && form.B ? [form.A.lat, form.A.lng, form.B.lat, form.B.lng].join() : ''
    if (kunci === ruteKunci) return
    ruteKunci = kunci; meterJalan = null
    garis?.hapus(); garis = null
    if (!kunci) return
    garis = gambarRute(peta, [form.A, form.B])
    garis.siap.then((h) => { if (h && ruteKunci === kunci) { meterJalan = h.meter; periksa() } })
  }

  function gambarSemua(fokus = true) {
    $('#seg', el).dataset.m = form.mode
    $$('#seg button', el).forEach((b) => b.classList.toggle('on', b.dataset.m === form.mode))
    $('#hint', el).textContent = form.mode === 'A' ? 'Ketuk peta untuk titik jemput (A)' : 'Ketuk peta untuk tujuan (B)'
    kartu('A'); kartu('B'); gambarPeta(); periksa()
    if (fokus) pasKan(peta, [form.A && [form.A.lat, form.A.lng], form.B && [form.B.lat, form.B.lng]].filter(Boolean))
  }

  function setLokasi(w, d) {
    form[w] = d
    if (w === 'A' && !form.B) form.mode = 'B'
    else if (w === 'B' && !form.A) form.mode = 'A'
    gambarSemua()
  }

  // Ketuk peta
  peta.on('click', (e) => setLokasi(form.mode, { nama: form[form.mode]?.nama || 'Titik pilihan di peta', detail: form[form.mode]?.detail || '', lat: e.latlng.lat, lng: e.latlng.lng }))

  $('#seg', el).onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) { form.mode = b.dataset.m; gambarSemua(false) } }
  el.addEventListener('click', (e) => {
    const h = e.target.closest('[data-hapus]')
    if (h) { form[h.dataset.hapus] = null; form.mode = h.dataset.hapus; gambarSemua(false); return }
    const k = e.target.closest('.loc-card')
    if (k && !e.target.closest('input,textarea,button') && form.mode !== k.dataset.w) { form.mode = k.dataset.w; gambarSemua(false) }
  })
  el.addEventListener('input', (e) => {
    const n = e.target.dataset.nama, d = e.target.dataset.detail
    if (n && form[n]) { form[n].nama = e.target.value; periksa() }
    if (d && form[d]) form[d].detail = e.target.value
  })

  // Lokasi saya
  $('#saya', el).onclick = async (e) => {
    const b = e.currentTarget
    b.innerHTML = '<span class="spinner" style="border-color:#c9d6f2;border-top-color:var(--navy)"></span>'
    try {
      const p = await lokasiSaya()
      setLokasi('A', { nama: 'Lokasi saya saat ini', detail: form.A?.detail || '', lat: p.lat, lng: p.lng })
      toast('Titik jemput diatur ke lokasimu.', 'ok')
    } catch (err) { toast(err.message, 'err') }
    b.innerHTML = icons.locate
  }

  // Tempat cepat
  sb.from('places').select('*').order('nama').then(({ data }) => {
    if (!masihAktif()) return
    const box = $('#cepat', el)
    box.innerHTML = (data || []).map((p, i) => `<button class="chip" data-i="${i}">${esc(p.nama)}</button>`).join('')
    box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { const p = data[+b.dataset.i]; setLokasi(form.mode, { nama: p.nama, detail: p.detail, lat: p.lat, lng: p.lng }) } }
  })

  // Validasi + ringkasan
  function periksa() {
    const v = $('#vmsg', el), btn = $('#pesan', el), rk = $('#ringkas', el)
    const { A, B } = form
    let pesan = '', kelas = 'bad', ok = false
    const lurus = A && B ? hitungJarak(A, B) : 0
    const m = A && B ? jarakPakai() : 0
    if (!A && !B) { pesan = 'Pilih titik jemput dan tujuan untuk melihat tarif.'; kelas = 'info' }
    else if (!A) pesan = 'Isi lokasi penjemputan terlebih dahulu.'
    else if (!B) pesan = 'Isi lokasi tujuan terlebih dahulu.'
    else if (!A.nama.trim() || !B.nama.trim()) pesan = 'Beri nama lokasi agar pengemudi mudah menemukanmu.'
    else if (lurus < 50) pesan = 'Lokasi jemput dan tujuan harus berbeda.'
    else if (lurus > 15000) pesan = 'Jarak terlalu jauh untuk ITS Ride (maks. 15 km).'
    else { ok = true; kelas = 'ok'; pesan = '✓ Kedua lokasi lengkap dan berbeda.' }
    v.className = 'vmsg ' + kelas
    v.textContent = pesan
    btn.disabled = !ok
    rk.innerHTML = A && B && lurus >= 50 ? `
      <div class="stat"><small>Jarak</small><b>${jarak(m)}</b></div>
      <div class="stat"><small>Waktu</small><b>±${estimasiMenit(m)} mnt</b></div>
      <div class="stat hl"><small>Tarif</small><b>${rupiah(estimasiTarif(m))}</b></div>` : ''
  }

  // Pesan
  $('#pesan', el).onclick = async (e) => {
    const { A, B } = form
    const m = jarakPakai()
    const yakin = await konfirmasi({
      judul: 'Konfirmasi perjalanan',
      teks: 'Pastikan titik jemput dan tujuan sudah benar.',
      ya: `Pesan sekarang · ${rupiah(estimasiTarif(m))}`,
      batal: 'Ubah lagi',
      isi: `<div class="card mt-4" style="box-shadow:none;border:1.5px solid var(--line)">${kartuRute({ pickup_name: A.nama, pickup_detail: A.detail, dest_name: B.nama, dest_detail: B.detail })}</div>
            <div class="summary"><div class="stat"><small>Jarak</small><b>${jarak(m)}</b></div><div class="stat"><small>Waktu</small><b>±${estimasiMenit(m)} mnt</b></div><div class="stat hl"><small>Tarif</small><b>${rupiah(estimasiTarif(m))}</b></div></div>`
    })
    if (!yakin) return
    const btn = e.target.closest('button')
    sibuk(btn, true, 'Mengirim pesanan...')
    const isian = {
      p_pickup_name: A.nama.trim(), p_pickup_detail: A.detail || '', p_pickup_lat: A.lat, p_pickup_lng: A.lng,
      p_dest_name: B.nama.trim(), p_dest_detail: B.detail || '', p_dest_lat: B.lat, p_dest_lng: B.lng
    }
    // Kirim jarak lewat jalan supaya tarif sama dengan yang tampil.
    // (Kalau database belum diperbarui dengan supabase/update-rute-jalan.sql, kirim tanpa jarak.)
    let { data, error } = await sb.rpc('create_ride', meterJalan ? { ...isian, p_road_m: Math.round(meterJalan) } : isian)
    if (error && meterJalan && (error.code === 'PGRST202' || /p_road_m/.test(error.message || ''))) {
      ({ data, error } = await sb.rpc('create_ride', isian))
    }
    if (error) { sibuk(btn, false); toast(pesanError(error), 'err'); return }
    form.A = null; form.B = null; form.mode = 'A'
    toast('Pesanan terkirim! Mencari pengemudi…', 'ok')
    location.hash = 'pesanan/' + data.id
  }

  gambarSemua()
  return () => peta.remove()
}

// ---------------------------------------------------------------------
//  2. STATUS PESANAN (live)
// ---------------------------------------------------------------------
const LANGKAH = ['menunggu', 'diterima', 'tiba', 'dalam_perjalanan', 'selesai']
const NAMA_LANGKAH = ['Dipesan', 'Diterima', 'Pengemudi tiba', 'Di jalan', 'Selesai']

export async function pesanan({ el, params, masihAktif }) {
  const id = params[0]
  el.innerHTML = skeleton(1, 150) + skeleton(1, 260) + skeleton(2, 80)
  const { data: awal } = await sb.from('ride_orders').select('*').eq('id', id).maybeSingle()
  if (!masihAktif()) return
  if (!awal) { el.innerHTML = kosong('alert', 'Pesanan tidak ditemukan', 'Mungkin tautannya salah.', '<a class="btn btn-primary" href="#ride">Pesan baru</a>'); return }

  let o = awal, pengemudi = null, posisi = null, kanalPos = null, online = null
  el.innerHTML = `
    <a class="back-link" href="#beranda">${icons.left} Beranda</a>
    <div id="kepala"></div>
    <div class="card mt-4" style="padding:14px 10px 8px"><div class="timeline" id="tl"></div></div>
    <div class="map-card mt-4"><div class="map" id="peta"></div></div>
    <div id="sopir"></div>
    <div class="card mt-4"><div class="row-between" style="margin-bottom:12px"><b>Detail perjalanan</b><span class="badge gray">${kode(o.id)}</span></div>
      ${kartuRute(o)}
      <div class="summary" style="margin-bottom:0"><div class="stat"><small>Jarak</small><b>${jarak(o.distance_m)}</b></div>
      <div class="stat"><small>Dipesan</small><b>${jam(o.created_at)}</b></div><div class="stat hl"><small>Tarif</small><b>${rupiah(o.fare)}</b></div></div></div>
    <div id="aksi" class="mt-4"></div>`

  const peta = buatPeta($('#peta', el))
  L.marker([o.pickup_lat, o.pickup_lng], { icon: ikon.A() }).addTo(peta)
  L.marker([o.dest_lat, o.dest_lng], { icon: ikon.B() }).addTo(peta)
  gambarRute(peta, [{ lat: o.pickup_lat, lng: o.pickup_lng }, { lat: o.dest_lat, lng: o.dest_lng }])
  let motor = null
  pasKan(peta, [[o.pickup_lat, o.pickup_lng], [o.dest_lat, o.dest_lng]])

  async function muatPengemudi() {
    if (!o.driver_id || pengemudi?.id === o.driver_id) return
    const { data } = await sb.from('profiles').select('id,full_name,phone,vehicle_plate,vehicle_name').eq('id', o.driver_id).maybeSingle()
    pengemudi = data
    const { data: pos } = await sb.from('driver_status').select('*').eq('driver_id', o.driver_id).maybeSingle()
    if (pos) posisi = pos
    if (kanalPos) sb.removeChannel(kanalPos)
    kanalPos = sb.channel('pos-' + o.driver_id + Math.random())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_status', filter: `driver_id=eq.${o.driver_id}` }, (p) => { posisi = p.new; gambar() })
      .subscribe()
    gambar()
  }

  async function cekOnline() {
    const { data } = await sb.rpc('count_online', { p_kind: 'ride' })
    online = data ?? 0
    if (o.status === 'menunggu') gambar()
  }

  function gambar() {
    const s = o.status
    const iLangkah = LANGKAH.indexOf(s)
    // Perkiraan waktu
    let eta = ''
    if (posisi?.lat && (s === 'diterima' || s === 'dalam_perjalanan')) {
      const tujuan = s === 'diterima' ? { lat: o.pickup_lat, lng: o.pickup_lng } : { lat: o.dest_lat, lng: o.dest_lng }
      const m = hitungJarak(posisi, tujuan)
      eta = `<div class="eta"><b>${estimasiMenit(m)}</b><span>menit · ${jarak(m)}</span></div>`
    }
    const teks = {
      menunggu: ['MENCARI PENGEMUDI', 'Pesanan terkirim', online === 0 ? 'Belum ada pengemudi online. Tunggu sebentar atau batalkan.' : `${online ?? '…'} pengemudi online sedang melihat pesananmu.`],
      diterima: ['PENGEMUDI DITEMUKAN', 'Menuju titik jemput', 'Bersiap di titik jemput, ya.'],
      tiba: ['PENGEMUDI SUDAH TIBA', 'Temui pengemudimu', 'Pengemudi menunggu di titik jemput.'],
      dalam_perjalanan: ['DALAM PERJALANAN', 'Menuju tujuan', 'Nikmati perjalananmu.'],
      selesai: ['PERJALANAN SELESAI', 'Sampai tujuan', `Total ${rupiah(o.fare)}. Terima kasih sudah naik ITS Ride!`],
      ditolak: ['PESANAN DITOLAK', 'Belum ada pengemudi', 'Pengemudi yang online tidak dapat menerima pesanan ini. Coba pesan lagi.'],
      dibatalkan: ['PESANAN DIBATALKAN', 'Pesanan dibatalkan', 'Kamu bisa membuat pesanan baru kapan saja.']
    }[s]
    $('#kepala', el).innerHTML = `
      <div class="status-hero ${s === 'selesai' ? 'ok' : s === 'ditolak' || s === 'dibatalkan' ? 'err' : ''}">
        <small>${teks[0]}</small><h2>${esc(teks[1])}</h2><p>${esc(teks[2])}</p>
        ${s === 'menunggu' ? `<div class="radar"><i></i><i></i><i></i><span>${icons.motor}</span></div>` : eta}
      </div>`

    // Garis waktu
    const isi = iLangkah < 0 ? 0 : (iLangkah / (LANGKAH.length - 1)) * 100
    $('#tl', el).innerHTML = `<span class="fill" style="width:calc((100% - 20px) * ${isi / 100})"></span>` +
      NAMA_LANGKAH.map((n, i) => `<div class="tl-step ${i < iLangkah || s === 'selesai' ? 'done' : i === iLangkah ? 'now' : ''}"><i></i><span>${n}</span></div>`).join('')

    // Pengemudi
    $('#sopir', el).innerHTML = pengemudi ? `
      <div class="card mt-4 pop"><div class="person">
        <div class="avatar">${esc(inisial(pengemudi.full_name))}</div>
        <div style="flex:1"><b style="font-size:16px">${esc(pengemudi.full_name)}</b>
          <p class="small muted">${esc(pengemudi.vehicle_name || 'Motor')} · <span class="plate">${esc(pengemudi.vehicle_plate || '-')}</span></p></div>
        ${pengemudi.phone ? `<a class="icon-btn" href="tel:${esc(pengemudi.phone)}" title="Telepon">${icons.phone}</a>` : ''}
      </div>${pengemudi.phone ? `<p class="tiny muted mt-2">No. HP: ${esc(pengemudi.phone)}</p>` : ''}</div>` : ''

    // Penanda motor live
    const tampilMotor = posisi?.lat && ['diterima', 'tiba', 'dalam_perjalanan'].includes(s)
    if (tampilMotor) {
      if (motor) geserHalus(motor, [posisi.lat, posisi.lng])
      else { motor = L.marker([posisi.lat, posisi.lng], { icon: ikon.motor(), zIndexOffset: 1000 }).addTo(peta); pasKan(peta, [[posisi.lat, posisi.lng], [o.pickup_lat, o.pickup_lng], [o.dest_lat, o.dest_lng]]) }
    } else if (motor) { motor.remove(); motor = null }

    // Tombol
    const bisaBatal = ['menunggu', 'diterima', 'tiba'].includes(s)
    const selesai = ['selesai', 'ditolak', 'dibatalkan'].includes(s)
    $('#aksi', el).innerHTML = bisaBatal
      ? `<button class="btn btn-ghost" id="batal">Batalkan pesanan</button>`
      : selesai ? `<div class="stack"><button class="btn btn-primary btn-lg" id="lagi">Pesan perjalanan baru</button><a class="btn btn-ghost" href="#beranda">Ke Beranda</a></div>` : ''
    const b = $('#batal', el)
    if (b) b.onclick = async () => {
      if (!(await konfirmasi({ judul: 'Batalkan pesanan?', teks: 'Pengemudi akan diberi tahu dan pesanan tidak dilanjutkan.', ya: 'Ya, batalkan', batal: 'Pertahankan pesanan', bahaya: true }))) return
      sibuk(b, true, 'Membatalkan...')
      const { data, error } = await sb.rpc('cancel_ride', { p_id: o.id })
      if (error) { sibuk(b, false); return toast(pesanError(error), 'err') }
      o = data; gambar(); toast('Pesanan dibatalkan.')
    }
    const l = $('#lagi', el)
    if (l) l.onclick = () => { form.A = { nama: o.pickup_name, detail: o.pickup_detail, lat: o.pickup_lat, lng: o.pickup_lng }; form.B = { nama: o.dest_name, detail: o.dest_detail, lat: o.dest_lat, lng: o.dest_lng }; location.hash = 'ride' }
  }

  // Dengarkan perubahan pesanan secara langsung
  const kanal = sb.channel('order-' + id + Math.random())
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ride_orders', filter: `id=eq.${id}` }, (p) => {
      const lama = o.status
      o = p.new
      if (lama !== o.status) {
        const pesan = { diterima: 'Pengemudi menerima pesananmu!', tiba: 'Pengemudi sudah tiba di titik jemput.', dalam_perjalanan: 'Perjalanan dimulai.', selesai: 'Perjalanan selesai. Terima kasih!', ditolak: 'Maaf, pesanan ditolak.' }[o.status]
        if (pesan) toast(pesan, o.status === 'ditolak' ? 'err' : 'ok')
        try { navigator.vibrate?.(200) } catch {}
      }
      muatPengemudi(); gambar()
    }).subscribe()

  gambar()
  muatPengemudi()
  cekOnline()
  const timer = setInterval(cekOnline, 20000)

  return () => {
    clearInterval(timer)
    sb.removeChannel(kanal)
    if (kanalPos) sb.removeChannel(kanalPos)
    peta.remove()
  }
}

// ---------------------------------------------------------------------
//  3. RIWAYAT
// ---------------------------------------------------------------------
const BADGE = { menunggu: ['', 'Menunggu'], diterima: ['', 'Diterima'], tiba: ['', 'Pengemudi tiba'], dalam_perjalanan: ['', 'Di jalan'], selesai: ['ok', 'Selesai'], ditolak: ['err', 'Ditolak'], dibatalkan: ['gray', 'Dibatalkan'] }

export async function riwayat({ el, masihAktif }) {
  el.innerHTML = `<a class="back-link" href="#profil">${icons.left} Profil</a>
    <header class="page-head"><h1>Riwayat perjalanan</h1><p>30 pesanan ITS Ride terakhirmu.</p></header>
    <div id="isi">${skeleton(4, 96)}</div>`
  const { data } = await sb.from('ride_orders').select('*').eq('passenger_id', auth.state.session.user.id).order('created_at', { ascending: false }).limit(30)
  if (!masihAktif()) return
  $('#isi', el).innerHTML = data?.length
    ? data.map((o) => `
      <a class="card card-tap" href="#pesanan/${o.id}" style="display:block">
        <div class="row-between" style="margin-bottom:10px"><span class="small muted">${tanggal(o.created_at)} · ${jam(o.created_at)}</span>
          <span class="badge ${BADGE[o.status][0]}">${BADGE[o.status][1]}</span></div>
        ${kartuRute({ ...o, pickup_detail: '', dest_detail: '' })}
        <div class="row-between mt-3"><span class="small muted">${jarak(o.distance_m)}</span><b>${rupiah(o.fare)}</b></div>
      </a>`).join('')
    : kosong('history', 'Belum ada perjalanan', 'Pesanan ITS Ride kamu akan muncul di sini.', '<a class="btn btn-primary" href="#ride">Pesan ITS Ride</a>')
}
