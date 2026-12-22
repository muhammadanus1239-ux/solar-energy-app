import React, { useEffect, useState } from 'react';
import { Upload, Plus, Trash2, History } from 'lucide-react';
import { Category, PriceHistoryEntry, Product } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  calculateDiscountPercent,
  formatDateTime,
  formatPKR,
  getReadableErrorMessage,
} from '../../lib/format';
import {
  BUILTIN_SOLAR_IMAGES,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from '../../lib/cloudinary';
import {
  adminFetchPriceHistory,
  adminHardDeleteProduct,
  adminSaveProduct,
  isSafeMediaUrl,
} from '../../lib/firestore';
import { ASSETS } from '../../lib/assets';

interface AdminProductFormScreenProps {
  existingProduct: Product | null;
  categories: Category[];
  adminUid: string;
  onBack: () => void;
  onSaved: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminProductFormScreen: React.FC<AdminProductFormScreenProps> = ({
  existingProduct,
  categories,
  adminUid,
  onBack,
  onSaved,
  onNotify,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState(existingProduct?.name || '');
  const [brand, setBrand] = useState(existingProduct?.brand || '');
  const [categoryId, setCategoryId] = useState(
    existingProduct?.categoryId || categories[0]?.id || 'panels'
  );
  const [description, setDescription] = useState(existingProduct?.description || '');

  const [price, setPrice] = useState(existingProduct ? String(existingProduct.price) : '');
  const [oldPrice, setOldPrice] = useState(
    existingProduct?.oldPrice ? String(existingProduct.oldPrice) : ''
  );
  const [stock, setStock] = useState(
    existingProduct ? String(existingProduct.stock) : '10'
  );
  const [inStock, setInStock] = useState(existingProduct?.inStock ?? true);
  const [isActive, setIsActive] = useState(existingProduct?.isActive ?? true);
  const [isFeatured, setIsFeatured] = useState(existingProduct?.isFeatured ?? false);

  const [warranty, setWarranty] = useState(
    existingProduct?.warranty || '10 years official warranty'
  );
  const [featuresText, setFeaturesText] = useState(
    (existingProduct?.features || []).join('\n')
  );
  const [specsList, setSpecsList] = useState<{ id: string; k: string; v: string }[]>(() => {
    const entries = Object.entries(existingProduct?.specs || {});
    return entries.length > 0
      ? entries.map(([k, v], i) => ({ id: `spec-${i}`, k, v }))
      : [{ id: 'spec-0', k: 'Power', v: '' }];
  });

  const [images, setImages] = useState<string[]>(
    existingProduct?.images?.length ? existingProduct.images : [ASSETS.solarPanel]
  );
  const [newImgUrl, setNewImgUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!existingProduct) return;
    adminFetchPriceHistory(existingProduct.id).then(setPriceHistory);
  }, [existingProduct]);

  const numericPrice = Math.round(Number(price) || 0);
  const numericOldPrice = Math.round(Number(oldPrice) || 0);
  const previewDiscount = calculateDiscountPercent(numericPrice, numericOldPrice);

  const handleCloudinaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      inputEl.value = '';
      onNotify('error', 'Please choose a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      inputEl.value = '';
      onNotify('error', 'Image file must be 10 MB or smaller.');
      return;
    }
    if (images.length >= 10) {
      inputEl.value = '';
      onNotify('error', 'Maximum 10 images allowed per product.');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageToCloudinary(file, 'askari/products');
      setImages((prev) => [...prev, url].slice(0, 10));
      onNotify('success', 'Image uploaded to Cloudinary.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Cloudinary upload failed.'));
    } finally {
      inputEl.value = '';
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || brand.trim().length < 1) {
      onNotify('error', 'Please enter product name (min 2 chars) and brand.');
      setStep(1);
      return;
    }
    if (numericPrice <= 0) {
      onNotify('error', 'Please enter a valid PKR price.');
      setStep(2);
      return;
    }

    const specsRecord: Record<string, string> = {};
    specsList.forEach(({ k, v }) => {
      if (k.trim() && v.trim()) specsRecord[k.trim()] = v.trim();
    });

    const features = featuresText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 20);

    setSaving(true);
    try {
      await adminSaveProduct({
        product: {
          name: name.trim().slice(0, 140),
          brand: brand.trim().slice(0, 60),
          categoryId,
          description: description.trim().slice(0, 2000),
          price: numericPrice,
          oldPrice: numericOldPrice > numericPrice ? numericOldPrice : 0,
          images: (images.length > 0 ? images : [ASSETS.solarPanel]).slice(0, 10),
          specs: specsRecord,
          features,
          warranty: warranty.trim().slice(0, 200),
          stock: Math.max(0, Math.round(Number(stock) || 0)),
          inStock,
          isActive,
          isFeatured,
        },
        existingProduct,
        adminUid,
      });
      await onSaved();
      onNotify(
        'success',
        existingProduct ? 'Product updated.' : 'New product published.'
      );
      onBack();
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Could not save product.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingProduct) return;
    setDeleting(true);
    try {
      await adminHardDeleteProduct(existingProduct.id);
      await onSaved();
      onNotify('info', 'Product permanently deleted.');
      onBack();
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Could not delete product.'));
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <AdminHeader
        title={existingProduct ? 'Edit Product' : 'Add Product'}
        subtitle={existingProduct ? existingProduct.name : 'New solar catalog item'}
        onBack={onBack}
      />

      {/* Step Indicator (Mobile & Tablet only; Desktop displays full 2-column form) */}
      <div className="lg:hidden bg-white border-b border-[#DCE7E0] px-3 py-2 grid grid-cols-4 gap-1.5 shrink-0 sticky top-0 z-20">
        {[
          { id: 1, label: '1. Basic' },
          { id: 2, label: '2. Price/Stock' },
          { id: 3, label: '3. Specs' },
          { id: 4, label: '4. Images' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id as 1 | 2 | 3 | 4)}
            className={`min-h-[40px] py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
              step === s.id
                ? 'bg-[#0B3D2E] text-white'
                : 'bg-[#F4F8F5] text-[#6B7C74]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="p-4 lg:p-0 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left Column on Desktop: Step 1 (Basic Info) + Step 3 (Specs & Warranty) */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <div
              className={`${
                step === 1 ? 'block' : 'hidden lg:block'
              } bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs`}
            >
              <h2 className="hidden lg:block font-display text-sm font-bold text-[#0B3D2E] pb-1 border-b border-[#EAF2ED]">
                Basic Information
              </h2>
              <Input
                label="Product Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Longi 550W Mono PERC Panel"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  label="Brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Longi / Inverex / Jinko"
                />
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-product-category"
                    className="block text-xs font-medium text-[#12221B]"
                  >
                    Category
                  </label>
                  <select
                    id="admin-product-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-12 rounded-[12px] bg-white border border-[#DCE7E0] px-3.5 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-product-description"
                  className="block text-xs font-medium text-[#12221B]"
                >
                  Description
                </label>
                <textarea
                  id="admin-product-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write product description..."
                  className="w-full rounded-xl border border-[#DCE7E0] p-3 text-xs md:text-sm focus:outline-none focus:border-[#10B981]"
                />
              </div>
              <div className="lg:hidden">
                <Button size="sm" fullWidth onClick={() => setStep(2)}>
                  Next: Price & Stock
                </Button>
              </div>
            </div>

            <div
              className={`${
                step === 3 ? 'block' : 'hidden lg:block'
              } bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs`}
            >
              <h2 className="hidden lg:block font-display text-sm font-bold text-[#0B3D2E] pb-1 border-b border-[#EAF2ED]">
                Specifications & Warranty
              </h2>
              <Input
                label="Warranty Details"
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                placeholder="12 years product, 25 years performance"
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#12221B]">
                    Specifications
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSpecsList((s) => [
                        ...s,
                        { id: `spec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, k: '', v: '' },
                      ])
                    }
                    className="min-h-[36px] px-2 text-xs font-bold text-[#10B981] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>
                {specsList.map((row) => (
                  <div key={row.id} className="grid grid-cols-5 gap-1.5 items-center">
                    <input
                      aria-label="Specification name"
                      placeholder="Key (e.g. Power)"
                      value={row.k}
                      onChange={(e) =>
                        setSpecsList((list) =>
                          list.map((r) => (r.id === row.id ? { ...r, k: e.target.value } : r))
                        )
                      }
                      className="col-span-2 h-10 px-2.5 rounded-lg border border-[#DCE7E0] text-xs"
                    />
                    <input
                      aria-label="Specification value"
                      placeholder="Value (e.g. 550W)"
                      value={row.v}
                      onChange={(e) =>
                        setSpecsList((list) =>
                          list.map((r) => (r.id === row.id ? { ...r, v: e.target.value } : r))
                        )
                      }
                      className="col-span-2 h-10 px-2.5 rounded-lg border border-[#DCE7E0] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSpecsList((list) => list.filter((r) => r.id !== row.id))
                      }
                      aria-label="Remove spec row"
                      className="h-10 flex items-center justify-center text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-product-features"
                  className="block text-xs font-semibold text-[#12221B]"
                >
                  Key Features (one per line)
                </label>
                <textarea
                  id="admin-product-features"
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder="Half-cut 144 cell architecture&#10;IP68 junction box"
                  className="w-full rounded-xl border border-[#DCE7E0] p-3 text-xs md:text-sm focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <div className="lg:hidden">
                <Button size="sm" fullWidth onClick={() => setStep(4)}>
                  Next: Images
                </Button>
              </div>
            </div>
          </div>

          {/* Right Column on Desktop: Step 2 (Price/Stock) + Step 4 (Images) + Actions */}
          <div className="lg:col-span-5 space-y-4 min-w-0">
            <div className={`${step === 2 ? 'block' : 'hidden lg:block'} space-y-4`}>
              <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs">
                <h2 className="hidden lg:block font-display text-sm font-bold text-[#0B3D2E] pb-1 border-b border-[#EAF2ED]">
                  Pricing & Inventory
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3">
                  <Input
                    label="Selling Price (PKR integer)"
                    type="number"
                    min={1}
                    step={1}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="38000"
                  />
                  <Input
                    label="Old Price / Compare At (PKR, optional)"
                    type="number"
                    min={0}
                    step={1}
                    value={oldPrice}
                    onChange={(e) => setOldPrice(e.target.value)}
                    placeholder="42000"
                  />
                </div>
                {previewDiscount > 0 && (
                  <p className="text-xs font-semibold text-[#15803D] bg-[#DCFCE7] px-3 py-1.5 rounded-lg">
                    Auto Discount Badge: -{previewDiscount}%
                  </p>
                )}

                <Input
                  label="Stock Quantity"
                  type="number"
                  min={0}
                  step={1}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                />

                <div className="pt-2 space-y-1 border-t border-[#EAF2ED]">
                  <label className="flex items-center justify-between min-h-[40px] text-xs font-semibold text-[#12221B] cursor-pointer">
                    <span>In Stock (available to order)</span>
                    <input
                      type="checkbox"
                      checked={inStock}
                      onChange={(e) => setInStock(e.target.checked)}
                      className="w-5 h-5 accent-[#10B981]"
                    />
                  </label>
                  <label className="flex items-center justify-between min-h-[40px] text-xs font-semibold text-[#12221B] cursor-pointer">
                    <span>Active (visible in Customer store)</span>
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-5 h-5 accent-[#10B981]"
                    />
                  </label>
                  <label className="flex items-center justify-between min-h-[40px] text-xs font-semibold text-[#12221B] cursor-pointer">
                    <span>Featured on Home</span>
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                      className="w-5 h-5 accent-[#10B981]"
                    />
                  </label>
                </div>

                <div className="lg:hidden">
                  <Button size="sm" fullWidth onClick={() => setStep(3)}>
                    Next: Specs & Warranty
                  </Button>
                </div>
              </div>

              {existingProduct && (
                <div className="bg-white rounded-[16px] p-4 border border-[#EAF2ED] space-y-2 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B3D2E]">
                    <History className="w-4 h-4" />
                    <span>Price History Audit Log</span>
                  </div>
                  {priceHistory.length === 0 ? (
                    <p className="text-[11px] text-[#6B7C74]">No price edits logged yet.</p>
                  ) : (
                    <div className="space-y-1.5 text-[11px] max-h-40 overflow-y-auto no-scrollbar">
                      {priceHistory.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-center justify-between bg-[#F4F8F5] px-2.5 py-1.5 rounded-lg gap-2"
                        >
                          <span className="tabular-nums">
                            {formatPKR(h.oldPrice)} → <strong>{formatPKR(h.newPrice)}</strong>
                          </span>
                          <span className="text-[#6B7C74]">{formatDateTime(h.changedAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className={`${
                step === 4 ? 'block' : 'hidden lg:block'
              } bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs`}
            >
              <p className="text-xs md:text-sm font-bold text-[#12221B]">Product Images</p>

              <div className="grid grid-cols-3 gap-2">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl border border-[#DCE7E0] bg-[#F8FAF9] overflow-hidden"
                  >
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-1"
                    />
                    <button
                      type="button"
                      aria-label="Remove image"
                      onClick={() =>
                        setImages((list) => list.filter((_, i) => i !== idx))
                      }
                      className="absolute top-1 right-1 w-7 h-7 rounded-full bg-[#DC2626] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Cloudinary Unsigned Upload */}
              <label className="flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-dashed border-[#10B981] bg-[#EAF2ED]/60 text-xs font-semibold text-[#0B3D2E] cursor-pointer px-3 text-center">
                <Upload className="w-4 h-4 shrink-0" />
                <span>
                  {uploading
                    ? 'Uploading...'
                    : isCloudinaryConfigured()
                    ? 'Upload via Cloudinary'
                    : 'Upload Image (requires Cloudinary env)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCloudinaryUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>

              {/* Direct URL Input */}
              <div className="flex gap-2">
                <input
                  type="url"
                  aria-label="Image URL"
                  value={newImgUrl}
                  onChange={(e) => setNewImgUrl(e.target.value)}
                  placeholder="Paste image URL (https://...)"
                  className="flex-1 min-w-0 h-11 md:h-10 px-3 rounded-xl border border-[#DCE7E0] text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const trimmed = newImgUrl.trim().slice(0, 500);
                    if (!trimmed) return;
                    if (!isSafeMediaUrl(trimmed)) {
                      onNotify('error', 'Enter a valid http(s) or local asset image URL.');
                      return;
                    }
                    if (images.includes(trimmed)) {
                      setNewImgUrl('');
                      onNotify('info', 'This image is already attached.');
                      return;
                    }
                    if (images.length >= 10) {
                      onNotify('error', 'Maximum 10 images allowed per product.');
                      return;
                    }
                    setImages((prev) => [...prev, trimmed]);
                    setNewImgUrl('');
                  }}
                >
                  Add
                </Button>
              </div>

              {/* Built-in Solar Gallery */}
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-[#6B7C74]">
                  Or pick a curated solar photo (max 10):
                </p>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {BUILTIN_SOLAR_IMAGES.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (images.length >= 10) {
                          onNotify('error', 'Maximum 10 images allowed per product.');
                          return;
                        }
                        setImages((prev) => [...prev, item.url]);
                      }}
                      className="shrink-0 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#F4F8F5] border border-[#DCE7E0] text-[10px] font-medium text-[#12221B] cursor-pointer"
                    >
                      + {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Save & Delete Actions */}
            <div className="space-y-2.5 pt-1">
              <Button type="submit" variant="accent" fullWidth loading={saving}>
                {existingProduct ? 'Save Product Changes' : 'Publish Product'}
              </Button>

              {existingProduct && (
                <Button
                  type="button"
                  variant="danger"
                  fullWidth
                  onClick={() => setConfirmDelete(true)}
                >
                  Hard Delete Product
                </Button>
              )}
            </div>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Permanently Delete Product?"
        description="Tip: Hiding (isActive = false) is recommended so past orders keep reference. Hard delete removes the product document permanently."
        confirmLabel="Hard Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};
