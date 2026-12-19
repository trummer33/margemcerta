'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function ToastContainer() {
  const { toasts, removeToast } = useApp();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const iconMap = {
            success: (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#30D158]" />
            ),
            error: (
              <XCircle className="h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#FF453A]" />
            ),
            warning: (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] dark:text-[#FFD60A]" />
            ),
            info: (
              <Info className="h-4 w-4 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
            ),
          };

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="glass-panel pointer-events-auto flex items-start gap-3 p-3.5"
            >
              <div className="mt-0.5">{iconMap[toast.type]}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:hover:bg-white/10 dark:hover:text-[#F5F5F7]"
                aria-label="Fechar notificação"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
