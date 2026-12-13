import bcrypt from 'bcryptjs'
import * as userRepository from '../repositories/userRepository.js'
import { formatUser, generateNextUserId } from '../utils/userFormatter.js'
import { ConflictError, NotFoundError } from '../../../exceptions/index.js'
import response from '../../../utils/response.js'

export const register = async (req, res) => {
  const { nama, email, password } = req.validate

  const existing = await userRepository.findUserByEmail(email)
  if (existing) {
    throw new ConflictError('Email sudah terdaftar')
  }

  const latest = await userRepository.findLatestUser()
  const id = generateNextUserId(latest?.id)
  const passwordHash = await bcrypt.hash(password, 10)

  const created = await userRepository.createUser({
    id,
    nama,
    email,
    passwordHash,
    role: 'owner',
  })

  return response(res, 201, 'Registrasi berhasil', {
    user: formatUser(created, { includeCreatedAt: true }),
  })
}

export const getMe = async (req, res) => {
  const user = await userRepository.findUserById(req.user.id)

  if (!user) {
    throw new NotFoundError('Pengguna tidak ditemukan')
  }

  return response(res, 200, 'Profil berhasil diambil', formatUser(user))
}
