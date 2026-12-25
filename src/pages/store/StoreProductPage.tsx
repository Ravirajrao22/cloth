import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShoppingBag, Ruler, Store, Truck, Check } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useCustomer } from '../../context/CustomerContext';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { ProductImage } from '../../components/ui/ProductImage';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatINR, getCustomerAvailability } from '../../utils/format';
import { getColourHex } from '../../utils/media';
import { sortSizes } from '../../utils/sku';
import { StoreProductCard } from './StoreProductCard';

export const StoreProductPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { productsWithVariants, getAvailableStock } = useStore();
  const { addToCart, cartItems } = useCustomer();
  const toast = useToast();

  const product = useMemo(
    () => productsWithVariants.find((p) => p.id === id),
    [productsWithVariants, id]
  );

  const uniqueColours = useMemo(
    () => (product ? Array.from(new Set(product.variants.map((v) => v.colour))) : []),
    [product]
  );
  const uniqueSizes = useMemo(
    () => (product ? sortSizes(Array.from(new Set(product.variants.map((v) => v.size)))) : []),
    [product]
  );

  const [selectedColour, setSelectedColour] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    if (!product) return;
    const firstInStock = product.variants.find((v) => getAvailableStock(v.id) > 0);
    setSelectedColour(firstInStock?.colour ?? uniqueColours[0] ?? '');
    setSelectedSize(firstInStock?.size ?? uniqueSizes[0] ?? '');
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedVariant = useMemo(
    () =>
      product?.variants.find(
        (v) => v.colour === selectedColour && v.size === selectedSize
      ) ?? null,
    [product, selectedColour, selectedSize]
  );

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return productsWithVariants
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 4);
  }, [product, productsWithVariants]);

  if (!product) {
    return (
      <Card>
        <EmptyState
          icon={ShoppingBag}
          title="Style not found"
          description="This item may no longer be available in the shop."
          actionLabel="Back to shop"
          onAction={() => navigate('/shop')}
        />
      </Card>
    );
  }

  const available = selectedVariant ? getAvailableStock(selectedVariant.id) : 0;
  const inCartQty = selectedVariant
    ? cartItems.find((i) => i.variantId === selectedVariant.id)?.quantity ?? 0
    : 0;
  const availability = getCustomerAvailability(
    available,
    selectedVariant?.lowStockLimit ?? 3
  );
  const canAdd = Boolean(selectedVariant) && available > inCartQty;

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    if (available <= 0) {
      toast.error('This size and colour is currently out of stock.');
      return;
    }
    if (inCartQty >= available) {
      toast.error('You already have all currently available pieces in your bag.');
      return;
    }
    addToCart(selectedVariant.id, 1);
    toast.success(
      `Added ${product.name} (${selectedVariant.size} / ${selectedVariant.colour}) to your bag.`
    );
  };

  return (
    <div className="animate-enter space-y-12">
      <div>
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6F6862] hover:text-[#221F1D] mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to shop
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Large Photo Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <ProductImage
              category={product.category}
              alt={product.name}
              className="aspect-[3/4] w-full rounded-3xl border border-[#EAE3DA] shadow-soft"
              showCategoryFallback
            />
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#F1E9DF]/65 border border-[#EAE3DA] p-3 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6F6862]">
                  Fabric
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#221F1D]">
                  {product.fabric}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F1E9DF]/65 border border-[#EAE3DA] p-3 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6F6862]">
                  Brand
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#221F1D]">
                  {product.brand}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F1E9DF]/65 border border-[#EAE3DA] p-3 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6F6862]">
                  Category
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#221F1D]">
                  {product.category}
                </div>
              </div>
            </div>
          </div>

          {/* Details & Variant Picker (NO cost price, supplier or exact stock!) */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A94F32]">
                {product.category} · {product.brand}
              </div>
              <h1 className="mt-1.5 text-3xl sm:text-[36px] font-bold text-[#221F1D] tracking-tight leading-tight">
                {product.name}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-3xl font-bold text-[#221F1D] tabular-nums">
                  {formatINR(product.sellingPrice)}
                </span>
                <span className="text-xs text-[#6F6862]">Inclusive of all taxes</span>
              </div>
            </div>

            {product.description && (
              <p className="text-[15.5px] text-[#5C544E] leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Colour Swatches */}
            <div>
              <div className="text-sm font-semibold text-[#221F1D] mb-2.5">
                Colour:{' '}
                <span className="font-normal text-[#6F6862]">{selectedColour}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {uniqueColours.map((col) => {
                  const active = selectedColour === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedColour(col)}
                      className={`inline-flex items-center gap-2 rounded-full border pl-2 pr-3.5 min-h-[40px] text-sm font-medium cursor-pointer transition-all ${
                        active
                          ? 'border-[#221F1D] bg-[#F1E9DF] text-[#221F1D]'
                          : 'border-[#E6DBD0] bg-white text-[#6F6862] hover:border-[#221F1D]/40'
                      }`}
                    >
                      <span
                        className="h-5 w-5 rounded-full border border-black/15 flex items-center justify-center"
                        style={{ backgroundColor: getColourHex(col) }}
                      >
                        {active && (
                          <Check
                            className={`h-3 w-3 ${
                              col === 'White' || col === 'Cream' || col === 'Beige'
                                ? 'text-[#221F1D]'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </span>
                      {col}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Chips + Size Guide */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <div className="text-sm font-semibold text-[#221F1D]">
                  Size:{' '}
                  <span className="font-normal text-[#6F6862]">{selectedSize}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A94F32] hover:underline cursor-pointer"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  Size guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {uniqueSizes.map((sz) => {
                  const variant = product.variants.find(
                    (v) => v.colour === selectedColour && v.size === sz
                  );
                  const szAvailable = variant ? getAvailableStock(variant.id) > 0 : false;
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`min-w-[54px] min-h-[44px] px-4 rounded-full border text-sm font-semibold cursor-pointer transition-all ${
                        active
                          ? 'bg-[#221F1D] border-[#221F1D] text-white'
                          : szAvailable
                          ? 'bg-white border-[#E6DBD0] text-[#221F1D] hover:border-[#221F1D]'
                          : 'bg-[#FAF8F5] border-[#EAE3DA] text-[#A49C95] line-through'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Availability label (never exact counts) */}
            <div className="flex flex-wrap items-center gap-3">
              {selectedVariant ? (
                <Badge tone={availability.tone} label={availability.label} />
              ) : (
                <Badge tone="neutral" label="Combination unavailable" />
              )}
              {inCartQty > 0 && (
                <span className="text-xs font-medium text-[#5F7A61]">
                  {inCartQty} already in your bag
                </span>
              )}
            </div>

            {/* Add to Bag */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={!canAdd}
                onClick={handleAddToCart}
              >
                <ShoppingBag className="h-5 w-5" />
                {availability.status === 'out_of_stock'
                  ? 'Out of stock'
                  : inCartQty >= available && available > 0
                  ? 'Maximum added in bag'
                  : 'Add to cart'}
              </Button>
              {inCartQty > 0 && (
                <Button variant="secondary" size="lg" onClick={() => navigate('/cart')}>
                  View bag
                </Button>
              )}
            </div>

            {/* Pickup & Delivery reassurance */}
            <div className="rounded-2xl bg-white border border-[#EAE3DA] p-4 space-y-2.5 text-sm text-[#6F6862]">
              <div className="flex items-center gap-2.5">
                <Store className="h-4.5 w-4.5 text-[#A94F32] shrink-0" />
                <span>
                  <strong className="text-[#221F1D]">Store pickup:</strong> Reserve now, try
                  and pay at our counter.
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="h-4.5 w-4.5 text-[#5F7A61] shrink-0" />
                <span>
                  <strong className="text-[#221F1D]">Home delivery:</strong> Cash on delivery
                  available. Free over ₹1,999.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Styles */}
      {relatedProducts.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold text-[#221F1D] tracking-tight mb-5">
            You might also like
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {relatedProducts.map((p) => (
              <StoreProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      <Modal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        title="Size guide"
        description="Approximate garment measurements in inches. Visit the shop for free trials."
        size="md"
      >
        <div className="space-y-4 text-sm">
          <div className="overflow-x-auto border border-[#EAE3DA] rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#EAE3DA] text-xs font-semibold uppercase text-[#6F6862]">
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Chest (in)</th>
                  <th className="py-2.5 px-3">Waist (in)</th>
                  <th className="py-2.5 px-3">Hip (in)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9E0] tabular-nums">
                {[
                  ['XS', '34–35', '28–29', '36–37'],
                  ['S', '36–37', '30–31', '38–39'],
                  ['M', '38–40', '32–33', '40–41'],
                  ['L', '41–42', '34–35', '42–43'],
                  ['XL', '43–44', '36–38', '44–45'],
                  ['XXL', '45–47', '39–41', '46–48'],
                ].map(([sz, chest, waist, hip]) => (
                  <tr key={sz}>
                    <td className="py-2 px-3 font-semibold text-[#221F1D]">{sz}</td>
                    <td className="py-2 px-3 text-[#6F6862]">{chest}</td>
                    <td className="py-2 px-3 text-[#6F6862]">{waist}</td>
                    <td className="py-2 px-3 text-[#6F6862]">{hip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[#6F6862]">
            Sarees & dupattas come in standard Free Size (sarees include unstitched blouse
            fabric). Kids sizes are mapped directly to age groups (2–3Y, 4–5Y, 6–7Y, 8–9Y).
          </p>
        </div>
      </Modal>
    </div>
  );
};
