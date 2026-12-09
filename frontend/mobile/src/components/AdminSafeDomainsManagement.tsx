import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useModalBackHandler } from '../utils/navigation';
import {
  Globe,
  Plus,
  Trash2,
  Edit2,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Search,
  Check,
  X,
  ExternalLink,
  Copy,
  Tag,
  Info,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import { loadDynamicSafeDomains } from '../utils/urlSecurity';
import { MobileCustomSelect, MobileSheetStack, type MobileSelectOption } from './MobileCustomSelect';

export interface SafeDomainItem {
  id: number;
  domain: string;
  category: string;
  description: string;
  is_active: boolean;
  is_system: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface AdminSafeDomainsManagementProps {
  token: string;
  themeMode?: 'dark' | 'light';
  onClose?: () => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; lightText: string; darkText: string; border: string }> = {
  Google: { bg: 'rgba(59, 130, 246, 0.12)', lightText: '#1d4ed8', darkText: '#93c5fd', border: 'rgba(59, 130, 246, 0.3)' },
  Komunikasi: { bg: 'rgba(16, 185, 129, 0.12)', lightText: '#047857', darkText: '#34d399', border: 'rgba(16, 185, 129, 0.3)' },
  'Media Sosial': { bg: 'rgba(236, 72, 153, 0.12)', lightText: '#be185d', darkText: '#f9a8d4', border: 'rgba(236, 72, 153, 0.3)' },
  Platform: { bg: 'rgba(14, 165, 233, 0.12)', lightText: '#0369a1', darkText: '#38bdf8', border: 'rgba(14, 165, 233, 0.3)' },
  Produktivitas: { bg: 'rgba(168, 85, 247, 0.12)', lightText: '#7e22ce', darkText: '#d8b4fe', border: 'rgba(168, 85, 247, 0.3)' },
  Finansial: { bg: 'rgba(245, 158, 11, 0.12)', lightText: '#92400e', darkText: '#fbbf24', border: 'rgba(245, 158, 11, 0.3)' },
  Mitra: { bg: 'rgba(99, 102, 241, 0.12)', lightText: '#4338ca', darkText: '#a5b4fc', border: 'rgba(99, 102, 241, 0.3)' },
  Umum: { bg: 'rgba(100, 116, 139, 0.12)', lightText: '#475569', darkText: '#cbd5e1', border: 'rgba(100, 116, 139, 0.3)' }
};

const SAFE_DOMAIN_CATEGORY_OPTIONS: MobileSelectOption[] = [
  { value: 'Google', label: 'Google Ecosystem', description: 'Workspace, Analytics, Maps, Search Console' },
  { value: 'Komunikasi', label: 'Komunikasi & Chat', description: 'WhatsApp, Telegram, messaging API' },
  { value: 'Media Sosial', label: 'Media Sosial', description: 'Instagram, TikTok, Facebook, YouTube' },
  { value: 'Platform', label: 'Platform Catavor', description: 'Domain resmi & CDN ekosistem Catavor' },
  { value: 'Produktivitas', label: 'Produktivitas & Dev', description: 'GitHub, Notion, Figma, Slack, tools' },
  { value: 'Finansial', label: 'Finansial & Bank', description: 'Bank transfer & payment gateway resmi' },
  { value: 'Mitra', label: 'Mitra Resmi', description: 'Partner resmi & afiliasi terverifikasi' },
  { value: 'Umum', label: 'Umum / Lainnya', description: 'Kategori utilitas umum' },
];

export const AdminSafeDomainsManagement: React.FC<AdminSafeDomainsManagementProps> = ({
  token,
  themeMode = 'dark'
}) => {
  const isDark = themeMode === 'dark';

  const theme = {
    bg: isDark ? '#090d16' : '#f8fafc',
    surface: isDark ? '#0f172a' : '#ffffff',
    card: isDark ? '#1e293b' : '#ffffff',
    cardAlt: isDark ? '#141d2e' : '#f1f5f9',
    cardHover: isDark ? '#273549' : '#f8fafc',
    border: isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0',
    borderStrong: isDark ? 'rgba(255, 255, 255, 0.16)' : '#cbd5e1',
    textPrimary: isDark ? '#f8fafc' : '#0f172a',
    textSecondary: isDark ? '#cbd5e1' : '#475569',
    textMuted: isDark ? '#94a3b8' : '#475569',
    inputBg: isDark ? '#0f172a' : '#ffffff',
    modalBg: isDark ? '#0f172a' : '#ffffff'
  };

  const [domains, setDomains] = useState<SafeDomainItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [categoryCounts, setCategoryCounts] = useState<{ category: string; count: number }[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1
  });
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [globalStats, setGlobalStats] = useState<{ total: number; active: number; system: number; custom: number } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ mode: 'delete'; item: SafeDomainItem } | { mode: 'reset_defaults' } | null>(null);
  const [confirmProcessing, setConfirmProcessing] = useState(false);

  // Debounce search query 300ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Reset page to 1 when search or category changes
  const [prevFilterKey, setPrevFilterKey] = useState({ debouncedSearch, selectedCategory });
  if (
    prevFilterKey.debouncedSearch !== debouncedSearch ||
    prevFilterKey.selectedCategory !== selectedCategory
  ) {
    setPrevFilterKey({ debouncedSearch, selectedCategory });
    setPage(1);
  }

  // Modal State
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingDomain, setEditingDomain] = useState<SafeDomainItem | null>(null);
  const [savingDomain, setSavingDomain] = useState(false);
  const [formData, setFormData] = useState({
    domain: '',
    category: 'Google',
    description: '',
    is_active: true
  });

  const [copiedDomain, setCopiedDomain] = useState<string | null>(null);

  // Modal Back Navigation Interceptor
  useModalBackHandler({
    isOpen: showFormModal,
    onClose: () => setShowFormModal(false),
    modalId: 'mobile-safe-domain-form-sheet'
  });

  useModalBackHandler({
    isOpen: Boolean(confirmDialog),
    onClose: () => setConfirmDialog(null),
    modalId: 'mobile-safe-domain-confirm-sheet'
  });

  // Drag-to-dismiss gesture state for Form Bottom Sheet
  const [formSheetDragY, setFormSheetDragY] = useState(0);
  const [isFormSheetDragging, setIsFormSheetDragging] = useState(false);
  const formTouchStartY = useRef(0);
  const [confirmSheetDragY, setConfirmSheetDragY] = useState(0);
  const [isConfirmSheetDragging, setIsConfirmSheetDragging] = useState(false);
  const confirmTouchStartY = useRef(0);

  const handleFormDragStart = (clientY: number) => {
    formTouchStartY.current = clientY;
    setIsFormSheetDragging(true);
  };

  const handleFormDragMove = (clientY: number) => {
    if (!isFormSheetDragging) return;
    const delta = clientY - formTouchStartY.current;
    setFormSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleFormDragEnd = () => {
    if (!isFormSheetDragging) return;
    setIsFormSheetDragging(false);
    if (formSheetDragY >= 70) {
      setShowFormModal(false);
    }
    setFormSheetDragY(0);
  };

  const handleConfirmDragStart = (clientY: number) => {
    confirmTouchStartY.current = clientY;
    setIsConfirmSheetDragging(true);
  };

  const handleConfirmDragMove = (clientY: number) => {
    if (!isConfirmSheetDragging) return;
    const delta = clientY - confirmTouchStartY.current;
    setConfirmSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleConfirmDragEnd = () => {
    if (!isConfirmSheetDragging) return;
    setIsConfirmSheetDragging(false);
    if (confirmSheetDragY >= 70 && !confirmProcessing) {
      setConfirmDialog(null);
    }
    setConfirmSheetDragY(0);
  };

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3000);
  };

  const fetchDomains = async (targetPage = page, targetSearch = debouncedSearch, targetCat = selectedCategory, targetLimit = limit) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(targetPage));
      params.set('limit', String(targetLimit));
      if (targetCat && targetCat !== 'Semua') {
        params.set('category', targetCat);
      }
      if (targetSearch.trim()) {
        params.set('q', targetSearch.trim());
      }

      const res = await fetch(`/api/admin/safe-domains?${params.toString()}`, {
        headers: {
        }
      });
      if (!res.ok) throw new Error('Gagal memuat data master domain');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setDomains(json.data);
        if (json.pagination) {
          setPagination({
            page: Number(json.pagination.page || targetPage),
            limit: Number(json.pagination.limit || targetLimit),
            total: Number(json.pagination.total ?? json.pagination.total_items ?? json.data.length),
            total_pages: Number(json.pagination.total_pages || 1)
          });
        }
        if (Array.isArray(json.categories)) {
          setCategoryCounts(json.categories.filter((c: any) => c && c.category && c.count > 0));
        } else {
          // Dynamic fallback aggregation: only categories with count > 0
          const countMap: Record<string, number> = {};
          (json.data as SafeDomainItem[]).forEach(d => {
            const cat = d.category || 'Umum';
            countMap[cat] = (countMap[cat] || 0) + 1;
          });
          setCategoryCounts(Object.entries(countMap).map(([category, count]) => ({ category, count })));
        }
        if (json.stats && typeof json.stats.total === 'number') {
          setGlobalStats({
            total: Number(json.stats.total || 0),
            active: Number(json.stats.active || 0),
            system: Number(json.stats.system || 0),
            custom: Number(json.stats.custom || 0)
          });
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data domain', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchDomains(page, debouncedSearch, selectedCategory, limit);
    });
    return () => {
      cancelled = true;
    };
  }, [token, page, debouncedSearch, selectedCategory, limit]);

  // Dynamic Category Options: strictly contains only categories that have actual data (count > 0)
  const categoryOptions = useMemo<MobileSelectOption[]>(() => {
    const totalCount = pagination.total || domains.length;
    const options: MobileSelectOption[] = [
      {
        value: 'Semua',
        label: 'Semua Kategori',
        count: totalCount
      }
    ];

    categoryCounts.forEach(c => {
      if (c.count > 0 && c.category !== 'Semua') {
        const color = CATEGORY_COLORS[c.category];
        options.push({
          value: c.category,
          label: c.category,
          count: c.count,
          badgeColor: color ? (isDark ? color.darkText : color.lightText) : undefined,
          badgeBg: color?.bg
        });
      }
    });

    return options;
  }, [categoryCounts, pagination.total, domains.length, isDark]);

  // Safety auto-reset: if selected category no longer has data, fallback safely to 'Semua'
  const [prevCategoryValidation, setPrevCategoryValidation] = useState({ categoryOptions, selectedCategory });
  if (
    prevCategoryValidation.categoryOptions !== categoryOptions ||
    prevCategoryValidation.selectedCategory !== selectedCategory
  ) {
    setPrevCategoryValidation({ categoryOptions, selectedCategory });
    if (selectedCategory !== 'Semua' && categoryOptions.length > 1) {
      const exists = categoryOptions.some(opt => opt.value === selectedCategory);
      if (!exists) {
        setSelectedCategory('Semua');
      }
    }
  }

  const stats = useMemo(() => {
    if (globalStats) return globalStats;
    const total = pagination.total || domains.length;
    const active = domains.filter(d => d.is_active).length;
    const system = domains.filter(d => d.is_system).length;
    const custom = domains.filter(d => !d.is_system).length;
    return { total, active, system, custom };
  }, [globalStats, pagination.total, domains]);

  const handleOpenAdd = () => {
    setEditingDomain(null);
    setFormData({
      domain: '',
      category: 'Google',
      description: '',
      is_active: true
    });
    setShowFormModal(true);
  };

  const latestActionsRef = useRef({ handleOpenAdd, fetchDomains });
  useLayoutEffect(() => {
    latestActionsRef.current = { handleOpenAdd, fetchDomains };
  });

  useEffect(() => {
    const onOpenAdd = () => latestActionsRef.current.handleOpenAdd();
    const onRefresh = () => {
      void latestActionsRef.current.fetchDomains();
    };
    window.addEventListener('catavor:open-add-domain', onOpenAdd);
    window.addEventListener('catavor:refresh-domains', onRefresh);
    return () => {
      window.removeEventListener('catavor:open-add-domain', onOpenAdd);
      window.removeEventListener('catavor:refresh-domains', onRefresh);
    };
  }, []);

  const handleOpenEdit = (item: SafeDomainItem) => {
    setEditingDomain(item);
    setFormData({
      domain: item.domain,
      category: item.category || 'Umum',
      description: item.description || '',
      is_active: item.is_active
    });
    setShowFormModal(true);
  };

  const handleToggleActive = async (item: SafeDomainItem) => {
    try {
      const nextStatus = !item.is_active;
      const res = await fetch(`/api/admin/safe-domains/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ is_active: nextStatus })
      });
      if (!res.ok) throw new Error('Gagal mengubah status domain');
      
      setDomains(prev => prev.map(d => (d.id === item.id ? { ...d, is_active: nextStatus } : d)));
      loadDynamicSafeDomains(true);
      showToast(nextStatus ? 'Domain diaktifkan' : 'Domain dinonaktifkan');
    } catch (err: any) {
      showToast(err.message || 'Gagal mengubah status', 'error');
    }
  };

  const handleDelete = (item: SafeDomainItem) => {
    setConfirmDialog({ mode: 'delete', item });
  };

  const executeConfirmAction = async () => {
    if (!confirmDialog || confirmProcessing) return;
    setConfirmProcessing(true);
    try {
      if (confirmDialog.mode === 'delete') {
        const target = confirmDialog.item;
        const res = await fetch(`/api/admin/safe-domains/${target.id}`, {
          method: 'DELETE',
          headers: {
          }
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || 'Gagal menghapus domain');
        setConfirmDialog(null);
        await fetchDomains();
        loadDynamicSafeDomains(true);
        showToast('Domain berhasil dihapus');
      } else if (confirmDialog.mode === 'reset_defaults') {
        const res = await fetch('/api/admin/safe-domains/reset-defaults', {
          method: 'POST',
          headers: {
          }
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || 'Gagal menyinkronkan domain default');
        setConfirmDialog(null);
        await fetchDomains(1, debouncedSearch, selectedCategory, limit);
        loadDynamicSafeDomains(true);
        showToast('Master whitelist default berhasil disinkronkan');
      }
    } catch (err: any) {
      showToast(err.message || 'Operasi gagal dijalankan', 'error');
    } finally {
      setConfirmProcessing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDomain(true);
    try {
      let clean = formData.domain.trim().toLowerCase();
      clean = clean.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0].split(':')[0];
      if (!clean) throw new Error('Nama domain tidak boleh kosong');

      const url = editingDomain ? `/api/admin/safe-domains/${editingDomain.id}` : '/api/admin/safe-domains';
      const method = editingDomain ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          domain: clean,
          category: formData.category,
          description: formData.description,
          is_active: formData.is_active
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menyimpan domain');
      }

      setShowFormModal(false);
      await fetchDomains();
      loadDynamicSafeDomains(true);
      showToast(editingDomain ? 'Domain diperbarui' : 'Domain ditambahkan');
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan domain', 'error');
    } finally {
      setSavingDomain(false);
    }
  };

  const handleCopy = async (dom: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(dom);
      setCopiedDomain(dom);
      setTimeout(() => setCopiedDomain(null), 2000);
    } catch {
      showToast('Gagal menyalin domain ke clipboard', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {/* Toast Notification */}
      {toastMsg && (
        <div style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 99999,
          padding: '0.58rem 1rem',
          borderRadius: '1.15rem',
          backgroundColor: toastMsg.type === 'success' ? '#047857' : toastMsg.type === 'error' ? '#dc2626' : '#2563eb',
          color: '#ffffff',
          fontSize: '0.78rem',
          fontWeight: 700,
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          maxWidth: 'min(92vw, 420px)',
          width: 'max-content',
          backdropFilter: 'blur(8px)',
          animation: 'fadeInDown 0.25s ease-out'
        }}>
          {toastMsg.type === 'success' ? <CheckCircle size={15} style={{ flexShrink: 0 }} /> : <AlertCircle size={15} style={{ flexShrink: 0 }} />}
          <span style={{ whiteSpace: 'normal', lineHeight: 1.3, overflowWrap: 'break-word', textAlign: 'left' }}>{toastMsg.text}</span>
        </div>
      )}

      {/* Header Banner */}
      <div style={{
        padding: '1.25rem',
        borderRadius: '1rem',
        backgroundColor: theme.surface,
        border: `1px solid ${theme.border}`,
        boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.25)' : '0 2px 10px rgba(0,0,0,0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '0.85rem',
              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
              border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isDark ? '#38bdf8' : '#0284c7',
              flexShrink: 0
            }}>
              <Globe size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.02em' }}>
                Master Whitelist Domain Aman
              </h3>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                Konfigurasi domain resmi &amp; mitra yang dibuka instan tanpa peringatan perantara
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleOpenAdd}
              style={{
                minHeight: '44px',
                padding: '0.55rem 0.95rem',
                borderRadius: '0.65rem',
                backgroundColor: '#0369a1',
                border: 'none',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                flex: '1 1 130px',
                justifyContent: 'center'
              }}
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>Tambah Domain</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDialog({ mode: 'reset_defaults' })}
              style={{
                minHeight: '44px',
                padding: '0.55rem 0.85rem',
                borderRadius: '0.65rem',
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a'}`,
                color: isDark ? '#fbbf24' : '#92400e',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                justifyContent: 'center'
              }}
            >
              <RotateCcw size={14} />
              <span>Sinkronkan Default</span>
            </button>
            <button
              type="button"
              onClick={() => fetchDomains(page, debouncedSearch, selectedCategory, limit)}
              disabled={loading}
              aria-label="Segarkan daftar domain aman"
              style={{
                minWidth: '44px',
                minHeight: '44px',
                padding: '0.55rem',
                borderRadius: '0.65rem',
                backgroundColor: theme.cardAlt,
                border: `1px solid ${theme.border}`,
                color: theme.textSecondary,
                cursor: loading ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Metric Badges */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
          gap: '0.6rem',
          paddingTop: '0.65rem',
          borderTop: `1px solid ${theme.border}`
        }}>
          <div style={{ padding: '0.6rem 0.75rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
            <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700 }}>TOTAL DOMAIN</span>
            <strong style={{ fontSize: '1.1rem', color: theme.textPrimary, fontWeight: 900 }}>{stats.total}</strong>
          </div>
          <div style={{ padding: '0.6rem 0.75rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
            <span style={{ fontSize: '0.66rem', color: isDark ? '#34d399' : '#047857', display: 'block', fontWeight: 700 }}>STATUS AKTIF</span>
            <strong style={{ fontSize: '1.1rem', color: isDark ? '#34d399' : '#047857', fontWeight: 900 }}>{stats.active}</strong>
          </div>
          <div style={{ padding: '0.6rem 0.75rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
            <span style={{ fontSize: '0.66rem', color: isDark ? '#38bdf8' : '#0369a1', display: 'block', fontWeight: 700 }}>DEFAULT SISTEM</span>
            <strong style={{ fontSize: '1.1rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 900 }}>{stats.system}</strong>
          </div>
          <div style={{ padding: '0.6rem 0.75rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
            <span style={{ fontSize: '0.66rem', color: isDark ? '#d8b4fe' : '#7e22ce', display: 'block', fontWeight: 700 }}>KUSTOM ADMIN</span>
            <strong style={{ fontSize: '1.1rem', color: isDark ? '#d8b4fe' : '#7e22ce', fontWeight: 900 }}>{stats.custom}</strong>
          </div>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <div style={{ position: 'relative', width: '100%' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted }} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari domain aman, kategori, atau catatan (misal: gemini, wa.me, google)..."
            style={{
              width: '100%',
              minHeight: '44px',
              padding: '0.65rem 2.75rem 0.65rem 2.35rem',
              borderRadius: '0.75rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              color: theme.textPrimary,
              fontSize: '0.82rem',
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Bersihkan pencarian domain"
              style={{
                position: 'absolute',
                right: '0.15rem',
                top: '50%',
                transform: 'translateY(-50%)',
                minWidth: '44px',
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'none',
                border: 'none',
                color: theme.textMuted,
                cursor: 'pointer'
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Mobile Native Dropdown: Option Picker Bottom Sheet Modal */}
        <div>
          <MobileCustomSelect
            value={selectedCategory}
            onChange={(val) => setSelectedCategory(val)}
            options={categoryOptions}
            title="Kategori Domain Whitelist"
            subtitle="Menampilkan kategori yang memiliki domain aman terdaftar"
            placeholder="Pilih Kategori..."
            icon={<Filter size={15} />}
          />
        </div>
      </div>

      {/* Domain Cards List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        {loading && domains.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: theme.textMuted, fontSize: '0.82rem' }}>
            <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
            <span>Memuat data master whitelist...</span>
          </div>
        ) : domains.length === 0 ? (
          <div style={{
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            backgroundColor: theme.surface,
            borderRadius: '1rem',
            border: `1px dashed ${theme.border}`,
            color: theme.textMuted
          }}>
            <Globe size={32} style={{ margin: '0 auto 0.6rem', opacity: 0.4 }} />
            <p style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, color: theme.textPrimary }}>
              Tidak ada domain yang sesuai
            </p>
            <span style={{ fontSize: '0.74rem' }}>
              Coba kata kunci pencarian lain atau tambahkan domain baru ke whitelist.
            </span>
            <div style={{ marginTop: '0.85rem' }}>
              <button
                type="button"
                onClick={handleOpenAdd}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: '#0369a1',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 2px 10px rgba(3, 105, 161, 0.3)'
                }}
              >
                <Plus size={14} strokeWidth={2.5} />
                <span>Tambah Domain</span>
              </button>
            </div>
          </div>
        ) : (
          domains.map(item => {
            const catStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS.Umum;
            return (
              <div
                key={item.id}
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${item.is_active ? theme.border : (isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.3)')}`,
                  opacity: item.is_active ? 1 : 0.78,
                  boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.18)' : '0 1px 4px rgba(0,0,0,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                  transition: 'border-color 0.2s ease, opacity 0.2s ease'
                }}
              >
                {/* Domain Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <strong style={{
                      fontSize: '0.88rem',
                      fontWeight: 800,
                      color: theme.textPrimary,
                      fontFamily: 'monospace',
                      letterSpacing: '-0.01em',
                      wordBreak: 'break-all'
                    }}>
                      {item.domain}
                    </strong>

                    {/* Category Pill */}
                    <span style={{
                      fontSize: '0.62rem',
                      fontWeight: 800,
                      padding: '0.12rem 0.45rem',
                      borderRadius: '0.35rem',
                      backgroundColor: catStyle.bg,
                      color: isDark ? catStyle.darkText : catStyle.lightText,
                      border: `1px solid ${catStyle.border}`
                    }}>
                      {item.category}
                    </span>

                    {/* System Badge */}
                    {item.is_system && (
                      <span style={{
                        fontSize: '0.6rem',
                        fontWeight: 800,
                        padding: '0.1rem 0.4rem',
                        borderRadius: '0.3rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0',
                        color: isDark ? '#cbd5e1' : '#334155'
                      }}>
                        SISTEM
                      </span>
                    )}
                  </div>

                  {item.description && (
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                      {item.description}
                    </span>
                  )}
                </div>

                {/* Action Controls Row (Touch >= 44px, zero horizontal overflow) */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap', paddingTop: '0.5rem', borderTop: `1px solid ${theme.border}` }}>
                  {/* Active Toggle Switch */}
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    aria-label={item.is_active ? `Nonaktifkan domain ${item.domain}` : `Aktifkan domain ${item.domain}`}
                    title={item.is_active ? 'Klik untuk nonaktifkan' : 'Klik untuk aktifkan'}
                    style={{
                      minHeight: '44px',
                      padding: '0 0.85rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      border: `1px solid ${item.is_active ? (isDark ? 'rgba(52, 211, 153, 0.3)' : '#a7f3d0') : (isDark ? 'rgba(248, 113, 113, 0.35)' : '#fecaca')}`,
                      cursor: 'pointer',
                      backgroundColor: item.is_active ? (isDark ? 'rgba(16, 185, 129, 0.15)' : '#ecfdf5') : (isDark ? 'rgba(239, 68, 68, 0.15)' : '#fef2f2'),
                      color: item.is_active ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c')
                    }}
                  >
                    {item.is_active ? 'Aktif' : 'Nonaktif'}
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {/* Copy Button */}
                    <button
                      type="button"
                      onClick={(e) => handleCopy(item.domain, e)}
                      aria-label={`Salin domain ${item.domain}`}
                      title="Salin domain"
                      style={{
                        minWidth: '44px',
                        minHeight: '44px',
                        borderRadius: '0.55rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                        border: 'none',
                        color: copiedDomain === item.domain ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {copiedDomain === item.domain ? <Check size={15} /> : <Copy size={15} />}
                    </button>

                    {/* Test Visit External Link */}
                    <a
                      href={`https://${item.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Uji buka https://${item.domain}`}
                      title={`Uji buka https://${item.domain}`}
                      style={{
                        minWidth: '44px',
                        minHeight: '44px',
                        borderRadius: '0.55rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                        color: isDark ? '#38bdf8' : '#0369a1',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textDecoration: 'none'
                      }}
                    >
                      <ExternalLink size={15} />
                    </a>

                    {/* Edit Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      aria-label={`Edit domain ${item.domain}`}
                      title="Edit domain"
                      style={{
                        minWidth: '44px',
                        minHeight: '44px',
                        borderRadius: '0.55rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                        border: 'none',
                        color: theme.textSecondary,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Edit2 size={15} />
                    </button>

                    {/* Delete Button (Allowed for all or custom) */}
                    {!item.is_system && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        aria-label={`Hapus domain ${item.domain}`}
                        title="Hapus domain"
                        style={{
                          minWidth: '44px',
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.14)' : '#fef2f2',
                          border: 'none',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Server-Side Pagination Controls */}
      {pagination.total_pages > 1 && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.65rem',
          padding: '0.95rem 1rem',
          marginTop: '0.75rem',
          backgroundColor: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
          borderRadius: '0.95rem',
          border: `1px solid ${theme.border}`,
          boxSizing: 'border-box',
          width: '100%'
        }}>
          {/* Row 1: Pagination Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', justifyContent: 'center' }}>
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setPage(p => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                minHeight: '44px',
                padding: '0.45rem 0.85rem',
                borderRadius: '0.65rem',
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.cardAlt,
                color: page <= 1 ? theme.textMuted : theme.textPrimary,
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: page <= 1 ? 'not-allowed' : 'pointer',
                opacity: page <= 1 ? 0.45 : 1,
                transition: 'all 0.15s ease',
                boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.05)'
              }}
            >
              <ChevronLeft size={15} />
              <span>Sebelumnya</span>
            </button>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: '58px',
              minHeight: '44px',
              padding: '0.45rem 0.75rem',
              borderRadius: '0.65rem',
              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(3, 105, 161, 0.1)',
              border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(3, 105, 161, 0.25)'}`,
              color: isDark ? '#38bdf8' : '#0369a1',
              fontSize: '0.78rem',
              fontWeight: 800,
              letterSpacing: '0.02em'
            }}>
              <span>{page}</span>
              <span style={{ opacity: 0.5, margin: '0 0.25rem' }}>/</span>
              <span>{pagination.total_pages}</span>
            </div>

            <button
              type="button"
              disabled={page >= pagination.total_pages || loading}
              onClick={() => {
                setPage(p => Math.min(pagination.total_pages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                minHeight: '44px',
                padding: '0.45rem 0.85rem',
                borderRadius: '0.65rem',
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.cardAlt,
                color: page >= pagination.total_pages ? theme.textMuted : theme.textPrimary,
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: page >= pagination.total_pages ? 'not-allowed' : 'pointer',
                opacity: page >= pagination.total_pages ? 0.45 : 1,
                transition: 'all 0.15s ease',
                boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.05)'
              }}
            >
              <span>Berikutnya</span>
              <ChevronRight size={15} />
            </button>
          </div>

          {/* Row 2: Clean Info Row */}
          <div style={{
            fontSize: '0.74rem',
            color: theme.textMuted,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}>
            {(() => {
              const totalCount = Number(pagination.total ?? (pagination as any).total_items ?? domains.length);
              const startIdx = totalCount > 0 ? ((page - 1) * limit) + 1 : 0;
              const endIdx = Math.min(page * limit, totalCount);
              return (
                <span>
                  Menampilkan <strong style={{ color: theme.textPrimary, fontWeight: 700 }}>{startIdx} - {endIdx}</strong> dari <strong style={{ color: theme.textPrimary, fontWeight: 700 }}>{totalCount}</strong> domain
                </span>
              );
            })()}
          </div>
        </div>
      )}

      {/* Modal / Bottom Sheet Form: Tambah / Edit Safe Domain */}
      {showFormModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 14000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s ease-out'
          }}
          onClick={() => setShowFormModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingDomain ? 'Edit Domain Whitelist' : 'Tambah Domain Aman'}
            data-mobile-bottom-sheet="true"
            onClick={e => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '540px',
              width: '100%',
              maxHeight: '90dvh',
              overflow: 'visible',
              backgroundColor: theme.surface,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: `1px solid ${theme.borderStrong}`,
              borderBottom: 'none',
              boxShadow: isDark ? '0 -10px 40px rgba(0,0,0,0.6)' : '0 -10px 30px rgba(0,0,0,0.15)',
              padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              transform: `translateY(${formSheetDragY}px)`,
              transition: isFormSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '-1px',
                right: '-1px',
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div style={{ overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <MobileSheetStack isDark={isDark}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '82dvh', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
            {/* Sheet Drag Handle Bar (Touch & Mouse Drag-Down to Dismiss) */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '0.25rem 0 0.5rem 0',
                cursor: 'grab',
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleFormDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFormDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFormDragEnd}
              onMouseDown={(e) => handleFormDragStart(e.clientY)}
              onMouseMove={(e) => handleFormDragMove(e.clientY)}
              onMouseUp={handleFormDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '3px',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : '#cbd5e1'
                }}
              />
            </div>

            {/* Clean Header (Standard Mobile: No X button, dismiss via drag handle, backdrop, back button, or footer Batal) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                cursor: 'grab',
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleFormDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFormDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFormDragEnd}
              onMouseDown={(e) => handleFormDragStart(e.clientY)}
              onMouseMove={(e) => handleFormDragMove(e.clientY)}
              onMouseUp={handleFormDragEnd}
            >
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '0.75rem',
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isDark ? '#38bdf8' : '#0284c7',
                flexShrink: 0
              }}>
                <Globe size={18} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary }}>
                  {editingDomain ? 'Edit Domain Whitelist' : 'Tambah Domain Aman'}
                </h4>
                <span style={{ fontSize: '0.7rem', color: theme.textMuted }}>
                  Domain yang diizinkan untuk navigasi langsung
                </span>
              </div>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                  Nama Host / Domain <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  value={formData.domain}
                  onChange={e => setFormData({ ...formData, domain: e.target.value })}
                  placeholder="misal: zoom.us, meet.google.com, t.me"
                  required
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.6rem 0.8rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    fontFamily: 'monospace',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                <span style={{ fontSize: '0.66rem', color: theme.textMuted, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Info size={12} style={{ flexShrink: 0 }} />
                  <span>Protokol (https://) dan garis miring (/) akan dibersihkan otomatis.</span>
                </span>
              </div>

              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                  Kategori Domain
                </label>
                <MobileCustomSelect
                  value={formData.category}
                  onChange={(val) => setFormData({ ...formData, category: val })}
                  options={SAFE_DOMAIN_CATEGORY_OPTIONS}
                  title="Kategori Domain Whitelist"
                  subtitle="Pilih peran ekosistem untuk domain ini"
                  placeholder="Pilih Kategori Domain..."
                  icon={<Tag size={15} />}
                  ariaLabel="Pilih Kategori Domain Aman"
                  triggerStyle={{
                    minHeight: '44px',
                    backgroundColor: theme.cardAlt,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                    fontSize: '0.82rem'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                  Keterangan / Fungsi Domain
                </label>
                <textarea
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="misal: Layanan video conference meeting resmi"
                  rows={2}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.6rem 0.8rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.8rem',
                    outline: 'none',
                    resize: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.4rem', borderTop: `1px solid ${theme.border}` }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.76rem', color: theme.textPrimary, cursor: 'pointer', minHeight: '44px' }}>
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  <span>Status Aktif</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'transparent',
                      border: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingDomain}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 1.15rem',
                      borderRadius: '0.55rem',
                      backgroundColor: '#0369a1',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      opacity: savingDomain ? 0.6 : 1
                    }}
                  >
                    {savingDomain && <RefreshCw size={13} className="animate-spin" />}
                    <span>{editingDomain ? 'Simpan Perubahan' : 'Tambahkan'}</span>
                  </button>
                </div>
              </div>
            </form>
              </div>
            </MobileSheetStack>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Bottom Sheet (Mobile Native: drag handle, no header X, touch >= 44px) */}
      {confirmDialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 14100,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s ease-out'
          }}
          onClick={() => !confirmProcessing && setConfirmDialog(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={confirmDialog.mode === 'delete' ? 'Hapus Domain Whitelist' : 'Sinkronkan Whitelist Default'}
            data-mobile-bottom-sheet="true"
            onClick={e => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '540px',
              width: '100%',
              maxHeight: '90dvh',
              backgroundColor: theme.surface,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: `1px solid ${theme.borderStrong}`,
              borderBottom: 'none',
              boxShadow: isDark ? '0 -10px 40px rgba(0,0,0,0.6)' : '0 -10px 30px rgba(0,0,0,0.15)',
              padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
              overscrollBehavior: 'contain',
              transform: `translateY(${confirmSheetDragY}px)`,
              transition: isConfirmSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '-1px',
                right: '-1px',
                bottom: '-64px',
                height: '64px',
                backgroundColor: theme.surface,
                pointerEvents: 'none'
              }}
            />
            <div
              style={{ display: 'flex', justifyContent: 'center', padding: '0.25rem 0 0.35rem 0', cursor: 'grab', touchAction: 'none' }}
              onTouchStart={(e) => handleConfirmDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleConfirmDragMove(e.touches[0].clientY)}
              onTouchEnd={handleConfirmDragEnd}
              onMouseDown={(e) => handleConfirmDragStart(e.clientY)}
              onMouseMove={(e) => handleConfirmDragMove(e.clientY)}
              onMouseUp={handleConfirmDragEnd}
            >
              <div style={{ width: '44px', height: '5px', borderRadius: '3px', backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : '#cbd5e1' }} />
            </div>

            <div
              style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', touchAction: 'none' }}
              onTouchStart={(e) => handleConfirmDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleConfirmDragMove(e.touches[0].clientY)}
              onTouchEnd={handleConfirmDragEnd}
            >
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.75rem',
                backgroundColor: confirmDialog.mode === 'delete' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                color: confirmDialog.mode === 'delete' ? '#ef4444' : '#f59e0b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {confirmDialog.mode === 'delete' ? <Trash2 size={18} /> : <AlertTriangle size={18} />}
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: theme.textPrimary }}>
                  {confirmDialog.mode === 'delete' ? 'Hapus Domain Whitelist' : 'Sinkronkan Whitelist Default'}
                </h4>
                <span style={{ fontSize: '0.7rem', color: theme.textMuted }}>
                  Konfirmasi perubahan daftar domain aman
                </span>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textSecondary, lineHeight: 1.5 }}>
              {confirmDialog.mode === 'delete'
                ? <>Hapus domain <strong style={{ color: theme.textPrimary, fontFamily: 'monospace' }}>{confirmDialog.item.domain}</strong> dari daftar domain aman? Tautan ke domain ini akan memunculkan peringatan eksternal kembali.</>
                : 'Pastikan seluruh domain default ekosistem (catavor.com, catavor.id, localhost) aktif dan sinkron tanpa menghapus domain kustom yang ada?'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '0.65rem' }}>
              <button
                type="button"
                disabled={confirmProcessing}
                onClick={() => setConfirmDialog(null)}
                style={{
                  minHeight: '44px',
                  padding: '0.6rem 0.95rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'transparent',
                  border: `1px solid ${theme.border}`,
                  color: theme.textSecondary,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmProcessing}
                onClick={executeConfirmAction}
                style={{
                  minHeight: '44px',
                  padding: '0.6rem 1.05rem',
                  borderRadius: '0.65rem',
                  backgroundColor: confirmDialog.mode === 'delete' ? '#dc2626' : '#b45309',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: confirmProcessing ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  opacity: confirmProcessing ? 0.7 : 1
                }}
              >
                {confirmProcessing && <RefreshCw size={14} className="animate-spin" />}
                <span>{confirmDialog.mode === 'delete' ? 'Ya, Hapus Domain' : 'Ya, Sinkronkan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
