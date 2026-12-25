import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Phone,
  MapPin,
  Store,
  Truck,
  CheckCircle2,
  XCircle,
  Eye,
  Clock,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import type { CustomerOrder, OrderStatus } from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductImage } from '../components/ui/ProductImage';
import {
  formatDateTime,
  formatINR,
  getOrderStatusLabel,
  getOrderStatusTone,
} from '../utils/format';

type FilterTab = 'all' | OrderStatus;

const STATUS_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'packed', label: 'Packed' },
  { key: 'ready', label: 'Ready / Out' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export const OrdersPage: React.FC = () => {
  const { db, updateOrderStatus } = useStore();
  const toast = useToast();

  const [tab, setTab] = useState<FilterTab>('all');
  const [detailOrder, setDetailOrder] = useState<CustomerOrder | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<CustomerOrder | null>(null);
  const [confirmComplete, setConfirmComplete] = useState<CustomerOrder | null>(null);

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      all: db.orders.length,
      new: 0,
      accepted: 0,
      packed: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const o of db.orders) {
      map[o.status] += 1;
    }
    return map;
  }, [db.orders]);

  const filteredOrders = useMemo(() => {
    return db.orders
      .filter((o) => tab === 'all' || o.status === tab)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.orders, tab]);

  const advanceOrder = (order: CustomerOrder, next: OrderStatus) => {
    try {
      const updated = updateOrderStatus(order.id, next);
      toast.success(
        `${updated.orderNo} moved to ${getOrderStatusLabel(updated.status, updated.fulfilment)}.`
      );
      if (detailOrder?.id === order.id) setDetailOrder(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update order status.');
    }
  };

  const renderPrimaryAction = (order: CustomerOrder) => {
    switch (order.status) {
      case 'new':
        return (
          <Button
            size="sm"
            variant="primary"
            onClick={() => advanceOrder(order, 'accepted')}
          >
            Accept order
          </Button>
        );
      case 'accepted':
        return (
          <Button
            size="sm"
            variant="primary"
            onClick={() => advanceOrder(order, 'packed')}
          >
            Mark packed
          </Button>
        );
      case 'packed':
        return (
          <Button
            size="sm"
            variant="sage"
            onClick={() => advanceOrder(order, 'ready')}
          >
            {order.fulfilment === 'pickup' ? 'Ready for pickup' : 'Out for delivery'}
          </Button>
        );
      case 'ready':
        return (
          <Button
            size="sm"
            variant="sage"
            onClick={() => setConfirmComplete(order)}
          >
            <CheckCircle2 className="h-4 w-4" />
            Complete order
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="animate-enter space-y-5">
      <PageHeader
        title="Online orders"
        subtitle="Manage customer reservations, packing and delivery. Completing an order records a sale and reduces stock."
      />

      {/* Status Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {STATUS_TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full border text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#221F1D] border-[#221F1D] text-white'
                  : 'bg-white border-[#EAE3DA] text-[#6F6862] hover:bg-[#F1E9DF]/60 hover:text-[#221F1D]'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : t.key === 'new' && counts.new > 0
                    ? 'bg-[#A94F32] text-white'
                    : 'bg-[#F1E9DF] text-[#5C534C]'
                }`}
              >
                {counts[t.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No orders in this status"
            description="New customer orders from the online storefront will appear here automatically."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isActive = order.status !== 'completed' && order.status !== 'cancelled';
            return (
              <Card key={order.id} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-[#F0E9E0]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-lg font-bold text-[#221F1D] tabular-nums">
                        {order.orderNo}
                      </span>
                      <Badge
                        tone={getOrderStatusTone(order.status)}
                        label={getOrderStatusLabel(order.status, order.fulfilment)}
                      />
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] border border-[#EAE3DA] px-2.5 py-0.5 text-xs font-medium text-[#6F6862]">
                        {order.fulfilment === 'pickup' ? (
                          <Store className="h-3 w-3 text-[#A94F32]" />
                        ) : (
                          <Truck className="h-3 w-3 text-[#5F7A61]" />
                        )}
                        {order.fulfilment === 'pickup' ? 'Store pickup' : 'Home delivery'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#6F6862]">
                      <span className="font-semibold text-[#221F1D]">
                        {order.customerName}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="h-3.5 w-3.5" />
                        {order.customerPhone}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-xs">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateTime(order.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 tabular-nums">
                    <div className="text-xl font-bold text-[#221F1D]">
                      {formatINR(order.total)}
                    </div>
                    <div className="text-xs font-medium text-[#6F6862]">
                      {order.status === 'completed'
                        ? 'Sale recorded'
                        : order.status === 'cancelled'
                        ? 'Reservation released'
                        : 'Stock reserved'}
                    </div>
                  </div>
                </div>

                {/* Items strip */}
                <div className="flex flex-wrap gap-2.5">
                  {order.items.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex items-center gap-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE3DA] p-2 pr-3.5"
                    >
                      <ProductImage
                        category={item.category}
                        alt={item.productName}
                        className="h-11 w-9 rounded-lg shrink-0"
                      />
                      <div className="text-xs">
                        <div className="font-semibold text-[#221F1D]">
                          {item.productName}
                        </div>
                        <div className="text-[#6F6862] tabular-nums">
                          {item.variantLabel} · Qty {item.quantity} · {item.sku}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {order.deliveryAddress && (
                  <div className="flex items-start gap-2 text-xs text-[#6F6862]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#5F7A61]" />
                    <span>{order.deliveryAddress}</span>
                  </div>
                )}

                {order.note && (
                  <div className="rounded-xl bg-[#F1E9DF]/65 px-3 py-2 text-xs text-[#5C534C]">
                    Customer note: {order.note}
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#F0E9E0]">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDetailOrder(order)}
                  >
                    <Eye className="h-4 w-4" />
                    Details & history
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    {isActive && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="text-[#C01048] hover:bg-[#FDEBF0] hover:border-[#F5BCCE]"
                        onClick={() => setConfirmCancel(order)}
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel
                      </Button>
                    )}
                    {renderPrimaryAction(order)}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      <Modal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={detailOrder ? `Order ${detailOrder.orderNo}` : ''}
        description={
          detailOrder
            ? `${detailOrder.customerName} · ${detailOrder.customerPhone}`
            : ''
        }
        size="lg"
      >
        {detailOrder && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={getOrderStatusTone(detailOrder.status)}
                label={getOrderStatusLabel(detailOrder.status, detailOrder.fulfilment)}
              />
              <span className="text-xs text-[#6F6862]">
                {detailOrder.paymentMethod === 'pay_on_pickup'
                  ? 'Pay on pickup'
                  : 'Cash on delivery'}
              </span>
            </div>

            {detailOrder.deliveryAddress && (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#EAE3DA] p-3">
                <div className="text-xs font-semibold uppercase text-[#6F6862] mb-1">
                  Delivery address
                </div>
                <div className="text-[#221F1D]">{detailOrder.deliveryAddress}</div>
              </div>
            )}

            <div>
              <div className="text-xs font-semibold uppercase text-[#6F6862] mb-2">
                Items ({detailOrder.items.reduce((s, i) => s + i.quantity, 0)} pcs)
              </div>
              <div className="divide-y divide-[#F0E9E0] border border-[#EAE3DA] rounded-xl overflow-hidden">
                {detailOrder.items.map((item) => (
                  <div
                    key={item.variantId}
                    className="p-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-[#221F1D]">
                        {item.productName}
                      </div>
                      <div className="text-xs text-[#6F6862] tabular-nums">
                        {item.variantLabel} · {item.sku} · {item.quantity} ×{' '}
                        {formatINR(item.unitPrice)}
                      </div>
                    </div>
                    <span className="font-semibold text-[#221F1D] tabular-nums">
                      {formatINR(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between font-bold text-base pt-2">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(detailOrder.total)}</span>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-[#6F6862] mb-2">
                Status timeline
              </div>
              <div className="space-y-2 border-l-2 border-[#EAE3DA] pl-4">
                {detailOrder.statusHistory.map((h, i) => (
                  <div key={`${h.status}_${i}`} className="text-xs">
                    <div className="font-semibold text-[#221F1D]">
                      {getOrderStatusLabel(h.status, detailOrder.fulfilment)}
                      <span className="font-normal text-[#6F6862]"> · {h.by}</span>
                    </div>
                    <div className="text-[#6F6862] tabular-nums">
                      {formatDateTime(h.at)}
                      {h.note ? ` — ${h.note}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Complete Order */}
      <ConfirmDialog
        open={Boolean(confirmComplete)}
        onClose={() => setConfirmComplete(null)}
        onConfirm={() => {
          if (confirmComplete) advanceOrder(confirmComplete, 'completed');
        }}
        title="Complete order?"
        tone="primary"
        confirmLabel="Complete & deduct stock"
        message={
          confirmComplete ? (
            <p>
              Mark <strong>{confirmComplete.orderNo}</strong> as completed? This will
              record a sale of{' '}
              <strong className="tabular-nums">{formatINR(confirmComplete.total)}</strong>{' '}
              and permanently reduce shop stock for these items.
            </p>
          ) : null
        }
      />

      {/* Confirm Cancel Order */}
      <ConfirmDialog
        open={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        onConfirm={() => {
          if (confirmCancel) advanceOrder(confirmCancel, 'cancelled');
        }}
        title="Cancel order?"
        tone="danger"
        confirmLabel="Yes, cancel order"
        message={
          confirmCancel ? (
            <p>
              Cancel <strong>{confirmCancel.orderNo}</strong> for{' '}
              <strong>{confirmCancel.customerName}</strong>? Reserved stock will be
              released immediately for other shoppers and counter sales.
            </p>
          ) : null
        }
      />
    </div>
  );
};
