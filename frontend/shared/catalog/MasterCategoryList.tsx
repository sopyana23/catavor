import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Lock, Trash2 } from 'lucide-react';
import './MasterCategoryList.css';

type CategoryPage = {
  page: number;
  total: number;
  items: { name: string; standard: boolean; count: number }[];
};

interface Props {
  kind: string;
  revision: string;
  device: 'desktop' | 'tablet' | 'mobile';
  storeSlug?: string | null;
  onRename: (name: string) => void;
  onDelete: (name: string) => void;
}

export function MasterCategoryList({ kind, revision, device, storeSlug, onRename, onDelete }: Props) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(device === 'mobile' ? 6 : device === 'tablet' ? 8 : 10);
  const [retry, setRetry] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const desktop = device === 'desktop';

  const normalizedSlug = (storeSlug || '').trim().toLowerCase();
  const request = useMemo(() => ({
    params: new URLSearchParams({ type: kind, q: query.trim(), page: String(page), limit: String(limit) }),
    revision, retry, slug: normalizedSlug,
  }), [kind, query, page, limit, revision, retry, normalizedSlug]);
  const [response, setResponse] = useState<{ request: typeof request; data?: CategoryPage }>();
  const result = response?.request === request ? response.data : undefined;
  const failed = response?.request === request && !result;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const headers: Record<string, string> = {};
        if (request.slug) headers['X-Store-Slug'] = request.slug;
        const res = await fetch('/api/stores/master-categories?' + request.params, {
          signal: controller.signal,
          headers,
        });
        if (!res.ok) throw new Error();
        const data: CategoryPage = await res.json();
        if (!controller.signal.aborted) setResponse({ request, data });
      } catch {
        if (!controller.signal.aborted) setResponse({ request });
      }
    }, query ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, query]);

  const current = result?.page ?? page;
  const pages = Math.ceil((result?.total ?? 0) / limit);
  const start = (current - 1) * limit;
  const firstButton = Math.max(1, current - 2);
  function jump(next: number) {
    setPage(Math.max(1, Math.min(next, pages)));
    search.current?.scrollIntoView({ block: 'center' });
  }

  return (
    <section className="master-category-list" aria-label="Daftar kategori">
      <input ref={search} type="search" className="form-input" aria-label="Cari kategori" placeholder="Cari kategori"
        value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />
      <div role="status">
        {failed ? <>Gagal memuat kategori. <button type="button" onClick={() => setRetry(retry + 1)}>Coba lagi</button></>
          : !result ? 'Memuat kategori…' : !result.total ? 'Tidak ada kategori yang cocok.'
          : `${start + 1}–${start + result.items.length} dari ${result.total} kategori`}
      </div>
      {result?.items.map(({ name, count, standard }) => (
        <div key={name} className="master-category-row">
          <div>
            <strong>{name}</strong>
            <small>{standard ? 'Standar' : 'Kustom'} · {count} item</small>
          </div>
          {standard ? <Lock size={15} strokeWidth={1.75} aria-label="Kategori standar terkunci" /> : <>
            <button type="button" aria-label={`Ubah nama kategori ${name}`} onClick={() => onRename(name)}><Edit3 size={16} strokeWidth={1.75} /></button>
            <button type="button" aria-label={`Hapus kategori ${name}`} onClick={() => onDelete(name)}><Trash2 size={16} strokeWidth={1.75} /></button>
          </>}
        </div>
      ))}
      {result && (pages > 1 || limit > 10) && (
        <nav aria-label="Halaman kategori">
          {desktop && <>
            <select aria-label="Baris per halaman" value={limit} onChange={e => { setLimit(Number(e.target.value)); setPage(1); }}>
              {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n} baris</option>)}
            </select>
            <button type="button" disabled={current === 1} onClick={() => jump(1)}>Awal</button>
          </>}
          <button type="button" disabled={current === 1} aria-label="Sebelumnya" onClick={() => jump(current - 1)}><ChevronLeft size={16} /></button>
          {desktop && Array.from({ length: Math.min(pages, current + 2) - firstButton + 1 }, (_, i) => firstButton + i).map(n =>
            <button type="button" key={n} aria-current={current === n ? 'page' : undefined} onClick={() => jump(n)}>{n}</button>)}
          {device === 'mobile' ? `Hal. ${current} / ${pages}` : <label>Hal. <input key={current} type="number" min={1} max={pages} defaultValue={current}
            onBlur={e => { if (e.target.value && e.target.validity.valid && Number(e.target.value) !== current) jump(Number(e.target.value)); else e.target.value = String(current); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} /> / {pages}</label>}
          <button type="button" disabled={current >= pages} aria-label="Selanjutnya" onClick={() => jump(current + 1)}><ChevronRight size={16} /></button>
          {desktop && <button type="button" disabled={current >= pages} onClick={() => jump(pages)}>Akhir</button>}
        </nav>
      )}
    </section>
  );
}
