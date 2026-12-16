'use client';

import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface InkRevealProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  overlayColor?: string;
  monochrome?: boolean;
}

/**
 * Organic Ink-Blot / Liquid Mask Reveal inspired by the cinematography reference video (00:11-00:13 & 00:21-00:22).
 * Uses layered organic SVG blot shapes that sweep away to unveil the monochrome film still underneath.
 */
export function InkReveal({
  src,
  alt,
  caption,
  className = '',
  overlayColor = '#E64B33',
  monochrome = true,
}: InkRevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const filterId = useId().replace(/:/g, '');

  return (
    <div className={`relative overflow-hidden bg-[#141414] ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        className={`w-full h-full object-cover transition-transform duration-1000 ${
          monochrome ? 'grayscale contrast-125' : ''
        }`}
        initial={prefersReducedMotion ? false : { scale: 1.08 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
      />

      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          initial={{ opacity: 1 }}
          whileInView={{ opacity: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.95, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <svg
            viewBox="0 0 400 300"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <filter id={`ink-${filterId}`}>
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.028"
                  numOctaves="3"
                  result="noise"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise"
                  scale="42"
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              </filter>
            </defs>
            <g filter={`url(#ink-${filterId})`} fill={overlayColor}>
              <motion.circle
                cx="90"
                cy="90"
                initial={{ r: 220 }}
                whileInView={{ r: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.circle
                cx="280"
                cy="180"
                initial={{ r: 240 }}
                whileInView={{ r: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 1.05, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.circle
                cx="180"
                cy="250"
                initial={{ r: 210 }}
                whileInView={{ r: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.95, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              />
            </g>
          </svg>
        </motion.div>
      )}

      {caption && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-[#0D0D0D]/80 backdrop-blur-xs px-3 py-1.5 border border-white/15">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#F5F7FA]">
            {caption}
          </span>
        </div>
      )}
    </div>
  );
}
