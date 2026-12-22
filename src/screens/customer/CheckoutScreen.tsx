import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Banknote,
  Lock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { CartItem, Order, Product, UserAddress, UserProfile } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  calculateDeliveryFee,
  formatPKR,
  getReadableErrorMessage,
  isValidPakistaniPhone,
} from '../../lib/format';
import {
  createCodOrderTransaction,
  fetchLatestProductsByIds,
  saveUserAddress,
} from '../../lib/firestore';
import { verifyCheckoutCartWithLatest } from '../../lib/storeLogic';
import { ProductImage } from '../../components/ui/ProductImage';
import { AnimatedNumber, SHAKE_KEYFRAMES } from '../../lib/motion';
import { motion, useReducedMotion } from 'motion/react';

interface CheckoutScreenProps {
  profile: UserProfile;
  cartItems: CartItem[];
  products: Product[];
  addresses: UserAddress[];
  isOffline: boolean;
  onBack: () => void;
  onOrderCreated: (order: Order) => void;
  onAddressSaved: (newAddress: UserAddress) => void;
  onProductsRefreshed: (latestMap: Map<string, Product | null>) => void;
  onRefreshCart: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PAKISTAN_CITIES = [
  'Rawalpindi',
  'Islamabad',
  'Lahore',
  'Karachi',
  'Peshawar',
  'Multan',
  'Faisalabad',
  'Gujranwala',
  'Sialkot',
  'Quetta',
  'Abbottabad',
  'Bahawalpur',
];

export const CheckoutScreen: React.FC<CheckoutScreenProps> = ({
  profile,
  cartItems,
  products,
  addresses,
  isOffline,
  onBack,
  onOrderCreated,
  onAddressSaved,
  onProductsRefreshed,
  onRefreshCart,
  onNotify,
}) => {
  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultAddr?.id || 'new'
  );
  const [fullName, setFullName] = useState(defaultAddr?.fullName || profile.name || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || profile.phone || '');
  const [city, setCity] = useState(defaultAddr?.city || 'Rawalpindi');
  const [area, setArea] = useState(defaultAddr?.area || '');
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [saveAddressToProfile, setSaveAddressToProfile] = useState(!defaultAddr);
  const reduced = useReducedMotion();
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const submittingRef = useRef(false);
  const userSelectedAddressRef = useRef(false);

  // Sync default saved address if addresses load asynchronously after initial mount
  useEffect(() => {
    if (userSelectedAddressRef.current) return;
    if (selectedAddressId === 'new' && defaultAddr?.id) {
      setSelectedAddressId(defaultAddr.id);
      setSaveAddressToProfile(false);
    }
  }, [defaultAddr?.id, selectedAddressId]);

  useEffect(() => {
    if (selectedAddressId === 'new') return;
    const found = addresses.find((a) => a.id === selectedAddressId);
    if (found) {
      setFullName(found.fullName);
      setPhone(found.phone);
      setCity(found.city);
      setArea(found.area);
      setStreet(found.street);
    }
  }, [selectedAddressId, addresses]);

