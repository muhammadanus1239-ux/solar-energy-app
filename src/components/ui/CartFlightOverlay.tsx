import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EASE_OUT } from '../../lib/motion';

export interface CartFlightItem {
  id: string;
  imageUrl: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export function findVisibleCartTargetRect(): DOMRect | null {
  try {
    const targets = document.querySelectorAll<HTMLElement>('[data-cart-target]');
    for (const el of targets) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return rect;
      }
    }
  } catch {
    // ignore DOM query failures
  }
  return null;
}

interface CartFlightOverlayProps {
  flights: CartFlightItem[];
  onComplete: (id: string) => void;
}

export const CartFlightOverlay: React.FC<CartFlightOverlayProps> = ({
  flights,
  onComplete,
}) => {
  const reduced = useReducedMotion();

  if (reduced || flights.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[70] overflow-hidden"
    >
      {flights.map((f) => (
        <FlightChip key={f.id} flight={f} onComplete={onComplete} />
      ))}
    </div>
  );
};

const FlightChip: React.FC<{
  flight: CartFlightItem;
  onComplete: (id: string) => void;
}> = ({ flight, onComplete }) => {
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!done) {
        setDone(true);
        onComplete(flight.id);
      }
    }, 380);
    return () => clearTimeout(t);
  }, [flight.id, done, onComplete]);

  const dx = flight.endX - flight.startX;
  const dy = flight.endY - flight.startY;
  // Curved arc midpoint: lift upward slightly while moving horizontally
  const midX = dx * 0.45;
  const arcPeakY = Math.min(dy * 0.35, -36);

  return (
    <motion.div
      style={{
        position: 'fixed',
        left: flight.startX - 22,
        top: flight.startY - 22,
        width: 44,
        height: 44,
        willChange: 'transform, opacity',
      }}
      initial={{ x: 0, y: 0, scale: 1, opacity: 0.96 }}
      animate={{
        x: [0, midX, dx],
        y: [0, arcPeakY, dy],
        scale: [1, 0.85, 0.34],
        opacity: [0.96, 0.95, 0.2],
      }}
      transition={{
        duration: 0.36,
        times: [0, 0.42, 1],
        ease: EASE_OUT,
      }}
      className="rounded-full bg-white border-2 border-[#10B981] shadow-lg overflow-hidden flex items-center justify-center p-1"
    >
      {flight.imageUrl ? (
        <img
          src={flight.imageUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain rounded-full"
        />
      ) : (
        <span className="w-4 h-4 rounded-full bg-[#FFC93C]" />
      )}
    </motion.div>
  );
};
