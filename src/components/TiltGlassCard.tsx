'use client';

import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

interface TiltGlassCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
  glowColorDark?: string;
}

/**
 * Card iOS Liquid Glass (rounded-[24px]) com Tilt 3D suave em 60fps
 * (mouse + touch) e brilho especular / luz gradiente reativa ao ponteiro.
 * Desativa inclinação quando prefers-reduced-motion está ativo.
 */
export function TiltGlassCard({
  children,
  className = '',
  glowColor = 'rgba(0, 113, 227, 0.16)',
  glowColorDark = 'rgba(10, 132, 255, 0.22)',
}: TiltGlassCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const pointerX = useMotionValue(28);
  const pointerY = useMotionValue(24);
  const spotlightOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24, mass: 0.6 });
  const smoothX = useSpring(pointerX, { stiffness: 220, damping: 26 });
  const smoothY = useSpring(pointerY, { stiffness: 220, damping: 26 });
  const smoothOpacity = useSpring(spotlightOpacity, { stiffness: 200, damping: 28 });

  const specularBg = useMotionTemplate`radial-gradient(280px circle at ${smoothX}% ${smoothY}%, rgba(255, 255, 255, 0.34), transparent 70%)`;
  const haloBgLight = useMotionTemplate`radial-gradient(240px circle at ${smoothX}% ${smoothY}%, ${glowColor}, transparent 72%)`;
  const haloBgDark = useMotionTemplate`radial-gradient(240px circle at ${smoothX}% ${smoothY}%, ${glowColorDark}, transparent 72%)`;

  const updateFromCoords = (clientX: number, clientY: number) => {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const xRatio = (clientX - rect.left) / rect.width;
    const yRatio = (clientY - rect.top) / rect.height;

    const clampedX = Math.max(0, Math.min(1, xRatio));
    const clampedY = Math.max(0, Math.min(1, yRatio));

    pointerX.set(clampedX * 100);
    pointerY.set(clampedY * 100);
    spotlightOpacity.set(1);

    // Subtle Apple-like 3D tilt (±6 deg)
    rawRotateY.set((clampedX - 0.5) * 11);
    rawRotateX.set((0.5 - clampedY) * 11);
  };

  const resetTilt = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    spotlightOpacity.set(0);
    pointerX.set(28);
    pointerY.set(24);
  };

  return (
    <div style={{ perspective: 1000 }} className="h-full">
      <motion.div
        ref={cardRef}
        onMouseMove={(e) => updateFromCoords(e.clientX, e.clientY)}
        onMouseLeave={resetTilt}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          if (touch) updateFromCoords(touch.clientX, touch.clientY);
        }}
        onTouchEnd={resetTilt}
        onTouchCancel={resetTilt}
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className={`glass-card-ios glass-shimmer group h-full transition-shadow duration-300 hover:shadow-[0_18px_46px_rgba(0,0,0,0.09)] dark:hover:shadow-[0_20px_52px_rgba(0,0,0,0.55)] ${className}`}
      >
        {/* Diffuse pointer-reactive gradient halo (Light & Dark) */}
        <motion.div
          aria-hidden="true"
          style={{ background: haloBgLight }}
          className="pointer-events-none absolute inset-0 opacity-90 dark:opacity-0"
        />
        <motion.div
          aria-hidden="true"
          style={{ background: haloBgDark }}
          className="pointer-events-none absolute inset-0 opacity-0 dark:opacity-90"
        />

        {/* Movable specular glass sheen */}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            style={{
              background: specularBg,
              opacity: smoothOpacity,
            }}
            className="pointer-events-none absolute inset-0 mix-blend-overlay"
          />
        )}

        <div className="relative z-10 h-full">{children}</div>
      </motion.div>
    </div>
  );
}
