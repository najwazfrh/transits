-- =====================================================================
--  transITS — DATABASE
--  Cara pakai: Supabase > SQL Editor > New query > tempel SEMUA isi
--  file ini > klik "Run". Aman dijalankan ulang.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PERAN PENGGUNA
--    penumpang       = pemakai web Penumpang
--    driver_ride     = pengemudi motor ITS Ride
--    driver_shuttle  = pengemudi BuggyCar (ITS Shuttle)
-- ---------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('penumpang', 'driver_ride', 'driver_shuttle');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 2. TABEL
-- ---------------------------------------------------------------------

-- Data profil tiap akun (dibuat otomatis saat daftar)
create table if not exists public.profiles (
  id            uuid primary key references auth.users on delete cascade,
  full_name     text not null default '',
  phone         text,
  role          public.user_role not null default 'penumpang',
  vehicle_plate text,           -- plat nomor (khusus pengemudi)
  vehicle_name  text,           -- jenis kendaraan (khusus pengemudi)
  approved      boolean not null default false, -- pengemudi harus disetujui admin
  created_at    timestamptz not null default now()
);

-- Shelter BuggyCar (urutan = urutan rute)
create table if not exists public.shelters (
  id         serial primary key,
  urutan     int unique not null,
  nama       text not null,
  area       text not null default '',
  keterangan text not null default '',
  lat        double precision not null,
  lng        double precision not null
);

-- Lokasi populer untuk pilihan cepat ITS Ride
create table if not exists public.places (
  id     serial primary key,
  nama   text unique not null,
  detail text not null default '',
  lat    double precision not null,
  lng    double precision not null
);

-- Posisi GPS pengemudi yang sedang online (diperbarui terus dari HP pengemudi)
create table if not exists public.driver_status (
  driver_id  uuid primary key references public.profiles on delete cascade,
  kind       text not null check (kind in ('ride', 'shuttle')),
  is_online  boolean not null default false,
  lat        double precision,
  lng        double precision,
  heading    double precision,
  updated_at timestamptz not null default now()
);

