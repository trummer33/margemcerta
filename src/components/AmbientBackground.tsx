'use client';

import React from 'react';

/**
 * Camada fixa de pontos de luz / orbes radiais semeados em alturas variadas
 * para dar profundidade real ao vidro (Liquid Glass) ao longo de toda a rolagem.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="ambient-background no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F5F5F7] transition-colors duration-300 dark:bg-[#0B0B0D]"
    >
      {/* Light Mode — Seeded Orbs (cobalt, indigo, cyan, lavender) */}
      <div className="orb-drift-a absolute -top-28 -left-24 h-[520px] w-[520px] rounded-full bg-[#93C5FD] opacity-35 blur-3xl transition-opacity duration-500 dark:opacity-0" />
      <div className="orb-drift-b absolute top-[22%] -right-24 h-[460px] w-[460px] rounded-full bg-[#C4B5FD] opacity-35 blur-3xl transition-opacity duration-500 dark:opacity-0" />
      <div className="orb-drift-c absolute top-[54%] left-[12%] h-[420px] w-[420px] rounded-full bg-[#7DD3FC] opacity-30 blur-3xl transition-opacity duration-500 dark:opacity-0" />
      <div className="orb-drift-a absolute -bottom-28 right-[14%] h-[480px] w-[480px] rounded-full bg-[#A5B4FC] opacity-35 blur-3xl transition-opacity duration-500 dark:opacity-0" />

      {/* Dark Mode — Seeded Orbs (deep cobalt, indigo, cyan, violet) */}
      <div className="orb-drift-a absolute -top-28 -left-24 h-[540px] w-[540px] rounded-full bg-[#1D4ED8] opacity-0 blur-3xl transition-opacity duration-500 dark:opacity-25" />
      <div className="orb-drift-b absolute top-[22%] -right-24 h-[480px] w-[480px] rounded-full bg-[#4338CA] opacity-0 blur-3xl transition-opacity duration-500 dark:opacity-25" />
      <div className="orb-drift-c absolute top-[54%] left-[12%] h-[440px] w-[440px] rounded-full bg-[#0284C7] opacity-0 blur-3xl transition-opacity duration-500 dark:opacity-20" />
      <div className="orb-drift-a absolute -bottom-28 right-[14%] h-[500px] w-[500px] rounded-full bg-[#5B21B6] opacity-0 blur-3xl transition-opacity duration-500 dark:opacity-25" />
    </div>
  );
}
