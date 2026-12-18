import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="font-brand text-6xl font-extrabold text-foreground">404</p>
      <h1 className="text-xl font-bold text-foreground">Halaman tidak ditemukan</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Alamat yang kamu buka tidak tersedia. Periksa kembali tautannya atau kembali ke dasbor.
      </p>
      <Link
        to="/"
        className="mt-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/80"
      >
        Kembali ke dasbor
      </Link>
    </div>
  )
}

export default NotFound
