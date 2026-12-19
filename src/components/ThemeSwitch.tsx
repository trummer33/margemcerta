'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { ThemePreference } from '@/context/AppContext';

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: 'system', label: 'Sistema', Icon: Monitor },
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Escuro', Icon: Moon },
];

interface ThemeSwitchProps {
  compact?: boolean;
  layoutGroup?: string;
}

export function ThemeSwitch({
  compact = false,
  layoutGroup = 'theme-pill',
}: ThemeSwitchProps) {
  const { themePreference, setThemePreference } = useApp();

  return (
    <div
      role="radiogroup"
      aria-label="Tema da interface"
      className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.04] p-0.5 dark:border-white/[0.12] dark:bg-white/[0.06]"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = themePreference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`Tema ${label}`}
            title={`Tema: ${label}`}
            onClick={() => setThemePreference(value)}
            className={`relative inline-flex items-center justify-center gap-1 rounded-full transition-colors ${
              compact ? 'h-7 w-7' : 'px-2.5 py-1 text-[11px] font-medium'
            } ${
              active
                ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                : 'text-zinc-500 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutGroup}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-white/90 shadow-sm dark:bg-white/[0.16]"
              />
            )}
            <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
            {!compact && <span className="relative z-10">{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
