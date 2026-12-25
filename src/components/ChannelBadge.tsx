type Channel = {name: string; slug: string};

const descriptions = new Map([
  ['ifood-basico:iFood Básico', 'Entrega por conta da loja.'],
  ['ifood-entrega:iFood Entrega', 'Logística de entrega pelo iFood.'],
  ['ml-classico:Mercado Livre Clássico', 'Exposição alta. Confira as condições de parcelamento.'],
  ['ml-premium:Mercado Livre Premium', 'Maior exposição e opção de parcelamento sem juros conforme contrato.'],
  ['shopee:Shopee Padrão', 'Exemplo editável. “Padrão” não é um plano oficial.'],
]);

export function channelDetail(channel: Channel) {
  return descriptions.get(channel.slug + ':' + channel.name);
}

const brandForChannel: Record<string, {name: RegExp; file: string}> = {
  'ifood-basico': {name: /^ifood\b/i, file: 'ifood'},
  'ifood-entrega': {name: /^ifood\b/i, file: 'ifood'},
  'ml-classico': {name: /^mercado livre\b/i, file: 'mercado-livre'},
  'ml-premium': {name: /^mercado livre\b/i, file: 'mercado-livre'},
  shopee: {name: /^shopee\b/i, file: 'shopee'},
  amazon: {name: /^amazon\b/i, file: 'amazon'},
  magalu: {name: /^(magalu|magazine luiza)\b/i, file: 'magalu'},
  shein: {name: /^shein\b/i, file: 'shein'},
  rappi: {name: /^rappi\b/i, file: 'rappi'},
  '99food': {name: /^99\s*food\b/i, file: '99food'},
  nuvemshop: {name: /^nuvemshop\b/i, file: 'nuvemshop'},
};

export function ChannelBadge({channel}: {channel?: Channel}) {
  if (!channel) return null;
  const detail = channelDetail(channel);
  const brand = brandForChannel[channel.slug];
  const icon = brand?.name.test(channel.name) ? brand.file : undefined;
  return <span className="inline-flex min-w-0 max-w-full items-start gap-2.5 [overflow-wrap:anywhere]">
    {icon && <img src={`/channel-brands/${icon}.png`} alt="" width={32} height={32} loading="lazy" className="h-8 w-8 shrink-0 rounded-md object-contain" />}
    <span className="block min-w-0">
      <strong className="block text-base font-semibold">{channel.name}</strong>
      {detail && <span className="mt-1 block text-sm font-normal leading-5 text-zinc-700 dark:text-zinc-300">{detail}</span>}
    </span>
  </span>;
}

export function RateNote() {
  return <span className="block text-sm leading-6 text-zinc-700 dark:text-zinc-300">
    As taxas iniciais são ilustrativas. Confira o contrato e o extrato. Se a comissão já inclui pagamento ou logística, não some o mesmo custo novamente. As marcas identificam os canais, sem indicar parceria ou integração oficial.
  </span>;
}
