import React, { useState, useEffect } from 'react';
import {
  Globe,
  TrendingUp,
  Download,
  ShieldCheck,
  Zap,
  MessageCircle,
  ShoppingBag,
  CreditCard,
  Layers,
  Sparkles,
  RefreshCw,
  X,
  FileSpreadsheet,
  AlertCircle,
  Search,
  ArrowUpRight
} from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';
import { extractDownloadFilename, getWibDateStamp, triggerBlobDownload } from '../../../shared/marketIntel/model';

export interface TrendingKeywordItem {
  keyword: string;
  product_type: string;
  search_volume: number;
  zero_count: number;
  ctr: number;
}

export interface DemandGapItem {
  keyword: string;
  product_type: string;
  zero_result_count: number;
  total_searches: number;
}

export interface MarketIntelligenceData {
  total_active_stores: number;
  total_active_products: number;
  total_views_30d: number;
  total_actions_30d: number;
  overall_conversion_rate: number;
  channel_breakdown: {
    direct_wa_clicks: number;
    direct_wa_percent: number;
    marketplace_clicks: number;
    marketplace_percent: number;
    rekber_clicks: number;
    rekber_percent: number;
    video_views: number;
    video_views_percent: number;
    total_actions: number;
  };
  top_categories: Array<{
    category_id: number;
    category_name: string;
    product_count: number;
    total_views: number;
    total_actions: number;
    conversion_rate: number;
    average_price: number;
  }>;
  price_benchmarks: Array<{
    category_name: string;
    min_price: number;
    avg_price: number;
    median_price: number;
    max_price: number;
    sample_count: number;
  }>;
  trend_timeline: Array<{
    date: string;
    store_views: number;
    product_views: number;
    total_actions: number;
  }>;
  generated_at: string;
  data_privacy_notice: string;
}

export interface MarketIntelligenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiBase?: string;
}

