import React, { useState } from 'react';
import { Download, Smartphone, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'card',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never show when already installed as standalone PWA or running in Capacitor native shell
  if (isInstalled) {
    return null;
  }

  // Only render when browser supports prompt install or user is on iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleAction}
          aria-label="Install Askari Solar App"
          title="Install Askari Solar App"
          className="h-9 px-3 rounded-xl bg-[#FFC93C] hover:bg-[#FFD859] text-[#0B3D2E] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.4]" />
          <span className="hidden lg:inline">Install App</span>
          <span className="lg:hidden">Install</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="w-full bg-white rounded-[16px] border border-[#10B981]/35 p-4 flex items-center justify-between gap-3 text-left shadow-2xs hover:bg-[#F4F8F5] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0B3D2E] text-[#FFC93C] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs md:text-sm font-bold text-[#12221B] truncate">
                {isIOS ? 'Install Askari Solar on iPhone' : 'Install Askari Solar App'}
              </p>
              <p className="text-[11px] text-[#6B7C74] truncate">
                {isIOS
                  ? 'Add to your Home Screen for quick app access'
                  : 'Fast access from your home screen'}
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold shrink-0 inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" />
            Install
          </span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full max-w-sm rounded-[20px] bg-white border border-[#DCE7E0] p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#0B3D2E] text-[#FFC93C] flex items-center justify-center shrink-0">
                  <Share className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="ios-install-title"
                    className="font-display text-base font-bold text-[#12221B]"
                  >
                    Install Askari Solar
                  </h3>
                  <p className="text-xs text-[#6B7C74]">iPhone &amp; iPad Safari</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="w-8 h-8 rounded-lg text-[#6B7C74] hover:bg-[#EAF2ED] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-[#12221B] bg-[#F4F8F5] rounded-xl p-3.5 border border-[#DCE7E0]">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#0B3D2E] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Tap the <strong>Share</strong> icon in the Safari toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#0B3D2E] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#0B3D2E] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  Tap <strong>Add</strong> in the top-right corner to install.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
