import { Link } from 'react-router-dom'

export function ParticipantDashboardPage() {
  return (
    <section className="workspace-page">
      <div className="participant-welcome">
        <div>
          <p className="eyebrow">RUANG PESERTA</p>
          <h1 className="workspace-title">Temukan ruang<br />untuk <span>bertumbuh.</span></h1>
          <p className="muted-copy">Ikuti seminar, workshop, dan konferensi akademik yang sesuai minat Anda.</p>
          <Link className="primary-link" to="/participant/events">Jelajahi kegiatan <span aria-hidden="true">→</span></Link>
        </div>
        <div className="welcome-note"><span>01 / 03</span><p>Belajar bersama<br />para ahli.</p><i aria-hidden="true">✳</i></div>
      </div>
      <div className="section-heading"><div><p className="eyebrow">AKUN SAYA</p><h2>Aktivitas kegiatan</h2></div></div>
      <div className="workspace-stats participant-stats">
        <article className="workspace-stat"><span className="workspace-stat-label">Pendaftaran saya</span><strong>--</strong><small>Acara yang diikuti</small></article>
        <article className="workspace-stat"><span className="workspace-stat-label">Menunggu konfirmasi</span><strong>--</strong><small>Status pendaftaran</small></article>
        <article className="workspace-stat"><span className="workspace-stat-label">Sertifikat tersedia</span><strong>--</strong><small>Siap diunduh</small></article>
      </div>
    </section>
  )
}