export const MarketIntelligenceModal: React.FC<MarketIntelligenceModalProps> = ({
  isOpen,
  onClose,
  apiBase = ''
}) => {
  useModalBackHandler({
    isOpen,
    onClose,
    modalId: 'tablet-market-intel-modal'
  });

  const [data, setData] = useState<MarketIntelligenceData | null>(null);
  const [trendingKeywords, setTrendingKeywords] = useState<TrendingKeywordItem[]>([]);
  const [demandGaps, setDemandGaps] = useState<DemandGapItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const fetchMarketIntel = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('catavor_token') || localStorage.getItem('token') || sessionStorage.getItem('catavor_token') || sessionStorage.getItem('token');
      const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const fetchOpts: RequestInit = { headers: authHeaders, credentials: 'include' };

      const [mainRes, trendRes, gapRes] = await Promise.all([
        fetch(`${apiBase}/api/market-intelligence`, fetchOpts),
        fetch(`${apiBase}/api/market-intelligence/trending-keywords`, fetchOpts),
        fetch(`${apiBase}/api/market-intelligence/demand-gaps`, fetchOpts)
      ]);
      const json = await mainRes.json();
      if (json.success && json.data) {
        setData(json.data);
      } else {
        setError(json.message || 'Gagal memuat data riset pasar.');
      }
      try {
        const trendJson = await trendRes.json();
        if (trendJson.success && Array.isArray(trendJson.data)) {
          setTrendingKeywords(trendJson.data);
        }
      } catch {}
      try {
        const gapJson = await gapRes.json();
        if (gapJson.success && Array.isArray(gapJson.data)) {
          setDemandGaps(gapJson.data);
        }
      } catch {}
    } catch (err: any) {
      setError(err.message || 'Koneksi ke server gagal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMarketIntel();
    }
  }, [isOpen]);

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    setDownloadError(null);
    try {
      const token = localStorage.getItem('catavor_token') || localStorage.getItem('token') || sessionStorage.getItem('catavor_token') || sessionStorage.getItem('token');
      const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const downloadUrl = `${apiBase}/api/market-intelligence/export?format=csv`;
      const res = await fetch(downloadUrl, { headers: authHeaders, credentials: 'include' });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(typeof errJson.message === 'string' && errJson.message ? errJson.message : 'Gagal mengunduh data CSV riset pasar.');
      }
      const fallbackName = `catavor-market-intelligence-${getWibDateStamp().replace(/-/g, '')}.csv`;
      const filename = extractDownloadFilename(res.headers.get('content-disposition'), fallbackName);
      const blob = await res.blob();
      triggerBlobDownload(blob, filename);
    } catch (e: unknown) {
      setDownloadError(e instanceof Error ? e.message : 'Gagal mengunduh data CSV riset pasar.');
    } finally {
      setDownloadingCsv(false);
    }
  };

  if (!isOpen) return null;

  const formatPrice = (num?: number) => {
    if (!num && num !== 0) return 'Rp 0';
    return 'Rp ' + Math.round(num).toLocaleString('id-ID');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        boxSizing: 'border-box'
      }}
      onClick={onClose}
    >
      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '740px',
          maxHeight: '90vh',
          backgroundColor: 'var(--bg-card)',
          borderRadius: '1.25rem',
          border: '1px solid var(--border-light)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(59, 130, 246, 0.05) 100%)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--primary-glow)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Globe size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                  Catavor Market Intelligence
                </h3>
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                    color: '#10b981',
                    textTransform: 'uppercase'
                  }}
                >
                  UU PDP LEGAL
                </span>
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Wawasan Makro Aktivitas E-Commerce &amp; Benchmark Harga Pasar Nasional
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              minWidth: '44px',
              minHeight: '44px',
              padding: '0.4rem',
              borderRadius: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={22} />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-secondary)' }}>
              <RefreshCw size={32} className="animate-spin" style={{ color: 'var(--primary)', margin: '0 auto 0.85rem' }} />
              <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>Mengagregasi data tren ekosistem...</p>
            </div>
          ) : error ? (
            <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} />
              <span style={{ fontSize: '0.82rem' }}>{error}</span>
            </div>
          ) : data ? (
            <>
              {/* Privacy Notice Banner */}
              <div
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid rgba(59, 130, 246, 0.25)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem'
                }}
              >
                <ShieldCheck size={18} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {data.data_privacy_notice}
                </span>
              </div>

              {/* Ecosystem Macro Stat Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.85rem' }}>
                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>
                    Toko Terdaftar
                  </span>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                    {data.total_active_stores.toLocaleString('id-ID')}
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Merchant aktif</span>
                </div>

                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>
                    Produk Publik
                  </span>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                    {data.total_active_products.toLocaleString('id-ID')}
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Katalog etalase</span>
                </div>

                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>
                    Tayangan (30 Hari)
                  </span>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--primary)' }}>
                    {data.total_views_30d.toLocaleString('id-ID')}
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Trafik ekosistem</span>
                </div>

                <div className="glass-panel" style={{ padding: '1rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>
                    Rata-rata Konversi
                  </span>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#f59e0b' }}>
                    {data.overall_conversion_rate}%
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Trafik $\rightarrow$ Pesan</span>
                </div>
              </div>

              {/* Channel Breakdown */}
              <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Zap size={16} style={{ color: '#f59e0b' }} />
                  Kanal Interaksi Pelanggan Paling Efektif
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.65rem' }}>
                  <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#10b981', fontSize: '0.75rem', fontWeight: 700 }}>
                      <MessageCircle size={14} />
                      <span>WhatsApp Direct</span>
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                      {data.channel_breakdown.direct_wa_percent}%
                    </div>
                    <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>{data.channel_breakdown.direct_wa_clicks} aksi klik</span>
                  </div>

                  <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#8b5cf6', fontSize: '0.75rem', fontWeight: 700 }}>
                      <ShoppingBag size={14} />
                      <span>Marketplace</span>
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                      {data.channel_breakdown.marketplace_percent}%
                    </div>
                    <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>{data.channel_breakdown.marketplace_clicks} aksi klik</span>
                  </div>

                  <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#3b82f6', fontSize: '0.75rem', fontWeight: 700 }}>
                      <CreditCard size={14} />
                      <span>Rekber Escrow</span>
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                      {data.channel_breakdown.rekber_percent}%
                    </div>
                    <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>{data.channel_breakdown.rekber_clicks} aksi klik</span>
                  </div>
                </div>
              </div>

              {/* Price Benchmarks by Category */}
              {data.price_benchmarks && data.price_benchmarks.length > 0 && (
                <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.75rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Layers size={16} style={{ color: 'var(--primary)' }} />
                    Benchmark Rentang Harga Pasar Wajar per Kategori
                  </h4>
                  <div
                    className="tablet-sticky-table-container catavor-table-scrollbar"
                    style={{
                      maxHeight: 'min(45vh, 420px)',
                      overflowY: 'auto',
                      overflowX: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <table
                      className="tablet-sticky-table"
                      style={{
                        width: '100%',
                        borderCollapse: 'separate',
                        borderSpacing: 0,
                        fontSize: '0.76rem'
                      }}
                    >
                      <thead>
                        <tr style={{ color: 'var(--text-secondary)', textAlign: 'left', backgroundColor: 'var(--bg-deep)' }}>
                          <th
                            className="sticky-col"
                            style={{
                              padding: '0.6rem 0.75rem',
                              position: 'sticky',
                              left: 0,
                              top: 0,
                              zIndex: 20,
                              backgroundColor: 'var(--bg-deep)',
                              borderBottom: '1px solid var(--border-light)',
                              borderRight: '1px solid var(--border-light)',
                              boxShadow: '3px 0 8px rgba(0,0,0,0.04)',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            Kategori
                          </th>
                          <th style={{ padding: '0.6rem 0.75rem', position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'var(--bg-deep)', borderBottom: '1px solid var(--border-light)', whiteSpace: 'nowrap' }}>Harga Min</th>
                          <th style={{ padding: '0.6rem 0.75rem', position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'var(--bg-deep)', borderBottom: '1px solid var(--border-light)', whiteSpace: 'nowrap' }}>Rata-rata</th>
                          <th style={{ padding: '0.6rem 0.75rem', position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'var(--bg-deep)', borderBottom: '1px solid var(--border-light)', whiteSpace: 'nowrap' }}>Harga Maks</th>
                          <th style={{ padding: '0.6rem 0.75rem', position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'var(--bg-deep)', borderBottom: '1px solid var(--border-light)', whiteSpace: 'nowrap' }}>Sampel</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.price_benchmarks.map((pb, idx) => (
                          <tr
                            key={idx}
                            style={{ transition: 'background-color 0.15s ease' }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'var(--bg-card-hover, rgba(255,255,255,0.02))';
                              const stickyTd = e.currentTarget.querySelector('.sticky-col') as HTMLElement;
                              if (stickyTd) stickyTd.style.backgroundColor = 'var(--bg-card-hover, rgba(255,255,255,0.02))';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'transparent';
                              const stickyTd = e.currentTarget.querySelector('.sticky-col') as HTMLElement;
                              if (stickyTd) stickyTd.style.backgroundColor = 'var(--bg-card)';
                            }}
                          >
                            <td
                              className="sticky-col"
                              style={{
                                padding: '0.55rem 0.75rem',
                                fontWeight: 700,
                                color: 'var(--text-primary)',
                                position: 'sticky',
                                left: 0,
                                zIndex: 5,
                                backgroundColor: 'var(--bg-card)',
                                borderBottom: '1px dashed var(--border-light)',
                                borderRight: '1px solid var(--border-light)',
                                boxShadow: '3px 0 8px rgba(0,0,0,0.04)',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {pb.category_name}
                            </td>
                            <td style={{ padding: '0.55rem 0.75rem', color: 'var(--text-secondary)', borderBottom: '1px dashed var(--border-light)', whiteSpace: 'nowrap' }}>{formatPrice(pb.min_price)}</td>
                            <td style={{ padding: '0.55rem 0.75rem', fontWeight: 800, color: 'var(--primary)', borderBottom: '1px dashed var(--border-light)', whiteSpace: 'nowrap' }}>{formatPrice(pb.avg_price)}</td>
                            <td style={{ padding: '0.55rem 0.75rem', color: 'var(--text-secondary)', borderBottom: '1px dashed var(--border-light)', whiteSpace: 'nowrap' }}>{formatPrice(pb.max_price)}</td>
                            <td style={{ padding: '0.55rem 0.75rem', color: 'var(--text-muted)', borderBottom: '1px dashed var(--border-light)', whiteSpace: 'nowrap' }}>{pb.sample_count} item</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Trending Search Keywords (Hype Tracker) */}
              {trendingKeywords.length > 0 && (
                <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.75rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Search size={16} style={{ color: '#3b82f6' }} />
                    Kata Kunci Pencarian Paling Dicari (Tren Hype Pasar)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem' }}>
                    {trendingKeywords.slice(0, 12).map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem'
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.keyword}
                          </span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                            {item.product_type || 'Umum'}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '0.4rem', backgroundColor: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', flexShrink: 0 }}>
                          {item.search_volume}x cari
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Demand Gap / Zero Result Searches (Peluang Pasar Kosong) */}
              {demandGaps.length > 0 && (
                <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '0.85rem', border: '1px solid rgba(245, 158, 11, 0.25)', backgroundColor: 'rgba(245, 158, 11, 0.03)' }}>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <ArrowUpRight size={16} style={{ color: '#f59e0b' }} />
                    Peluang Pasokan Baru (Pencarian Konsumen Belum Terlayani / Demand Gap)
                  </h4>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem 0', lineHeight: 1.45 }}>
                    Konsumen mencari kata kunci berikut tetapi stok etalase toko saat ini belum tersedia. Ini adalah data wawasan bernilai tinggi bagi prinsipal dan distributor untuk memasok barang baru.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem' }}>
                    {demandGaps.slice(0, 8).map((gap, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem'
                        }}
                      >
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {gap.keyword}
                        </span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '0.4rem', backgroundColor: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b', flexShrink: 0 }}>
                          {gap.zero_result_count}x nihil
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        {downloadError && (
          <div style={{ padding: '0.6rem 1.5rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', borderTop: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <AlertCircle size={15} />
            <span>{downloadError}</span>
          </div>
        )}
        <div
          style={{
            padding: '1rem 1.5rem',
            borderTop: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            backgroundColor: 'var(--bg-deep)'
          }}
        >
          <button
            type="button"
            onClick={fetchMarketIntel}
            disabled={loading}
            className="btn-secondary"
            style={{
              padding: '0.5rem 1rem',
              fontSize: '0.78rem',
              borderRadius: '0.5rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Muat Ulang</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={downloadingCsv || !data}
            className="btn-primary"
            style={{
              padding: '0.5rem 1.25rem',
              fontSize: '0.78rem',
              borderRadius: '0.5rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            <FileSpreadsheet size={16} />
            <span>{downloadingCsv ? 'Mengunduh...' : 'Unduh Laporan CSV Riset'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