  const resolvedItems = useMemo(() => {
    return cartItems
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return product ? { product, qty: item.qty } : null;
      })
      .filter(Boolean) as { product: Product; qty: number }[];
  }, [cartItems, products]);

  const outOfStockItems = resolvedItems.filter(
    ({ product, qty }) => !product.isActive || !product.inStock || product.stock < qty
  );

  const subtotal = resolvedItems.reduce(
    (sum, { product, qty }) => sum + Math.round(product.price) * qty,
    0
  );
  const deliveryFee = calculateDeliveryFee(subtotal);
  const total = subtotal + deliveryFee;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError(null);

    if (isOffline) {
      setFormError('Cannot place order while offline. Please reconnect to the internet.');
      return;
    }
    if (resolvedItems.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }
    if (resolvedItems.length > 8) {
      setFormError('Maximum 8 different products allowed per order. Return to Cart to update.');
      return;
    }
    if (outOfStockItems.length > 0) {
      setFormError('Some items in your cart are out of stock. Return to Cart to update.');
      return;
    }
    if (fullName.trim().length < 2) {
      setFormError('Please enter recipient full name.');
      return;
    }
    if (!isValidPakistaniPhone(phone)) {
      setFormError('Please enter a valid Pakistani mobile number (03XXXXXXXXX).');
      return;
    }
    if (city.trim().length < 2 || area.trim().length < 2 || street.trim().length < 3) {
      setFormError('Please enter complete city, area/sector, and street address.');
      return;
    }

    submittingRef.current = true;
    setPlacing(true);
    try {
      // Re-read latest product prices and availability directly from Firestore
      const latestMap = await fetchLatestProductsByIds(
        resolvedItems.map(({ product }) => product.id)
      );
      onProductsRefreshed(latestMap);

      const verification = verifyCheckoutCartWithLatest(resolvedItems, latestMap);
      if (verification.status === 'price_changed') {
        await onRefreshCart();
        setFormError(verification.message);
        onNotify('info', verification.message);
        return;
      }
      if (verification.status === 'unavailable') {
        await onRefreshCart();
        setFormError(verification.message);
        onNotify('error', verification.message);
        return;
      }
      const { freshCartItems } = verification;

      if (selectedAddressId === 'new' && saveAddressToProfile) {
        try {
          const newId = await saveUserAddress(profile.uid, {
            label: addresses.length === 0 ? 'Home' : 'Delivery',
            fullName: fullName.trim(),
            phone: phone.trim(),
            city: city.trim(),
            area: area.trim(),
            street: street.trim(),
            isDefault: addresses.length === 0,
          });
          onAddressSaved({
            id: newId,
            label: addresses.length === 0 ? 'Home' : 'Delivery',
            fullName: fullName.trim(),
            phone: phone.trim(),
            city: city.trim(),
            area: area.trim(),
            street: street.trim(),
            isDefault: addresses.length === 0,
          });
        } catch {
          // non-blocking if address save fails
        }
      }

      const order = await createCodOrderTransaction({
        userId: profile.uid,
        customer: {
          name: fullName.trim(),
          phone: phone.trim(),
          email: profile.email,
        },
        address: {
          city: city.trim(),
          area: area.trim(),
          street: street.trim(),
        },
        cartItems: freshCartItems,
        notes,
      });

      onOrderCreated(order);
    } catch (err: any) {
      const msg = getReadableErrorMessage(err, 'Could not place order. Please try again.');
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      submittingRef.current = false;
      setPlacing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-3 h-14 flex items-center gap-2 shrink-0 sticky top-0 md:static z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-base md:text-lg font-bold text-[#12221B]">
          Checkout (Cash on Delivery)
        </h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="p-4 md:px-0 md:py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left Column: Delivery Address, Payment, Notes */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            {outOfStockItems.length > 0 && (
              <div className="bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] rounded-2xl p-3 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {outOfStockItems[0].product.name} does not have enough stock. Please update your cart.
                </span>
              </div>
            )}

            {/* Delivery Address Section */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#10B981]" />
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Delivery Address
                </h2>
              </div>

              {addresses.length > 0 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        userSelectedAddressRef.current = true;
                        setSelectedAddressId(addr.id);
                      }}
                      className={`shrink-0 min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs cursor-pointer transition-colors ${
                        selectedAddressId === addr.id
                          ? 'bg-[#EAF2ED] border-[#10B981] text-[#0B3D2E]'
                          : 'bg-white border-[#DCE7E0] text-[#6B7C74] md:hover:border-[#10B981]/50'
                      }`}
                    >
                      <div className="font-bold">{addr.label}</div>
                      <div className="text-[11px] truncate max-w-[140px]">
                        {addr.area}, {addr.city}
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      userSelectedAddressRef.current = true;
                      setSelectedAddressId('new');
                      setArea('');
                      setStreet('');
                    }}
                    className={`shrink-0 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      selectedAddressId === 'new'
                        ? 'bg-[#0B3D2E] text-white border-[#0B3D2E]'
                        : 'bg-white text-[#0B3D2E] border-[#DCE7E0] md:hover:bg-[#F4F8F5]'
                    }`}
                  >
                    + New Address
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  label="Recipient Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Muhammad Anas"
                />
                <Input
                  label="Mobile Phone (For Confirmation Call)"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03001234567"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="checkout-city" className="block text-xs font-medium text-[#12221B]">
                    City
                  </label>
                  <select
                    id="checkout-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-12 rounded-[12px] bg-white border border-[#DCE7E0] px-3.5 text-sm text-[#12221B] focus:outline-none focus:border-[#10B981]"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Area / Sector / Town"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Bahria Town Phase 7 / Sector G-11"
                />
              </div>

              <Input
                label="House / Street Address"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="House 14, Street 6..."
              />

              {selectedAddressId === 'new' && (
                <label className="flex items-center gap-2.5 min-h-[44px] text-xs text-[#12221B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAddressToProfile}
                    onChange={(e) => setSaveAddressToProfile(e.target.checked)}
                    className="w-4 h-4 accent-[#10B981]"
                  />
                  <span>Save this address to my profile</span>
                </label>
              )}
            </div>

            {/* Payment Method: COD Only */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-2.5">
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[#10B981]" />
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Payment Method
                </h2>
              </div>

              <div className="rounded-xl border-2 border-[#10B981] bg-[#EAF2ED]/60 p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                  <div>
                    <p className="text-xs md:text-sm font-bold text-[#0B3D2E]">
                      Cash on Delivery (COD)
                    </p>
                    <p className="text-[11px] text-[#6B7C74]">
                      Pay cash when Askari Solar team delivers your equipment.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold bg-[#0B3D2E] text-[#FFC93C] px-2 py-0.5 rounded-md shrink-0">
                  Selected
                </span>
              </div>
            </div>

            {/* Order Notes */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-2">
              <label htmlFor="checkout-notes" className="block text-xs font-semibold text-[#12221B]">
                Delivery Instructions / Notes (Optional)
              </label>
              <textarea
                id="checkout-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Call 30 mins before arrival, preferred delivery time..."
                className="w-full rounded-xl border border-[#DCE7E0] p-3 text-xs md:text-sm focus:outline-none focus:border-[#10B981]"
              />
            </div>
          </div>

          {/* Right Column: Order Summary + Place Order */}
          <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-24">
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs">
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                Order Summary ({resolvedItems.length})
              </h2>

              <div className="space-y-2.5 max-h-60 overflow-y-auto no-scrollbar">
                {resolvedItems.map(({ product, qty }) => (
                  <div key={product.id} className="flex items-center gap-2.5 text-xs">
                    <ProductImage
                      source={product}
                      alt={product.name}
                      width={150}
                      fit="cover"
                      eager
                      className="w-11 h-11 rounded-lg border border-[#EAF2ED] shrink-0"
                      iconClassName="w-4 h-4"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#12221B] truncate">{product.name}</p>
                      <p className="text-[11px] text-[#6B7C74] tabular-nums">
                        {qty} × {formatPKR(product.price)}
                      </p>
                    </div>
                    <span className="font-bold text-[#0B3D2E] tabular-nums shrink-0">
                      {formatPKR(product.price * qty)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#EAF2ED] pt-3 space-y-1.5 text-xs md:text-sm">
                <div className="flex justify-between text-[#6B7C74]">
                  <span>Subtotal</span>
                  <AnimatedNumber
                    value={subtotal}
                    format={formatPKR}
                    className="font-semibold text-[#12221B]"
                  />
                </div>
                <div className="flex justify-between text-[#6B7C74]">
                  <span>Delivery Charges</span>
                  <span className="font-semibold text-[#12221B] tabular-nums">
                    {deliveryFee === 0 ? 'PKR 0 (Free)' : formatPKR(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-sm md:text-base font-bold text-[#0B3D2E] pt-1.5 border-t border-[#EAF2ED]">
                  <span>Total Payable (COD)</span>
                  <AnimatedNumber value={total} format={formatPKR} />
                </div>
              </div>

              {formError && (
                <motion.div
                  key={formError}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, x: 0 }}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, x: SHAKE_KEYFRAMES }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] rounded-xl p-3 text-xs font-medium"
                >
                  {formError}
                </motion.div>
              )}

              <Button
                type="submit"
                variant="accent"
                fullWidth
                loading={placing}
                disabled={isOffline || outOfStockItems.length > 0 || resolvedItems.length === 0}
              >
                <Lock className="w-4 h-4" />
                <span>Place COD Order · {formatPKR(total)}</span>
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
