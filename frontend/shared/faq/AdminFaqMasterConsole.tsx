import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import {
  HelpCircle,
  Plus,
  Edit3,
  Trash2,
  ChevronUp,
  ChevronDown,
  Save,
  RefreshCw,
  RotateCcw,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { type PlatformFaqItem } from '../platform/companyProfile';

export interface AdminFaqMasterConsoleProps {
  token: string;
  isDark?: boolean;
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
  apiBaseUrl?: string;
}

const FAQ_CATEGORIES = [
  { value: 'umum', label: 'Umum' },
  { value: 'platform', label: 'Platform & Hosting' },
  { value: 'operasional', label: 'Operasional Toko' },
  { value: 'keamanan', label: 'Keamanan & Rekber' },
  { value: 'biaya', label: 'Biaya & Langganan' },
  { value: 'fitur', label: 'Fitur Katalog' },
];

export const AdminFaqMasterConsole: React.FC<AdminFaqMasterConsoleProps> = ({
  token,
  isDark = false,
  onNotify,
  apiBaseUrl = '/api',
}) => {
  const [faqs, setFaqs] = useState<PlatformFaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const onNotifyRef = useRef(onNotify);
  useLayoutEffect(() => {
    onNotifyRef.current = onNotify;
  });
  const loadedSessionKeyRef = useRef('');

  // Add/Edit form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('umum');
  const [isActive, setIsActive] = useState(true);

  // Confirm modals (delete / reset) — never use window.confirm
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<PlatformFaqItem | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const surface = isDark ? '#0f172a' : '#ffffff';
  const cardAlt = isDark ? '#1e293b' : '#f8fafc';
  const inputBg = isDark ? '#0b1220' : '#f8fafc';
  const border = isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  const inputBorder = isDark ? 'rgba(255,255,255,0.14)' : '#cbd5e1';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#cbd5e1' : '#334155';
  const textMuted = isDark ? '#94a3b8' : '#475569';
  const modalOverlay = isDark ? 'rgba(0,0,0,0.75)' : 'rgba(15,23,42,0.55)';
  const accentBtn = '#047857';
  const accentText = isDark ? '#34d399' : '#047857';
  const [isMobileSheet, setIsMobileSheet] = useState<boolean>(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const sheetStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsMobileSheet(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!confirmDeleteItem && !confirmResetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        setSheetDragY(0);
        setIsDraggingSheet(false);
        setConfirmDeleteItem(null);
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDeleteItem, confirmResetOpen, saving]);

  const authHeaders = useCallback((): HeadersInit => {
    return { Accept: 'application/json' };
  }, []);

  const fetchFaqs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/admin/faqs`, {
        credentials: 'include',
        headers: authHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && json?.success && Array.isArray(json.data)) {
        setFaqs(json.data);
      } else {
        onNotifyRef.current?.(json?.message || 'Gagal memuat Master FAQ.', 'error');
      }
    } catch {
      onNotifyRef.current?.('Kesalahan jaringan saat memuat Master FAQ.', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, authHeaders]);

  useEffect(() => {
    const sessionKey = `${apiBaseUrl}::${token ? 'auth' : 'anon'}`;
    if (loadedSessionKeyRef.current === sessionKey) return;
    loadedSessionKeyRef.current = sessionKey;
    void fetchFaqs();
  }, [apiBaseUrl, token, fetchFaqs]);

  const resetForm = () => {
    setEditingId(null);
    setQuestion('');
    setAnswer('');
    setCategory('umum');
    setIsActive(true);
  };

  const startEdit = (item: PlatformFaqItem) => {
    setEditingId(item.id);
    setQuestion(item.question);
    setAnswer(item.answer);
    setCategory(item.category || 'umum');
    setIsActive(item.is_active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) {
      onNotify?.('Pertanyaan dan jawaban FAQ wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const url = editingId ? `${apiBaseUrl}/admin/faqs/${editingId}` : `${apiBaseUrl}/admin/faqs`;
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({
          question: question.trim(),
          answer: answer.trim(),
          category,
          is_active: isActive,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        onNotify?.(editingId ? 'FAQ berhasil diperbarui.' : 'FAQ baru berhasil ditambahkan.', 'success');
        resetForm();
        await fetchFaqs();
      } else {
        onNotify?.(json?.message || 'Gagal menyimpan FAQ.', 'error');
      }
    } catch {
      onNotify?.('Kesalahan jaringan saat menyimpan FAQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: PlatformFaqItem) => {
    try {
      const res = await fetch(`${apiBaseUrl}/admin/faqs/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        onNotify?.(!item.is_active ? 'FAQ diaktifkan.' : 'FAQ disembunyikan dari publik.', 'success');
        await fetchFaqs();
      } else {
        onNotify?.(json?.message || 'Gagal mengubah status FAQ.', 'error');
      }
    } catch {
      onNotify?.('Kesalahan jaringan saat memperbarui status FAQ.', 'error');
    }
  };

  const handleMove = async (idx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= faqs.length) return;
    const reordered = [...faqs];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    setFaqs(reordered);

    try {
      const res = await fetch(`${apiBaseUrl}/admin/faqs/reorder`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({ ids: reordered.map((item) => item.id) }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onNotify?.(json?.message || 'Gagal memperbarui urutan FAQ.', 'error');
        await fetchFaqs();
      }
    } catch {
      onNotify?.('Kesalahan jaringan saat mengatur urutan FAQ.', 'error');
      await fetchFaqs();
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/admin/faqs/${confirmDeleteItem.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        onNotify?.('FAQ berhasil dihapus.', 'success');
        if (editingId === confirmDeleteItem.id) resetForm();
        setConfirmDeleteItem(null);
        await fetchFaqs();
      } else {
        onNotify?.(json?.message || 'Gagal menghapus FAQ.', 'error');
      }
    } catch {
      onNotify?.('Kesalahan jaringan saat menghapus FAQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/admin/faqs/reset-defaults`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        onNotify?.('Master FAQ dikembalikan ke standar awal.', 'success');
        resetForm();
        setConfirmResetOpen(false);
        await fetchFaqs();
      } else {
        onNotify?.(json?.message || 'Gagal mereset FAQ.', 'error');
      }
    } catch {
      onNotify?.('Kesalahan jaringan saat mereset FAQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    minHeight: '44px',
    padding: '0.6rem 0.85rem',
    borderRadius: '0.65rem',
    border: `1px solid ${inputBorder}`,
    backgroundColor: inputBg,
    color: textPrimary,
    fontSize: '0.84rem',
    outline: 'none',
    boxSizing: 'border-box',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {/* Header */}
      <div
        style={{
          padding: '1.1rem 1.25rem',
          borderRadius: '1rem',
          backgroundColor: surface,
          border: `1px solid ${border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '0.75rem',
              backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ecfdf5',
              color: accentBtn,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <HelpCircle size={20} strokeWidth={1.75} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: textPrimary }}>
              Master FAQ Landing Page ({faqs.filter((f) => f.is_active).length} Aktif / {faqs.length} Total)
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: textMuted }}>
              Kelola daftar Pertanyaan yang Sering Diajukan untuk Desktop, Tablet, dan Mobile. Mendukung variabel {'{{brand_name}}'} dan {'{{company_name}}'}.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            style={{
              minHeight: '44px',
              padding: '0 0.85rem',
              borderRadius: '0.65rem',
              border: '1px solid rgba(239,68,68,0.35)',
              backgroundColor: 'rgba(239,68,68,0.1)',
              color: isDark ? '#f87171' : '#b91c1c',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={14} />
            <span>Reset Standar</span>
          </button>

          <button
            type="button"
            onClick={fetchFaqs}
            disabled={loading}
            style={{
              minHeight: '44px',
              padding: '0 0.85rem',
              borderRadius: '0.65rem',
              border: `1px solid ${inputBorder}`,
              backgroundColor: cardAlt,
              color: textPrimary,
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSave}
        style={{
          padding: '1.15rem 1.25rem',
          borderRadius: '1rem',
          backgroundColor: surface,
          border: `1px solid ${editingId ? accentBtn : border}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.86rem', fontWeight: 800, color: textPrimary }}>
            {editingId ? `Edit Item FAQ #${editingId}` : 'Tambah Pertanyaan FAQ Baru'}
          </span>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              style={{
                minHeight: '44px',
                padding: '0 0.75rem',
                borderRadius: '0.5rem',
                border: `1px solid ${inputBorder}`,
                backgroundColor: cardAlt,
                color: textSecondary,
                fontSize: '0.74rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer',
              }}
            >
              <X size={13} />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: textMuted, marginBottom: '0.3rem' }}>
              Pertanyaan *
            </label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Bagaimana cara menghubungi layanan resmi {{brand_name}}?"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: textMuted, marginBottom: '0.3rem' }}>
              Kategori
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {FAQ_CATEGORIES.map((cat) => {
                const selected = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    style={{
                      minHeight: '44px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '999px',
                      border: `1px solid ${selected ? accentBtn : inputBorder}`,
                      backgroundColor: selected ? accentBtn : cardAlt,
                      color: selected ? '#ffffff' : textSecondary,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', minHeight: '44px' }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                style={{ width: '18px', height: '18px', accentColor: accentBtn }}
              />
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: textPrimary }}>
                Tampilkan di Landing Page Publik
              </span>
            </label>
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: textMuted, marginBottom: '0.3rem' }}>
              Jawaban *
            </label>
            <textarea
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Uraikan jawaban lengkap. Token {{brand_name}}, {{company_name}}, {{official_whatsapp}}, {{official_email}} terisi otomatis."
              style={{ ...inputStyle, minHeight: '84px', resize: 'vertical' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              minHeight: '44px',
              padding: '0 1.25rem',
              borderRadius: '0.65rem',
              border: 'none',
              backgroundColor: accentBtn,
              color: '#ffffff',
              fontSize: '0.82rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {editingId ? <Save size={15} /> : <Plus size={15} />}
            <span>{saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan FAQ' : 'Tambah FAQ Baru'}</span>
          </button>
        </div>
      </form>

      {/* FAQ Items List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: textMuted, backgroundColor: surface, borderRadius: '1rem', border: `1px solid ${border}` }}>
            Memuat Master FAQ...
          </div>
        ) : faqs.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: textMuted, backgroundColor: surface, borderRadius: '1rem', border: `1px solid ${border}` }}>
            Belum ada item FAQ. Tambahkan item baru atau tekan Reset Standar.
          </div>
        ) : (
          faqs.map((item, idx) => (
            <div
              key={item.id}
              style={{
                padding: '1rem 1.15rem',
                borderRadius: '0.9rem',
                backgroundColor: surface,
                border: `1px solid ${border}`,
                opacity: item.is_active ? 1 : 0.7,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '999px', backgroundColor: cardAlt, border: `1px solid ${border}`, color: textMuted, textTransform: 'uppercase' }}>
                      #{idx + 1} • {item.category || 'umum'}
                    </span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '999px',
                        backgroundColor: item.is_active ? (isDark ? 'rgba(16,185,129,0.16)' : '#dcfce7') : cardAlt,
                        color: item.is_active ? accentText : textMuted,
                      }}
                    >
                      {item.is_active ? 'Aktif' : 'Tersembunyi'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: textPrimary, lineHeight: 1.4 }}>
                    {item.question}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: textSecondary, lineHeight: 1.5, marginTop: '0.25rem' }}>
                    {item.answer}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 'up')}
                    disabled={idx === 0}
                    title="Pindah ke atas"
                    style={{
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.5rem',
                      border: `1px solid ${inputBorder}`,
                      backgroundColor: cardAlt,
                      color: textSecondary,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: idx === 0 ? 'not-allowed' : 'pointer',
                      opacity: idx === 0 ? 0.4 : 1,
                    }}
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 'down')}
                    disabled={idx === faqs.length - 1}
                    title="Pindah ke bawah"
                    style={{
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.5rem',
                      border: `1px solid ${inputBorder}`,
                      backgroundColor: cardAlt,
                      color: textSecondary,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: idx === faqs.length - 1 ? 'not-allowed' : 'pointer',
                      opacity: idx === faqs.length - 1 ? 0.4 : 1,
                    }}
                  >
                    <ChevronDown size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    title={item.is_active ? 'Sembunyikan' : 'Tampilkan'}
                    style={{
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.5rem',
                      border: `1px solid ${inputBorder}`,
                      backgroundColor: cardAlt,
                      color: textSecondary,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {item.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    title="Edit FAQ"
                    style={{
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.5rem',
                      border: `1px solid ${inputBorder}`,
                      backgroundColor: cardAlt,
                      color: isDark ? '#60a5fa' : '#1d4ed8',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteItem(item)}
                    title="Hapus FAQ"
                    style={{
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.5rem',
                      border: '1px solid rgba(239,68,68,0.28)',
                      backgroundColor: 'rgba(239,68,68,0.1)',
                      color: isDark ? '#f87171' : '#b91c1c',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Delete Confirmation Modal (Slide-Up Bottom Sheet on Mobile <768px, Centered Dialog on Tablet/Desktop) */}
      {confirmDeleteItem && (
        <div
          onClick={() => {
            if (saving) return;
            setSheetDragY(0);
            setIsDraggingSheet(false);
            setConfirmDeleteItem(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: modalOverlay,
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: isMobileSheet ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobileSheet ? 0 : '1rem',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-faq-delete-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: surface,
              border: `1px solid ${border}`,
              borderRadius: isMobileSheet ? '1.5rem 1.5rem 0 0' : '1rem',
              maxWidth: isMobileSheet ? '100%' : '440px',
              maxHeight: isMobileSheet ? '90dvh' : undefined,
              width: '100%',
              padding: isMobileSheet ? '0 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))' : '1.35rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
              position: 'relative',
              transform: isMobileSheet ? `translateY(${sheetDragY}px)` : undefined,
              transition: isMobileSheet ? (isDraggingSheet ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)') : undefined,
            }}
          >
            {isMobileSheet && (
              <>
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: '-40px', height: '40px', backgroundColor: surface, pointerEvents: 'none' }} />
                <div
                  style={{ touchAction: 'none', paddingTop: '0.65rem', paddingBottom: '0.15rem', cursor: 'grab' }}
                  onTouchStart={(e) => {
                    sheetStartYRef.current = e.touches[0].clientY;
                    setIsDraggingSheet(true);
                  }}
                  onTouchMove={(e) => {
                    if (sheetStartYRef.current === null) return;
                    const delta = e.touches[0].clientY - sheetStartYRef.current;
                    setSheetDragY(delta < 0 ? -24 * (1 - Math.exp(delta / 120)) : delta);
                  }}
                  onTouchEnd={() => {
                    setIsDraggingSheet(false);
                    sheetStartYRef.current = null;
                    if (sheetDragY >= 70 && !saving) {
                      setSheetDragY(0);
                      setConfirmDeleteItem(null);
                    } else {
                      setSheetDragY(0);
                    }
                  }}
                >
                  <div style={{ width: '40px', height: '4px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(203,213,225,0.45)' : '#cbd5e1', margin: '0 auto 0.65rem' }} />
                  <h4 id="admin-faq-delete-title" style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: textPrimary }}>
                    Hapus Item FAQ?
                  </h4>
                </div>
              </>
            )}
            {!isMobileSheet && (
              <h4 id="admin-faq-delete-title" style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: textPrimary }}>
                Hapus Item FAQ?
              </h4>
            )}
            <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary, lineHeight: 1.5 }}>
              Pertanyaan <strong>&ldquo;{confirmDeleteItem.question}&rdquo;</strong> akan dihapus permanen dari Master FAQ landing page.
            </p>
            <div style={{ display: 'flex', justifyContent: isMobileSheet ? 'stretch' : 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => {
                  setSheetDragY(0);
                  setConfirmDeleteItem(null);
                }}
                disabled={saving}
                style={{
                  flex: isMobileSheet ? 1 : undefined,
                  minHeight: '44px',
                  padding: '0 1rem',
                  borderRadius: '0.6rem',
                  border: `1px solid ${inputBorder}`,
                  backgroundColor: cardAlt,
                  color: textPrimary,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                style={{
                  flex: isMobileSheet ? 1 : undefined,
                  minHeight: '44px',
                  padding: '0 1rem',
                  borderRadius: '0.6rem',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 800,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Menghapus...' : 'Ya, Hapus FAQ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Defaults Confirmation Modal (Slide-Up Bottom Sheet on Mobile <768px, Centered Dialog on Tablet/Desktop) */}
      {confirmResetOpen && (
        <div
          onClick={() => {
            if (saving) return;
            setSheetDragY(0);
            setIsDraggingSheet(false);
            setConfirmResetOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: modalOverlay,
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: isMobileSheet ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobileSheet ? 0 : '1rem',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-faq-reset-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: surface,
              border: `1px solid ${border}`,
              borderRadius: isMobileSheet ? '1.5rem 1.5rem 0 0' : '1rem',
              maxWidth: isMobileSheet ? '100%' : '460px',
              maxHeight: isMobileSheet ? '90dvh' : undefined,
              width: '100%',
              padding: isMobileSheet ? '0 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))' : '1.35rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
              position: 'relative',
              transform: isMobileSheet ? `translateY(${sheetDragY}px)` : undefined,
              transition: isMobileSheet ? (isDraggingSheet ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)') : undefined,
            }}
          >
            {isMobileSheet && (
              <>
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: '-40px', height: '40px', backgroundColor: surface, pointerEvents: 'none' }} />
                <div
                  style={{ touchAction: 'none', paddingTop: '0.65rem', paddingBottom: '0.15rem', cursor: 'grab' }}
                  onTouchStart={(e) => {
                    sheetStartYRef.current = e.touches[0].clientY;
                    setIsDraggingSheet(true);
                  }}
                  onTouchMove={(e) => {
                    if (sheetStartYRef.current === null) return;
                    const delta = e.touches[0].clientY - sheetStartYRef.current;
                    setSheetDragY(delta < 0 ? -24 * (1 - Math.exp(delta / 120)) : delta);
                  }}
                  onTouchEnd={() => {
                    setIsDraggingSheet(false);
                    sheetStartYRef.current = null;
                    if (sheetDragY >= 70 && !saving) {
                      setSheetDragY(0);
                      setConfirmResetOpen(false);
                    } else {
                      setSheetDragY(0);
                    }
                  }}
                >
                  <div style={{ width: '40px', height: '4px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(203,213,225,0.45)' : '#cbd5e1', margin: '0 auto 0.65rem' }} />
                  <h4 id="admin-faq-reset-title" style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: textPrimary }}>
                    Reset Master FAQ ke Standar Awal?
                  </h4>
                </div>
              </>
            )}
            {!isMobileSheet && (
              <h4 id="admin-faq-reset-title" style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: textPrimary }}>
                Reset Master FAQ ke Standar Awal?
              </h4>
            )}
            <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary, lineHeight: 1.5 }}>
              Daftar FAQ saat ini akan diganti dengan 6 pertanyaan standar platform (menggunakan variabel brand &amp; mitra dinamis).
            </p>
            <div style={{ display: 'flex', justifyContent: isMobileSheet ? 'stretch' : 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => {
                  setSheetDragY(0);
                  setConfirmResetOpen(false);
                }}
                disabled={saving}
                style={{
                  flex: isMobileSheet ? 1 : undefined,
                  minHeight: '44px',
                  padding: '0 1rem',
                  borderRadius: '0.6rem',
                  border: `1px solid ${inputBorder}`,
                  backgroundColor: cardAlt,
                  color: textPrimary,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={saving}
                style={{
                  flex: isMobileSheet ? 1 : undefined,
                  minHeight: '44px',
                  padding: '0 1rem',
                  borderRadius: '0.6rem',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 800,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Mereset...' : 'Ya, Reset FAQ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFaqMasterConsole;