-- Pesanan ITS Ride
create table if not exists public.ride_orders (
  id            uuid primary key default gen_random_uuid(),
  passenger_id  uuid not null references public.profiles on delete cascade,
  driver_id     uuid references public.profiles on delete set null,
  pickup_name   text not null,
  pickup_detail text not null default '',
  pickup_lat    double precision not null,
  pickup_lng    double precision not null,
  dest_name     text not null,
  dest_detail   text not null default '',
  dest_lat      double precision not null,
  dest_lng      double precision not null,
  distance_m    int not null,
  fare          int not null,
  status        text not null default 'menunggu'
                check (status in ('menunggu','diterima','tiba','dalam_perjalanan','selesai','ditolak','dibatalkan')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  accepted_at   timestamptz,
  arrived_at    timestamptz,
  started_at    timestamptz,
  finished_at   timestamptz,
  cancelled_at  timestamptz
);
create index if not exists ride_orders_status_idx on public.ride_orders (status, created_at);

-- Catatan pengemudi yang menolak pesanan (supaya pesanan tidak muncul lagi untuknya)
create table if not exists public.ride_rejections (
  order_id  uuid references public.ride_orders on delete cascade,
  driver_id uuid references public.profiles on delete cascade,
  primary key (order_id, driver_id)
);

-- Permintaan jemput di shelter (ITS Shuttle)
create table if not exists public.shuttle_requests (
  id           uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references public.profiles on delete cascade,
  shelter_id   int not null references public.shelters on delete cascade,
  driver_id    uuid references public.profiles on delete set null,
  status       text not null default 'menunggu'
               check (status in ('menunggu','diakui','selesai','dibatalkan')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. BUAT PROFIL OTOMATIS SAAT ADA AKUN BARU
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.user_role;
begin
  r := case new.raw_user_meta_data->>'role'
         when 'driver_ride' then 'driver_ride'::public.user_role
         when 'driver_shuttle' then 'driver_shuttle'::public.user_role
         else 'penumpang'::public.user_role end;
  insert into public.profiles (id, full_name, phone, role, vehicle_plate, vehicle_name, approved)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          new.raw_user_meta_data->>'phone',
          r,
          new.raw_user_meta_data->>'vehicle_plate',
          new.raw_user_meta_data->>'vehicle_name',
          r = 'penumpang')          -- penumpang langsung aktif, pengemudi menunggu persetujuan
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. FUNGSI BANTUAN
-- ---------------------------------------------------------------------
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function public.is_driver(k public.user_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = k and approved)
$$;

-- Jarak dua titik (meter)
create or replace function public.hav_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8 language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- RUMUS TARIF (ubah di sini kalau mau): Rp3.000 + Rp2.500/km, minimal Rp5.000, dibulatkan ke Rp500
-- Jangan lupa samakan dengan shared/geo.js
create or replace function public.fare_for(meters float8) returns int
language sql immutable as $$
  select greatest(5000, ceil((3000 + meters / 1000 * 2500) / 500) * 500)::int
$$;

-- Jumlah pengemudi online (dianggap online kalau mengirim GPS < 2 menit lalu)
create or replace function public.count_online(p_kind text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from driver_status s join profiles p on p.id = s.driver_id
  where s.kind = p_kind and s.is_online and s.updated_at > now() - interval '2 minutes' and p.approved
$$;

-- ---------------------------------------------------------------------
-- 5. AKSI ITS RIDE (semua perubahan pesanan lewat fungsi ini)
-- ---------------------------------------------------------------------
drop function if exists public.create_ride(text, text, float8, float8, text, text, float8, float8);
create or replace function public.create_ride(
  p_pickup_name text, p_pickup_detail text, p_pickup_lat float8, p_pickup_lng float8,
  p_dest_name text, p_dest_detail text, p_dest_lat float8, p_dest_lng float8,
  p_road_m float8 default null)
returns public.ride_orders language plpgsql security definer set search_path = public as $$
declare d float8; jarak float8; o ride_orders;
begin
  if my_role() is distinct from 'penumpang' then raise exception 'Hanya akun penumpang yang bisa memesan.'; end if;
  if coalesce(trim(p_pickup_name), '') = '' or coalesce(trim(p_dest_name), '') = '' then
    raise exception 'Lokasi jemput dan tujuan wajib diisi.'; end if;
  if exists (select 1 from ride_orders where passenger_id = auth.uid()
             and status in ('menunggu','diterima','tiba','dalam_perjalanan')) then
    raise exception 'Kamu masih punya pesanan yang berjalan.'; end if;
  d := hav_m(p_pickup_lat, p_pickup_lng, p_dest_lat, p_dest_lng);
  if d < 50 then raise exception 'Lokasi jemput dan tujuan harus berbeda.'; end if;
  if d > 15000 then raise exception 'Jarak terlalu jauh untuk ITS Ride (maks. 15 km).'; end if;
  -- Jarak lewat jalan (kalau dikirim web), dibatasi 1x-4x garis lurus
  jarak := case when p_road_m is null then d else least(greatest(p_road_m, d), d * 4) end;
  insert into ride_orders (passenger_id, pickup_name, pickup_detail, pickup_lat, pickup_lng,
                           dest_name, dest_detail, dest_lat, dest_lng, distance_m, fare)
  values (auth.uid(), trim(p_pickup_name), coalesce(p_pickup_detail, ''), p_pickup_lat, p_pickup_lng,
          trim(p_dest_name), coalesce(p_dest_detail, ''), p_dest_lat, p_dest_lng, round(jarak)::int, fare_for(jarak))
  returning * into o;
  return o;
end $$;

create or replace function public.accept_ride(p_id uuid)
returns public.ride_orders language plpgsql security definer set search_path = public as $$
declare o ride_orders;
begin
  if not is_driver('driver_ride') then raise exception 'Akun pengemudi belum disetujui admin.'; end if;
  if exists (select 1 from ride_orders where driver_id = auth.uid()
             and status in ('diterima','tiba','dalam_perjalanan')) then
    raise exception 'Selesaikan dulu tugas yang sedang berjalan.'; end if;
  update ride_orders set driver_id = auth.uid(), status = 'diterima', accepted_at = now(), updated_at = now()
  where id = p_id and status = 'menunggu' returning * into o;
  if o.id is null then raise exception 'Pesanan sudah diambil pengemudi lain atau dibatalkan.'; end if;
  return o;
end $$;

create or replace function public.reject_ride(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_driver('driver_ride') then raise exception 'Akun pengemudi belum disetujui admin.'; end if;
  insert into ride_rejections values (p_id, auth.uid()) on conflict do nothing;
  -- Kalau semua pengemudi yang online sudah menolak, pesanan dinyatakan ditolak
  select count(*) into n from driver_status s join profiles p on p.id = s.driver_id
  where s.kind = 'ride' and s.is_online and s.updated_at > now() - interval '2 minutes' and p.approved
    and not exists (select 1 from ride_rejections r where r.order_id = p_id and r.driver_id = s.driver_id);
  if n = 0 then
    update ride_orders set status = 'ditolak', updated_at = now() where id = p_id and status = 'menunggu';
  end if;
end $$;

create or replace function public.advance_ride(p_id uuid, p_status text)
returns public.ride_orders language plpgsql security definer set search_path = public as $$
declare o ride_orders;
begin
  select * into o from ride_orders where id = p_id and driver_id = auth.uid() for update;
  if o.id is null then raise exception 'Tugas tidak ditemukan.'; end if;
  if not ((o.status = 'diterima' and p_status = 'tiba')
       or (o.status = 'tiba' and p_status = 'dalam_perjalanan')
       or (o.status = 'dalam_perjalanan' and p_status = 'selesai')) then
    raise exception 'Status pesanan sudah berubah. Muat ulang halaman.'; end if;
  update ride_orders set status = p_status, updated_at = now(),
    arrived_at  = case when p_status = 'tiba' then now() else arrived_at end,
    started_at  = case when p_status = 'dalam_perjalanan' then now() else started_at end,
    finished_at = case when p_status = 'selesai' then now() else finished_at end
  where id = p_id returning * into o;
  return o;
end $$;

create or replace function public.cancel_ride(p_id uuid)
returns public.ride_orders language plpgsql security definer set search_path = public as $$
declare o ride_orders;
begin
  update ride_orders set status = 'dibatalkan', cancelled_at = now(), updated_at = now()
  where id = p_id and passenger_id = auth.uid() and status in ('menunggu','diterima','tiba')
  returning * into o;
  if o.id is null then raise exception 'Pesanan ini sudah tidak bisa dibatalkan.'; end if;
  return o;
end $$;

-- ---------------------------------------------------------------------
-- 6. AKSI ITS SHUTTLE
-- ---------------------------------------------------------------------
create or replace function public.request_shuttle(p_shelter_id int)
returns public.shuttle_requests language plpgsql security definer set search_path = public as $$
declare r shuttle_requests;
begin
  if my_role() is distinct from 'penumpang' then raise exception 'Hanya akun penumpang yang bisa meminta jemput.'; end if;
  if exists (select 1 from shuttle_requests where passenger_id = auth.uid() and status in ('menunggu','diakui')) then
    raise exception 'Kamu masih punya permintaan jemput yang aktif.'; end if;
  insert into shuttle_requests (passenger_id, shelter_id) values (auth.uid(), p_shelter_id) returning * into r;
  return r;
end $$;

create or replace function public.cancel_shuttle_request(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update shuttle_requests set status = 'dibatalkan', updated_at = now()
  where id = p_id and passenger_id = auth.uid() and status in ('menunggu','diakui');
end $$;

create or replace function public.ack_shuttle_request(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_driver('driver_shuttle') then raise exception 'Akun pengemudi belum disetujui admin.'; end if;
  update shuttle_requests set status = 'diakui', driver_id = auth.uid(), updated_at = now()
  where id = p_id and status = 'menunggu';
end $$;

create or replace function public.finish_shuttle_request(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_driver('driver_shuttle') then raise exception 'Akun pengemudi belum disetujui admin.'; end if;
  update shuttle_requests set status = 'selesai', driver_id = coalesce(driver_id, auth.uid()), updated_at = now()
  where id = p_id and status in ('menunggu','diakui');
end $$;

-- ---------------------------------------------------------------------
-- 7. KEAMANAN (Row Level Security): siapa boleh melihat apa
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.shelters         enable row level security;
alter table public.places           enable row level security;
alter table public.driver_status    enable row level security;
alter table public.ride_orders      enable row level security;
alter table public.ride_rejections  enable row level security;
alter table public.shuttle_requests enable row level security;

drop policy if exists "profil: lihat" on public.profiles;
create policy "profil: lihat" on public.profiles for select to authenticated using (
  id = auth.uid()
  or role <> 'penumpang'                                   -- nama & plat pengemudi boleh dilihat
  or exists (select 1 from ride_orders o                   -- pengemudi boleh lihat penumpangnya
             where o.passenger_id = profiles.id and o.driver_id = auth.uid())
);
drop policy if exists "profil: ubah sendiri" on public.profiles;
create policy "profil: ubah sendiri" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- Pengguna hanya boleh mengubah kolom ini (bukan role / approved)
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, vehicle_plate, vehicle_name) on public.profiles to authenticated;

drop policy if exists "shelter: semua" on public.shelters;
create policy "shelter: semua" on public.shelters for select to anon, authenticated using (true);
drop policy if exists "tempat: semua" on public.places;
create policy "tempat: semua" on public.places for select to anon, authenticated using (true);

drop policy if exists "posisi: lihat" on public.driver_status;
create policy "posisi: lihat" on public.driver_status for select to anon, authenticated using (
  kind = 'shuttle'                       -- posisi BuggyCar boleh dilihat semua orang
  or driver_id = auth.uid()
  or exists (select 1 from ride_orders o -- posisi motor hanya untuk penumpangnya
             where o.driver_id = driver_status.driver_id and o.passenger_id = auth.uid()
               and o.status in ('diterima','tiba','dalam_perjalanan'))
);
drop policy if exists "posisi: tambah" on public.driver_status;
create policy "posisi: tambah" on public.driver_status for insert to authenticated with check (
  driver_id = auth.uid() and (
    (kind = 'ride' and public.is_driver('driver_ride')) or
    (kind = 'shuttle' and public.is_driver('driver_shuttle'))));
drop policy if exists "posisi: ubah" on public.driver_status;
create policy "posisi: ubah" on public.driver_status for update to authenticated
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid() and (
    (kind = 'ride' and public.is_driver('driver_ride')) or
    (kind = 'shuttle' and public.is_driver('driver_shuttle'))));

drop policy if exists "ride: lihat" on public.ride_orders;
create policy "ride: lihat" on public.ride_orders for select to authenticated using (
  passenger_id = auth.uid()
  or driver_id = auth.uid()
  or (status = 'menunggu' and public.is_driver('driver_ride')
      and not exists (select 1 from ride_rejections r where r.order_id = ride_orders.id and r.driver_id = auth.uid()))
);
drop policy if exists "tolak: lihat sendiri" on public.ride_rejections;
create policy "tolak: lihat sendiri" on public.ride_rejections for select to authenticated using (driver_id = auth.uid());

drop policy if exists "shuttle: lihat" on public.shuttle_requests;
create policy "shuttle: lihat" on public.shuttle_requests for select to authenticated using (
  passenger_id = auth.uid() or public.is_driver('driver_shuttle')
);

-- Fungsi aksi boleh dipanggil oleh pengguna yang sudah masuk
grant execute on function public.create_ride(text,text,float8,float8,text,text,float8,float8,float8),
  public.accept_ride(uuid), public.reject_ride(uuid), public.advance_ride(uuid,text), public.cancel_ride(uuid),
  public.request_shuttle(int), public.cancel_shuttle_request(uuid),
  public.ack_shuttle_request(uuid), public.finish_shuttle_request(uuid) to authenticated;
grant execute on function public.count_online(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. REALTIME: perubahan tabel ini langsung terkirim ke web
-- ---------------------------------------------------------------------
do $$ begin alter publication supabase_realtime add table public.ride_orders;      exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.shuttle_requests; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.driver_status;    exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 9. DATA AWAL
--    !! KOORDINAT DI BAWAH MASIH PERKIRAAN. Cek di Google Maps:
--       klik kanan titik yang benar > klik angka koordinat (tersalin) > tempel di sini.
--       Angka pertama = lat, angka kedua = lng.
-- ---------------------------------------------------------------------
insert into public.shelters (urutan, nama, area, keterangan, lat, lng) values
  (1, 'Asrama',               'Area Asrama Mahasiswa',   'Titik awal',     -7.28870, 112.79520),
  (2, 'Masjid Manarul',       'Area Masjid Manarul Ilmi','Shelter antara', -7.28420, 112.79380),
  (3, 'Pintu Keluar Gerbang', 'Gerbang utama ITS',       'Shelter antara', -7.28600, 112.78990),
  (4, 'Teknik Lingkungan',    'Area Tekling',            'Shelter antara', -7.28050, 112.79430),
  (5, 'Rektorat',             'Area Rektorat',           'Shelter antara', -7.28250, 112.79510),
  (6, 'Kantin Pusat',         'Area Kantin Pusat',       'Titik akhir',    -7.28440, 112.79600)
on conflict (urutan) do update set nama = excluded.nama, area = excluded.area,
  keterangan = excluded.keterangan, lat = excluded.lat, lng = excluded.lng;

insert into public.places (nama, detail, lat, lng) values
  ('Gedung Teknik Informatika', 'Departemen Informatika. Pintu masuk utama.', -7.27960, 112.79730),
  ('Perpustakaan ITS',          'Gedung Perpustakaan. Lobi depan.',            -7.28160, 112.79580),
  ('Rektorat ITS',              'Gedung Rektorat. Lobi utama.',                -7.28250, 112.79510),
  ('Masjid Manarul Ilmi',       'Gerbang samping masjid.',                     -7.28420, 112.79380),
  ('Kantin Pusat ITS',          'Depan pintu masuk kantin.',                   -7.28440, 112.79600),
  ('Asrama Mahasiswa ITS',      'Depan pos satpam asrama.',                    -7.28870, 112.79520),
  ('Teknik Lingkungan',         'Halaman depan departemen.',                   -7.28050, 112.79430),
  ('Gerbang Utama ITS',         'Depan gerbang utama, Jl. Raya ITS.',          -7.28600, 112.78990)
on conflict (nama) do update set detail = excluded.detail, lat = excluded.lat, lng = excluded.lng;
