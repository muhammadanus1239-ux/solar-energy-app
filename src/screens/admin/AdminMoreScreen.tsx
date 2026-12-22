import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  LayoutGrid,
  Users,
  LogOut,
  ChevronRight,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  FlaskConical,
  Database,
} from 'lucide-react';
import { Banner, Category, UserProfile } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  EmptyState,
  ErrorRetry,
  ListRowSkeleton,
} from '../../components/ui/FeedbackStates';
import {
  adminDeleteBanner,
  adminFetchCustomers,
  adminSaveBanner,
  adminSaveCategory,
  isSafeMediaUrl,
  seedInitialDataToFirestore,
} from '../../lib/firestore';
import { BUILTIN_SOLAR_IMAGES } from '../../lib/cloudinary';
import { ASSETS, getThumbnailUrl } from '../../lib/assets';
import { formatTimestamp, getReadableErrorMessage } from '../../lib/format';

const LazyAdminSelfTestScreen = lazy(() =>
  import('./AdminSelfTestScreen').then((m) => ({ default: m.AdminSelfTestScreen }))
);

export type MoreSubView = 'menu' | 'banners' | 'categories' | 'customers' | 'selftest';

interface AdminMoreScreenProps {
  profile: UserProfile;
  banners: Banner[];
  categories: Category[];
  activeSubView?: MoreSubView;
  onChangeSubView?: (view: MoreSubView) => void;
  onRefreshCatalog: () => Promise<void>;
  onLogout: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminMoreScreen: React.FC<AdminMoreScreenProps> = ({
  profile,
  banners,
  categories,
  activeSubView,
  onChangeSubView,
  onRefreshCatalog,
  onLogout,
  onNotify,
}) => {
  const [internalSubView, setInternalSubView] = useState<MoreSubView>('menu');
  const subView = activeSubView ?? internalSubView;
  const setSubView = (view: MoreSubView) => {
    setInternalSubView(view);
    onChangeSubView?.(view);
  };

  const [confirmLogout, setConfirmLogout] = useState(false);

  // Banners state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerImage, setBannerImage] = useState<string>(ASSETS.heroSolarHome);
  const [bannerLink, setBannerLink] = useState('kits');
  const [savingBanner, setSavingBanner] = useState(false);

  // Categories state
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState<string>(ASSETS.solarPanel);
  const [catOrder, setCatOrder] = useState('6');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customersError, setCustomersError] = useState<string | null>(null);
  const [syncingCatalog, setSyncingCatalog] = useState(false);

  const loadCustomers = () => {
    setLoadingCustomers(true);
    setCustomersError(null);
    adminFetchCustomers()
      .then(setCustomers)
      .catch((e) => {
        const msg = getReadableErrorMessage(e, 'Could not load customers.');
        setCustomersError(msg);
        onNotify('error', msg);
      })
      .finally(() => setLoadingCustomers(false));
  };

