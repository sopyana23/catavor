import { ArrowLeft, Package, ChevronRight, Utensils, FileCode, Wrench, Sprout, PawPrint, Building2, Car } from 'lucide-react';
import { smartBack } from '../../utils/navigation';
import './MobileMerchantHeader.css';

const types = [
  { id: 'physical', icon: Package, label: 'Barang Fisik', example: 'Pakaian, aksesori, gadget, atau kerajinan' },
  { id: 'food', icon: Utensils, label: 'Menu Kuliner (F&B)', example: 'Makanan, minuman, atau katering' },
  { id: 'digital', icon: FileCode, label: 'Item Digital', example: 'E-book, template, atau lisensi' },
  { id: 'service', icon: Wrench, label: 'Jasa & Layanan', example: 'Desain, perbaikan, atau konsultasi' },
  { id: 'plant', icon: Sprout, label: 'Tanaman', example: 'Tanaman hias, bibit, atau bunga' },
  { id: 'fauna', icon: PawPrint, label: 'Hewan', example: 'Ikan hias, burung, atau hewan peliharaan' },
  { id: 'property', icon: Building2, label: 'Properti & Real Estate', example: 'Rumah, tanah, atau ruang usaha' },
  { id: 'automotive', icon: Car, label: 'Otomotif', example: 'Mobil, motor, EV, niaga, atau unit lainnya' },
] as const;

export interface MobileProductTypeSelectorViewProps {
  ctx: Record<string, any>;
}

export function MobileProductTypeSelectorView({ ctx }: MobileProductTypeSelectorViewProps) {
  const { handleExitProductTypeSelector, handleSelectProductType } = ctx;
  return (
    <div className="merchant-type-picker">
      <header className="merchant-title-bar merchant-page-header">
        <button type="button" onClick={() => smartBack(handleExitProductTypeSelector)} aria-label="Kembali">
          <ArrowLeft />
        </button>
        <h2>Pilih Tipe Item Katalog</h2>
      </header>
      <main>
        <p>Langkah 1 dari 2 · Pilih tipe untuk membuka formulir yang sesuai.</p>
        {types.map(({ id, icon: Icon, label, example }) => (
          <button key={id} type="button" onClick={() => handleSelectProductType(id)}>
            <Icon size={20} strokeWidth={1.75} />
            <span><strong>{label}</strong>{example}</span>
            <ChevronRight size={18} strokeWidth={1.75} />
          </button>
        ))}
      </main>
    </div>
  );
}

export default MobileProductTypeSelectorView;
