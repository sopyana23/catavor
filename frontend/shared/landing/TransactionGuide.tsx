import type { ReactNode } from 'react'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import './transactionGuide.css'

export function TransactionGuide({partner, children}: {partner?: string; children: ReactNode}) {
  return (
    <details className="transaction-guide">
      <summary>
        <ShieldCheck size={24} strokeWidth={1.75} aria-hidden />
        <span>Cara bertransaksi dengan {partner?.trim() || 'Rekber Syariah'}</span>
        <span className="transaction-guide-action">
          <span className="guide-show">Lihat panduan</span>
          <span className="guide-hide">Tutup panduan</span>
          <ChevronDown size={18} strokeWidth={1.75} aria-hidden />
        </span>
      </summary>
      {children}
    </details>
  )
}
