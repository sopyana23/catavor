import { PolicyHeading } from './PolicyHeading';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useMobileBottomSheetPhysics } from '../admin/useMobileBottomSheetPhysics';
import { interpolatePlatformText } from '../platform/companyProfile';
import './RegistrationPolicies.css';

const labels = { terms: 'Syarat & Ketentuan', privacy: 'Kebijakan Privasi' };
type Policy = keyof typeof labels;
type Article = { number: string; heading: string; content: string; highlights?: string[] };
type Document = { key: string; title: string; summary: string; articles: Article[] };
type Reader = {
  FALLBACK_POLICY_SECTIONS: Document[];
  hydratePolicyDocs: (records: Record<string, { content?: string; sections?: unknown }>) => Document[];
  renderPolicyArticleContent: (text: string) => React.ReactNode;
  renderPolicyInlineMarkdown: (text: string) => React.ReactNode;
};
type Props = {
  agreementFor?: string;
  mobile?: boolean;
  loadReader: () => Promise<Reader>;
  interceptBack: (close: () => void, id: string) => () => void;
};

async function getData(path: string, signal: AbortSignal) {
  const res = await fetch(path, { signal });
  if (!res.ok) throw new Error('Request failed');
  return (await res.json()).data;
}

async function readPolicy(key: Policy, load: Props['loadReader'], signal: AbortSignal) {
  const [reader, records, settings] = await Promise.all([
    load(), getData('/api/policies', signal), getData('/api/settings', signal)
  ]);
  const record = records?.[key];
  if (!record || !settings) throw new Error('Missing publication');
  const doc = reader.hydratePolicyDocs(records).find(item => item.key === key);
  // Registration must never present bundled sample articles as the published agreement.
  const fallback = reader.FALLBACK_POLICY_SECTIONS.find(item => item.key === key);
  if (!doc || doc.articles === fallback?.articles || !doc.articles.length) throw new Error('Empty publication');
  const summary = doc.summary === fallback?.summary ? '' : doc.summary;
  const resolve = (text: string) => interpolatePlatformText(text, settings);
  const inline = (text: string) => reader.renderPolicyInlineMarkdown(resolve(text));
  const content = <>
    {summary && <p>{inline(summary)}</p>}
    {doc.articles.map((article, i) => (
      <section key={i}>
        {article.number && <strong>{article.number}</strong>}
        {article.heading && <h3>{inline(article.heading.replace(/^#+\s*/, ''))}</h3>}
        {reader.renderPolicyArticleContent(resolve(article.content))}
        {!!article.highlights?.length && <ul>{article.highlights.map((item, j) => <li key={j}>{inline(item)}</li>)}</ul>}
      </section>
    ))}
  </>;
  return { title: resolve(record.title || doc.title), version: typeof record.version === 'string' ? record.version : undefined, content };
}

function PolicyDialog({ policy, loadReader, interceptBack, mobile = false, close }: Props & { policy: Policy; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [publication, setPublication] = useState<Awaited<ReturnType<typeof readPolicy>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { surfaceStyle, dragHandlers, dismissSmoothly } = useMobileBottomSheetPhysics(mobile, true, close);

  useEffect(() => {
    const el = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    const release = interceptBack(close, 'registration-policy');
    return () => {
      release();
      el.close();
      document.body.style.overflow = overflow;
    };
  }, [interceptBack, close]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readPolicy(policy, loadReader, signal).then(result => {
      if (!signal.aborted) setPublication(result);
    }).catch(() => {
      if (!signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [policy, loadReader, attempt]);

  return (
    <dialog ref={ref} aria-labelledby={titleId} className={mobile ? 'reg-doc reg-doc-sheet' : 'reg-doc'}
      style={mobile ? { ...surfaceStyle, position: 'fixed' } : undefined}
      onCancel={e => { e.preventDefault(); dismissSmoothly(); }}
      onClick={e => { if (e.target === e.currentTarget) dismissSmoothly(); }}>
      <header {...(mobile ? dragHandlers : {})}>
        <PolicyHeading id={titleId} policy={policy} title={publication?.title} version={publication?.version} />
      </header>
      <div className="reg-doc-body" tabIndex={0}>
        {publication ? publication.content : failed ? (
          <div role="alert">
            <p>Dokumen belum dapat dimuat. Periksa koneksi Anda dan coba lagi.</p>
            <button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Coba lagi</button>
          </div>
        ) : <p role="status">Memuat dokumen…</p>}
      </div>
      <footer><button type="button" onClick={dismissSmoothly}>Tutup</button></footer>
    </dialog>
  );
}

export function RegistrationPolicies({ agreementFor, ...props }: Props) {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const close = useCallback(() => setPolicy(null), []);
  return <div className={agreementFor ? 'reg-policies' : 'reg-policies reg-policies-info'}>
    {agreementFor ? <label htmlFor={agreementFor}>Saya menyetujui ketentuan dan kebijakan Catavor.</label> : 'Silakan baca ketentuan dan kebijakan Catavor sebelum mendaftar.'}
    <div>
      <button type="button" aria-haspopup="dialog" onClick={() => setPolicy('terms')}>{labels.terms}</button>
      <button type="button" aria-haspopup="dialog" onClick={() => setPolicy('privacy')}>{labels.privacy}</button>
    </div>
    {policy && <PolicyDialog {...props} policy={policy} close={close} />}
  </div>;
}
