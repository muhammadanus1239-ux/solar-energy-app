import React, { useState } from 'react';
import { ArrowLeft, MapPin, Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { UserAddress, UserProfile } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  EmptyState,
  ErrorRetry,
  ListRowSkeleton,
} from '../../components/ui/FeedbackStates';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { getReadableErrorMessage, isValidPakistaniPhone } from '../../lib/format';
import { deleteUserAddress, saveUserAddress } from '../../lib/firestore';

interface SavedAddressesScreenProps {
  profile: UserProfile;
  addresses: UserAddress[];
  loading?: boolean;
  error?: string | null;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SavedAddressesScreen: React.FC<SavedAddressesScreenProps> = ({
  profile,
  addresses,
  loading = false,
  error = null,
  onBack,
  onRefresh,
  onNotify,
}) => {
  const [editingAddr, setEditingAddr] = useState<UserAddress | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState('Home');
  const [fullName, setFullName] = useState(profile.name || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [city, setCity] = useState('Rawalpindi');
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserAddress | null>(null);

  const openNew = () => {
    setEditingAddr(null);
    setLabel('Home');
    setFullName(profile.name || '');
    setPhone(profile.phone || '');
    setCity('Rawalpindi');
    setArea('');
    setStreet('');
    setIsDefault(addresses.length === 0);
    setShowForm(true);
  };

  const openEdit = (addr: UserAddress) => {
    setEditingAddr(addr);
    setLabel(addr.label);
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setCity(addr.city);
    setArea(addr.area);
    setStreet(addr.street);
    setIsDefault(addr.isDefault);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      fullName.trim().length < 2 ||
      !isValidPakistaniPhone(phone) ||
      city.trim().length < 2 ||
      area.trim().length < 2 ||
      street.trim().length < 2
    ) {
      onNotify(
        'error',
        'Please fill all fields (min 2 characters each) with a valid 03XXXXXXXXX phone number.'
      );
      return;
    }
    setSaving(true);
    try {
      await saveUserAddress(
        profile.uid,
        {
          label: label.trim() || 'Home',
          fullName: fullName.trim(),
          phone: phone.trim(),
          city: city.trim(),
          area: area.trim(),
          street: street.trim(),
          isDefault,
        },
        editingAddr?.id
      );
      await onRefresh();
      setShowForm(false);
      onNotify('success', editingAddr ? 'Address updated.' : 'Address added.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to save address.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteUserAddress(profile.uid, deleteTarget.id);
      await onRefresh();
      setDeleteTarget(null);
      onNotify('info', 'Address removed.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Could not delete address.'));
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-3 h-14 flex items-center justify-between shrink-0 sticky top-0 md:static z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-base md:text-lg font-bold text-[#12221B]">
            Saved Addresses
          </h1>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#EAF2ED] md:hover:bg-[#DCE7E0] text-[#0B3D2E] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </div>

      <div className="p-4 md:px-0 md:py-5">
        {showForm ? (
          <form
            onSubmit={handleSave}
            className="max-w-xl mx-auto bg-white rounded-[16px] p-4 md:p-6 border border-[#DCE7E0] space-y-3 shadow-2xs"
          >
            <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
              {editingAddr ? 'Edit Address' : 'Add Delivery Address'}
            </h2>
            <div className="flex gap-2">
              {['Home', 'Office', 'Site'].map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setLabel(lbl)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    label === lbl
                      ? 'bg-[#0B3D2E] text-white border-[#0B3D2E]'
                      : 'bg-white text-[#6B7C74] border-[#DCE7E0]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Phone (03XXXXXXXXX)"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                label="Area / Sector"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </div>
            <Input
              label="Street / House #"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
            />
            <label className="flex items-center gap-2.5 min-h-[44px] text-xs text-[#12221B] cursor-pointer">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="w-4 h-4 accent-[#10B981]"
              />
              <span>Set as default delivery address</span>
            </label>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" loading={saving}>
                Save Address
              </Button>
            </div>
          </form>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
            <ListRowSkeleton />
            <ListRowSkeleton />
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto">
            <ErrorRetry message={error} onRetry={() => { onRefresh().catch(() => {}); }} />
          </div>
        ) : addresses.length === 0 ? (
          <div className="max-w-lg mx-auto">
            <EmptyState
              icon={<MapPin className="w-7 h-7" />}
              title="No saved addresses"
              description="Save your home or installation site address for faster Cash on Delivery checkout."
              actionLabel="Add Address"
              onAction={openNew}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white rounded-[16px] p-4 border border-[#EAF2ED] space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs md:text-sm font-bold text-[#0B3D2E]">
                      {addr.label}
                    </span>
                    {addr.isDefault && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#DCFCE7] text-[#15803D] px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(addr)}
                      aria-label="Edit address"
                      className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] rounded-lg text-[#6B7C74] md:hover:text-[#0B3D2E] md:hover:bg-[#F4F8F5] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(addr)}
                      aria-label="Delete address"
                      className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] rounded-lg text-[#6B7C74] md:hover:text-[#DC2626] md:hover:bg-[#FEE2E2]/40 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs md:text-sm font-semibold text-[#12221B]">{addr.fullName}</p>
                <p className="text-xs text-[#6B7C74] tabular-nums">{addr.phone}</p>
                <p className="text-xs text-[#12221B]">
                  {addr.street}, {addr.area}, {addr.city}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Address?"
        description={`Remove "${deleteTarget?.label}" from your saved addresses?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
