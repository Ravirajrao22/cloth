import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, PackageSearch, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { CustomerOrder } from '../../types/inventory';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  formatDateTime,
  formatINR,
  getOrderStatusLabel,
  getOrderStatusTone,
} from '../../utils/format';

export const OrderConfirmPage: React.FC = () => {
  const { orderNo } = useParams<{ orderNo: string }>();
  const location = useLocation();
  const { db } = useStore();

  const stateOrder = (location.state as { order?: CustomerOrder } | null)?.order;
  const order =
    stateOrder ??
    db.orders.find((o) => o.orderNo.toUpperCase() === (orderNo ?? '').toUpperCase());

  if (!order) {
    return (
      <div className="max-w-lg mx-auto">
        <Card className="text-center py-10 space-y-3">
          <h1 className="text-xl font-bold text-[#221F1D]">Order not found</h1>
          <p className="text-sm text-[#6F6862]">
            Use your order number and phone number on the Track order page to check status.
          </p>
          <div className="pt-2">
            <Link to="/track">
              <Button variant="primary">Track order</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-enter max-w-2xl mx-auto space-y-6">
      <Card className="text-center py-8 px-6">
        <div className="h-14 w-14 rounded-full bg-[#EAF6EE] text-[#1F7A4D] flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#221F1D] tracking-tight">
          Thank you, {order.customerName.split(' ')[0]}!
        </h1>
        <p className="mt-2 text-[15px] text-[#6F6862] max-w-md mx-auto">
          Your order is received and your items are reserved at our shop. We will confirm
          shortly.
        </p>

        <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-3 rounded-full bg-[#F1E9DF] px-5 py-2">
          <span className="text-sm font-bold text-[#221F1D] tabular-nums">
            {order.orderNo}
          </span>
          <Badge
            tone={getOrderStatusTone(order.status)}
            label={getOrderStatusLabel(order.status, order.fulfilment)}
          />
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-4 border-b border-[#F0E9E0]">
          <div>
            <div className="text-xs font-semibold uppercase text-[#6F6862]">Placed on</div>
            <div className="mt-0.5 font-medium text-[#221F1D] tabular-nums">
              {formatDateTime(order.createdAt)}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-[#6F6862]">Fulfilment</div>
            <div className="mt-0.5 font-medium text-[#221F1D]">
              {order.fulfilment === 'pickup'
                ? 'Store pickup · Pay on pickup'
                : 'Home delivery · Cash on delivery'}
            </div>
          </div>
          {order.deliveryAddress && (
            <div className="sm:col-span-2">
              <div className="text-xs font-semibold uppercase text-[#6F6862]">
                Delivery address
              </div>
              <div className="mt-0.5 text-[#221F1D]">{order.deliveryAddress}</div>
            </div>
          )}
        </div>

        <div className="space-y-2.5 text-sm">
          {order.items.map((item) => (
            <div key={item.variantId} className="flex justify-between gap-2">
              <div>
                <div className="font-medium text-[#221F1D]">{item.productName}</div>
                <div className="text-xs text-[#6F6862]">
                  {item.variantLabel} × {item.quantity}
                </div>
              </div>
              <span className="font-semibold text-[#221F1D] tabular-nums">
                {formatINR(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#EAE3DA] flex justify-between items-baseline">
          <span className="font-semibold text-[#221F1D]">Total payable</span>
          <span className="text-2xl font-bold text-[#221F1D] tabular-nums">
            {formatINR(order.total)}
          </span>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to={`/track?orderNo=${encodeURIComponent(order.orderNo)}&phone=${encodeURIComponent(order.customerPhone)}`}>
          <Button variant="secondary" size="lg">
            <PackageSearch className="h-4 w-4" />
            Track order
          </Button>
        </Link>
        <Link to="/shop">
          <Button variant="primary" size="lg">
            Continue shopping
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
};
