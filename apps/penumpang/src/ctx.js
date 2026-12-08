// Data bersama web Penumpang
import { buatAuth } from '../../../shared/auth.js'
export const auth = buatAuth({ peran: 'penumpang', judulApp: 'Penumpang' })
export const RIDE_AKTIF = ['menunggu', 'diterima', 'tiba', 'dalam_perjalanan']
