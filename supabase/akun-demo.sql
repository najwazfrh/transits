-- =====================================================================
--  transITS — AKUN DEMO (untuk presentasi)
--  Cara pakai: Supabase > SQL Editor > New query > tempel isi file ini > Run.
--  Aman dijalankan berkali-kali (kalau akunnya sudah ada, hanya diperbarui).
--
--  Membuat 3 akun yang langsung aktif (tidak perlu konfirmasi email,
--  pengemudi langsung disetujui):
--    demo.penumpang@transits.test  → web Penumpang
--    demo.ride@transits.test       → web Pengemudi ITS Ride
--    demo.shuttle@transits.test    → web Pengemudi BuggyCar
--  Kata sandi ketiganya sama, lihat DEMO_SANDI di shared/demo.js
--  (kalau kamu ganti di sana, ganti juga di baris "sandi" di bawah).
-- =====================================================================
do $$
declare
  sandi text := 'DemoTransITS#2026';
  a   record;
  uid uuid;
begin
  for a in
    select * from (values
      ('demo.penumpang@transits.test', 'Penumpang Demo',          'penumpang',      '081200000001', null,          null),
      ('demo.ride@transits.test',      'Pengemudi Ride Demo',     'driver_ride',    '081200000002', 'L 1234 ITS',  'Honda Beat Hitam'),
      ('demo.shuttle@transits.test',   'Pengemudi BuggyCar Demo', 'driver_shuttle', '081200000003', 'BUGGY-01',    'BuggyCar ITS')
    ) t(email, nama, peran, hp, plat, kendaraan)
  loop
    select id into uid from auth.users where email = a.email;

    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change,
        email_change_token_current, phone_change_token, reauthentication_token)
      values (
        '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
        a.email, extensions.crypt(sandi, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', a.nama, 'role', a.peran, 'phone', a.hp,
                           'vehicle_plate', a.plat, 'vehicle_name', a.kendaraan),
        now(), now(), '', '', '', '', '', '', '');

      insert into auth.identities (id, user_id, provider_id, identity_data, provider,
                                   last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), uid, uid::text,
              jsonb_build_object('sub', uid::text, 'email', a.email, 'email_verified', true),
              'email', now(), now(), now());
    else
      update auth.users
         set encrypted_password = extensions.crypt(sandi, extensions.gen_salt('bf')),
             email_confirmed_at = coalesce(email_confirmed_at, now())
       where id = uid;
    end if;

    -- Profil (biasanya dibuat otomatis oleh trigger; ini untuk jaga-jaga)
    insert into public.profiles (id, full_name, phone, role, vehicle_plate, vehicle_name, approved)
    values (uid, a.nama, a.hp, a.peran::public.user_role, a.plat, a.kendaraan, true)
    on conflict (id) do update
      set full_name = excluded.full_name, phone = excluded.phone, role = excluded.role,
          vehicle_plate = excluded.vehicle_plate, vehicle_name = excluded.vehicle_name,
          approved = true;
  end loop;
end $$;

-- Cek hasilnya: harus muncul 3 baris dengan approved = true
select p.full_name, p.role, p.approved, u.email
from public.profiles p join auth.users u on u.id = p.id
where u.email like 'demo.%@transits.test';