  useEffect(() => {
    if (subView === 'customers') {
      loadCustomers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subView]);

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bannerTitle.trim().length < 2 || !bannerImage.trim()) {
      onNotify('error', 'Banner title (min 2 chars) and image URL are required.');
      return;
    }
    if (!isSafeMediaUrl(bannerImage)) {
      onNotify('error', 'Banner image URL must be an https://, http://, or local asset path.');
      return;
    }
    setSavingBanner(true);
    try {
      await adminSaveBanner({
        title: bannerTitle.trim(),
        subtitle: bannerSubtitle.trim(),
        imageUrl: bannerImage.trim(),
        link: bannerLink.trim() || 'all',
        order: banners.length + 1,
        isActive: true,
      });
      setBannerTitle('');
      setBannerSubtitle('');
      await onRefreshCatalog();
      onNotify('success', 'Banner added.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to add banner.'));
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (catName.trim().length < 2) {
      onNotify('error', 'Category name must be at least 2 characters.');
      return;
    }
    const nextIcon = catIcon.trim() || ASSETS.solarPanel;
    if (!isSafeMediaUrl(nextIcon)) {
      onNotify('error', 'Category icon URL must be an https://, http://, or local asset path.');
      return;
    }
    setSavingCat(true);
    try {
      await adminSaveCategory(
        {
          name: catName.trim(),
          icon: nextIcon,
          order: Math.max(0, Math.round(Number(catOrder) || 0)),
          isActive: editingCat ? editingCat.isActive : true,
        },
        editingCat?.id
      );
      setCatName('');
      setEditingCat(null);
      await onRefreshCatalog();
      onNotify('success', editingCat ? 'Category updated.' : 'Category created.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to save category.'));
    } finally {
      setSavingCat(false);
    }
  };

  const handleSyncOfficialCatalog = async () => {
    if (syncingCatalog) return;
    setSyncingCatalog(true);
    try {
      const res = await seedInitialDataToFirestore();
      await onRefreshCatalog();
      const deactivatedNote =
        res.deactivated > 0 ? ` (${res.deactivated} legacy items marked unavailable)` : '';
      onNotify(
        'success',
        `Synced ${res.products} official products, ${res.categories} categories & ${res.banners} banners${deactivatedNote}.`
      );
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to sync catalog.'));
    } finally {
      setSyncingCatalog(false);
    }
  };

  if (subView === 'banners') {
    return (
      <div className="flex-1 flex flex-col bg-[#F4F8F5]">
        <AdminHeader
          title="Home Banners"
          subtitle={`${banners.length} banners`}
          onBack={() => setSubView('menu')}
        />
        <div className="p-4 md:p-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <form
              onSubmit={handleAddBanner}
              className="lg:col-span-5 bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs"
            >
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                Add Promotional Banner
              </h2>
              <Input
                label="Banner Title"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="e.g. Summer Solar Sale 10% Off"
              />
              <Input
                label="Subtitle (optional)"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="e.g. Cash on Delivery Nationwide"
              />
              <Input
                label="Target Category or Product ID"
                value={bannerLink}
                onChange={(e) => setBannerLink(e.target.value)}
                placeholder="kits / panels / inverters"
              />
              <Input
                label="Image URL"
                value={bannerImage}
                onChange={(e) => setBannerImage(e.target.value)}
              />
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {BUILTIN_SOLAR_IMAGES.map((img) => (
                  <button
                    key={img.label}
                    type="button"
                    onClick={() => setBannerImage(img.url)}
                    className="shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg bg-[#F4F8F5] border border-[#DCE7E0] text-[10px] font-medium cursor-pointer"
                  >
                    {img.label}
                  </button>
                ))}
              </div>
              <Button type="submit" variant="accent" fullWidth loading={savingBanner}>
                <Plus className="w-4 h-4" />
                Add Banner
              </Button>
            </form>

            <div className="lg:col-span-7 space-y-2.5 min-w-0">
              {banners.length === 0 ? (
                <EmptyState
                  icon={<ImageIcon className="w-7 h-7" />}
                  title="No banners configured"
                  description="Add a promotional banner to feature deals on the customer home screen."
                />
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-2.5">
                    {banners.map((b) => (
                      <div
                        key={b.id}
                        className="bg-white rounded-[16px] p-3 border border-[#EAF2ED] flex items-center gap-3"
                      >
                        <img
                          src={getThumbnailUrl(b.imageUrl, 250)}
                          alt={b.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-16 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#12221B] truncate">{b.title}</p>
                          <p className="text-[11px] text-[#6B7C74] truncate">
                            Link: {b.link} · Order #{b.order}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={b.isActive ? 'Hide banner' : 'Show banner'}
                          onClick={async () => {
                            try {
                              const { id, ...rest } = b;
                              await adminSaveBanner({ ...rest, isActive: !b.isActive }, id);
                              await onRefreshCatalog();
                            } catch (err: any) {
                              onNotify(
                                'error',
                                getReadableErrorMessage(err, 'Failed to update banner.')
                              );
                            }
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-lg bg-[#F4F8F5] text-[#0B3D2E] flex items-center justify-center cursor-pointer"
                        >
                          {b.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete banner"
                          onClick={async () => {
                            try {
                              await adminDeleteBanner(b.id);
                              await onRefreshCatalog();
                              onNotify('info', 'Banner deleted.');
                            } catch (err: any) {
                              onNotify(
                                'error',
                                getReadableErrorMessage(err, 'Failed to delete banner.')
                              );
                            }
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-lg bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Tablet & Desktop Table */}
                  <div className="hidden md:block bg-white rounded-[16px] border border-[#EAF2ED] overflow-x-auto shadow-2xs">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4F8F5] border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#6B7C74]">
                          <th className="py-3 px-4">Slide</th>
                          <th className="py-3 px-3">Link</th>
                          <th className="py-3 px-3">Order</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAF2ED] text-xs">
                        {banners.map((b) => (
                          <tr key={b.id}>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={getThumbnailUrl(b.imageUrl, 250)}
                                  alt={b.title}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-16 h-11 rounded-lg object-cover shrink-0 border border-[#EAF2ED]"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-[#12221B] truncate max-w-[180px]">
                                    {b.title}
                                  </p>
                                  {b.subtitle && (
                                    <p className="text-[11px] text-[#6B7C74] truncate max-w-[180px]">
                                      {b.subtitle}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-[#6B7C74]">{b.link}</td>
                            <td className="py-3 px-3 tabular-nums">#{b.order}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  b.isActive
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : 'bg-[#E5E7EB] text-[#374151]'
                                }`}
                              >
                                {b.isActive ? 'Active' : 'Hidden'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={b.isActive ? 'Hide banner' : 'Show banner'}
                                  onClick={async () => {
                                    try {
                                      const { id, ...rest } = b;
                                      await adminSaveBanner({ ...rest, isActive: !b.isActive }, id);
                                      await onRefreshCatalog();
                                    } catch (err: any) {
                                      onNotify(
                                        'error',
                                        getReadableErrorMessage(err, 'Failed to update banner.')
                                      );
                                    }
                                  }}
                                  className="w-8 h-8 rounded-lg bg-[#F4F8F5] md:hover:bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center cursor-pointer"
                                >
                                  {b.isActive ? (
                                    <Eye className="w-4 h-4" />
                                  ) : (
                                    <EyeOff className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  aria-label="Delete banner"
                                  onClick={async () => {
                                    try {
                                      await adminDeleteBanner(b.id);
                                      await onRefreshCatalog();
                                      onNotify('info', 'Banner deleted.');
                                    } catch (err: any) {
                                      onNotify(
                                        'error',
                                        getReadableErrorMessage(err, 'Failed to delete banner.')
                                      );
                                    }
                                  }}
                                  className="w-8 h-8 rounded-lg bg-[#FEE2E2] md:hover:bg-[#FECACA] text-[#DC2626] flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (subView === 'categories') {
    return (
      <div className="flex-1 flex flex-col bg-[#F4F8F5]">
        <AdminHeader
          title="Categories"
          subtitle={`${categories.length} categories`}
          onBack={() => setSubView('menu')}
        />
        <div className="p-4 md:p-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <form
              onSubmit={handleSaveCategory}
              className="lg:col-span-5 bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs"
            >
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                {editingCat ? `Edit: ${editingCat.name}` : 'Add Category'}
              </h2>
              <Input
                label="Category Name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Solar Water Pumps"
              />
              <Input
                label="Sort Order"
                type="number"
                value={catOrder}
                onChange={(e) => setCatOrder(e.target.value)}
              />
              <Input
                label="Icon Image URL"
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
              />
              <div className="flex gap-2">
                {editingCat && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingCat(null);
                      setCatName('');
                    }}
                  >
                    Cancel
                  </Button>
                )}
                <Button type="submit" variant="accent" fullWidth loading={savingCat}>
                  {editingCat ? 'Update Category' : 'Add Category'}
                </Button>
              </div>
            </form>

            <div className="lg:col-span-7 space-y-2 min-w-0">
              {categories.length === 0 ? (
                <EmptyState
                  icon={<LayoutGrid className="w-7 h-7" />}
                  title="No categories yet"
                  description="Create a category to organize solar products."
                />
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-2">
                    {categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="bg-white rounded-[16px] p-3 border border-[#EAF2ED] flex items-center gap-3"
                      >
                        <img
                          src={getThumbnailUrl(cat.icon, 120)}
                          alt={cat.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl bg-[#F8FAF9] object-contain p-1 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#12221B] truncate">{cat.name}</p>
                          <p className="text-[11px] text-[#6B7C74]">
                            Order #{cat.order} · {cat.isActive ? 'Active' : 'Hidden'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(cat);
                            setCatName(cat.name);
                            setCatIcon(cat.icon);
                            setCatOrder(String(cat.order));
                          }}
                          className="min-h-[40px] px-3 rounded-lg bg-[#EAF2ED] text-[#0B3D2E] text-xs font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={cat.isActive ? 'Hide category' : 'Show category'}
                          onClick={async () => {
                            try {
                              const { id, ...rest } = cat;
                              await adminSaveCategory({ ...rest, isActive: !cat.isActive }, id);
                              await onRefreshCatalog();
                            } catch (err: any) {
                              onNotify(
                                'error',
                                getReadableErrorMessage(err, 'Failed to update category.')
                              );
                            }
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-lg bg-[#F4F8F5] text-[#0B3D2E] flex items-center justify-center cursor-pointer"
                        >
                          {cat.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Tablet & Desktop Table */}
                  <div className="hidden md:block bg-white rounded-[16px] border border-[#EAF2ED] overflow-x-auto shadow-2xs">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4F8F5] border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#6B7C74]">
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-3">Order</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAF2ED] text-xs">
                        {categories.map((cat) => (
                          <tr key={cat.id}>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={getThumbnailUrl(cat.icon, 120)}
                                  alt={cat.name}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-xl bg-[#F8FAF9] border border-[#EAF2ED] object-contain p-1 shrink-0"
                                />
                                <span className="font-bold text-[#12221B]">{cat.name}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 tabular-nums">#{cat.order}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  cat.isActive
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : 'bg-[#E5E7EB] text-[#374151]'
                                }`}
                              >
                                {cat.isActive ? 'Active' : 'Hidden'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCat(cat);
                                    setCatName(cat.name);
                                    setCatIcon(cat.icon);
                                    setCatOrder(String(cat.order));
                                  }}
                                  className="h-8 px-3 rounded-lg bg-[#EAF2ED] md:hover:bg-[#DCE7E0] text-[#0B3D2E] font-semibold cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  aria-label={cat.isActive ? 'Hide category' : 'Show category'}
                                  onClick={async () => {
                                    try {
                                      const { id, ...rest } = cat;
                                      await adminSaveCategory(
                                        { ...rest, isActive: !cat.isActive },
                                        id
                                      );
                                      await onRefreshCatalog();
                                    } catch (err: any) {
                                      onNotify(
                                        'error',
                                        getReadableErrorMessage(err, 'Failed to update category.')
                                      );
                                    }
                                  }}
                                  className="w-8 h-8 rounded-lg bg-[#F4F8F5] md:hover:bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center cursor-pointer"
                                >
                                  {cat.isActive ? (
                                    <Eye className="w-4 h-4" />
                                  ) : (
                                    <EyeOff className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (subView === 'customers') {
    return (
      <div className="flex-1 flex flex-col bg-[#F4F8F5]">
        <AdminHeader
          title="Customers List"
          subtitle="Read-only user directory"
          onBack={() => setSubView('menu')}
        />
        <div className="p-4 md:p-0 space-y-2.5">
          {loadingCustomers ? (
            <>
              <ListRowSkeleton />
              <ListRowSkeleton />
            </>
          ) : customersError ? (
            <ErrorRetry message={customersError} onRetry={loadCustomers} />
          ) : customers.length === 0 ? (
            <EmptyState
              icon={<Users className="w-7 h-7" />}
              title="No registered customers"
              description="Customer accounts will appear here after users sign up."
            />
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {customers.map((u) => (
                  <div
                    key={u.uid}
                    className="bg-white rounded-[16px] p-3.5 border border-[#EAF2ED] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#12221B]">{u.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.role === 'admin'
                            ? 'bg-[#FFC93C] text-[#0B3D2E]'
                            : 'bg-[#EAF2ED] text-[#0B3D2E]'
                        }`}
                      >
                        {u.role}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7C74]">{u.email}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#6B7C74] pt-1">
                      <span>{u.phone || 'No phone saved'}</span>
                      <span>Joined {formatTimestamp(u.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet & Desktop Table */}
              <div className="hidden md:block bg-white rounded-[16px] border border-[#EAF2ED] overflow-x-auto shadow-2xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F8F5] border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#6B7C74]">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-3">Email</th>
                      <th className="py-3 px-3">Phone</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-4 text-right">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAF2ED] text-xs">
                    {customers.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3 px-4 font-bold text-[#12221B]">{u.name}</td>
                        <td className="py-3 px-3 text-[#6B7C74]">{u.email}</td>
                        <td className="py-3 px-3 tabular-nums text-[#12221B]">
                          {u.phone || '—'}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.role === 'admin'
                                ? 'bg-[#FFC93C] text-[#0B3D2E]'
                                : 'bg-[#EAF2ED] text-[#0B3D2E]'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-[#6B7C74] tabular-nums whitespace-nowrap">
                          {formatTimestamp(u.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (subView === 'selftest' && profile.role === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center p-6 bg-[#F4F8F5]">
            <div className="w-8 h-8 rounded-full border-2 border-[#10B981] border-t-transparent animate-spin" />
          </div>
        }
      >
        <LazyAdminSelfTestScreen
          profile={profile}
          onBack={() => setSubView('menu')}
          onRefreshCatalog={onRefreshCatalog}
          onNotify={onNotify}
        />
      </Suspense>
    );
  }

  const menuItems = [
    {
      label: 'Manage Banners',
      sub: `${banners.length} promotional slides`,
      icon: <ImageIcon className="w-5 h-5 text-[#0B3D2E]" />,
      onClick: () => setSubView('banners'),
    },
    {
      label: 'Manage Categories',
      sub: `${categories.length} product categories`,
      icon: <LayoutGrid className="w-5 h-5 text-[#0B3D2E]" />,
      onClick: () => setSubView('categories'),
    },
    {
      label: 'Customers List',
      sub: 'View registered customer accounts',
      icon: <Users className="w-5 h-5 text-[#0B3D2E]" />,
      onClick: () => setSubView('customers'),
    },
    {
      label: syncingCatalog ? 'Syncing Official Catalog...' : 'Sync Official 51-Product Catalog',
      sub: 'Update prices/images & deactivate legacy items',
      icon: <Database className="w-5 h-5 text-[#0B3D2E]" />,
      onClick: handleSyncOfficialCatalog,
    },
    ...(profile.role === 'admin'
      ? [
          {
            label: 'Self-Test (Live DB QA)',
            sub: 'Run 32 E2E, rule & QA audit checks',
            icon: <FlaskConical className="w-5 h-5 text-[#0B3D2E]" />,
            onClick: () => setSubView('selftest'),
          },
        ]
      : []),
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <AdminHeader title="More Tools" subtitle="Banners, Categories & Customers" />

      <div className="p-4 md:p-0 max-w-2xl w-full space-y-4">
        <div className="bg-white rounded-[16px] border border-[#EAF2ED] divide-y divide-[#EAF2ED] overflow-hidden shadow-2xs">
          {menuItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="w-full p-4 min-h-[60px] flex items-center justify-between md:hover:bg-[#F4F8F5] transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2ED] flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div>
                  <p className="text-xs md:text-sm font-bold text-[#12221B]">{item.label}</p>
                  <p className="text-[11px] text-[#6B7C74]">{item.sub}</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6B7C74]" />
            </button>
          ))}

          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full p-4 min-h-[60px] flex items-center justify-between md:hover:bg-[#FEE2E2]/40 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3 text-[#DC2626]">
              <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs md:text-sm font-bold">Logout from Admin</p>
                <p className="text-[11px] text-[#DC2626]/75">Return to login screen</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#DC2626]" />
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Logout from Admin?"
        description="Sign out of your Askari Solar admin session?"
        confirmLabel="Logout"
        onConfirm={async () => {
          setConfirmLogout(false);
          await onLogout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
};
