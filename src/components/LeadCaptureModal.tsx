'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, MessageSquare, Send, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { CommercialLead } from '@/lib/types';

export function LeadCaptureModal() {
  const {
    leadModalOpen,
    leadModalPlan,
    closeLeadModal,
    submitCommercialLead,
    organization,
    user,
  } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [plan, setPlan] =
    useState<CommercialLead['plan_interest']>(leadModalPlan);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setPlan(leadModalPlan);
  }, [leadModalPlan]);

  useEffect(() => {
    if (leadModalOpen) {
      setSubmitted(false);
      if (organization?.name && !companyName) {
        setCompanyName(organization.name);
      }
      if (user?.email && !user.email.startsWith('demo@') && !email) {
        setEmail(user.email);
      }
    }
  }, [leadModalOpen, organization?.name, user?.email, companyName, email]);

  if (!leadModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitting(true);
    const ok = await submitCommercialLead({
      name: name.trim(),
      email: email.trim(),
      whatsapp: whatsapp.trim(),
      company_name: companyName.trim() || 'Minha Empresa',
      plan_interest: plan,
    });
    setSubmitting(false);
    if (ok) {
      setSubmitted(true);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="glass-panel w-full max-w-md p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0071E3]/12 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                Falar com o Comercial
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Ative sua conta completa com onboarding assistido.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeLeadModal}
            className="rounded-xl p-1.5 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#16A34A]/12 text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Contato registrado com sucesso!
            </h3>
            <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              Um especialista da equipe MargemCerta entrará em contato para
              liberar seu plano e importar seu catálogo.
            </p>
            <button
              type="button"
              onClick={closeLeadModal}
              className="btn-apple-primary mt-6 w-full py-2.5 text-xs"
            >
              Voltar para a plataforma
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Seu nome *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Rafael Mendes"
                className="glass-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  E-mail corporativo *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@empresa.com.br"
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Empresa / Loja
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Nome do negócio"
                  className="glass-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Plano de interesse
                </label>
                <select
                  value={plan}
                  onChange={(e) =>
                    setPlan(e.target.value as CommercialLead['plan_interest'])
                  }
                  className="glass-input w-full px-3 py-2 text-sm"
                >
                  <option value="essencial">Essencial (R$ 79/mês)</option>
                  <option value="pro">Pro (R$ 169/mês)</option>
                  <option value="multi_loja">Multi-Loja (R$ 349/mês)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-apple-primary mt-2 w-full py-2.5 text-sm"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Enviando...' : 'Solicitar ativação comercial'}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
