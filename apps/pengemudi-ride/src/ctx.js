// Data bersama web Pengemudi ITS Ride
import { buatAuth } from '../../../shared/auth.js'
import { buatPresensi } from '../../../shared/presence.js'
export const auth = buatAuth({ peran: 'driver_ride', judulApp: 'Pengemudi ITS Ride' })
export const presensi = buatPresensi('ride')
export const TUGAS_AKTIF = ['diterima', 'tiba', 'dalam_perjalanan']
