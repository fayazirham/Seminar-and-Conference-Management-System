import { Link } from 'react-router-dom'

export function AdminDashboardPage() {
  return (
    <section className="workspace-page">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">PANEL ADMIN</p>
          <h1 className="workspace-title">Ringkasan kegiatan</h1>
          <p className="muted-copy">Pantau acara dan pendaftaran dari satu tempat.</p>
        </div>
        <Link className="primary-link" to="/admin/events">Kelola kegiatan <span aria-hidden="true">→</span></Link>
      </div>
      <div className="workspace-stats">
        <article className="workspace-stat"><span className="workspace-stat-label">Kegiatan aktif</span><strong>--</strong><small>Acara yang dipublikasikan</small></article>
        <article className="workspace-stat"><span className="workspace-stat-label">Menunggu verifikasi</span><strong>--</strong><small>Pendaftaran peserta</small></article>
        <article className="workspace-stat"><span className="workspace-stat-label">Total peserta</span><strong>--</strong><small>Seluruh kegiatan</small></article>
      </div>
      <div className="section-heading">
        <div><p className="eyebrow">TINDAKAN ADMIN</p><h2>Kelola sistem acara</h2></div>
      </div>
      <div className="action-grid">
        <Link className="action-card" to="/admin/events"><span className="action-icon">01</span><strong>Kegiatan</strong><span>Atur informasi, kategori, dan jadwal acara.</span><b aria-hidden="true">↗</b></Link>
        <Link className="action-card" to="/admin/registrations"><span className="action-icon">02</span><strong>Pendaftaran</strong><span>Tinjau dan verifikasi peserta yang mendaftar.</span><b aria-hidden="true">↗</b></Link>
      </div>
    </section>
  )
}
