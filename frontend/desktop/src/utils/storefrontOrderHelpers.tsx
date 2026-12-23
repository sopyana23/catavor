import { Download, MessageCircle, ShieldCheck, ShoppingBag, ShoppingCart, Utensils } from 'lucide-react';
import {
  buildPurchaseActionCopy,
  formatMarketplacePlatformPreview,
  getMarketplaceCardLabel,
} from '../../../shared/catalog/purchaseActionConfig';

export { formatMarketplacePlatformPreview, getMarketplaceCardLabel };

const ACTION_ICONS = {
  property: MessageCircle,
  automotive: MessageCircle,
  food: Utensils,
  service: ShieldCheck,
  digital: Download,
  fauna: ShoppingBag,
  plant: ShoppingCart,
  physical: ShoppingCart,
} as const;

export function getItemActionConfig(item: any, rekberPartnerName?: string | null) {
  const copy = buildPurchaseActionCopy(item?.product_type, rekberPartnerName, {
    transaction_type: item?.attributes?.transaction_type,
    conservation_status: item?.conservation_status || item?.attributes?.conservation_status,
  });
  return {
    ...copy,
    Icon: ACTION_ICONS[copy.type] || ShoppingCart,
  };
}
