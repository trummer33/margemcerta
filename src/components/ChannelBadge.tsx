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

export function ChannelBadge({channel}: {channel?: Channel}) {
  if (!channel) return null;
  const detail = channelDetail(channel);
  return <span className="block min-w-0 [overflow-wrap:anywhere]">
    <strong className="block text-base font-semibold">{channel.name}</strong>
    {detail && <span className="mt-1 block text-sm font-normal leading-5 text-zinc-700 dark:text-zinc-300">{detail}</span>}
  </span>;
}

export function RateNote() {
  return <span className="block text-sm leading-6 text-zinc-700 dark:text-zinc-300">
    As taxas iniciais são ilustrativas. Confira o contrato e o extrato. Se a comissão já inclui pagamento ou logística, não some o mesmo custo novamente.
  </span>;
}
