import { sb } from '../../../shared/supabase.js'
import { esc, icons, kode, $ } from '../../../shared/ui.js'
import { ilustrasiMotor } from '../../../shared/art.js'
import { auth, RIDE_AKTIF } from './ctx.js'
import { setTujuanCepat } from './ride.js'

const LABEL = { menunggu: 'Mencari pengemudi', diterima: 'Pengemudi menuju kamu', tiba: 'Pengemudi sudah tiba', dalam_perjalanan: 'Dalam perjalanan' }

export async function beranda({ el, masihAktif }) {
  const nama = auth.state.profil?.full_name?.split(' ')[0]
  const jam = new Date().getHours()
  const sapa = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam'
  el.innerHTML = `
    <section class="hero" style="margin-top:6px">
      <p class="hero-hi">${sapa}${nama ? ', ' + esc(nama) : ''}</p>
      <h1 class="hero-title">Mau ke mana hari ini?</h1>
      <p class="hero-sub">Keliling kampus naik BuggyCar atau ITS Ride.</p>
      <div class="hero-art">${ilustrasiMotor()}</div>
    </section>
    <div id="aktif"></div>
    <h2 class="section-title">Pilih layanan</h2>
    <div>
      <a class="service" href="#shuttle">
        <span class="service-ic">${icons.bus}</span>
        <span><h3>ITS Shuttle</h3><p>Lihat posisi BuggyCar & minta jemput di shelter.</p></span>
        <span class="go">${icons.arrow}</span></a>
      <a class="service" href="#ride">
        <span class="service-ic" style="background:var(--yel-50)">${icons.motor}</span>
        <span><h3>ITS Ride</h3><p>Diantar motor dari titik jemput sampai tujuan.</p></span>
        <span class="go">${icons.arrow}</span></a>
    </div>
    <h2 class="section-title">Tujuan populer</h2>
    <div class="chips" id="populer"><span class="skel" style="width:140px;height:36px"></span><span class="skel" style="width:110px;height:36px"></span><span class="skel" style="width:160px;height:36px"></span></div>`

  // Tujuan populer -> langsung isi tujuan di form Ride
  sb.from('places').select('*').order('nama').then(({ data }) => {
    if (!masihAktif()) return
    const box = $('#populer', el)
    box.innerHTML = (data || []).map((p, i) => `<button class="chip" data-i="${i}">${icons.pin.replace('class="ic"', 'class="ic" style="width:15px;height:15px;vertical-align:-3px"')} ${esc(p.nama)}</button>`).join('')
      || '<p class="muted small">Belum ada data tempat.</p>'
    box.onclick = (e) => {
      const b = e.target.closest('[data-i]')
      if (!b) return
      setTujuanCepat(data[+b.dataset.i])
      location.hash = 'ride'
    }
  })

  // Pesanan / permintaan yang sedang berjalan
  if (!auth.state.session) return
  const uid = auth.state.session.user.id
  const [r1, r2] = await Promise.all([
    sb.from('ride_orders').select('id,status,dest_name').eq('passenger_id', uid).in('status', RIDE_AKTIF).maybeSingle(),
    sb.from('shuttle_requests').select('id,status,shelters(nama)').eq('passenger_id', uid).in('status', ['menunggu', 'diakui']).maybeSingle()
  ])
  if (!masihAktif()) return
  let html = ''
  if (r1.data) html += `
    <a class="card card-tap row mt-4 pop" href="#pesanan/${r1.data.id}" style="border:2px solid var(--navy)">
      <span class="service-ic" style="width:46px;height:46px">${icons.motor}</span>
      <span style="flex:1"><small class="muted strong">ITS RIDE ${kode(r1.data.id)}</small><b style="display:block">${LABEL[r1.data.status]}</b><span class="small muted">Ke ${esc(r1.data.dest_name)}</span></span>
      <span class="badge"><span class="dot live"></span>Live</span></a>`
  if (r2.data) html += `
    <a class="card card-tap row mt-4 pop" href="#shuttle">
      <span class="service-ic" style="width:46px;height:46px">${icons.bus}</span>
      <span style="flex:1"><small class="muted strong">JEMPUT SHELTER</small><b style="display:block">${esc(r2.data.shelters?.nama || '')}</b>
      <span class="small muted">${r2.data.status === 'diakui' ? 'Pengemudi sudah tahu kamu menunggu' : 'Menunggu respons pengemudi'}</span></span>
      <span class="badge ${r2.data.status === 'diakui' ? 'ok' : ''}">${r2.data.status === 'diakui' ? 'Diakui' : 'Terkirim'}</span></a>`
  $('#aktif', el).innerHTML = html
}
