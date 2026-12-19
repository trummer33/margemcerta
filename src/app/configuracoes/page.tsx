'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  Save,
  Sliders,
  Trash2,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useApp } from '@/context/AppContext';
import { formatBRL, formatPercent } from '@/lib/pricing';
import type { BusinessType, TaxRegime } from '@/lib/types';

export default function ConfiguracoesPage() {
  const {
    organization,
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
  } = useApp();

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
  const [newChAnticipation, setNewChAnticipation] = useState('0');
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
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Configurações de Canais e Custos Fixos
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Gerencie seus custos fixos mensais para ponto de equilíbrio e
          personalize as taxas de maquininhas e marketplaces.
        </p>
      </div>

      <div className="space-y-8">
        {/* Section 1: Organization & Tax Profile */}
        <form
          onSubmit={handleSaveOrg}
          className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]"
        >
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Perfil Tributário & Rateio Automático
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Alíquota padrão aplicada em novas simulações e regra de rateio
                  de custos fixos.
                </p>
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar Perfil
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                Nome da Empresa
              </label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                Tipo de Negócio
              </label>
              <select
                value={businessType}
                onChange={(e) =>
                  setBusinessType(e.target.value as BusinessType)
                }
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
              >
                <option value="delivery">Delivery / Restaurante</option>
                <option value="loja_fisica">Loja Física / Varejo</option>
                <option value="ecommerce">E-commerce / Marketplace</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                Regime Tributário
              </label>
              <select
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value as TaxRegime)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
              >
                <option value="mei">MEI</option>
                <option value="simples_nacional">Simples Nacional</option>
                <option value="lucro_presumido">Lucro Presumido</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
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
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
              />
            </div>
          </div>

          {/* Fixed cost allocation toggle */}
          <div className="mt-5 flex flex-col gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={includeAllocation}
                onChange={(e) => setIncludeAllocation(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-emerald-500"
              />
              <div>
                <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Ativar rateio automático de custos fixos por unidade
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Soma{' '}
                  <strong className="font-mono text-emerald-500">
                    {formatBRL(
                      includeAllocation
                        ? totalMonthlyFixedCosts /
                            Math.max(1, monthlySalesEstimate)
                        : 0
                    )}
                    /un
                  </strong>{' '}
                  ao custo unitário no Simulador e Catálogo (atual:{' '}
                  {formatBRL(allocatedFixedCostPerUnit)}/un).
                </span>
              </div>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">Vendas/mês base:</span>
              <input
                type="number"
                min="1"
                value={monthlySalesEstimate}
                onChange={(e) =>
                  setMonthlySalesEstimate(
                    Math.max(1, Number(e.target.value) || 1)
                  )
                }
                className="w-24 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
              />
            </div>
          </div>
        </form>

        {/* Section 2: Monthly Fixed Costs */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-amber-500/10 p-2 text-amber-500">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Custos Fixos Mensais
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Usados no cálculo do Ponto de Equilíbrio Unitário e rateio
                  opcional.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950">
              <span className="text-xs text-zinc-500">Total Mensal Ativo: </span>
              <span className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {formatBRL(totalMonthlyFixedCosts)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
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
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        cost.active
                          ? 'text-zinc-900 dark:text-zinc-100'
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
                    className="w-28 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    onClick={() => deleteFixedCost(cost.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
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
            className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-200 pt-4 sm:grid-cols-12 dark:border-zinc-800"
          >
            <input
              type="text"
              placeholder="Novo custo (ex: Contador, Marketing fixo...)"
              value={newCostName}
              onChange={(e) => setNewCostName(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm sm:col-span-5 dark:border-zinc-800 dark:bg-zinc-950"
            />
            <select
              value={newCostCategory}
              onChange={(e) => setNewCostCategory(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm sm:col-span-3 dark:border-zinc-800 dark:bg-zinc-950"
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
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm sm:col-span-2 dark:border-zinc-800 dark:bg-zinc-950"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 sm:col-span-2 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar
            </button>
          </form>
        </div>

        {/* Section 3: Sales Channel Presets */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Presets de Canais de Venda & Taxas
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Edite as alíquotas de iFood, Mercado Livre, Shopee e maquininhas
                de acordo com seu contrato.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800">
                  <th className="py-2.5 pr-3">Canal</th>
                  <th className="py-2.5 px-2">Comissão (%)</th>
                  <th className="py-2.5 px-2">Pgto / Cartão (%)</th>
                  <th className="py-2.5 px-2">Antecipação (%)</th>
                  <th className="py-2.5 px-2">Taxa Fixa (R$)</th>
                  <th className="py-2.5 px-2">Total %</th>
                  <th className="py-2.5 pl-2 text-right">Remover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {channels.map((ch) => {
                  const totalRate =
                    ch.commission_rate +
                    ch.payment_fee_rate +
                    ch.anticipation_fee_rate;
                  return (
                    <tr key={ch.id}>
                      <td className="py-3 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: ch.color }}
                          />
                          <span>{ch.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2">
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
                          className="w-20 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950"
                        />
                      </td>
                      <td className="py-3 px-2">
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
                          className="w-20 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950"
                        />
                      </td>
                      <td className="py-3 px-2">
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
                          className="w-20 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950"
                        />
                      </td>
                      <td className="py-3 px-2">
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
                          className="w-20 rounded-lg border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950"
                        />
                      </td>
                      <td className="py-3 px-2 font-mono text-xs font-semibold text-amber-500">
                        {formatPercent(totalRate)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteChannel(ch.id)}
                          disabled={channels.length <= 1}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-500 disabled:opacity-30"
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
            className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-200 pt-4 sm:grid-cols-12 dark:border-zinc-800"
          >
            <input
              type="text"
              placeholder="Novo canal (ex: Rappi, Amazon...)"
              value={newChName}
              onChange={(e) => setNewChName(e.target.value)}
              className="col-span-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm sm:col-span-4 dark:border-zinc-800 dark:bg-zinc-950"
            />
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="Comissão %"
              value={newChCommission}
              onChange={(e) => setNewChCommission(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs sm:col-span-2 dark:border-zinc-800 dark:bg-zinc-950"
            />
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="Pgto %"
              value={newChPayment}
              onChange={(e) => setNewChPayment(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs sm:col-span-2 dark:border-zinc-800 dark:bg-zinc-950"
            />
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="Fixa R$"
              value={newChFixed}
              onChange={(e) => setNewChFixed(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs sm:col-span-2 dark:border-zinc-800 dark:bg-zinc-950"
            />
            <button
              type="submit"
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Criar Canal
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
