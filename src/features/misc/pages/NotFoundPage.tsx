import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="content-section">
      <p className="eyebrow">404</p>
      <h1>Halaman tidak ditemukan</h1>
      <Link className="text-link" to="/">Kembali ke beranda</Link>
    </section>
  )
}
