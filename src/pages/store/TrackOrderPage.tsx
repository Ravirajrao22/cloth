import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch, Check, XCircle } from 'lucide-react';
import { inventoryApi } from '../../data/api';
import type { CustomerOrder, OrderStatus } from '../../types/inventory';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Field';
import { ProductImage } from '../../components/ui/ProductImage';
import {
  formatDateTime,
  formatINR,
  getOrderStatusLabel,
  getOrderStatusTone,
} from '../../utils/format';

const STEPS: OrderStatus[] = ['new', 'accepted', 'packed', 'ready', 'completed'];

export const TrackOrderPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [orderNo, setOrderNo] = useState(searchParams.get('orderNo') ?? '');
  const [phone, setPhone] = useState(searchParams.get('phone') ?? '');
  const [result, setResult] = useState<CustomerOrder | null>(null);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  const runLookup = (no: string, ph: string) => {
    setError('');
    setSearched(true);
    if (!no.trim() || ph.replace(/\D/g, '').length < 10) {
      setError('Enter both your order number (e.g. ORD-2001) and 10-digit phone number.');
      setResult(null);
      return;
    }
    const found = inventoryApi.findOrderForTracking(no, ph);
    setResult(found);
  };

  useEffect(() => {
    const paramNo = searchParams.get('orderNo');
    const paramPhone = searchParams.get('phone');
    if (paramNo && paramPhone) {
      setOrderNo(paramNo);
      setPhone(paramPhone);
      runLookup(paramNo, paramPhone);
    }
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(orderNo, phone);
  };

  const currentStepIdx = result ? STEPS.indexOf(result.status) : -1;

  return (
    <div className="animate-enter max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-[28px] sm:text-[34px] font-bold text-[#221F1D] tracking-tight">
          Track your order
        </h1>
        <p className="text-[15px] text-[#6F6862] mt-1">
          Enter your order number and mobile number to see live status updates.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <Input
            label="Order number"
            id="track-order-no"
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            placeholder="ORD-2001"
            wrapperClassName="sm:col-span-5"
            required
          />
          <Input
            label="Phone number"
            id="track-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9820112233"
            wrapperClassName="sm:col-span-4"
            required
          />
          <div className="sm:col-span-3">
            <Button variant="primary" fullWidth type="submit">
              <PackageSearch className="h-4 w-4" />
              Track
            </Button>
          </div>
        </form>

        <div className="mt-3 pt-3 border-t border-[#F0E9E0] flex flex-wrap items-center gap-2 text-xs text-[#6F6862]">
          <span>Try sample order:</span>
          <button
            type="button"
            onClick={() => {
              setOrderNo('ORD-2001');
              setPhone('9820112233');
              runLookup('ORD-2001', '9820112233');
            }}
            className="rounded-full bg-[#F1E9DF] hover:bg-[#E6DBD0] px-2.5 py-1 font-semibold text-[#221F1D] cursor-pointer"
          >
            ORD-2001 · 9820112233
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderNo('ORD-2004');
              setPhone('9820112233');
              runLookup('ORD-2004', '9820112233');
            }}
            className="rounded-full bg-[#F1E9DF] hover:bg-[#E6DBD0] px-2.5 py-1 font-semibold text-[#221F1D] cursor-pointer"
          >
            ORD-2004 · 9820112233
          </button>
        </div>
      </Card>

      {error && (
        <div className="rounded-2xl bg-[#FDEBF0] border border-[#F5BCCE] px-4 py-3 text-sm font-medium text-[#C01048]">
          {error}
        </div>
      )}

      {searched && !error && !result && (
        <Card className="text-center py-10">
          <p className="font-semibold text-[#221F1D]">No matching order found</p>
          <p className="text-sm text-[#6F6862] mt-1">
            Double-check your order number and the phone number used at checkout.
          </p>
        </Card>
      )}

      {result && (
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F0E9E0]">
            <div>
              <div className="text-xl font-bold text-[#221F1D] tabular-nums">
                {result.orderNo}
              </div>
              <div className="text-xs text-[#6F6862] tabular-nums mt-0.5">
                Placed {formatDateTime(result.createdAt)} ·{' '}
                {result.fulfilment === 'pickup' ? 'Store pickup' : 'Home delivery'}
              </div>
            </div>
            <Badge
              tone={getOrderStatusTone(result.status)}
              label={getOrderStatusLabel(result.status, result.fulfilment)}
            />
          </div>

          {result.status === 'cancelled' ? (
            <div className="rounded-2xl bg-[#FDEBF0] border border-[#F5BCCE] p-4 flex items-center gap-3 text-sm text-[#C01048]">
              <XCircle className="h-5 w-5 shrink-0" />
              <span>This order was cancelled and reserved items have been released.</span>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {STEPS.map((step, idx) => {
                const done = idx <= currentStepIdx;
                const active = idx === currentStepIdx;
                return (
                  <div key={step} className="flex flex-col items-center text-center gap-1.5">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center border text-xs font-bold transition-colors ${
                        done
                          ? 'bg-[#5F7A61] border-[#5F7A61] text-white'
                          : 'bg-white border-[#EAE3DA] text-[#988F87]'
                      } ${active ? 'ring-4 ring-[#EEF3EE]' : ''}`}
                    >
                      {done ? <Check className="h-4 w-4" /> : idx + 1}
                    </div>
                    <span
                      className={`text-[11px] leading-tight font-medium ${
                        done ? 'text-[#221F1D]' : 'text-[#988F87]'
                      }`}
                    >
                      {getOrderStatusLabel(step, result.fulfilment)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Items */}
          <div className="divide-y divide-[#F0E9E0] border-t border-[#F0E9E0]">
            {result.items.map((item) => (
              <div key={item.variantId} className="py-3 flex items-center gap-3.5">
                <ProductImage
                  category={item.category}
                  alt={item.productName}
                  className="h-14 w-12 rounded-xl border border-[#EAE3DA] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-[#221F1D] truncate">
                    {item.productName}
                  </div>
                  <div className="text-xs text-[#6F6862]">
                    {item.variantLabel} × {item.quantity}
                  </div>
                </div>
                <span className="font-semibold text-sm text-[#221F1D] tabular-nums">
                  {formatINR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-baseline pt-3 border-t border-[#EAE3DA]">
            <span className="text-sm font-medium text-[#6F6862]">
              Total ({result.paymentMethod === 'pay_on_pickup' ? 'Pay on pickup' : 'Cash on delivery'})
            </span>
            <span className="text-xl font-bold text-[#221F1D] tabular-nums">
              {formatINR(result.total)}
            </span>
          </div>
        </Card>
      )}
    </div>
  );
};
