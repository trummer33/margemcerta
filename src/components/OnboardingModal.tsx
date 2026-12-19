'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ShoppingBag,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { BusinessType, TaxRegime } from '@/lib/types';

const BUSINESS_OPTIONS: Array<{
  value: BusinessType;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    value: 'delivery',
    label: 'Delivery / Restaurante',
    desc: 'iFood, Rappi, balcão e WhatsApp com ficha técnica e embalagem.',
    icon: <UtensilsCrossed className="h-5 w-5" />,
  },
  {
    value: 'loja_fisica',
    label: 'Loja Física / Varejo',
    desc: 'Taxas de maquininha, antecipação de recebíveis e ponto fixo.',
    icon: <Store className="h-5 w-5" />,
  },
  {
    value: 'ecommerce',
    label: 'E-commerce / Marketplace',
    desc: 'Mercado Livre, Shopee, taxas fixas por pedido e frete.',
    icon: <ShoppingBag className="h-5 w-5" />,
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
    organization?.name || 'Minha Empresa'
  );
  const [businessType, setBusinessType] = useState<BusinessType>(
    organization?.business_type || 'delivery'
  );
  const [taxRegime, setTaxRegime] = useState<TaxRegime>(
    organization?.tax_regime || 'simples_nacional'
  );
  const [taxRate, setTaxRate] = useState<string>(
    String(organization?.default_tax_rate ?? 6.0)
  );
  const [saving, setSaving] = useState(false);

  if (!organization || organization.onboarding_completed) return null;

  const handleSelectRegime = (regime: TaxRegime, suggested: number) => {
    setTaxRegime(regime);
    setTaxRate(String(suggested));
  };

  const handleFinish = async () => {
    setSaving(true);
    const normalized = taxRate.trim().replace(',', '.');
    const parsedRate = Math.min(99, Math.max(0, Number(normalized) || 0));
    await completeOnboarding({
      name: companyName.trim() || 'Minha Empresa',
      business_type: businessType,
      tax_regime: taxRegime,
      default_tax_rate: parsedRate,
    });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-500">
              Passo {step} de 2
            </span>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {step === 1
                ? 'Qual é o perfil do seu negócio?'
                : 'Qual é a sua alíquota média de imposto?'}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {step === 1
                ? 'Personalizamos os presets de taxas e simulações para a sua operação.'
                : 'Usaremos essa alíquota como padrão no Simulador Cirúrgico.'}
            </p>
          </div>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Nome da empresa ou loja
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex: Burger House ou Loja Prime"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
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
                        ? 'border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/30'
                        : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        selected
                          ? 'bg-emerald-500 text-white'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400'
                      }`}
                    >
                      {opt.icon}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {opt.desc}
                      </p>
                    </div>
                    {selected && (
                      <Check className="h-5 w-5 text-emerald-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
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
                        ? 'border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/30'
                        : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {opt.desc}
                      </p>
                    </div>
                    <span className="ml-4 rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      {opt.suggestedRate.toFixed(1).replace('.', ',')}%
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Alíquota média sobre a venda (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={taxRate}
                onChange={(e) =>
                  setTaxRate(e.target.value.replace(/[^0-9.,]/g, ''))
                }
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Começar a precificar'}
                <Check className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
