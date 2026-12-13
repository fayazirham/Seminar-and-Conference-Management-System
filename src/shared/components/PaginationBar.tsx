interface PaginationBarProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (nextPage: number) => void
}

export function PaginationBar({ page, pageSize, total, onPageChange }: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#e6eae3] pt-3 text-xs text-[#77827b]">
      <span>
        Menampilkan <strong className="font-semibold text-[#182321]">{start}–{end}</strong> dari{' '}
        <strong className="font-semibold text-[#182321]">{total}</strong> data
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="border border-[#dfe5dc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#263a30] disabled:opacity-40"
        >
          ← Sebelumnya
        </button>
        <span className="px-2 text-[11px] font-semibold text-[#263a30]">
          Hal {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="border border-[#dfe5dc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#263a30] disabled:opacity-40"
        >
          Berikutnya →
        </button>
      </div>
    </div>
  )
}
