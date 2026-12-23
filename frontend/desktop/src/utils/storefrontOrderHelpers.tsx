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
  const copy = buildPurchaseActionCopy(item?.product_type, rekberPartnerName);
  return {
    ...copy,
    Icon: ACTION_ICONS[copy.type] || ShoppingCart,
  };
}
