'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Download,
  Plus,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SupportProductConsent } from '@/components/SupportProductConsent';
import { ChannelBadge } from '@/components/ChannelBadge';
import { useApp } from '@/context/AppContext';
import { formatBRL, formatPercent } from '@/lib/pricing';
import { subscriptionAccess } from '@/lib/renewal';
import type { BusinessType, TaxRegime } from '@/lib/types';

export default function ConfiguracoesPage() {
  const router = useRouter();
  const {
    user,
    isDemoMode,
    organization,
    organizations,
    switchOrganization,
    createOrganization,
    products,
    channels,
    fixedCosts,
    totalMonthlyFixedCosts,
    allocatedFixedCostPerUnit,
    updateOrganization,
    addFixedCost,
    updateFixedCost,
    deleteFixedCost,
    addChannel,
    updateChannel,
    deleteChannel,
    deleteAccount,
    addToast,
  } = useApp();
  const canAddOrganization = !isDemoMode && organizations.some((org) => org.plan_tier === 'multi_loja' && subscriptionAccess(org.subscription_status, org.current_period_end, org.billing_cycle));

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showNewOrgForm, setShowNewOrgForm] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgType, setNewOrgType] = useState<BusinessType>('delivery');
  const [newOrgRegime, setNewOrgRegime] =
    useState<TaxRegime>('simples_nacional');
  const [newOrgTax, setNewOrgTax] = useState('6');
  const [creatingOrg, setCreatingOrg] = useState(false);

  // Organization Profile State
  const [orgName, setOrgName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>('delivery');
  const [taxRegime, setTaxRegime] = useState<TaxRegime>('simples_nacional');
  const [defaultTaxRate, setDefaultTaxRate] = useState(6.0);
  const [includeAllocation, setIncludeAllocation] = useState(false);
  const [monthlySalesEstimate, setMonthlySalesEstimate] = useState(500);

  // New Fixed Cost Form
  const [newCostName, setNewCostName] = useState('');
  const [newCostCategory, setNewCostCategory] = useState('Infraestrutura');
  const [newCostAmount, setNewCostAmount] = useState('');

  // New Channel Form
  const [newChName, setNewChName] = useState('');
  const [newChCommission, setNewChCommission] = useState('15');
  const [newChPayment, setNewChPayment] = useState('3.5');
  const [newChAnticipation] = useState('0');
  const [newChFixed, setNewChFixed] = useState('0');

  useEffect(() => {
    if (!organization) return;
    setOrgName(organization.name);
    setBusinessType(organization.business_type);
    setTaxRegime(organization.tax_regime);
    setDefaultTaxRate(organization.default_tax_rate);
    setIncludeAllocation(organization.include_fixed_cost_allocation);
    setMonthlySalesEstimate(organization.monthly_sales_estimate);
  }, [organization]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateOrganization({
      name: orgName.trim() || 'Minha Empresa',
      business_type: businessType,
      tax_regime: taxRegime,
      default_tax_rate: Math.min(99, Math.max(0, defaultTaxRate)),
      include_fixed_cost_allocation: includeAllocation,
      monthly_sales_estimate: Math.max(1, monthlySalesEstimate),
    });
  };

  const handleAddFixedCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCostName.trim()) return;
    await addFixedCost({
      name: newCostName.trim(),
      category: newCostCategory,
      monthly_amount: Math.max(0, Number(newCostAmount) || 0),
      active: true,
    });
    setNewCostName('');
    setNewCostAmount('');
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChName.trim()) return;
    const slug = newChName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    await addChannel({
      name: newChName.trim(),
      slug: `${slug}-${Date.now().toString().slice(-3)}`,
      commission_rate: Math.max(0, Number(newChCommission) || 0),
      payment_fee_rate: Math.max(0, Number(newChPayment) || 0),
      anticipation_fee_rate: Math.max(0, Number(newChAnticipation) || 0),
      fixed_fee: Math.max(0, Number(newChFixed) || 0),
      color: '#10B981',
      is_default: false,
    });
    setNewChName('');
  };

  return (
    <AppShell>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Gerencie custos fixos mensais e personalize as taxas dos seus canais.
        </p>
      </div>

      <div className="space-y-6">
        {!isDemoMode && organization && <SupportProductConsent key={organization.id} organizationId={organization.id} companyName={organization.name}/>}
        {/* Section 1: Organization & Tax Profile */}
        <form onSubmit={handleSaveOrg} className="glass-panel p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-[#0071E3]/10 p-2 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Perfil Tributário & Rateio Automático
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Alíquota padrão aplicada em novas simulações e rateio de
                  custos fixos.
                </p>
              </div>
            </div>
            <button type="submit" className="btn-apple-primary px-4 py-2 text-xs">
              <Save className="h-3.5 w-3.5" />
              Salvar Perfil
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Nome da Empresa
              </label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="glass-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Tipo de Negócio
              </label>
              <select
                value={businessType}
                onChange={(e) =>
                  setBusinessType(e.target.value as BusinessType)
                }
                className="glass-input w-full px-3 py-2 text-sm"
              >
                <option value="delivery">Delivery / Restaurante</option>
                <option value="loja_fisica">Loja Física / Varejo</option>
                <option value="ecommerce">E-commerce / Marketplace</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Regime Tributário
              </label>
              <select
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value as TaxRegime)}
                className="glass-input w-full px-3 py-2 text-sm"
              >
                <option value="mei">MEI</option>
                <option value="simples_nacional">Simples Nacional</option>
                <option value="lucro_presumido">Lucro Presumido</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Imposto Médio Padrão (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={defaultTaxRate}
                onChange={(e) =>
                  setDefaultTaxRate(Math.max(0, Number(e.target.value) || 0))
                }
                className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Fixed cost allocation toggle */}
          <div className="glass-subpanel mt-5 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={includeAllocation}
                onChange={(e) => setIncludeAllocation(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-[#0071E3] dark:accent-[#0A84FF]"
              />
              <div>
                <span className="block text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Ativar rateio automático de custos fixos por unidade
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Soma{' '}
                  <strong className="font-mono tabular-nums text-[#0071E3] dark:text-[#0A84FF]">
                    {formatBRL(
                      includeAllocation
                        ? totalMonthlyFixedCosts /
                            Math.max(1, monthlySalesEstimate)
                        : 0
                    )}
                    /un
                  </strong>{' '}
                  ao custo unitário no Simulador e Catálogo (atual:{' '}
                  <span className="font-mono tabular-nums">
                    {formatBRL(allocatedFixedCostPerUnit)}/un
                  </span>
                  ).
                </span>
              </div>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Vendas/mês base:
              </span>
              <input
                type="number"
                min="1"
                value={monthlySalesEstimate}
                onChange={(e) =>
                  setMonthlySalesEstimate(
                    Math.max(1, Number(e.target.value) || 1)
                  )
                }
                className="glass-input w-24 px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </div>
          </div>
        </form>

        {/* Section 2: Monthly Fixed Costs */}
        <div className="glass-panel p-6">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-[#D97706]/10 p-2 text-[#D97706] dark:bg-[#FFD60A]/15 dark:text-[#FFD60A]">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Custos Fixos Mensais
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Usados no cálculo do Ponto de Equilíbrio Unitário e rateio
                  opcional.
                </p>
              </div>
            </div>
            <div className="glass-subpanel px-4 py-2">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Total Mensal Ativo:{' '}
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {formatBRL(totalMonthlyFixedCosts)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {fixedCosts.map((cost) => (
              <div
                key={cost.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={cost.active}
                    onChange={(e) =>
                      updateFixedCost(cost.id, { active: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-[#0071E3] dark:accent-[#0A84FF]"
                  />
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        cost.active
                          ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                          : 'text-zinc-400 line-through'
                      }`}
                    >
                      {cost.name}
                    </p>
                    <p className="text-xs text-zinc-500">{cost.category}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="10"
                    min="0"
                    value={cost.monthly_amount}
                    onChange={(e) =>
                      updateFixedCost(cost.id, {
                        monthly_amount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="glass-input w-28 px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => deleteFixedCost(cost.id)}
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
                    aria-label="Excluir custo fixo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddFixedCost}
            className="mt-4 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-4 sm:grid-cols-12 dark:border-white/[0.08]"
          >
            <input
              type="text"
              placeholder="Novo custo (ex: Contador, Marketing fixo...)"
              value={newCostName}
              onChange={(e) => setNewCostName(e.target.value)}
              className="glass-input px-3 py-2 text-sm sm:col-span-5"
            />
            <select
              value={newCostCategory}
              onChange={(e) => setNewCostCategory(e.target.value)}
              className="glass-input px-3 py-2 text-sm sm:col-span-3"
            >
              <option value="Infraestrutura">Infraestrutura</option>
              <option value="Utilidades">Utilidades</option>
              <option value="Pessoal">Pessoal</option>
              <option value="Software">Software</option>
              <option value="Operacional">Operacional</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Valor R$"
              value={newCostAmount}
              onChange={(e) => setNewCostAmount(e.target.value)}
              className="glass-input px-3 py-2 font-mono text-sm tabular-nums sm:col-span-2"
            />
            <button
              type="submit"
              className="btn-apple-secondary px-3 py-2 text-xs sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar
            </button>
          </form>
        </div>

        {/* Section 3: Sales Channel Presets */}
        <div className="glass-panel p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="rounded-xl bg-[#0071E3]/10 p-2 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                Presets de Canais de Venda & Taxas
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Edite as alíquotas de iFood, Mercado Livre, Shopee e maquininhas
                de acordo com seu contrato.
              </p>
            </div>
          </div>

          <div className="sm:overflow-x-auto">
            <table className="table-cards w-full text-left text-sm sm:min-w-[700px]">
              <thead>
                <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                  <th className="py-2.5 pr-3">Canal</th>
                  <th className="py-2.5 px-2">Comissão (%)</th>
                  <th className="py-2.5 px-2">Pgto / Cartão (%)</th>
                  <th className="py-2.5 px-2">Antecipação (%)</th>
                  <th className="py-2.5 px-2">Taxa Fixa (R$)</th>
                  <th className="py-2.5 px-2">Total %</th>
                  <th className="py-2.5 pl-2 text-right">Remover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {channels.map((ch) => {
                  const totalRate =
                    ch.commission_rate +
                    ch.payment_fee_rate +
                    ch.anticipation_fee_rate;
                  return (
                    <tr key={ch.id}>
                      <td data-cell="main" className="py-3 pr-3 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        <div className="flex items-center gap-2.5">
                          <ChannelBadge
                            slug={ch.slug}
                            name={ch.name}
                            size="sm"
                          />
                          <span>{ch.name}</span>
                        </div>
                      </td>
                      <td data-label="Comissão (%)" className="py-3 px-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="90"
                          value={ch.commission_rate}
                          onChange={(e) =>
                            updateChannel(ch.id, {
                              commission_rate: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="glass-input w-20 px-2 py-1 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td data-label="Pgto / Cartão (%)" className="py-3 px-2">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="30"
                          value={ch.payment_fee_rate}
                          onChange={(e) =>
                            updateChannel(ch.id, {
                              payment_fee_rate: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="glass-input w-20 px-2 py-1 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td data-label="Antecipação (%)" className="py-3 px-2">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="30"
                          value={ch.anticipation_fee_rate}
                          onChange={(e) =>
                            updateChannel(ch.id, {
                              anticipation_fee_rate: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="glass-input w-20 px-2 py-1 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td data-label="Taxa fixa (R$)" className="py-3 px-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={ch.fixed_fee}
                          onChange={(e) =>
                            updateChannel(ch.id, {
                              fixed_fee: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="glass-input w-20 px-2 py-1 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td data-label="Total %" className="py-3 px-2 font-mono text-xs font-semibold tabular-nums text-[#D97706] dark:text-[#FFD60A]">
                        {formatPercent(totalRate)}
                      </td>
                      <td data-cell="actions" className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteChannel(ch.id)}
                          disabled={channels.length <= 1}
                          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-[#DC2626]/10 hover:text-[#DC2626] disabled:opacity-30 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
                          aria-label="Excluir canal"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Add New Channel Form */}
          <form
            onSubmit={handleAddChannel}
            className="mt-4 grid grid-cols-2 gap-3 border-t border-black/[0.06] pt-4 sm:grid-cols-12 dark:border-white/[0.08]"
          >
            <input
              type="text"
              placeholder="Novo canal (ex: Rappi, Amazon...)"
              value={newChName}
              onChange={(e) => setNewChName(e.target.value)}
              className="glass-input col-span-2 px-3 py-2 text-sm sm:col-span-4"
            />
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="Comissão %"
              value={newChCommission}
              onChange={(e) => setNewChCommission(e.target.value)}
              className="glass-input px-3 py-2 font-mono text-xs tabular-nums sm:col-span-2"
            />
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="Pgto %"
              value={newChPayment}
              onChange={(e) => setNewChPayment(e.target.value)}
              className="glass-input px-3 py-2 font-mono text-xs tabular-nums sm:col-span-2"
            />
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="Fixa R$"
              value={newChFixed}
              onChange={(e) => setNewChFixed(e.target.value)}
              className="glass-input px-3 py-2 font-mono text-xs tabular-nums sm:col-span-2"
            />
            <button
              type="submit"
              className="btn-apple-primary col-span-2 px-3 py-2 text-xs sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Criar Canal
            </button>
          </form>
        </div>

        {/* Empresas / Unidades (Multi-Loja + Criar Nova Empresa) */}
        <div className="glass-panel p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#0071E3] dark:text-[#0A84FF]" />
                <h2 className="text-sm font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Empresas e Unidades ({Math.max(1, organizations.length)})
                </h2>
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {canAddOrganization ? 'Gerencie múltiplos CNPJs, filiais ou marcas com canais e catálogos isolados.' : 'A criação de novas empresas e unidades é exclusiva do plano Multi-Loja.'}
              </p>
            </div>
            {canAddOrganization ? <button
              type="button"
              onClick={() => setShowNewOrgForm((v) => !v)}
              className="btn-apple-secondary shrink-0 rounded-full px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              {showNewOrgForm ? 'Fechar formulário' : 'Nova empresa'}
            </button> : <button type="button" onClick={() => router.push('/precos')} className="btn-apple-secondary shrink-0 rounded-full px-4 py-2 text-xs">Conhecer Multi-Loja</button>}
          </div>

          {organizations.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {organizations.map((org) => {
                const active = org.id === organization?.id;
                return (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => switchOrganization(org.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-[#0071E3] text-white shadow-sm dark:bg-[#0A84FF]'
                        : 'border border-black/[0.08] bg-white/50 text-zinc-700 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200'
                    }`}
                  >
                    {org.name}
                  </button>
                );
              })}
            </div>
          )}

          {showNewOrgForm && canAddOrganization && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newOrgName.trim().length < 2) return;
                setCreatingOrg(true);
                const parsedTax = Math.min(
                  99,
                  Math.max(0, Number(newOrgTax.replace(',', '.')) || 0)
                );
                const res = await createOrganization({
                  name: newOrgName.trim(),
                  business_type: newOrgType,
                  tax_regime: newOrgRegime,
                  default_tax_rate: parsedTax,
                });
                setCreatingOrg(false);
                if (res.error) {
                  addToast({
                    type: 'error',
                    title: 'Erro ao criar empresa',
                    description: res.error,
                  });
                  return;
                }
                setNewOrgName('');
                setShowNewOrgForm(false);
              }}
              className="mt-4 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-4 sm:grid-cols-12 dark:border-white/[0.08]"
            >
              <input
                type="text"
                required
                minLength={2}
                placeholder="Nome da nova empresa ou filial"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                className="glass-input px-3 py-2 text-sm sm:col-span-4"
              />
              <select
                value={newOrgType}
                onChange={(e) => setNewOrgType(e.target.value as BusinessType)}
                className="glass-input px-3 py-2 text-xs sm:col-span-3"
              >
                <option value="delivery">Delivery / Restaurante</option>
                <option value="loja_fisica">Loja Física / Varejo</option>
                <option value="ecommerce">E-commerce / Marketplace</option>
                <option value="servicos">Serviços</option>
              </select>
              <select
                value={newOrgRegime}
                onChange={(e) => {
                  const regime = e.target.value as TaxRegime;
                  setNewOrgRegime(regime);
                  setNewOrgTax(
                    regime === 'mei'
                      ? '0'
                      : regime === 'lucro_presumido'
                        ? '11.33'
                        : '6'
                  );
                }}
                className="glass-input px-3 py-2 text-xs sm:col-span-2"
              >
                <option value="mei">MEI (0%)</option>
                <option value="simples_nacional">Simples (6%)</option>
                <option value="lucro_presumido">Presumido (11,33%)</option>
              </select>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Imposto %"
                value={newOrgTax}
                onChange={(e) =>
                  setNewOrgTax(e.target.value.replace(/[^0-9.,]/g, ''))
                }
                className="glass-input px-3 py-2 font-mono text-xs tabular-nums sm:col-span-1"
              />
              <button
                type="submit"
                disabled={creatingOrg}
                className="btn-apple-primary px-3 py-2 text-xs disabled:opacity-50 sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" />
                {creatingOrg ? 'Criando...' : 'Criar'}
              </button>
            </form>
          )}
        </div>

        {/* LGPD Privacy & Account Section */}
        <div className="glass-panel p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0071E3] dark:text-[#0A84FF]" />
                <h2 className="text-sm font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Privacidade & Conta (LGPD)
                </h2>
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Exporte todos os dados da sua operação em JSON ou encerre sua
                conta definitivamente.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const payload = {
                    exportedAt: new Date().toISOString(),
                    account: { email: user?.email ?? null },
                    organization,
                    channels,
                    fixedCosts,
                    products,
                  };
                  const blob = new Blob([JSON.stringify(payload, null, 2)], {
                    type: 'application/json;charset=utf-8',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `margemcerta-dados-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  addToast({
                    type: 'success',
                    title: 'Dados exportados (JSON)',
                    description: 'Arquivo salvo com seus dados cadastrais e produtos.',
                  });
                }}
                className="btn-apple-secondary rounded-full px-4 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar meus dados
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DC2626]/25 bg-[#DC2626]/10 px-4 py-2 text-xs font-medium text-[#DC2626] transition hover:bg-[#DC2626]/15 dark:border-[#FF453A]/30 dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir conta
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={async () => {
                      setDeletingAccount(true);
                      const res = await deleteAccount();
                      setDeletingAccount(false);
                      if (res.error) {
                        addToast({
                          type: 'error',
                          title: 'Não foi possível excluir',
                          description: res.error,
                        });
                        setConfirmDelete(false);
                        return;
                      }
                      router.replace('/');
                    }}
                    className="rounded-full bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#B91C1C] disabled:opacity-50 dark:bg-[#FF453A]"
                  >
                    {deletingAccount ? 'Excluindo...' : 'Confirmar exclusão'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="btn-apple-secondary rounded-full px-3 py-2 text-xs"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
