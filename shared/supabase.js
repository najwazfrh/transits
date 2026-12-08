// =====================================================================
//  Koneksi ke database Supabase
//  Alamat & kunci diambil dari file .env (lihat .env.example)
// =====================================================================
import { createClient } from '@supabase/supabase-js'
import { esc } from './ui.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const siap = Boolean(url && key && !url.includes('xxxxxxxx'))

export const sb = siap
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
    })
  : null

// Ditampilkan kalau file .env belum diisi
export function layarBelumSiap() {
  document.querySelector('#app').innerHTML = `
    <div class="setup card">
      <h1 class="h1">Database belum tersambung</h1>
      <p class="muted mt-2">File <code>.env</code> belum diisi. Ikuti langkah 3 di <b>PANDUAN.md</b>:</p>
      <ol class="small">
        <li>Salin file <code>.env.example</code> menjadi <code>.env</code> (di folder utama proyek).</li>
        <li>Isi dengan Project URL dan anon key dari Supabase &gt; Project Settings &gt; API.</li>
        <li>Matikan lalu jalankan lagi <code>npm run dev</code>.</li>
      </ol>
      <pre>VITE_SUPABASE_URL=https://abcd.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...</pre>
      <p class="tiny muted">Nilai sekarang: ${esc(url || '(kosong)')}</p>
    </div>`
}
