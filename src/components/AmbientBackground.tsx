import React from 'react';

/** Fundo estático leve, sem layers animadas nem filtros de desfoque. */
export function AmbientBackground() {
  return <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 -z-10 bg-[#F7F8F5] dark:bg-[#0B0B0D]" />;
}
