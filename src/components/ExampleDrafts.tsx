'use client';

import { useState } from 'react';
import { DEMO_PRODUCTS } from '@/lib/demo-data';
import { calculateProductMetrics } from '@/lib/pricing';

export function ExampleDrafts() {
  const [visible, setVisible] = useState(false);
  const [prices, setPrices] = useState<string[] | null>(null);
  const button = 'btn-apple-secondary min-h-11 px-4 text-sm';
  if (!visible) return <button type="button" className={button} onClick={() => {
    setPrices(prices ?? DEMO_PRODUCTS.map(item => String(item.selling_price)));
    setVisible(true);
  }}>{prices ? 'Desfazer descarte' : 'Simular 5 exemplos'}</button>;

  return <section className="glass-panel w-full min-w-0 space-y-3 p-4 text-left text-sm">
    <h3 className="font-semibold">Exemplos temporários</h3>
    <p>Edite o preço para simular a margem. Ao sair ou recarregar, as alterações serão perdidas.</p>
    {DEMO_PRODUCTS.map((item, index) => {
      const value = prices?.[index] ?? '';
      const margin = calculateProductMetrics({...item, selling_price: Number(value)}).netMarginPct;
      return <label key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-500/30 pt-3">
        <span className="grow">{item.name}</span>
        <span>Preço (R$) <input className="glass-input min-h-11 w-24 px-2" type="number" min="0" step="0.01"
          value={value} onChange={event => setPrices(prices?.map((price, i) =>
            i === index ? event.target.value : price) ?? null)} /></span>
        <span className="w-32 tabular-nums">Margem {Number(value) > 0 ? margin.toFixed(1).replace('.', ',') + '%' : '—'}</span>
      </label>;
    })}
    <button type="button" className={button} onClick={() => setVisible(false)}>Descartar exemplos</button>
  </section>;
}
