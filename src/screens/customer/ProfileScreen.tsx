import React, { useState } from 'react';
import {
  ClipboardList,
  MapPin,
  Heart,
  Bell,
  PhoneCall,
  Info,
  LogOut,
  ChevronRight,
  Edit3,
  User as UserIcon,
} from 'lucide-react';
import { UserProfile } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PWAInstallButton } from '../../components/ui/PWAInstallButton';
import { getReadableErrorMessage, isValidPakistaniPhone } from '../../lib/format';

interface ProfileScreenProps {
  profile: UserProfile | null;
  unreadNotifications: number;
  wishlistCount: number;
  onOpenOrders: () => void;
  onOpenAddresses: () => void;
  onOpenWishlist: () => void;
  onOpenNotifications: () => void;
  onOpenContact: () => void;
  onUpdateProfile: (partial: { name: string; phone: string }) => Promise<void>;
  onLogout: () => Promise<void>;
  onGoToLogin: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  unreadNotifications,
  wishlistCount,
  onOpenOrders,
  onOpenAddresses,
  onOpenWishlist,
  onOpenNotifications,
  onOpenContact,
  onUpdateProfile,
  onLogout,
  onGoToLogin,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onNotify('error', 'Name must be at least 2 characters.');
      return;
    }
    if (phone.trim() && !isValidPakistaniPhone(phone)) {
      onNotify('error', 'Enter a valid Pakistani phone number (03XXXXXXXXX).');
      return;
    }
    setSaving(true);
    try {
      await onUpdateProfile({ name: name.trim(), phone: phone.trim() });
      setEditing(false);
      onNotify('success', 'Profile updated.');
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="flex-1 flex flex-col bg-[#F4F8F5] p-5 justify-center items-center text-center">
        <div className="w-full max-w-sm bg-white rounded-[20px] border border-[#DCE7E0] p-6 space-y-4 shadow-2xs">
          <div className="w-16 h-16 rounded-full bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center mx-auto">
            <UserIcon className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-[#12221B]">
              Sign in to Askari Solar
            </h1>
            <p className="text-xs text-[#6B7C74] leading-relaxed">
              Log in or create a customer account to manage orders, saved addresses, and wishlist.
            </p>
          </div>
          <Button fullWidth onClick={onGoToLogin}>
            Login / Sign Up
          </Button>
          <PWAInstallButton variant="card" />
        </div>
      </div>
    );
  }

  const menuRows = [
    {
      label: 'My Orders',
      icon: <ClipboardList className="w-4.5 h-4.5 text-[#0B3D2E]" />,
      onClick: onOpenOrders,
    },
    {
      label: 'My Addresses',
      icon: <MapPin className="w-4.5 h-4.5 text-[#0B3D2E]" />,
      onClick: onOpenAddresses,
    },
    {
      label: 'Wishlist',
      icon: <Heart className="w-4.5 h-4.5 text-[#0B3D2E]" />,
      badge: wishlistCount > 0 ? wishlistCount : undefined,
      onClick: onOpenWishlist,
    },
    {
      label: 'Notifications',
      icon: <Bell className="w-4.5 h-4.5 text-[#0B3D2E]" />,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
      onClick: onOpenNotifications,
    },
    {
      label: 'Contact Us',
      icon: <PhoneCall className="w-4.5 h-4.5 text-[#0B3D2E]" />,
      onClick: onOpenContact,
    },
    {
      label: 'About Askari Solar Energy',
      icon: <Info className="w-4.5 h-4.5 text-[#0B3D2E]" />,
      onClick: onOpenContact,
    },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-4 h-14 flex items-center justify-between shrink-0 sticky top-0 md:static z-20">
        <h1 className="font-display text-lg font-bold text-[#12221B]">My Profile</h1>
        <button
          type="button"
          onClick={() => {
            setName(profile.name);
            setPhone(profile.phone || '');
            setEditing((e) => !e);
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] md:hover:underline px-3 cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>{editing ? 'Cancel' : 'Edit Profile'}</span>
        </button>
      </div>

      <div className="p-4 md:px-0 md:py-5 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start">
          {/* Left Column: Profile Header Card + Edit Form */}
          <div className="md:col-span-5 space-y-4">
            <div className="bg-white rounded-[16px] p-5 border border-[#EAF2ED] flex flex-col items-center text-center gap-2.5 shadow-2xs">
              <div className="w-18 h-18 rounded-full bg-[#EAF2ED] border-2 border-[#10B981] flex items-center justify-center text-[#0B3D2E] font-display text-2xl font-bold overflow-hidden">
                {profile.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.name.charAt(0).toUpperCase()
                )}
              </div>

              <div className="min-w-0 max-w-full">
                <h2 className="font-display text-base md:text-lg font-bold text-[#12221B] truncate">
                  {profile.name}
                </h2>
                <p className="text-xs text-[#6B7C74] truncate">{profile.email}</p>
                {profile.phone && (
                  <p className="text-xs font-medium text-[#0B3D2E] mt-1 tabular-nums">
                    {profile.phone}
                  </p>
                )}
              </div>
            </div>

            {editing && (
              <form
                onSubmit={handleSave}
                className="bg-white rounded-[16px] p-4 border border-[#10B981]/40 space-y-3"
              >
                <Input
                  label="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Input
                  label="Phone Number"
                  type="tel"
                  placeholder="03001234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Button type="submit" fullWidth loading={saving}>
                  Save Profile
                </Button>
              </form>
            )}
          </div>

          {/* Right Column: Menu List */}
          <div className="md:col-span-7 space-y-3">
            <PWAInstallButton variant="card" />
            <div className="bg-white rounded-[16px] border border-[#EAF2ED] divide-y divide-[#EAF2ED] overflow-hidden shadow-2xs">
              {menuRows.map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.onClick}
                  className="w-full px-4 min-h-[52px] flex items-center justify-between md:hover:bg-[#F4F8F5] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {row.icon}
                    <span className="text-xs md:text-sm font-semibold text-[#12221B]">
                      {row.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {row.badge !== undefined && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {row.badge}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-[#6B7C74]" />
                  </div>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full px-4 min-h-[52px] flex items-center justify-between md:hover:bg-[#FEE2E2]/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 text-[#DC2626]">
                  <LogOut className="w-4.5 h-4.5" />
                  <span className="text-xs md:text-sm font-semibold">Logout</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[#DC2626]" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Logout?"
        description="Are you sure you want to sign out from Askari Solar Energy?"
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
