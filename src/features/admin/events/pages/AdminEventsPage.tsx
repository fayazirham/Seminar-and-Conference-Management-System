export function AdminEventsPage() {
  return (
    <section className="workspace-page">
      <p className="eyebrow">ADMIN / KEGIATAN</p>
      <div className="page-heading-row">
        <div><h1 className="workspace-title">Kegiatan</h1><p className="muted-copy">Buat dan kelola kegiatan seminar serta konferensi.</p></div>
        <button className="primary-button" type="button" disabled>Buat kegiatan</button>
      </div>
      <div className="table-placeholder"><span className="placeholder-mark" aria-hidden="true">◷</span><strong>Belum ada kegiatan</strong><span>Daftar kegiatan yang dibuat admin akan tampil di sini.</span></div>
    </section>
  )
}
