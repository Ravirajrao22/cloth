import React from 'react';
import { Link } from 'react-router-dom';
import type { ProductWithVariants } from '../../types/inventory';
import { useStore } from '../../context/StoreContext';
import { Badge } from '../../components/ui/Badge';
import { ProductImage } from '../../components/ui/ProductImage';
import { formatINR, getCustomerAvailability } from '../../utils/format';
import { getColourHex } from '../../utils/media';
import { sortSizes } from '../../utils/sku';

interface StoreProductCardProps {
  product: ProductWithVariants;
}

/**
 * Customer-facing product card.
 * STRICT PRIVACY: never displays purchasePrice, supplierName, or exact stock counts.
 */
export const StoreProductCard: React.FC<StoreProductCardProps> = ({ product }) => {
  const { getAvailableStock } = useStore();

  const totalAvailable = product.variants.reduce(
    (sum, v) => sum + getAvailableStock(v.id),
    0
  );
  const maxLimit = product.variants.reduce((m, v) => Math.max(m, v.lowStockLimit), 3);
  const availability = getCustomerAvailability(totalAvailable, maxLimit);
  const uniqueColours = Array.from(new Set(product.variants.map((v) => v.colour)));
  const uniqueSizes = sortSizes(Array.from(new Set(product.variants.map((v) => v.size))));

  return (
    <Link
      to={`/product/${product.id}`}
      className="group bg-white border border-[#EAE3DA] rounded-2xl overflow-hidden shadow-soft card-lift flex flex-col"
    >
      <div className="relative">
        <ProductImage
          category={product.category}
          alt={product.name}
          className="aspect-[3/4] w-full"
          imgClassName="group-hover:scale-[1.03]"
          showCategoryFallback
        />
        {availability.status !== 'in_stock' && (
          <div className="absolute top-3 left-3">
            <Badge
              tone={availability.tone}
              label={availability.label}
              className="shadow-[0_2px_8px_rgba(34,31,29,0.08)]"
            />
          </div>
        )}
      </div>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col">
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6F6862]">
          {product.category} · {product.brand}
        </div>
        <h3 className="mt-1 text-[15px] sm:text-[16px] font-semibold text-[#221F1D] leading-snug line-clamp-1 group-hover:text-[#A94F32] transition-colors">
          {product.name}
        </h3>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="text-[17px] font-bold text-[#221F1D] tabular-nums">
            {formatINR(product.sellingPrice)}
          </span>
          <span
            className={`text-xs font-medium ${
              availability.status === 'out_of_stock'
                ? 'text-[#C01048]'
                : availability.status === 'low_stock'
                ? 'text-[#9E5E06]'
                : 'text-[#1F7A4D]'
            }`}
          >
            {availability.label}
          </span>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 pt-2.5 border-t border-[#F0E9E0]">
          <div className="flex items-center gap-1" aria-label={`Colours: ${uniqueColours.join(', ')}`}>
            {uniqueColours.slice(0, 4).map((col) => (
              <span
                key={col}
                title={col}
                className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: getColourHex(col) }}
              />
            ))}
            {uniqueColours.length > 4 && (
              <span className="text-[11px] text-[#6F6862]">+{uniqueColours.length - 4}</span>
            )}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#6F6862] font-medium truncate">
            {uniqueSizes.slice(0, 3).join(' · ')}
            {uniqueSizes.length > 3 ? ` +${uniqueSizes.length - 3}` : ''}
          </div>
        </div>
      </div>
    </Link>
  );
};
