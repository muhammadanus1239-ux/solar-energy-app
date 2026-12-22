import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Sun, ShoppingBag, Truck, ShieldCheck, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { ASSETS } from '../../lib/assets';
import { DURATION, EASE_OUT } from '../../lib/motion';

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const reduced = useReducedMotion();

  useEffect(() => {
    const t = setTimeout(onDone, 1400);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="flex-1 min-h-screen flex flex-col items-center justify-between bg-gradient-to-b from-[#0B3D2E] via-[#0E4B39] to-[#082E22] text-white px-6 py-12 pt-safe pb-safe relative overflow-hidden">
      <div className="w-full flex justify-end opacity-30">
        <div className="w-32 h-32 md:w-48 md:h-48 rounded-full bg-[#FFC93C]/20 blur-2xl" />
      </div>

      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="flex flex-col items-center text-center z-10 max-w-md mx-auto"
      >
        <motion.div
          animate={reduced ? undefined : { rotate: [0, 8, -8, 0] }}
          transition={reduced ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="w-24 h-24 md:w-28 md:h-28 rounded-3xl bg-gradient-to-br from-[#FFC93C] to-[#F59E0B] flex items-center justify-center shadow-[0_12px_36px_rgba(255,201,60,0.35)] mb-6"
        >
          <Sun className="w-12 h-12 md:w-14 md:h-14 text-[#0B3D2E] stroke-[2.2]" />
        </motion.div>

        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white">
          Askari Solar Energy
        </h1>
        <p className="text-sm md:text-base text-[#FFC93C] font-medium mt-1.5">
          Clean Energy. Brighter Tomorrow.
        </p>
      </motion.div>

      <div className="flex flex-col items-center gap-3 z-10">
        <div className="w-7 h-7 rounded-full border-2 border-[#FFC93C]/30 border-t-[#FFC93C] animate-spin" />
        <span className="text-xs text-white/75 tracking-wide">Loading store...</span>
      </div>
    </div>
  );
};

interface Slide {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  highlights: string[];
}

const SLIDES: Slide[] = [
  {
    title: 'Premium Solar Products',
    subtitle:
      'Browse Tier-1 solar panels, hybrid inverters, lithium batteries, and complete home kits in PKR.',
    icon: <Sun className="w-8 h-8 text-[#0B3D2E]" />,
    highlights: ['Longi, Jinko & Canadian Solar', 'Verified Specs & Official Warranty'],
  },
  {
    title: 'Easy Cash on Delivery',
    subtitle:
      'Order in seconds with transparent PKR pricing and pay Cash on Delivery right at your doorstep.',
    icon: <ShoppingBag className="w-8 h-8 text-[#0B3D2E]" />,
    highlights: ['Cash on Delivery Across Pakistan', 'No Hidden Charges'],
  },
  {
    title: 'Real-Time Order Tracking',
    subtitle:
      'Follow every step from order confirmation and dispatch to doorstep cash collection.',
    icon: <Truck className="w-8 h-8 text-[#0B3D2E]" />,
    highlights: ['Live Status Updates', 'Direct Call & WhatsApp Support'],
  },
];

export const OnboardingScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <div className="flex-1 min-h-screen bg-[#0B3D2E] text-white flex flex-col md:items-center md:justify-center md:p-8">
      <div className="flex-1 md:flex-none w-full md:max-w-[920px] flex flex-col md:grid md:grid-cols-2 md:rounded-[28px] md:overflow-hidden md:bg-[#0E4B39] md:border md:border-white/15 md:shadow-2xl">
        {/* Hero Image Panel */}
        <div className="relative h-[44vh] min-h-[260px] md:h-auto md:min-h-[480px] shrink-0">
          <img
            src={ASSETS.heroSolarHome}
            alt="Askari Solar Energy Rooftop"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B3D2E]/65 via-[#0B3D2E]/35 to-[#0B3D2E] md:bg-gradient-to-r md:from-[#0B3D2E]/50 md:via-transparent md:to-[#0E4B39]/90" />

          <div className="absolute top-4 left-4 right-4 pt-safe md:pt-0 flex items-center justify-between">
            <BrandLogo variant="light" size="sm" />
            <button
              type="button"
              onClick={onComplete}
              className="md:hidden min-h-[44px] px-3.5 py-1.5 rounded-xl bg-white/15 text-xs font-medium text-white backdrop-blur-xs transition-colors cursor-pointer"
            >
              Skip
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              transition={{ duration: DURATION.fast, ease: EASE_OUT }}
              className="absolute bottom-4 left-6 w-14 h-14 rounded-2xl bg-[#FFC93C] flex items-center justify-center shadow-lg"
            >
              {slide.icon}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Slide Copy & Controls */}
        <div className="flex-1 flex flex-col justify-between px-6 pt-4 pb-8 pb-safe md:p-10 gap-6">
          <div className="hidden md:flex justify-end">
            <button
              type="button"
              onClick={onComplete}
              className="px-3.5 py-1.5 rounded-xl bg-white/12 md:hover:bg-white/20 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Skip
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: DURATION.fast, ease: EASE_OUT }}
              className="space-y-3.5"
            >
              <h2 className="font-display text-2xl md:text-3xl font-bold leading-tight text-white">
                {slide.title}
              </h2>
              <p className="text-sm md:text-base text-white/85 leading-relaxed">
                {slide.subtitle}
              </p>

              <div className="pt-2 space-y-2.5">
                {slide.highlights.map((h) => (
                  <div
                    key={h}
                    className="flex items-center gap-2.5 text-xs md:text-sm text-[#FFC93C] font-medium"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[#10B981]" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="space-y-4">
            <div className="flex items-center gap-1">
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setIndex(i)}
                  className="min-w-[28px] min-h-[28px] flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`block h-2 rounded-full transition-[background-color,transform] duration-200 ${
                      i === index ? 'w-6 scale-x-110 bg-[#FFC93C]' : 'w-2 bg-white/30'
                    }`}
                  />
                </button>
              ))}
            </div>

            <Button
              variant="accent"
              fullWidth
              onClick={() => {
                if (isLast) onComplete();
                else setIndex((i) => i + 1);
              }}
            >
              <span>{isLast ? 'Get Started' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
