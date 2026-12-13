import { Link } from 'react-router-dom'

export function DashboardPage() {
  return (
    <section className="content-section">
      <p className="eyebrow">SEMINARHUB</p>
      <h1>Portal Kegiatan Akademik</h1>
      <p className="muted-copy">
        Jelajahi seminar, workshop, webinar, dan konferensi ilmiah Fakultas Sains dan Teknologi.
      </p>
      <div className="role-links">
        <Link className="primary-link" to="/events">
          Lihat Kegiatan <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  )
}