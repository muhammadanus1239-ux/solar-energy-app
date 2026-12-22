import React from 'react';
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  ExternalLink,
  ShieldCheck,
  Award,
  Truck,
} from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { CONTACT_INFO, buildWhatsAppUrl } from '../../config/contact';
import { isCapacitorNative, openExternalUrl } from '../../lib/capacitor';

const TikTokIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298 0 .593.048.877.141V9.4a6.33 6.33 0 0 0-.877-.061A6.34 6.34 0 0 0 3 15.67 6.34 6.34 0 0 0 9.34 22a6.34 6.34 0 0 0 6.34-6.34V8.76a8.26 8.26 0 0 0 4.83 1.55V6.86a4.85 4.85 0 0 1-.92-.17z" />
  </svg>
);

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46H16.7V4.95c-.3-.04-1.32-.13-2.5-.13-2.48 0-4.18 1.51-4.18 4.29V11H7.3v3h2.72v8h3.48z" />
  </svg>
);

export const ContactScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const whatsappUrl = buildWhatsAppUrl(
    'Assalam o Alaikum, I need help with Askari Solar Energy.'
  );

  const handleExternalClick = (url: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isCapacitorNative()) {
      e.preventDefault();
      openExternalUrl(url);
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
          Contact & About Askari
        </h1>
      </div>

      <div className="p-4 md:px-0 md:py-5 max-w-4xl w-full mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start">
          <div className="md:col-span-6 bg-gradient-to-br from-[#0B3D2E] to-[#135A45] text-white rounded-[20px] p-5 md:p-6 space-y-4">
            <BrandLogo variant="light" size="md" />
            <p className="text-xs font-semibold text-[#FFC93C] tracking-wide">
              {CONTACT_INFO.companyName}
            </p>
            <p className="text-xs md:text-sm text-white/85 leading-relaxed">
              {CONTACT_INFO.companyName} provides Tier-1 solar panels, hybrid inverters, lithium &amp; tubular batteries, and turnkey residential solar kits across Pakistan with reliable Cash on Delivery.
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="bg-white/10 rounded-xl p-2.5 text-center">
                <ShieldCheck className="w-4 h-4 text-[#FFC93C] mx-auto mb-1" />
                <span className="text-[10px] md:text-[11px] font-medium block">
                  Official Warranty
                </span>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5 text-center">
                <Award className="w-4 h-4 text-[#FFC93C] mx-auto mb-1" />
                <span className="text-[10px] md:text-[11px] font-medium block">
                  Tier-1 Genuine
                </span>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5 text-center">
                <Truck className="w-4 h-4 text-[#FFC93C] mx-auto mb-1" />
                <span className="text-[10px] md:text-[11px] font-medium block">
                  COD Nationwide
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-6 space-y-4">
            {/* Call & WhatsApp Primary Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <a
                href={CONTACT_INFO.phoneTel}
                className="bg-white rounded-[16px] p-4 border border-[#DCE7E0] flex flex-col items-center text-center gap-2 md:hover:border-[#10B981] transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center">
                  <Phone className="w-5 h-5" />
                </div>
                <span className="text-xs md:text-sm font-bold text-[#12221B]">Call Us</span>
                <span className="text-[11px] text-[#6B7C74] tabular-nums">
                  {CONTACT_INFO.phoneDisplay}
                </span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleExternalClick(whatsappUrl)}
                className="bg-white rounded-[16px] p-4 border border-[#DCE7E0] flex flex-col items-center text-center gap-2 md:hover:border-[#10B981] transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <span className="text-xs md:text-sm font-bold text-[#12221B]">
                  WhatsApp
                </span>
                <span className="text-[11px] text-[#6B7C74] tabular-nums">
                  {CONTACT_INFO.whatsappDisplay}
                </span>
              </a>
            </div>

            {/* Social Media Tappable Rows */}
            <div className="bg-white rounded-[16px] border border-[#EAF2ED] divide-y divide-[#EAF2ED] overflow-hidden">
              <a
                href={CONTACT_INFO.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleExternalClick(CONTACT_INFO.tiktokUrl)}
                className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 md:hover:bg-[#F4F8F5] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#12221B] text-white flex items-center justify-center shrink-0">
                    <TikTokIcon className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs md:text-sm font-bold text-[#12221B]">TikTok</p>
                    <p className="text-[11px] text-[#6B7C74] truncate">
                      {CONTACT_INFO.tiktokHandle}
                    </p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#6B7C74] shrink-0" />
              </a>

              <a
                href={CONTACT_INFO.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleExternalClick(CONTACT_INFO.facebookUrl)}
                className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 md:hover:bg-[#F4F8F5] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#1877F2]/10 text-[#1877F2] flex items-center justify-center shrink-0">
                    <FacebookIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs md:text-sm font-bold text-[#12221B]">Facebook</p>
                    <p className="text-[11px] text-[#6B7C74] truncate">
                      {CONTACT_INFO.facebookHandle}
                    </p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#6B7C74] shrink-0" />
              </a>
            </div>

            {/* Branch Address & Working Hours */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 text-xs md:text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#12221B]">Branch Address</p>
                  <p className="text-[#6B7C74] mt-0.5">{CONTACT_INFO.address}</p>
                  <p className="text-[#0B3D2E] font-medium mt-1 tabular-nums">
                    Phone: {CONTACT_INFO.phoneDisplay}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-2 border-t border-[#EAF2ED]">
                <Clock className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#12221B]">Working Hours</p>
                  <p className="text-[#6B7C74] mt-0.5">{CONTACT_INFO.hours}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
