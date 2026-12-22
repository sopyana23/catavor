import { FileText, ShieldCheck } from 'lucide-react';
import './PolicyHeading.css';

type Props = {
  id: string;
  policy: string;
  title?: string;
  version?: string;
  updated?: string;
};

export function PolicyHeading({ id, policy, title, version, updated }: Props) {
  const Icon = policy === 'privacy' ? ShieldCheck : FileText;
  const fallback = policy === 'terms' ? 'Syarat & Ketentuan' : policy === 'privacy' ? 'Kebijakan Privasi' : 'Ketentuan Penggunaan';
  return (
    <div className="catavor-policy-heading">
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      <div>
        <h2 id={id}>{title || fallback}</h2>
        {(version || updated) && <small>
          {version && <span>Versi {version}</span>}
          {updated && <span>Terakhir diperbarui {updated}</span>}
        </small>}
      </div>
    </div>
  );
}
