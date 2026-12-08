// Halaman profil (dipakai ketiga web)
import { sb } from './supabase.js'
import { NAMA_PERAN } from './auth.js'
import { esc, icons, inisial, toast, sibuk, pesanError, konfirmasi, $ } from './ui.js'

export function halamanProfil(auth, { kolomKendaraan = false, tautan = [] } = {}) {
  return async ({ el }) => {
    const p = auth.state.profil || {}
    const email = auth.state.session?.user?.email || ''
    el.innerHTML = `
      <header class="page-head"><h1>Profil saya</h1><p>Kelola akun dan data dirimu.</p></header>
      <div class="card">
        <div class="person">
          <div class="avatar" style="width:60px;height:60px;font-size:21px;border-radius:18px">${esc(inisial(p.full_name))}</div>
          <div><h2 style="font-size:19px;font-weight:800">${esc(p.full_name || 'Tanpa nama')}</h2>
          <p class="muted small">${esc(email)}</p>
          <span class="badge ${p.approved ? 'ok' : 'warn'} mt-2">${esc(NAMA_PERAN[p.role] || '')}${p.role !== 'penumpang' ? (p.approved ? ' · aktif' : ' · menunggu') : ''}</span></div>
        </div>
      </div>
      <form class="card" id="f">
        <h3 class="card-title" style="margin-bottom:12px">Data diri</h3>
        <label class="field"><span>Nama lengkap</span><input class="input" id="nama" value="${esc(p.full_name)}" required></label>
        <label class="field"><span>Nomor HP (WhatsApp)</span><input class="input" id="hp" type="tel" value="${esc(p.phone || '')}" placeholder="08xxxxxxxxxx"></label>
        ${kolomKendaraan ? `
          <div class="grid-2">
            <label class="field"><span>${p.role === 'driver_shuttle' ? 'Nomor unit' : 'Plat nomor'}</span><input class="input" id="plat" value="${esc(p.vehicle_plate || '')}"></label>
            <label class="field"><span>Kendaraan</span><input class="input" id="kend" value="${esc(p.vehicle_name || '')}"></label>
          </div>` : ''}
        <button class="btn btn-primary" id="simpan">Simpan perubahan</button>
      </form>
      ${tautan.length ? `<div class="list mt-4">${tautan.map((t) => `<a class="list-item" href="#${t.href}"><span class="num">${icons[t.icon]}</span><b>${esc(t.label)}</b><span class="end muted">${icons.right}</span></a>`).join('')}</div>` : ''}
      <button class="btn btn-ghost mt-4" id="out">${icons.logout} Keluar</button>`

    $('#f', el).onsubmit = async (e) => {
      e.preventDefault()
      const btn = $('#simpan', el)
      const ubah = { full_name: $('#nama', el).value.trim(), phone: $('#hp', el).value.trim() || null }
      if (kolomKendaraan) { ubah.vehicle_plate = $('#plat', el).value.trim() || null; ubah.vehicle_name = $('#kend', el).value.trim() || null }
      if (!ubah.full_name) { toast('Nama tidak boleh kosong.', 'err'); return }
      sibuk(btn, true, 'Menyimpan...')
      const { error } = await sb.from('profiles').update(ubah).eq('id', p.id)
      sibuk(btn, false)
      if (error) return toast(pesanError(error), 'err')
      await auth.muatProfil()
      toast('Profil tersimpan.', 'ok')
    }
    $('#out', el).onclick = async () => {
      if (!(await konfirmasi({ judul: 'Keluar dari akun?', teks: 'Kamu perlu masuk lagi untuk memakai layanan.', ya: 'Keluar', bahaya: true }))) return
      await auth.keluar()
      toast('Kamu sudah keluar.')
    }
  }
}
