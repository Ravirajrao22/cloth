import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ShoppingBag, ArrowRight, UserCheck } from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useStore } from '../../context/StoreContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Field';
import { EmptyState } from '../../components/ui/EmptyState';
import { ProductImage } from '../../components/ui/ProductImage';
import {
  formatDateTime,
  formatINR,
  getOrderStatusLabel,
  getOrderStatusTone,
  normalizePhone,
} from '../../utils/format';

export const MyOrdersPage: React.FC = () => {
  const { customer, signInCustomer, signOutCustomer } = useCustomer();
  const { db } = useStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  const customerOrders = useMemo(() => {
    if (!customer) return [];
    const target = normalizePhone(customer.phone);
    return db.orders
      .filter((o) => normalizePhone(o.customerPhone) === target)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [customer, db.orders]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (normalizePhone(phone).length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    signInCustomer(name || 'Valued Customer', phone);
  };

  if (!customer) {
    return (
      <div className="animate-enter max-w-md mx-auto">
        <Card className="space-y-5">
          <div className="text-center">
            <div className="h-12 w-12 rounded-2xl bg-[#F7ECE7] text-[#A94F32] flex items-center justify-center mx-auto mb-3">
              <UserCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#221F1D] tracking-tight">
              My orders
            </h1>
            <p className="text-sm text-[#6F6862] mt-1">
              Quick mock sign-in with your phone number to view your order history.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#FDEBF0] border border-[#F5BCCE] px-3 py-2 text-xs font-medium text-[#C01048]">
                {error}
              </div>
            )}
            <Input
              label="Your name"
              id="login-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ananya Mehta"
            />
            <Input
              label="Mobile number"
              id="login-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
              required
            />
            <Button variant="primary" size="lg" fullWidth type="submit">
              View my orders
            </Button>
          </form>

          <div className="pt-4 border-t border-[#F0E9E0] space-y-2">
            <div className="text-xs font-medium text-[#6F6862] text-center">
              Or try a demo customer account:
            </div>
            <div className="flex flex-col gap-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => signInCustomer('Ananya Mehta', '9820112233')}
              >
                Ananya Mehta · 9820112233 (3 orders)
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => signInCustomer('Rohan Kulkarni', '9811223344')}
              >
                Rohan Kulkarni · 9811223344 (1 order)
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-enter max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold text-[#221F1D] tracking-tight">
            My orders
          </h1>
          <p className="text-sm text-[#6F6862] tabular-nums">
            Signed in as <strong className="text-[#221F1D]">{customer.name}</strong> ·{' '}
            {customer.phone}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={signOutCustomer}>
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>

      {customerOrders.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            description="Orders placed using this phone number will appear here."
            actionLabel="Browse shop"
            onAction={() => (window.location.href = '/shop')}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {customerOrders.map((order) => (
            <Card key={order.id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#F0E9E0]">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-bold text-base text-[#221F1D] tabular-nums">
                      {order.orderNo}
                    </span>
                    <Badge
                      tone={getOrderStatusTone(order.status)}
                      label={getOrderStatusLabel(order.status, order.fulfilment)}
                    />
                  </div>
                  <div className="text-xs text-[#6F6862] mt-1 tabular-nums">
                    {formatDateTime(order.createdAt)} ·{' '}
                    {order.fulfilment === 'pickup' ? 'Store pickup' : 'Home delivery'}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-lg text-[#221F1D]">
                    {formatINR(order.total)}
                  </div>
                  <div className="text-xs text-[#6F6862]">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} pcs
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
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
                      <div className="font-semibold text-[#221F1D]">{item.productName}</div>
                      <div className="text-[#6F6862]">
                        {item.variantLabel} × {item.quantity}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <Link
                  to={`/track?orderNo=${encodeURIComponent(order.orderNo)}&phone=${encodeURIComponent(order.customerPhone)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A94F32] hover:underline"
                >
                  Track order status
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
