import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  Store,
  Truck,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useCustomer } from '../../context/CustomerContext';
import { useToast } from '../../context/ToastContext';
import type { FulfilmentType } from '../../types/inventory';
import { FLAT_DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from '../../data/api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Textarea } from '../../components/ui/Field';
import { ProductImage } from '../../components/ui/ProductImage';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatINR, getCustomerAvailability } from '../../utils/format';

export const CartCheckoutPage: React.FC = () => {
  const { db, getAvailableStock, placeCustomerOrder } = useStore();
  const {
    cartItems,
    setCartQty,
    removeFromCart,
    clearCart,
    customer,
    signInCustomer,
  } = useCustomer();
  const toast = useToast();
  const navigate = useNavigate();

  const [fulfilment, setFulfilment] = useState<FulfilmentType>('pickup');
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const detailedItems = useMemo(() => {
    const productMap = new Map(db.products.map((p) => [p.id, p]));
    const variantMap = new Map(db.variants.map((v) => [v.id, v]));

    return cartItems
      .map((item) => {
        const variant = variantMap.get(item.variantId);
        const product = variant ? productMap.get(variant.productId) : undefined;
        if (!variant || !product) return null;
        const available = getAvailableStock(variant.id);
        return {
          variantId: variant.id,
          productId: product.id,
          productName: product.name,
          category: product.category,
          variantLabel: `${variant.size} / ${variant.colour}`,
          unitPrice: product.sellingPrice,
          quantity: item.quantity,
          available,
          lowStockLimit: variant.lowStockLimit,
          lineTotal: item.quantity * product.sellingPrice,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [cartItems, db.products, db.variants, getAvailableStock]);

  const subtotal = detailedItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const deliveryFee =
    fulfilment === 'delivery' && subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD
      ? FLAT_DELIVERY_FEE
      : 0;
  const total = subtotal + deliveryFee;
  const hasStockIssue = detailedItems.some(
    (i) => i.available <= 0 || i.quantity > i.available
  );

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const paymentMethod =
        fulfilment === 'pickup' ? 'pay_on_pickup' : 'cash_on_delivery';
      const order = placeCustomerOrder({
        items: detailedItems.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
        fulfilment,
        paymentMethod,
        customerName: name,
        customerPhone: phone,
        deliveryAddress: address,
        note,
      });
      if (!customer) {
        signInCustomer(name, phone);
      }
      clearCart();
      toast.success(`Order ${order.orderNo} placed! Your items are reserved.`);
      navigate(`/order/${order.orderNo}`, { state: { order } });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not place your order. Please try again.';
      setError(msg);
      toast.error(msg);
    }
  };

  if (detailedItems.length === 0) {
    return (
      <div className="animate-enter max-w-2xl mx-auto">
        <Card>
          <EmptyState
            icon={ShoppingBag}
            title="Your shopping bag is empty"
            description="Explore our shirts, kurtas, sarees and more to reserve your favourites for pickup or delivery."
            actionLabel="Start shopping"
            onAction={() => navigate('/shop')}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-enter">
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6F6862] hover:text-[#221F1D] mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Continue shopping
      </Link>

      <h1 className="text-[28px] sm:text-[32px] font-bold text-[#221F1D] tracking-tight mb-6">
        Shopping bag & checkout
      </h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Items & Customer Form */}
        <div className="lg:col-span-7 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FDEBF0] border border-[#F5BCCE] px-4 py-3 text-sm font-medium text-[#C01048]"
            >
              {error}
            </div>
          )}

          {/* Bag Items */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EAE3DA] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#221F1D]">
                Your items ({detailedItems.reduce((s, i) => s + i.quantity, 0)})
              </h2>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-semibold text-[#C01048] hover:underline cursor-pointer"
              >
                Clear bag
              </button>
            </div>

            <div className="divide-y divide-[#F0E9E0]">
              {detailedItems.map((item) => {
                const avail = getCustomerAvailability(item.available, item.lowStockLimit);
                const overAvailable = item.quantity > item.available;
                return (
                  <div key={item.variantId} className="p-4 sm:p-5 flex gap-4">
                    <Link to={`/product/${item.productId}`} className="shrink-0">
                      <ProductImage
                        category={item.category}
                        alt={item.productName}
                        className="h-24 w-20 rounded-xl border border-[#EAE3DA]"
                      />
                    </Link>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.productId}`}
                            className="font-semibold text-[15px] text-[#221F1D] hover:text-[#A94F32] block truncate"
                          >
                            {item.productName}
                          </Link>
                          <div className="text-xs text-[#6F6862] mt-0.5">
                            {item.variantLabel} · {formatINR(item.unitPrice)} each
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          className="p-1.5 rounded-full text-[#8C837B] hover:text-[#C01048] hover:bg-[#FDEBF0] cursor-pointer"
                          aria-label={`Remove ${item.productName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge tone={avail.tone} label={avail.label} />
                        {overAvailable && item.available > 0 && (
                          <span className="text-xs font-medium text-[#C01048]">
                            Quantity reduced needed — please lower qty
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-full border border-[#E6DBD0] bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setCartQty(item.variantId, item.quantity - 1)}
                            className="h-9 w-9 flex items-center justify-center hover:bg-[#F1E9DF] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-9 text-center text-sm font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (item.quantity >= item.available) {
                                toast.error('No more pieces of this style are currently available.');
                                return;
                              }
                              setCartQty(item.variantId, item.quantity + 1);
                            }}
                            disabled={item.quantity >= item.available}
                            className="h-9 w-9 flex items-center justify-center hover:bg-[#F1E9DF] disabled:text-[#C8C0B8] cursor-pointer disabled:cursor-not-allowed"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-[16px] font-bold text-[#221F1D] tabular-nums">
                          {formatINR(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Fulfilment & Contact Details */}
          <Card className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#221F1D] mb-3">
                How would you like to receive your order?
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFulfilment('pickup')}
                  className={`rounded-2xl border p-4 text-left flex items-start gap-3 cursor-pointer transition-all ${
                    fulfilment === 'pickup'
                      ? 'border-[#A94F32] bg-[#F7ECE7]'
                      : 'border-[#E6DBD0] bg-white hover:bg-[#FAF8F5]'
                  }`}
                >
                  <Store
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      fulfilment === 'pickup' ? 'text-[#A94F32]' : 'text-[#6F6862]'
                    }`}
                  />
                  <div>
                    <div className="font-semibold text-sm text-[#221F1D]">Store pickup</div>
                    <div className="text-xs text-[#6F6862] mt-0.5">
                      Free · Pay on pickup at our counter
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFulfilment('delivery')}
                  className={`rounded-2xl border p-4 text-left flex items-start gap-3 cursor-pointer transition-all ${
                    fulfilment === 'delivery'
                      ? 'border-[#A94F32] bg-[#F7ECE7]'
                      : 'border-[#E6DBD0] bg-white hover:bg-[#FAF8F5]'
                  }`}
                >
                  <Truck
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      fulfilment === 'delivery' ? 'text-[#A94F32]' : 'text-[#6F6862]'
                    }`}
                  />
                  <div>
                    <div className="font-semibold text-sm text-[#221F1D]">Home delivery</div>
                    <div className="text-xs text-[#6F6862] mt-0.5">
                      Cash on delivery · Free over ₹1,999
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F0E9E0]">
              <Input
                label="Full name"
                id="checkout-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ananya Mehta"
                required
              />
              <Input
                label="Phone number"
                id="checkout-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                required
              />
              {fulfilment === 'delivery' && (
                <Textarea
                  label="Delivery address"
                  id="checkout-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/flat no., street, area, landmark, pincode"
                  wrapperClassName="sm:col-span-2"
                  required
                />
              )}
              <Input
                label="Order note (optional)"
                id="checkout-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Preferred pickup time or gift wrap"
                wrapperClassName="sm:col-span-2"
              />
            </div>
          </Card>
        </div>

        {/* Right: Order Review */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <Card className="space-y-4">
            <h2 className="text-lg font-semibold text-[#221F1D]">Order review</h2>

            <div className="space-y-2 text-sm text-[#6F6862] pb-3 border-b border-[#F0E9E0]">
              {detailedItems.map((i) => (
                <div key={i.variantId} className="flex justify-between gap-2">
                  <span className="truncate">
                    {i.quantity} × {i.productName}{' '}
                    <span className="text-xs">({i.variantLabel})</span>
                  </span>
                  <span className="tabular-nums font-medium text-[#221F1D] shrink-0">
                    {formatINR(i.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#6F6862]">
                <span>Subtotal</span>
                <span className="tabular-nums text-[#221F1D]">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#6F6862]">
                <span>
                  {fulfilment === 'pickup' ? 'Store pickup' : 'Delivery fee'}
                </span>
                <span className="tabular-nums text-[#1F7A4D] font-medium">
                  {deliveryFee === 0 ? 'Free' : formatINR(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-[#6F6862]">
                <span>Payment</span>
                <span className="font-medium text-[#221F1D]">
                  {fulfilment === 'pickup' ? 'Pay on pickup' : 'Cash on delivery'}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-3 border-t border-[#EAE3DA]">
                <span className="text-base font-semibold text-[#221F1D]">Total</span>
                <span className="text-2xl font-bold text-[#221F1D] tabular-nums">
                  {formatINR(total)}
                </span>
              </div>
            </div>

            {fulfilment === 'delivery' && subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD && (
              <div className="rounded-xl bg-[#F1E9DF]/80 px-3.5 py-2 text-xs text-[#5C534C]">
                Add {formatINR(FREE_DELIVERY_THRESHOLD - subtotal)} more for free home delivery.
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              fullWidth
              type="submit"
              disabled={hasStockIssue}
            >
              <CheckCircle2 className="h-5 w-5" />
              Place order
            </Button>

            <p className="text-xs text-[#6F6862] text-center leading-relaxed">
              Your items will be reserved as soon as you place the order. Stock is
              rechecked automatically.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
};
