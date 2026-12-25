import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  Truck,
  PackageCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import type { Supplier } from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Input, Textarea } from '../components/ui/Field';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDate, formatINR, formatNumber } from '../utils/format';

interface SupplierFormState {
  id?: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  gstNumber: string;
  notes: string;
}

const emptyForm: SupplierFormState = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  city: '',
  address: '',
  gstNumber: '',
  notes: '',
};

export const SuppliersPage: React.FC = () => {
  const { db, createSupplier, updateSupplier, deleteSupplier } = useStore();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(db.suppliers[0]?.id ?? null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<SupplierFormState>(emptyForm);
  const [formError, setFormError] = useState('');
  const [supplierToDelete, setSupplierToDelete] = useState<Supplier | null>(null);

  const supplierStats = useMemo(() => {
    const map = new Map<
      string,
      {
        productCount: number;
        totalSpent: number;
        totalUnits: number;
        deliveries: Array<{
          ref: string;
          date: string;
          units: number;
          value: number;
          note: string;
          user: string;
        }>;
      }
    >();

    for (const s of db.suppliers) {
      map.set(s.id, { productCount: 0, totalSpent: 0, totalUnits: 0, deliveries: [] });
    }
    for (const p of db.products) {
      const entry = map.get(p.supplierId);
      if (entry) entry.productCount += 1;
    }

    // Group purchase movements by supplier + reference
    const deliveryGroups = new Map<
      string,
      {
        supplierId: string;
        ref: string;
        date: string;
        units: number;
        value: number;
        note: string;
        user: string;
      }
    >();
    for (const m of db.movements) {
      if (m.type !== 'purchase' || !m.supplierId) continue;
      const ref = m.referenceNo || m.id;
      const key = `${m.supplierId}__${ref}`;
      const amt = m.quantity * m.unitPrice;
      const existing = deliveryGroups.get(key);
      if (existing) {
        existing.units += m.quantity;
        existing.value += amt;
      } else {
        deliveryGroups.set(key, {
          supplierId: m.supplierId,
          ref,
          date: m.date,
          units: m.quantity,
          value: amt,
          note: m.note,
          user: m.user,
        });
      }
    }

    for (const d of deliveryGroups.values()) {
      const entry = map.get(d.supplierId);
      if (!entry) continue;
      entry.totalSpent += d.value;
      entry.totalUnits += d.units;
      entry.deliveries.push({
        ref: d.ref,
        date: d.date,
        units: d.units,
        value: d.value,
        note: d.note,
        user: d.user,
      });
    }

    for (const entry of map.values()) {
      entry.deliveries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    return map;
  }, [db.suppliers, db.products, db.movements]);

  const filteredSuppliers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return db.suppliers;
    return db.suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [db.suppliers, query]);

  const selectedSupplier = useMemo(
    () =>
      filteredSuppliers.find((s) => s.id === selectedId) ??
      db.suppliers.find((s) => s.id === selectedId) ??
      filteredSuppliers[0] ??
      null,
    [filteredSuppliers, db.suppliers, selectedId]
  );

  const selectedStats = selectedSupplier ? supplierStats.get(selectedSupplier.id) : null;

  const openAddModal = () => {
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (s: Supplier) => {
    setForm({
      id: s.id,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      city: s.city,
      address: s.address,
      gstNumber: s.gstNumber,
      notes: s.notes,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      if (form.id) {
        const orig = db.suppliers.find((s) => s.id === form.id);
        if (!orig) return;
        updateSupplier({ ...orig, ...form });
        toast.success(`Updated "${form.name.trim()}".`);
      } else {
        const created = createSupplier({
          name: form.name,
          contactPerson: form.contactPerson,
          phone: form.phone,
          email: form.email,
          city: form.city,
          address: form.address,
          gstNumber: form.gstNumber,
          notes: form.notes,
        });
        setSelectedId(created.id);
        toast.success(`Added supplier "${created.name}".`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save supplier.');
    }
  };

  const handleDeleteSupplier = () => {
    if (!supplierToDelete) return;
    try {
      deleteSupplier(supplierToDelete.id);
      toast.success(`Deleted "${supplierToDelete.name}".`);
      if (selectedId === supplierToDelete.id) {
        setSelectedId(db.suppliers.find((s) => s.id !== supplierToDelete.id)?.id ?? null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete supplier.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Suppliers"
        subtitle={`${db.suppliers.length} wholesale suppliers with contact details and purchase history`}
        actions={
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add supplier
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Supplier List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <label htmlFor="supplier-search" className="sr-only">
              Search suppliers
            </label>
            <Search className="h-4 w-4 text-[#8A94A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="supplier-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, contact person or city..."
              className="w-full min-h-[42px] rounded-md border border-[#E3E5E8] bg-white pl-9 pr-3 text-[15px] focus:border-[#2F4B66]"
            />
          </div>

          <Card padding="none">
            {filteredSuppliers.length === 0 ? (
              <EmptyState
                icon={Truck}
                title="No suppliers found"
                description="Try a different search or add a new supplier."
              />
            ) : (
              <div className="divide-y divide-[#E3E5E8]">
                {filteredSuppliers.map((s) => {
                  const st = supplierStats.get(s.id);
                  const active = selectedSupplier?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EEF2F6] border-l-3 border-l-[#2F4B66]'
                          : 'hover:bg-[#FAFAF8]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[15px] text-[#1F2933] truncate">
                            {s.name}
                          </div>
                          <div className="text-xs text-[#5F6B76] mt-0.5">
                            {s.contactPerson} · {s.city}
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-sm font-semibold text-[#1F2933]">
                            {formatINR(st?.totalSpent ?? 0)}
                          </div>
                          <div className="text-xs text-[#5F6B76]">
                            {st?.productCount ?? 0} products
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Supplier Details + Purchase History */}
        <div className="lg:col-span-7 space-y-5">
          {!selectedSupplier ? (
            <Card>
              <EmptyState
                icon={Truck}
                title="Select a supplier"
                description="Choose a supplier on the left to view contact details and past deliveries."
              />
            </Card>
          ) : (
            <>
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[#1F2933]">
                      {selectedSupplier.name}
                    </h2>
                    <p className="text-sm text-[#5F6B76]">
                      Contact: {selectedSupplier.contactPerson || '—'}
                      {selectedSupplier.gstNumber ? ` · GST: ${selectedSupplier.gstNumber}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openEditModal(selectedSupplier)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="text-[#B42318] hover:bg-[#FDF0EF] hover:border-[#F0C6C3]"
                      onClick={() => setSupplierToDelete(selectedSupplier)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4">
                  <div className="flex items-center gap-2 text-[#1F2933]">
                    <Phone className="h-4 w-4 text-[#5F6B76] shrink-0" />
                    <span className="tabular-nums">{selectedSupplier.phone || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#1F2933] min-w-0">
                    <Mail className="h-4 w-4 text-[#5F6B76] shrink-0" />
                    <span className="truncate">{selectedSupplier.email || '—'}</span>
                  </div>
                  <div className="flex items-start gap-2 text-[#1F2933] sm:col-span-2">
                    <MapPin className="h-4 w-4 text-[#5F6B76] shrink-0 mt-0.5" />
                    <span>
                      {selectedSupplier.address
                        ? selectedSupplier.address
                        : selectedSupplier.city || '—'}
                    </span>
                  </div>
                </div>

                {selectedSupplier.notes && (
                  <div className="rounded-md bg-[#F7F7F5] border border-[#E3E5E8] px-3.5 py-2.5 text-sm text-[#5F6B76] mb-4">
                    {selectedSupplier.notes}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#E3E5E8] tabular-nums">
                  <div>
                    <div className="text-xs font-medium uppercase text-[#5F6B76]">
                      Products linked
                    </div>
                    <div className="text-lg font-semibold text-[#1F2933]">
                      {selectedStats?.productCount ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium uppercase text-[#5F6B76]">
                      Pieces bought
                    </div>
                    <div className="text-lg font-semibold text-[#1F2933]">
                      {formatNumber(selectedStats?.totalUnits ?? 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium uppercase text-[#5F6B76]">
                      Total purchases
                    </div>
                    <div className="text-lg font-semibold text-[#1F2933]">
                      {formatINR(selectedStats?.totalSpent ?? 0)}
                    </div>
                  </div>
                </div>
              </Card>

              <Card padding="none">
                <div className="px-5 py-4 border-b border-[#E3E5E8] flex items-center gap-2">
                  <PackageCheck className="h-4 w-4 text-[#2F4B66]" />
                  <h3 className="text-base font-semibold text-[#1F2933]">
                    Purchase history
                  </h3>
                </div>

                {!selectedStats || selectedStats.deliveries.length === 0 ? (
                  <EmptyState
                    icon={PackageCheck}
                    title="No deliveries recorded"
                    description="Deliveries recorded on the Stock in screen for this supplier will show here."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#FAFAF8] border-b border-[#E3E5E8] text-xs font-semibold uppercase tracking-wide text-[#5F6B76]">
                          <th className="py-2.5 pl-5 pr-2">Bill / Ref</th>
                          <th className="py-2.5 px-2">Date</th>
                          <th className="py-2.5 px-2 hidden sm:table-cell">Note</th>
                          <th className="py-2.5 px-2 text-right">Pieces</th>
                          <th className="py-2.5 pl-2 pr-5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E5E8]">
                        {selectedStats.deliveries.map((d) => (
                          <tr key={d.ref} className="hover:bg-[#FAFAF8]">
                            <td className="py-3 pl-5 pr-2 font-medium text-[#2F4B66] tabular-nums whitespace-nowrap">
                              {d.ref}
                            </td>
                            <td className="py-3 px-2 text-[#5F6B76] tabular-nums whitespace-nowrap">
                              {formatDate(d.date)}
                            </td>
                            <td className="py-3 px-2 hidden sm:table-cell text-[#5F6B76] max-w-[200px] truncate">
                              {d.note}
                            </td>
                            <td className="py-3 px-2 text-right font-medium text-[#1F2933] tabular-nums">
                              {formatNumber(d.units)}
                            </td>
                            <td className="py-3 pl-2 pr-5 text-right font-semibold text-[#1F2933] tabular-nums whitespace-nowrap">
                              {formatINR(d.value)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Supplier Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit supplier' : 'Add supplier'}
        size="lg"
      >
        <form onSubmit={handleSaveSupplier} className="space-y-4">
          {formError && (
            <div className="rounded-md bg-[#FDF0EF] border border-[#F0C6C3] px-3 py-2 text-sm text-[#B42318]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Supplier name"
              id="sup-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <Input
              label="Contact person"
              id="sup-person"
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            />
            <Input
              label="Phone number"
              id="sup-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 ..."
            />
            <Input
              label="Email"
              id="sup-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="City / State"
              id="sup-city"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g., Surat, Gujarat"
            />
            <Input
              label="GST number"
              id="sup-gst"
              value={form.gstNumber}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
            />
            <Input
              label="Address"
              id="sup-addr"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              wrapperClassName="sm:col-span-2"
            />
            <Textarea
              label="Notes"
              id="sup-notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Delivery time, minimum order, payment terms..."
              wrapperClassName="sm:col-span-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E5E8]">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {form.id ? 'Save changes' : 'Add supplier'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(supplierToDelete)}
        onClose={() => setSupplierToDelete(null)}
        onConfirm={handleDeleteSupplier}
        title="Delete supplier?"
        confirmLabel="Delete supplier"
        message={
          supplierToDelete ? (
            <p>
              Remove <strong>{supplierToDelete.name}</strong> from your supplier list?
              Suppliers linked to active products cannot be deleted.
            </p>
          ) : null
        }
      />
    </div>
  );
};
