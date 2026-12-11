import { Link } from 'react-router-dom'

export function DashboardPage() {
  return (
    <section className="hero">
      <p className="eyebrow">PLATFORM KEGIATAN AKADEMIK</p>
      <h1>Semua kegiatan,<br /><span>satu tempat.</span></h1>
      <p className="hero-copy">
        Kelola seminar, konferensi, narasumber, dan pendaftaran peserta dengan lebih teratur.
      </p>
      <Link className="primary-link" to="/events">Jelajahi kegiatan <span aria-hidden="true">→</span></Link>
      <div className="stats-grid" aria-label="Statistik kegiatan">
        <article className="stat-card"><span className="stat-value">--</span><span className="stat-label">Kegiatan aktif</span></article>
        <article className="stat-card"><span className="stat-value">--</span><span className="stat-label">Peserta terdaftar</span></article>
        <article className="stat-card"><span className="stat-value">--</span><span className="stat-label">Narasumber</span></article>
      </div>
    </section>
  )
}
