'use client';

import { useEffect, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

export function CustomCursor() {
  const prefersReducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const rawScale = useMotionValue(1);
  const rawOpacity = useMotionValue(0);

  const x = useSpring(rawX, { stiffness: 550, damping: 35, mass: 0.35 });
  const y = useSpring(rawY, { stiffness: 550, damping: 35, mass: 0.35 });
  const scale = useSpring(rawScale, { stiffness: 450, damping: 30, mass: 0.3 });

  useEffect(() => {
    if (prefersReducedMotion) return;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) return;

    setEnabled(true);

    let isHovering = false;

    const onMove = (e: MouseEvent) => {
      rawX.set(e.clientX - 4);
      rawY.set(e.clientY - 4);
      if (rawOpacity.get() === 0) {
        rawOpacity.set(1);
      }
      const target = e.target as HTMLElement | null;
      const nextHovering = Boolean(
        target?.closest('a, button, input, select, textarea, [role="button"]')
      );
      if (nextHovering !== isHovering) {
        isHovering = nextHovering;
        rawScale.set(nextHovering ? 3 : 1);
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [prefersReducedMotion, rawOpacity, rawScale, rawX, rawY]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 z-[70] w-2 h-2 pointer-events-none rounded-full mix-blend-difference bg-white will-change-transform"
      style={{ x, y, scale, opacity: rawOpacity }}
    />
  );
}
