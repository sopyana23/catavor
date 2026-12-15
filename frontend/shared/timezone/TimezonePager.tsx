import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ZONES_PER_PAGE } from './useTimezoneOptions';

interface PagerProps {
  total: number;
  page: number;
  onPage: (page: number) => void;
  loading: boolean;
}

export function TimezonePager({ total, page, onPage, loading }: PagerProps) {
  const pages = Math.ceil(total / ZONES_PER_PAGE);
  if (!loading && pages < 2) return null;
  const style: React.CSSProperties = {
    display: 'grid', placeItems: 'center', width: 44, height: 44,
    background: 'transparent', color: 'inherit', border: '1px solid var(--border-light, #cbd5e1)',
    borderRadius: 9, cursor: 'pointer',
  };
  return (
    <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 14px', borderTop: '1px solid var(--border-light, #cbd5e1)', fontSize: '0.8rem' }}>
      <button type="button" aria-label="Halaman zona waktu sebelumnya" disabled={!page}
        style={{ ...style, opacity: page ? 1 : 0.4 }} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={18} strokeWidth={1.75} />
      </button>
      <span role="status">{loading ? 'Memuat zona waktu…' : `Halaman ${page + 1} dari ${pages} · ${total} zona`}</span>
      <button type="button" aria-label="Halaman zona waktu berikutnya" disabled={page + 1 >= pages}
        style={{ ...style, opacity: page + 1 < pages ? 1 : 0.4 }} onClick={() => onPage(page + 1)}>
        <ChevronRight size={18} strokeWidth={1.75} />
      </button>
    </div>
  );
}
