import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

export const VAADA_EASE = [0.16, 1, 0.3, 1] as const;

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: VAADA_EASE },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: VAADA_EASE },
  },
};

export const cardContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
    },
  },
};

export const cardItemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: VAADA_EASE },
  },
};

interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter = (v) => String(Math.round(v)),
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    const start = prevValueRef.current;
    const end = value;
    if (start === end) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayValue(end);
      prevValueRef.current = end;
      return;
    }

    const duration = 450;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = start + (end - start) * eased;
      setDisplayValue(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(end);
        prevValueRef.current = end;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevValueRef.current = end;
    };
  }, [value]);

  return <span className={className}>{formatter(displayValue)}</span>;
};

interface VoiceWaveformProps {
  active: boolean;
  barCount?: number;
  colorClass?: string;
}

export const VoiceWaveform: React.FC<VoiceWaveformProps> = ({
  active,
  barCount = 5,
  colorClass = 'bg-current',
}) => {
  return (
    <span
      className="inline-flex items-center gap-0.5 h-4"
      aria-hidden="true"
    >
      {Array.from({ length: barCount }).map((_, idx) => (
        <motion.span
          key={idx}
          className={`w-0.5 rounded-full origin-center ${colorClass}`}
          animate={
            active
              ? {
                  scaleY: [0.35, 1, 0.45, 0.9, 0.35],
                }
              : { scaleY: 0.35 }
          }
          transition={
            active
              ? {
                  duration: 0.75,
                  repeat: Infinity,
                  delay: idx * 0.11,
                  ease: 'easeInOut',
                }
              : { duration: 0.15 }
          }
          style={{ height: '14px' }}
        />
      ))}
    </span>
  );
};
