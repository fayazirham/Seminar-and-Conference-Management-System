import { AdminModal } from '../../../shared/components/AdminModal'

interface ETicketModalProps {
  open: boolean
  onClose: () => void
  participantName: string
  participantNim: string
  registrationId: string
  eventTitle: string
  eventDate: string
  eventLocation: string
  registrationCategory?: string | null
  deliveryMode: 'offline' | 'online' | 'hybrid'
  meetingUrl?: string | null
}

export function ETicketModal({
  open,
  onClose,
  participantName,
  participantNim,
  registrationId,
  eventTitle,
  eventDate,
  eventLocation,
  registrationCategory,
  deliveryMode,
  meetingUrl,
}: ETicketModalProps) {
  const ticketCode = `TKT-${registrationId.slice(0, 8).toUpperCase()}`

  return (
    <AdminModal
      open={open}
      title="Kartu Peserta Resmi (E-Ticket)"
      subtitle="Tunjukkan kartu ini atau QR Code saat registrasi ulang di lokasi acara."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div id="printable-certificate-area">
        <div className="overflow-hidden rounded-2xl border-2 border-slate-800 bg-white">
          <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-sky-300">
                Fakultas Sains dan Teknologi • FST EventHub
              </div>
              <div className="mt-0.5 text-base font-bold">
                KARTU PESERTA & E-TICKET KEGIATAN
              </div>
            </div>
            <span className="rounded-full bg-emerald-500 px-3 py-1 font-mono text-xs font-bold text-slate-950">
              TERVERIFIKASI
            </span>
          </div>

          <div className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
            <div className="flex-1 space-y-2.5 text-xs">
              <div>
                <span className="block font-mono text-[10px] uppercase text-slate-400">
                  Nama Peserta
                </span>
                <span className="text-base font-bold text-slate-900">{participantName}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 font-mono">
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">NIM / NIP</span>
                  <span className="font-semibold text-slate-800">{participantNim || '-'}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">Kode Tiket</span>
                  <span className="font-bold text-blue-700">{ticketCode}</span>
                </div>
              </div>
              {registrationCategory && (
                <div>
                  <span className="block font-mono text-[10px] uppercase text-slate-400">
                    Kategori Pendaftaran
                  </span>
                  <span className="font-semibold text-slate-800">{registrationCategory}</span>
                </div>
              )}
              <div>
                <span className="block font-mono text-[10px] uppercase text-slate-400">
                  Kegiatan Akademik · {deliveryMode === 'offline' ? 'Offline' : deliveryMode === 'hybrid' ? 'Hybrid' : 'Online'}
                </span>
                <span className="font-bold text-slate-900">{eventTitle}</span>
                <span className="mt-0.5 block font-mono text-[11px] text-slate-600">📅 {eventDate}</span>
                {(deliveryMode === 'offline' || deliveryMode === 'hybrid') && (
                  <span className="block font-mono text-[11px] text-slate-600">📍 {eventLocation}</span>
                )}
                {(deliveryMode === 'online' || deliveryMode === 'hybrid') && meetingUrl && (
                  <a
                    href={meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block break-all font-mono text-[11px] font-bold text-blue-700 underline"
                  >
                    🔗 Buka link pertemuan online
                  </a>
                )}
              </div>
            </div>

            <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="mx-auto h-24 w-24 rounded-lg border border-slate-800 bg-white p-1.5">
                <svg viewBox="0 0 100 100" className="h-full w-full fill-slate-900">
                  <rect x="6" y="6" width="26" height="26" fill="none" stroke="#0f172a" strokeWidth="6" />
                  <rect x="13" y="13" width="12" height="12" />
                  <rect x="68" y="6" width="26" height="26" fill="none" stroke="#0f172a" strokeWidth="6" />
                  <rect x="75" y="13" width="12" height="12" />
                  <rect x="6" y="68" width="26" height="26" fill="none" stroke="#0f172a" strokeWidth="6" />
                  <rect x="13" y="75" width="12" height="12" />
                  <rect x="42" y="12" width="14" height="14" />
                  <rect x="40" y="42" width="20" height="20" />
                  <rect x="70" y="45" width="12" height="12" />
                  <rect x="45" y="72" width="14" height="14" />
                </svg>
              </div>
              <div className="mt-2 font-mono text-[10px] font-bold text-slate-700">CHECK-IN QR</div>
              <div className="font-mono text-[9px] text-slate-500">{ticketCode}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
        <span className="spec-badge spec-bonus">[Bonus-F: Cetak Kartu Peserta / E-Ticket]</span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            🖨️ Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            Tutup
          </button>
        </div>
      </div>
    </AdminModal>
  )
}
