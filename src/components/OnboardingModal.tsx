'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Briefcase,
  Check,
  ShoppingBag,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { BusinessType, TaxRegime } from '@/lib/types';
import { validateCompanyName } from '@/lib/company-name';

const BUSINESS_OPTIONS: Array<{
  value: BusinessType;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    value: 'loja_fisica',
    label: 'Comércio / Produção',
    desc: 'Varejo, semijoias, perfumaria, confecção e fabricação própria.',
    icon: <Store className="h-5 w-5" />,
  },
  {
    value: 'ecommerce',
    label: 'E-commerce / Marketplace',
    desc: 'Loja online, marketplaces, comissões e taxas de pagamento.',
    icon: <ShoppingBag className="h-5 w-5" />,
  },
  {
    value: 'delivery',
    label: 'Alimentação / Delivery',
    desc: 'Restaurantes, confeitarias, venda direta e aplicativos de entrega.',
    icon: <UtensilsCrossed className="h-5 w-5" />,
  },
  {
    value: 'servicos',
    label: 'Serviços / Sob Demanda',
    desc: 'Precificação por hora, projeto ou pacote com margem líquida.',
    icon: <Briefcase className="h-5 w-5" />,
  },
];

const TAX_OPTIONS: Array<{
  value: TaxRegime;
  label: string;
  suggestedRate: number;
  desc: string;
}> = [
  {
    value: 'mei',
    label: 'MEI',
    suggestedRate: 0,
    desc: 'Guia DAS fixa mensal (0% variável sobre a venda)',
  },
  {
    value: 'simples_nacional',
    label: 'Simples Nacional',
    suggestedRate: 6.0,
    desc: 'Alíquota efetiva média entre 4% e 11% (Anexo I)',
  },
  {
    value: 'lucro_presumido',
    label: 'Lucro Presumido',
    suggestedRate: 11.33,
    desc: 'PIS, COFINS, IRPJ/CSLL + ICMS/ISS médio',
  },
];

export function OnboardingModal() {
  const { organization, completeOnboarding } = useApp();
  const [step, setStep] = useState<1 | 2>(1);
  const [companyName, setCompanyName] = useState(
    organization?.name?.trim().toLowerCase() === 'minha empresa' ? '' : organization?.name || ''
  );
  const [businessType, setBusinessType] = useState<BusinessType>(
    'loja_fisica'
  );
  const [taxRegime, setTaxRegime] = useState<TaxRegime>(
    organization?.tax_regime || 'simples_nacional'
  );
  const [taxRate, setTaxRate] = useState<string>(
    String(organization?.default_tax_rate ?? 6.0)
  );
  const [saving, setSaving] = useState(false);
  const [nameError,setNameError]=useState<string|null>(null);
  const companyNameRef=useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (organization?.name) {
      setCompanyName(organization.name.trim().toLowerCase()==='minha empresa'?'':organization.name);
    }
  }, [organization?.name]);

  if (!organization || organization.onboarding_completed) return null;

  const handleSelectRegime = (regime: TaxRegime, suggested: number) => {
    setTaxRegime(regime);
    setTaxRate(String(suggested));
  };

  const handleContinue=()=>{
    const error=validateCompanyName(companyName);
    setNameError(error);
    if(error){companyNameRef.current?.focus();return;}
    setStep(2);
  };

  const handleFinish = async () => {
    const error=validateCompanyName(companyName);
    if(error){setNameError(error);setStep(1);return;}
    setSaving(true);
    try {
      const normalized = taxRate.trim().replace(',', '.');
      const parsedRate = Math.min(99, Math.max(0, Number(normalized) || 0));
      await completeOnboarding({
        name: companyName.trim(),
        business_type: businessType,
        tax_regime: taxRegime,
        default_tax_rate: parsedRate,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[24px] border border-white/80 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl sm:p-7 dark:border-white/15 dark:bg-[#1C1C1E]/95"
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#087E73]/15 px-2.5 py-0.5 text-xs font-medium text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]">
              Passo {step} de 2
            </span>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              {step === 1
                ? 'Qual é o perfil do seu negócio?'
                : 'Qual é a sua alíquota média de imposto?'}
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {step === 1
                ? 'Escolha o perfil que mais se aproxima de sua operação. As fichas de custo ficam disponíveis no simulador.'
                : 'Usaremos essa alíquota como padrão no Simulador. Os valores sugeridos são ilustrativos; confirme sua alíquota efetiva.'}
            </p>
          </div>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="onboarding-company-name" className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Nome da empresa ou loja <span className="text-zinc-500">(obrigatório)</span>
              </label>
              <input
                id="onboarding-company-name"
                ref={companyNameRef}
                type="text"
                required
                minLength={2}
                maxLength={100}
                autoComplete="organization"
                aria-invalid={!!nameError}
                aria-describedby={nameError?'onboarding-company-error':undefined}
                value={companyName}
                onChange={(e) => {setCompanyName(e.target.value);if(nameError)setNameError(validateCompanyName(e.target.value));}}
                placeholder="Ex: Loja da Ana"
                className={`glass-input w-full px-3.5 py-2.5 text-base ${nameError?'border-red-500 dark:border-red-400':''}`}
              />
              {nameError&&<p id="onboarding-company-error" role="alert" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">{nameError}</p>}
            </div>

            <div className="grid gap-3">
              {BUSINESS_OPTIONS.map((opt) => {
                const selected = businessType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setBusinessType(opt.value)}
                    className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-[#087E73] bg-[#087E73]/[0.08] ring-1 ring-[#087E73]/30 dark:border-[#5EEAD4] dark:bg-[#087E73]/[0.12] dark:ring-[#5EEAD4]/30'
                        : 'border-black/[0.08] bg-white/40 hover:bg-white/65 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        selected
                          ? 'bg-[#087E73] text-white dark:bg-[#087E73]'
                          : 'bg-black/[0.06] text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300'
                      }`}
                    >
                      {opt.icon}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {opt.desc}
                      </p>
                    </div>
                    {selected && (
                      <Check className="h-5 w-5 shrink-0 text-[#087E73] dark:text-[#5EEAD4]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleContinue}
                className="btn-apple-primary px-5 py-2.5 text-sm"
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3">
              {TAX_OPTIONS.map((opt) => {
                const selected = taxRegime === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      handleSelectRegime(opt.value, opt.suggestedRate)
                    }
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-[#087E73] bg-[#087E73]/[0.08] ring-1 ring-[#087E73]/30 dark:border-[#5EEAD4] dark:bg-[#087E73]/[0.12] dark:ring-[#5EEAD4]/30'
                        : 'border-black/[0.08] bg-white/40 hover:bg-white/65 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {opt.desc}
                      </p>
                    </div>
                    <span className="ml-4 rounded-lg bg-black/[0.06] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#1D1D1F] dark:bg-white/[0.1] dark:text-[#F5F5F7]">
                      {opt.suggestedRate.toFixed(1).replace('.', ',')}%
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Alíquota média sobre a venda (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={taxRate}
                onChange={(e) =>
                  setTaxRate(e.target.value.replace(/[^0-9.,]/g, ''))
                }
                className="glass-input w-full px-3.5 py-2.5 font-mono text-sm tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn-apple-secondary px-4 py-2.5 text-sm"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="btn-apple-primary px-5 py-2.5 text-sm"
              >
                {saving ? 'Salvando...' : 'Começar a precificar'}
                <Check className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
