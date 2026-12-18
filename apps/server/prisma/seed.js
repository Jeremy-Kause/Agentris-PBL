import bcrypt from 'bcryptjs'
import * as userRepository from '../src/services/Users/repositories/userRepository.js'
import { generateNextUserId } from '../src/services/Users/utils/userFormatter.js'
import { createUserSchema } from '../src/services/Users/validation/schema.js'
import prisma from '../src/utils/prisma.js'

const OWNER_ENV = {
  nama: 'SEED_OWNER_NAMA',
  email: 'SEED_OWNER_EMAIL',
  password: 'SEED_OWNER_PASSWORD',
}

const readOwnerFromEnv = () => {
  const input = Object.fromEntries(
    Object.entries(OWNER_ENV).map(([field, envName]) => [field, process.env[envName]]),
  )
  const { error, value } = createUserSchema.validate(input, { abortEarly: false })

  if (error) {
    const details = error.details.map(
      ({ path, message }) => `- ${OWNER_ENV[path[0]]}: ${message}`,
    )
    throw new Error(`Data akun pemilik di .env belum sesuai:\n${details.join('\n')}`)
  }

  return value
}

const seedOwner = async () => {
  const { nama, email, password } = readOwnerFromEnv()

  // Akun yang sudah ada tidak diubah, supaya seed aman dijalankan berulang kali.
  const existing = await userRepository.findUserByEmail(email)
  if (existing) {
    console.log(`Akun ${email} sudah ada (${existing.id}, role ${existing.role}), tidak diubah.`)
    return
  }

  const latest = await userRepository.findLatestUser()
  const created = await userRepository.createUser({
    id: generateNextUserId(latest?.id),
    nama,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'owner',
  })

  console.log(`Akun pemilik ${created.email} berhasil dibuat (${created.id}).`)
}

try {
  await seedOwner()
} catch (error) {
  console.error(`Seed gagal. ${error.message}`)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
