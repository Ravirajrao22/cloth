import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Package,
  IndianRupee,
  AlertTriangle,
  ArrowRight,
  PackagePlus,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { CATEGORIES, type Category } from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProductImage } from '../components/ui/ProductImage';
import { Skeleton, useBriefSkeleton } from '../components/ui/Skeleton';
import {
  formatDateTime,
  formatINR,
  formatNumber,
  formatShortDate,
  getMovementTypeLabel,
  getMovementTypeTone,
  getStatusLabel,
  getStatusTone,
  getVariantStatus,
  isSameDay,
} from '../utils/format';

export const DashboardPage: React.FC = () => {
  const { db, productsWithVariants, activeUser, newOrdersCount } = useStore();
  const navigate = useNavigate();
  const loading = useBriefSkeleton(220);

  const stats = useMemo(() => {
    const productById = new Map(db.products.map((p) => [p.id, p]));
    let totalItems = 0;
    let stockValueCost = 0;
    const categoryTotals = new Map<Category, { products: number; units: number }>();
    for (const c of CATEGORIES) {
      categoryTotals.set(c, { products: 0, units: 0 });
    }
    for (const p of db.products) {
      const entry = categoryTotals.get(p.category);
      if (entry) entry.products += 1;
    }

    const alertVariants: Array<{
      variantId: string;
      productId: string;
      productName: string;
      category: Category;
      variantLabel: string;
      sku: string;
      quantity: number;
      lowStockLimit: number;
      status: 'low_stock' | 'out_of_stock';
    }> = [];

    for (const v of db.variants) {
      const p = productById.get(v.productId);
      if (!p) continue;
      totalItems += v.quantity;
      stockValueCost += v.quantity * p.purchasePrice;
      const catEntry = categoryTotals.get(p.category);
      if (catEntry) catEntry.units += v.quantity;

      const st = getVariantStatus(v);
      if (st === 'out_of_stock' || st === 'low_stock') {
        alertVariants.push({
          variantId: v.id,
          productId: p.id,
          productName: p.name,
          category: p.category,
          variantLabel: `${v.size} / ${v.colour}`,
          sku: v.sku,
          quantity: v.quantity,
          lowStockLimit: v.lowStockLimit,
          status: st,
        });
      }
    }

    alertVariants.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'out_of_stock' ? -1 : 1;
      return a.quantity - b.quantity;
    });

    const todaySalesMovements = db.movements.filter(
      (m) => m.type === 'sale' && isSameDay(m.date)
    );
    const todaySalesAmount = todaySalesMovements.reduce(
      (sum, m) => sum + m.quantity * m.unitPrice - (m.discountAmount ?? 0),
      0
    );
    const todayPiecesSold = todaySalesMovements.reduce((sum, m) => sum + m.quantity, 0);
    const todayBills = new Set(todaySalesMovements.map((m) => m.referenceNo || m.id)).size;

    // Last 14 days sales series
    const daySeriesMap = new Map<string, { label: string; revenue: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      daySeriesMap.set(key, { label: formatShortDate(d.toISOString()), revenue: 0 });
    }
    for (const m of db.movements) {
      if (m.type !== 'sale') continue;
      const d = new Date(m.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const bucket = daySeriesMap.get(key);
      if (bucket) {
        bucket.revenue += m.quantity * m.unitPrice - (m.discountAmount ?? 0);
      }
    }

    const salesChart = Array.from(daySeriesMap.values());
    const last14Total = salesChart.reduce((s, d) => s + d.revenue, 0);
    const outOfStockCount = alertVariants.filter((a) => a.status === 'out_of_stock').length;
    const lowStockCount = alertVariants.filter((a) => a.status === 'low_stock').length;

    return {
      totalItems,
      stockValueCost,
      todaySalesAmount,
      todayPiecesSold,
      todayBills,
      outOfStockCount,
      lowStockCount,
      alertVariants,
      salesChart,
      last14Total,
      categoryTotals,
    };
  }, [db.products, db.variants, db.movements]);

  const recentActivity = useMemo(() => db.movements.slice(0, 6), [db.movements]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    []
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-end justify-between">
          <div className="space-y-2">
            <Skeleton className="h-9 w-64 rounded-full" />
            <Skeleton className="h-4 w-48 rounded-full" />
          </div>
          <Skeleton className="h-11 w-32 rounded-full" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} className="h-32 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} className="aspect-[3/4] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-enter space-y-7">
      <PageHeader
        title={`${greeting}, ${activeUser.name.split(' ')[0]}`}
        subtitle={`${todayFormatted} · ${productsWithVariants.length} styles in your boutique`}
        actions={
          <Button variant="primary" size="lg" onClick={() => navigate('/admin/sale')}>
            <ShoppingBag className="h-4 w-4" />
            New sale
          </Button>
        }
      />

      {/* New Online Orders Banner */}
      {newOrdersCount > 0 && (
        <Link
          to="/admin/orders"
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#F7ECE7] border border-[#E8C8BC] px-5 py-4 hover:bg-[#F3E2DA] transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center h-9 min-w-[36px] px-2.5 rounded-full bg-[#A94F32] text-white text-sm font-bold tabular-nums">
              {newOrdersCount}
            </span>
            <div>
              <div className="text-[15px] font-semibold text-[#221F1D]">
                {newOrdersCount} new online {newOrdersCount === 1 ? 'order' : 'orders'} waiting
              </div>
              <div className="text-xs text-[#6F6862]">
                Stock is reserved — review, accept and pack for pickup or delivery.
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A94F32] whitespace-nowrap">
            Review orders <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      {/* Large Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        <Card className="card-lift">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[#6F6862]">Today's sales</div>
              <div className="mt-2 text-[28px] font-bold text-[#221F1D] tracking-tight tabular-nums leading-none">
                {formatINR(stats.todaySalesAmount)}
              </div>
              <div className="mt-2.5 text-xs text-[#6F6862] tabular-nums">
                {stats.todayBills} {stats.todayBills === 1 ? 'bill' : 'bills'} ·{' '}
                {formatNumber(stats.todayPiecesSold)} pieces sold
              </div>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-[#F7ECE7] flex items-center justify-center text-[#A94F32] shrink-0">
              <ShoppingBag className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="card-lift">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[#6F6862]">Total in stock</div>
              <div className="mt-2 text-[28px] font-bold text-[#221F1D] tracking-tight tabular-nums leading-none">
                {formatNumber(stats.totalItems)}
                <span className="text-base font-medium text-[#6F6862] ml-1.5">pcs</span>
              </div>
              <div className="mt-2.5 text-xs text-[#6F6862] tabular-nums">
                Across {db.variants.length} size & colour options
              </div>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-[#EEF3EE] flex items-center justify-center text-[#5F7A61] shrink-0">
              <Package className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="card-lift">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[#6F6862]">Stock value at cost</div>
              <div className="mt-2 text-[28px] font-bold text-[#221F1D] tracking-tight tabular-nums leading-none">
                {formatINR(stats.stockValueCost)}
              </div>
              <div className="mt-2.5 text-xs text-[#6F6862]">
                Calculated from purchase price
              </div>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-[#F1E9DF] flex items-center justify-center text-[#6F5C4A] shrink-0">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Link to="/admin/products?status=attention" className="block group">
          <Card className="h-full card-lift group-hover:border-[#D9CCC0]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#6F6862]">Needs restocking</div>
                <div className="mt-2 text-[28px] font-bold text-[#221F1D] tracking-tight tabular-nums leading-none">
                  {stats.outOfStockCount + stats.lowStockCount}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Badge tone="red" label={`${stats.outOfStockCount} out`} />
                  <Badge tone="amber" label={`${stats.lowStockCount} low`} />
                </div>
              </div>
              <div className="h-11 w-11 rounded-2xl bg-[#FEF6E6] flex items-center justify-center text-[#9E5E06] shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </div>
          </Card>
        </Link>
      </div>

      {/* Clean Sales Chart */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#221F1D] tracking-tight">
              Sales over the last 14 days
            </h2>
            <p className="text-sm text-[#6F6862]">
              Total revenue:{' '}
              <span className="font-semibold text-[#221F1D] tabular-nums">
                {formatINR(stats.last14Total)}
              </span>
            </p>
          </div>
          <Link
            to="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F1E9DF] hover:bg-[#E7DCCE] px-3.5 py-1.5 text-xs font-semibold text-[#221F1D] transition-colors w-fit"
          >
            View full reports <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={stats.salesChart}
              margin={{ top: 8, right: 10, left: 0, bottom: 2 }}
            >
              <CartesianGrid strokeDasharray="4 4" stroke="#EFE8DF" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#6F6862' }}
                axisLine={{ stroke: '#EAE3DA' }}
                tickLine={false}
                minTickGap={16}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#6F6862' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <Tooltip
                formatter={(value: number) => [formatINR(value), 'Sales']}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #EAE3DA',
                  borderRadius: '14px',
                  boxShadow: '0 8px 24px rgba(34,31,29,0.08)',
                  fontSize: '13px',
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#A94F32"
                strokeWidth={2.5}
                fill="#F7ECE7"
                fillOpacity={0.7}
                activeDot={{ r: 5, fill: '#A94F32', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Shop by Category Tiles with Photos */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#221F1D] tracking-tight">
              Browse by category
            </h2>
            <p className="text-sm text-[#6F6862]">
              Tap any collection to filter your stock
            </p>
          </div>
          <Link
            to="/admin/products"
            className="text-sm font-semibold text-[#A94F32] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            All products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {CATEGORIES.map((cat) => {
            const info = stats.categoryTotals.get(cat) ?? { products: 0, units: 0 };
            return (
              <Link
                key={cat}
                to={`/admin/products?category=${encodeURIComponent(cat)}`}
                className="group bg-white border border-[#EAE3DA] rounded-2xl overflow-hidden shadow-soft card-lift block"
              >
                <ProductImage
                  category={cat}
                  alt={cat}
                  className="aspect-[4/3] w-full"
                  imgClassName="group-hover:scale-[1.04]"
                  showCategoryFallback
                />
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-[#221F1D] truncate">
                      {cat}
                    </div>
                    <div className="text-xs text-[#6F6862] tabular-nums">
                      {info.products} {info.products === 1 ? 'style' : 'styles'} ·{' '}
                      {formatNumber(info.units)} pcs
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#A94F32] opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all shrink-0" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Needs Restocking (with thumbnails) + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <Card padding="none" className="xl:col-span-7 overflow-hidden">
          <div className="px-6 py-4.5 border-b border-[#EAE3DA] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#221F1D] tracking-tight">
                Needs restocking
              </h2>
              <p className="text-sm text-[#6F6862]">
                Items that are running low or sold out
              </p>
            </div>
            <Link
              to="/admin/products?status=attention"
              className="text-sm font-semibold text-[#A94F32] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.alertVariants.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center">
              <div className="h-12 w-12 rounded-2xl bg-[#EEF3EE] text-[#5F7A61] flex items-center justify-center mb-3">
                <Sparkles className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-[#221F1D]">
                Everything looks well stocked right now.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F0E9E0]">
              {stats.alertVariants.slice(0, 6).map((item) => (
                <div
                  key={item.variantId}
                  className="px-6 py-3.5 flex items-center gap-3.5 hover:bg-[#FAF8F5] transition-colors"
                >
                  <Link to={`/admin/products/${item.productId}`} className="shrink-0">
                    <ProductImage
                      category={item.category}
                      alt={item.productName}
                      className="h-14 w-12 rounded-xl border border-[#EAE3DA]"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/admin/products/${item.productId}`}
                      className="font-semibold text-[15px] text-[#221F1D] hover:text-[#A94F32] truncate block transition-colors"
                    >
                      {item.productName}
                    </Link>
                    <div className="text-xs text-[#6F6862] tabular-nums mt-0.5">
                      {item.variantLabel} · {item.quantity} left (limit {item.lowStockLimit})
                    </div>
                    <div className="mt-1.5 sm:hidden">
                      <Badge
                        tone={getStatusTone(item.status)}
                        label={getStatusLabel(item.status)}
                      />
                    </div>
                  </div>
                  <div className="hidden sm:block shrink-0">
                    <Badge
                      tone={getStatusTone(item.status)}
                      label={getStatusLabel(item.status)}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/admin/stock-in?variantId=${item.variantId}`)}
                    className="shrink-0"
                  >
                    <PackagePlus className="h-3.5 w-3.5 text-[#A94F32]" />
                    <span className="hidden sm:inline">Add stock</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="none" className="xl:col-span-5 overflow-hidden">
          <div className="px-6 py-4.5 border-b border-[#EAE3DA] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#221F1D] tracking-tight">
                Recent activity
              </h2>
              <p className="text-sm text-[#6F6862]">Latest counter updates</p>
            </div>
          </div>

          <div className="divide-y divide-[#F0E9E0]">
            {recentActivity.map((m) => (
              <div
                key={m.id}
                className="px-6 py-3.5 flex items-start justify-between gap-3 hover:bg-[#FAF8F5] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={getMovementTypeTone(m.type)}
                      label={getMovementTypeLabel(m.type)}
                    />
                    <span className="text-sm font-semibold text-[#221F1D] truncate">
                      {m.productName}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#6F6862] tabular-nums">
                    {m.variantLabel} · {m.user} · {formatDateTime(m.date)}
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div
                    className={`text-sm font-semibold ${
                      m.quantityChange >= 0 ? 'text-[#1F7A4D]' : 'text-[#C01048]'
                    }`}
                  >
                    {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange} pcs
                  </div>
                  {m.type === 'sale' && (
                    <div className="text-xs text-[#6F6862]">
                      {formatINR(m.quantity * m.unitPrice - (m.discountAmount ?? 0))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
