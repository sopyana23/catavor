import type { useFinancePage } from './useFinancePage'

type Listing = ReturnType<typeof useFinancePage>
export function FinancePager({ list, device }: { list: Listing, device: 'desktop'|'tablet'|'mobile' }) {
  const {page,limit,total} = list
  const pages = Math.max(1,Math.ceil(total/limit))
  if (list.error) return <div role="alert">{list.error} <button type="button" onClick={list.refresh}>Coba lagi</button></div>
  if (list.loading) return <div role="status">Memuat daftar…</div>
  if (pages === 1 && (device !== 'desktop' || limit === 10 || total === 0)) return null
  const first = Math.max(1,Math.min(page-2,pages-4))
  return <nav className="finance-pager" aria-label="Paginasi daftar">
    <span>Menampilkan {(page-1)*limit+1}–{Math.min(total,page*limit)} dari {total}</span>
    {device === 'desktop' && <label>Baris per halaman <select value={limit} onChange={e=>list.resize(Number(e.target.value))}>
      {[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></label>}
    <div>{device === 'desktop' && <button disabled={page===1} onClick={()=>list.go(1)}>Awal</button>}
      <button disabled={page===1} onClick={()=>list.go(page-1)}>Sebelumnya</button>
      {device === 'desktop' ? Array.from({length:Math.min(5,pages)},(_,i)=>first+i).map(n=>
        <button key={n} aria-current={n===page?'page':undefined} onClick={()=>list.go(n)}>{n}</button>) : <span>{page}/{pages}</span>}
      <button disabled={page===pages} onClick={()=>list.go(page+1)}>Selanjutnya</button>
      {device === 'desktop' && <button disabled={page===pages} onClick={()=>list.go(pages)}>Akhir</button>}</div>
    {device !== 'mobile' && pages>1 && <form onSubmit={e=>{e.preventDefault();list.go(Number(new FormData(e.currentTarget).get('page')))}}><label>Halaman <input name="page" type="number" min="1" max={pages} required/></label><button>Lompat</button></form>}
  </nav>
}
