'use client';

import React, { useEffect, useState } from 'react';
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
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                Falar com o Comercial
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ative sua conta completa com onboarding assistido.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeLeadModal}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Contato registrado com sucesso!
            </h3>
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Um especialista da equipe MargemCerta entrará em contato para
              liberar seu plano e importar seu catálogo.
            </p>
            <button
              type="button"
              onClick={closeLeadModal}
              className="mt-6 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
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
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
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
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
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
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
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
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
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
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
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
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Enviando...' : 'Solicitar ativação comercial'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
