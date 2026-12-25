import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import {
  downloadCSV,
  formatDate,
  formatINR,
  formatNumber,
  formatShortDate,
} from '../utils/format';

type PeriodKey = '7d' | '30d' | '60d' | 'all';

const PERIOD_OPTIONS: Array<{ key: PeriodKey; label: string; days: number | null }> = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '30d', label: 'Last 30 days', days: 30 },
  { key: '60d', label: 'Last 60 days', days: 60 },
  { key: 'all', label: 'All time', days: null },
];

export const ReportsPage: React.FC = () => {
  const { db, productsWithVariants } = useStore();
  const toast = useToast();
  const [period, setPeriod] = useState<PeriodKey>('30d');

  const cutoffMs = useMemo(() => {
    const opt = PERIOD_OPTIONS.find((p) => p.key === period);
    if (!opt || opt.days === null) return 0;
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (opt.days - 1));
    return d.getTime();
  }, [period]);

  const {
    totalRevenue,
    totalUnitsSold,
    totalBills,
    totalDiscounts,
    dailyChartData,
    categoryChartData,
    bestSellers,
    slowMovers,
    periodSalesMovements,
  } = useMemo(() => {
    const sales = db.movements.filter(
      (m) => m.type === 'sale' && new Date(m.date).getTime() >= cutoffMs
    );

    let revenue = 0;
    let units = 0;
    let discounts = 0;
    const billSet = new Set<string>();
    const dayMap = new Map<string, { label: string; revenue: number; units: number }>();
    const catMap = new Map<string, { category: string; revenue: number; units: number }>();
    const prodSalesMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        category: string;
        units: number;
        revenue: number;
      }
    >();

    for (const m of sales) {
      const lineRev = m.quantity * m.unitPrice - (m.discountAmount ?? 0);
      revenue += lineRev;
      units += m.quantity;
      discounts += m.discountAmount ?? 0;
      billSet.add(m.referenceNo || m.id);

      const dObj = new Date(m.date);
      const dayKey = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(dObj.getDate()).padStart(2, '0')}`;
      const existingDay = dayMap.get(dayKey);
      if (existingDay) {
        existingDay.revenue += lineRev;
        existingDay.units += m.quantity;
      } else {
        dayMap.set(dayKey, {
          label: formatShortDate(m.date),
          revenue: lineRev,
          units: m.quantity,
        });
      }

      const existingCat = catMap.get(m.category);
      if (existingCat) {
        existingCat.revenue += lineRev;
        existingCat.units += m.quantity;
      } else {
        catMap.set(m.category, {
          category: m.category,
          revenue: lineRev,
          units: m.quantity,
        });
      }

      const existingProd = prodSalesMap.get(m.productId);
      if (existingProd) {
        existingProd.units += m.quantity;
        existingProd.revenue += lineRev;
      } else {
        prodSalesMap.set(m.productId, {
          productId: m.productId,
          productName: m.productName,
          category: m.category,
          units: m.quantity,
          revenue: lineRev,
        });
      }
    }

    const dailyData = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const categoryData = Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue);

    const best = Array.from(prodSalesMap.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 10);

    // Slow-moving stock: products with stock > 0 and lowest / no sales in last 30 days
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recent30Units = new Map<string, number>();
    const lastSoldDate = new Map<string, string>();
    for (const m of db.movements) {
      if (m.type !== 'sale') continue;
      const ms = new Date(m.date).getTime();
      if (ms >= thirtyDaysAgo) {
        recent30Units.set(m.productId, (recent30Units.get(m.productId) ?? 0) + m.quantity);
      }
      const prev = lastSoldDate.get(m.productId);
      if (!prev || ms > new Date(prev).getTime()) {
        lastSoldDate.set(m.productId, m.date);
      }
    }

    const slow = productsWithVariants
      .filter((p) => p.totalQuantity > 0)
      .map((p) => ({
        productId: p.id,
        productName: p.name,
        category: p.category,
        stockQty: p.totalQuantity,
        stockValueCost: p.totalQuantity * p.purchasePrice,
        soldLast30: recent30Units.get(p.id) ?? 0,
        lastSold: lastSoldDate.get(p.id) ?? null,
      }))
      .sort((a, b) => a.soldLast30 - b.soldLast30 || b.stockValueCost - a.stockValueCost)
      .slice(0, 10);

    return {
      totalRevenue: revenue,
      totalUnitsSold: units,
      totalBills: billSet.size,
      totalDiscounts: discounts,
      dailyChartData: dailyData,
      categoryChartData: categoryData,
      bestSellers: best,
      slowMovers: slow,
      periodSalesMovements: sales,
    };
  }, [db.movements, productsWithVariants, cutoffMs]);

  const handleExportSalesCSV = () => {
    downloadCSV(
      `vastrastock-sales-${period}.csv`,
      [
        'Date',
        'Receipt No',
        'Product',
        'Category',
        'Variant',
        'SKU',
        'Qty',
        'Unit Price (INR)',
        'Discount (INR)',
        'Net Amount (INR)',
        'Payment Method',
        'Staff',
      ],
      periodSalesMovements.map((m) => [
        formatDate(m.date),
        m.referenceNo ?? '',
        m.productName,
        m.category,
        m.variantLabel,
        m.sku,
        m.quantity,
        m.unitPrice,
        m.discountAmount ?? 0,
        m.quantity * m.unitPrice - (m.discountAmount ?? 0),
        m.paymentMethod ?? '',
        m.user,
      ])
    );
    toast.success('Exported sales report CSV.');
  };

  const handleExportStockCSV = () => {
    const rows: (string | number)[][] = [];
    for (const p of productsWithVariants) {
      for (const v of p.variants) {
        rows.push([
          p.name,
          p.category,
          p.brand,
          p.fabric,
          p.supplierName,
          v.size,
          v.colour,
          v.sku,
          v.quantity,
          v.lowStockLimit,
          p.purchasePrice,
          p.sellingPrice,
          v.quantity * p.purchasePrice,
        ]);
      }
    }
    downloadCSV(
      'vastrastock-current-stock.csv',
      [
        'Product',
        'Category',
        'Brand',
        'Fabric',
        'Supplier',
        'Size',
        'Colour',
        'SKU',
        'Quantity',
        'Low Stock Limit',
        'Cost Price (INR)',
        'Selling Price (INR)',
        'Stock Value at Cost (INR)',
      ],
      rows
    );
    toast.success('Exported current stock CSV.');
  };

  const avgBill = totalBills > 0 ? Math.round(totalRevenue / totalBills) : 0;

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Sales performance, best sellers and slow-moving stock"
        actions={
          <>
            <Button variant="secondary" onClick={handleExportStockCSV}>
              <Download className="h-4 w-4" />
              Export stock CSV
            </Button>
            <Button variant="primary" onClick={handleExportSalesCSV}>
              <Download className="h-4 w-4" />
              Export sales CSV
            </Button>
          </>
        }
      />

      {/* Period Selector */}
      <div className="mb-5 flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setPeriod(opt.key)}
            className={`min-h-[38px] px-4 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
              period === opt.key
                ? 'bg-[#2F4B66] border-[#2F4B66] text-white'
                : 'bg-white border-[#E3E5E8] text-[#5F6B76] hover:bg-[#F3F4F6] hover:text-[#1F2933]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <Card padding="sm">
          <div className="text-xs font-medium uppercase tracking-wide text-[#5F6B76]">
            Net sales
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#1F2933] tabular-nums">
            {formatINR(totalRevenue)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium uppercase tracking-wide text-[#5F6B76]">
            Pieces sold
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#1F2933] tabular-nums">
            {formatNumber(totalUnitsSold)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium uppercase tracking-wide text-[#5F6B76]">
            Bills / Average bill
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#1F2933] tabular-nums">
            {formatNumber(totalBills)}
            <span className="text-sm font-normal text-[#5F6B76] ml-1.5">
              ({formatINR(avgBill)})
            </span>
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs font-medium uppercase tracking-wide text-[#5F6B76]">
            Discounts given
          </div>
          <div className="mt-1 text-2xl font-semibold text-[#1F2933] tabular-nums">
            {formatINR(totalDiscounts)}
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 mb-5">
        <Card className="xl:col-span-7">
          <h2 className="text-base font-semibold text-[#1F2933]">Sales over time</h2>
          <p className="text-sm text-[#5F6B76] mb-4">Daily net revenue (₹)</p>
          <div className="h-64 w-full">
            {dailyChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#5F6B76]">
                No sales recorded in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData} margin={{ top: 4, right: 8, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E8" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#5F6B76' }}
                    axisLine={{ stroke: '#E3E5E8' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#5F6B76' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatINR(value), 'Sales']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E3E5E8',
                      borderRadius: '6px',
                      fontSize: '13px',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#2F4B66" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <h2 className="text-base font-semibold text-[#1F2933]">Sales by category</h2>
          <p className="text-sm text-[#5F6B76] mb-4">Revenue share across clothing categories</p>
          <div className="h-64 w-full">
            {categoryChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#5F6B76]">
                No sales recorded in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E8" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#5F6B76' }}
                    axisLine={{ stroke: '#E3E5E8' }}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={96}
                    tick={{ fontSize: 12, fill: '#1F2933' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatINR(value), 'Sales']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E3E5E8',
                      borderRadius: '6px',
                      fontSize: '13px',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#2E7D5B" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Tables: Best Sellers & Slow-Moving Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card padding="none">
          <div className="px-5 py-4 border-b border-[#E3E5E8]">
            <h2 className="text-base font-semibold text-[#1F2933]">Best sellers</h2>
            <p className="text-sm text-[#5F6B76]">
              Top products sold in the selected period
            </p>
          </div>
          {bestSellers.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5F6B76]">
              No sales in this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAFAF8] border-b border-[#E3E5E8] text-xs font-semibold uppercase tracking-wide text-[#5F6B76]">
                    <th className="py-2.5 pl-5 pr-2">Product</th>
                    <th className="py-2.5 px-2 hidden sm:table-cell">Category</th>
                    <th className="py-2.5 px-2 text-right">Sold</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Sales (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E5E8]">
                  {bestSellers.map((row) => (
                    <tr key={row.productId} className="hover:bg-[#FAFAF8]">
                      <td className="py-2.5 pl-5 pr-2">
                        <Link
                          to={`/admin/products/${row.productId}`}
                          className="font-medium text-[#1F2933] hover:text-[#2F4B66] hover:underline"
                        >
                          {row.productName}
                        </Link>
                      </td>
                      <td className="py-2.5 px-2 hidden sm:table-cell text-[#5F6B76]">
                        {row.category}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-[#1F2933] tabular-nums">
                        {row.units}
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right font-medium text-[#1F2933] tabular-nums">
                        {formatINR(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card padding="none">
          <div className="px-5 py-4 border-b border-[#E3E5E8]">
            <h2 className="text-base font-semibold text-[#1F2933]">Slow-moving stock</h2>
            <p className="text-sm text-[#5F6B76]">
              Products with fewest sales in the last 30 days
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAFAF8] border-b border-[#E3E5E8] text-xs font-semibold uppercase tracking-wide text-[#5F6B76]">
                  <th className="py-2.5 pl-5 pr-2">Product</th>
                  <th className="py-2.5 px-2 text-right">Sold (30d)</th>
                  <th className="py-2.5 px-2 text-right">On hand</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">Cost value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E5E8]">
                {slowMovers.map((row) => (
                  <tr key={row.productId} className="hover:bg-[#FAFAF8]">
                    <td className="py-2.5 pl-5 pr-2">
                      <Link
                        to={`/products/${row.productId}`}
                        className="font-medium text-[#1F2933] hover:text-[#2F4B66] hover:underline block"
                      >
                        {row.productName}
                      </Link>
                      <div className="text-xs text-[#5F6B76]">
                        Last sold: {row.lastSold ? formatDate(row.lastSold) : 'Never'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      <span
                        className={
                          row.soldLast30 === 0
                            ? 'font-semibold text-[#9A6700]'
                            : 'text-[#5F6B76]'
                        }
                      >
                        {row.soldLast30}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right text-[#1F2933] tabular-nums">
                      {row.stockQty}
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right font-medium text-[#1F2933] tabular-nums">
                      {formatINR(row.stockValueCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
