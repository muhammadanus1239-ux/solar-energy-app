import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Tag,
  Eye,
  EyeOff,
  ArrowUpDown,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Product } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { EmptyState, ErrorRetry, ListRowSkeleton, TableRowSkeleton } from '../../components/ui/FeedbackStates';
import { formatPKR, getReadableErrorMessage } from '../../lib/format';
import { ProductImage } from '../../components/ui/ProductImage';
import {
  adminQuickUpdatePrice,
  adminUpdateProductFlags,
} from '../../lib/firestore';
import { FadeIn, modalBackdropVariants, modalPanelVariants } from '../../lib/motion';

interface AdminProductsScreenProps {
  products: Product[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  adminUid: string;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onRefreshCatalog: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type ProductFilter = 'all' | 'active' | 'hidden' | 'out';
type SortField = 'name' | 'price' | 'stock' | 'status';

export const AdminProductsScreen: React.FC<AdminProductsScreenProps> = ({
  products,
  loading = false,
  error = null,
  onRetry,
  adminUid,
  onAddProduct,
  onEditProduct,
  onRefreshCatalog,
  onNotify,
}) => {
  const reduced = useReducedMotion();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ProductFilter>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [quickEditTarget, setQuickEditTarget] = useState<Product | null>(null);
  const [quickPrice, setQuickPrice] = useState('');
  const [savingQuick, setSavingQuick] = useState(false);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (filter === 'active' && !p.isActive) return false;
      if (filter === 'hidden' && p.isActive) return false;
      if (filter === 'out' && p.inStock && p.stock > 0) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.categoryId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'price') return (a.price - b.price) * mult;
      if (sortField === 'stock') return (a.stock - b.stock) * mult;
      if (sortField === 'status') {
        const sa = a.isActive ? (a.inStock && a.stock > 0 ? 2 : 1) : 0;
        const sb = b.isActive ? (b.inStock && b.stock > 0 ? 2 : 1) : 0;
        return (sa - sb) * mult;
      }
      return a.name.localeCompare(b.name) * mult;
    });
  }, [products, search, filter, sortField, sortDir]);

  const handleToggleActive = async (e: React.MouseEvent, prod: Product) => {
    e.stopPropagation();
    try {
      await adminUpdateProductFlags(prod.id, { isActive: !prod.isActive });
      await onRefreshCatalog();
      onNotify(
        'info',
        `${prod.name} is now ${!prod.isActive ? 'Visible' : 'Hidden'}.`
      );
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Could not update product visibility.'));
    }
  };

  const openQuickPrice = (e: React.MouseEvent, prod: Product) => {
    e.stopPropagation();
    setQuickEditTarget(prod);
    setQuickPrice(String(prod.price));
  };

  const handleQuickPriceSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickEditTarget) return;
    const parsed = Math.round(Number(quickPrice));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onNotify('error', 'Enter a valid PKR integer price.');
      return;
    }
    setSavingQuick(true);
    try {
      await adminQuickUpdatePrice({
        product: quickEditTarget,
        newPrice: parsed,
        adminUid,
      });
      await onRefreshCatalog();
      setQuickEditTarget(null);
      onNotify('success', 'Price updated and logged to priceHistory.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to update price.'));
    } finally {
      setSavingQuick(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5] relative">
      <AdminHeader
        title="Products Catalog"
        subtitle={`${products.length} items`}
        rightSlot={
          <button
            type="button"
            onClick={onAddProduct}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FFC93C] md:hover:bg-[#FFD666] text-[#0B3D2E] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        }
      />

      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] p-3 md:p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 shrink-0">
        <div className="relative md:flex-1 md:max-w-sm">
          <Search className="w-4 h-4 text-[#6B7C74] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name or brand..."
            className="w-full h-11 md:h-10 pl-9 pr-3 rounded-xl bg-[#F4F8F5] border border-[#DCE7E0] text-xs md:text-sm focus:outline-none focus:border-[#10B981]"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'hidden', label: 'Hidden' },
            { id: 'out', label: 'Out of Stock' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as ProductFilter)}
              className={`min-h-[38px] md:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#0B3D2E] text-white'
                  : 'bg-[#F4F8F5] text-[#6B7C74] md:hover:text-[#12221B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 md:px-0 md:py-4 space-y-2.5">
        {loading ? (
          <>
            <div className="md:hidden space-y-2.5">
              <ListRowSkeleton />
              <ListRowSkeleton />
              <ListRowSkeleton />
            </div>
            <div className="hidden md:block">
              <TableRowSkeleton rows={6} />
            </div>
          </>
        ) : error ? (
          <ErrorRetry message={error} onRetry={onRetry} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Tag className="w-7 h-7" />}
            title="No matching products"
            description="Add a new solar product or clear your filter."
            actionLabel="Add Product"
            onAction={onAddProduct}
          />
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {filtered.map((prod) => {
                const outOfStock = !prod.inStock || prod.stock <= 0;
                return (
                  <div
                    key={prod.id}
                    onClick={() => onEditProduct(prod)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onEditProduct(prod);
                    }}
                    className={`bg-white rounded-[16px] p-3 border transition-colors cursor-pointer flex items-center gap-3 ${
                      prod.isActive ? 'border-[#EAF2ED]' : 'border-[#FECACA] bg-[#FFFDFD]'
                    }`}
                  >
                    <ProductImage
                      source={prod}
                      alt={prod.name}
                      width={150}
                      fit="cover"
                      className="w-14 h-14 rounded-xl border border-[#EAF2ED] shrink-0"
                      iconClassName="w-5 h-5"
                    />

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!prod.isActive && (
                          <span className="text-[9px] font-bold bg-[#E5E7EB] text-[#374151] px-1.5 py-0.5 rounded">
                            HIDDEN
                          </span>
                        )}
                        {outOfStock && (
                          <span className="text-[9px] font-bold bg-[#FEE2E2] text-[#DC2626] px-1.5 py-0.5 rounded">
                            OUT OF STOCK
                          </span>
                        )}
                      </div>
                      <h2 className="text-xs font-semibold text-[#12221B] line-clamp-1">
                        {prod.name}
                      </h2>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-[#0B3D2E] tabular-nums">
                          {formatPKR(prod.price)}
                        </span>
                        <span className="text-[11px] text-[#6B7C74] tabular-nums">
                          · Stock: {prod.stock}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => openQuickPrice(e, prod)}
                        aria-label="Quick edit price"
                        className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center cursor-pointer"
                        title="Quick Price Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleActive(e, prod)}
                        aria-label={prod.isActive ? 'Hide product' : 'Show product'}
                        className={`w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer ${
                          prod.isActive
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                        title={prod.isActive ? 'Visible (tap to hide)' : 'Hidden (tap to show)'}
                      >
                        {prod.isActive ? (
                          <Eye className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop Data Table (md+) */}
            <FadeIn y={4} className="hidden md:block bg-white rounded-[16px] border border-[#EAF2ED] overflow-x-auto shadow-2xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F8F5] border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#6B7C74]">
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-[#0B3D2E] cursor-pointer"
                      >
                        <span>Product</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('price')}
                        className="inline-flex items-center gap-1 hover:text-[#0B3D2E] cursor-pointer"
                      >
                        <span>Price</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('stock')}
                        className="inline-flex items-center gap-1 hover:text-[#0B3D2E] cursor-pointer"
                      >
                        <span>Stock</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#0B3D2E] cursor-pointer"
                      >
                        <span>Status</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAF2ED] text-xs">
                  {filtered.map((prod) => {
                    const outOfStock = !prod.inStock || prod.stock <= 0;
                    return (
                      <tr
                        key={prod.id}
                        onClick={() => onEditProduct(prod)}
                        className="md:hover:bg-[#F8FAF9] cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <ProductImage
                              source={prod}
                              alt={prod.name}
                              width={150}
                              fit="cover"
                              className="w-11 h-11 rounded-xl border border-[#EAF2ED] shrink-0"
                              iconClassName="w-4 h-4"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#12221B] line-clamp-1">
                                {prod.name}
                              </p>
                              <p className="text-[11px] text-[#6B7C74]">{prod.brand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#6B7C74] capitalize whitespace-nowrap">
                          {prod.categoryId}
                        </td>
                        <td className="py-3 px-3 font-bold text-[#0B3D2E] tabular-nums whitespace-nowrap">
                          {formatPKR(prod.price)}
                        </td>
                        <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              prod.stock <= 5 ? 'text-[#DC2626]' : 'text-[#12221B]'
                            }`}
                          >
                            {prod.stock}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                prod.isActive
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#E5E7EB] text-[#374151]'
                              }`}
                            >
                              {prod.isActive ? 'Active' : 'Hidden'}
                            </span>
                            {outOfStock && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEE2E2] text-[#DC2626]">
                                Out
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => openQuickPrice(e, prod)}
                              aria-label="Quick edit price"
                              title="Quick Price Edit"
                              className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center md:hover:bg-[#FDE68A] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleToggleActive(e, prod)}
                              aria-label={prod.isActive ? 'Hide product' : 'Show product'}
                              title={prod.isActive ? 'Hide product' : 'Show product'}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                                prod.isActive
                                  ? 'bg-[#DCFCE7] text-[#15803D] md:hover:bg-[#BBF7D0]'
                                  : 'bg-[#F3F4F6] text-[#6B7280] md:hover:bg-[#E5E7EB]'
                              }`}
                            >
                              {prod.isActive ? (
                                <Eye className="w-3.5 h-3.5" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(prod)}
                              className="h-8 px-2.5 rounded-lg bg-[#EAF2ED] text-[#0B3D2E] font-semibold md:hover:bg-[#DCE7E0] cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </FadeIn>
          </>
        )}
      </div>

      {/* Quick Price Edit Modal */}
      <AnimatePresence>
        {quickEditTarget && (
          <motion.div
            role="dialog"
            aria-modal="true"
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => {
              if (!savingQuick) setQuickEditTarget(null);
            }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.form
              variants={
                reduced
                  ? {
                      hidden: { opacity: 0 },
                      visible: { opacity: 1, transition: { duration: 0.16 } },
                      exit: { opacity: 0, transition: { duration: 0.12 } },
                    }
                  : modalPanelVariants
              }
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleQuickPriceSave}
              className="w-full max-w-[360px] bg-white rounded-[20px] p-5 space-y-4 shadow-xl"
            >
              <div>
                <h3 className="font-display text-sm font-bold text-[#12221B]">
                  Quick Price Edit
                </h3>
                <p className="text-xs text-[#6B7C74] line-clamp-1 mt-0.5">
                  {quickEditTarget.name}
                </p>
              </div>

              <Input
                label="New Price (PKR)"
                type="number"
                min={1}
                step={1}
                value={quickPrice}
                onChange={(e) => setQuickPrice(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuickEditTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="accent" size="sm" loading={savingQuick}>
                  Save Price
                </Button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
