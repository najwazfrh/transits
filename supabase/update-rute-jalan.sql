-- =====================================================================
--  transITS — PEMBARUAN: tarif ITS Ride dihitung dari jarak LEWAT JALAN
--  Cara pakai: Supabase > SQL Editor > kosongkan > tempel isi file ini > Run.
--  Aman dijalankan berkali-kali. Data pesanan lama tidak berubah.
--
--  Sebelumnya tarif dihitung dari garis lurus A→B. Sekarang web penumpang
--  mengirim jarak rute jalan (p_road_m). Supaya tidak bisa diakali, database
--  hanya menerima jarak jalan antara 1x sampai 4x jarak garis lurus.
-- =====================================================================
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
  -- Jarak lewat jalan (kalau dikirim), dibatasi 1x–4x garis lurus
  jarak := case when p_road_m is null then d else least(greatest(p_road_m, d), d * 4) end;
  insert into ride_orders (passenger_id, pickup_name, pickup_detail, pickup_lat, pickup_lng,
                           dest_name, dest_detail, dest_lat, dest_lng, distance_m, fare)
  values (auth.uid(), trim(p_pickup_name), coalesce(p_pickup_detail, ''), p_pickup_lat, p_pickup_lng,
          trim(p_dest_name), coalesce(p_dest_detail, ''), p_dest_lat, p_dest_lng, round(jarak)::int, fare_for(jarak))
  returning * into o;
  return o;
end $$;

grant execute on function public.create_ride(text, text, float8, float8, text, text, float8, float8, float8) to authenticated;

-- Supaya web langsung mengenali perubahan ini
notify pgrst, 'reload schema';
