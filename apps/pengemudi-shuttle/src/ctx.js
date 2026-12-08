// Data bersama web Pengemudi BuggyCar (ITS Shuttle)
import { buatAuth } from '../../../shared/auth.js'
import { buatPresensi } from '../../../shared/presence.js'
export const auth = buatAuth({ peran: 'driver_shuttle', judulApp: 'Pengemudi BuggyCar' })
export const presensi = buatPresensi('shuttle')
