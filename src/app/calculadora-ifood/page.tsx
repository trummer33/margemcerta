import type { Metadata } from 'next';
import {
  PublicNicheCalculator,
  type NicheCalculatorConfig,
} from '@/components/PublicNicheCalculator';

const PAGE_URL = 'https://margenvo.com.br/calculadora-ifood';

export const metadata: Metadata = {
  title: 'Calculadora de Margem no iFood — Calcule Preço Ideal de Delivery | Margenvo',
  description:
    'Descubra quanto realmente sobra por pedido no iFood (Plano Entrega ou Básico), considerando comissão, pagamento online, embalagem, cupom e entrega subsidiada.',
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    title: 'Calculadora Gratuita de Margem no iFood e Delivery | Margenvo',
    description:
      'Calcule o preço ideal no iFood, Rappi e WhatsApp/Balcão com Markup Divisor e evite prejuízo em promoções e cupons.',
    url: PAGE_URL,
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Margenvo',
  },
};

const IFOOD_CONFIG: NicheCalculatorConfig = {
  nicheTag: 'Calculadora gratuita · Delivery & iFood',
  h1: 'Como calcular margem no iFood sem pagar para trabalhar',
  subtitle:
    'Simule Plano Entrega, Plano Básico, Rappi e Balcão/WhatsApp já considerando embalagem, cupom subsidiado, taxa de pagamento online e imposto.',
  productNameDefault: 'Combo Smash Burger + Batata',
  defaultChannelId: 'ifood-entrega',
  channels: [
    {
      id: 'ifood-entrega',
      label: 'iFood Entrega (Parceiro)',
      channelSlug: 'ifood-entrega',
      commissionRate: 23.0,
      paymentFeeRate: 3.2,
      anticipationFeeRate: 1.5,
      fixedFee: 0,
      rateSummary: '27,7%',
      note: '23% comissão + 3,2% pagamento online + 1,5% antecipação.',
    },
    {
      id: 'ifood-basico',
      label: 'iFood Básico (Entrega Própria)',
      channelSlug: 'ifood-entrega',
      commissionRate: 12.0,
      paymentFeeRate: 3.2,
      anticipationFeeRate: 1.5,
      fixedFee: 0,
      rateSummary: '16,7%',
      note: '12% comissão + 3,2% pagamento online + 1,5% antecipação.',
    },
    {
      id: 'rappi',
      label: 'Rappi',
      channelSlug: 'rappi',
      commissionRate: 21.0,
      paymentFeeRate: 3.5,
      anticipationFeeRate: 0,
      fixedFee: 0,
      rateSummary: '24,5%',
      note: 'Comissão média de entrega + taxa de pagamento.',
    },
    {
      id: 'balcao',
      label: 'WhatsApp / Balcão',
      channelSlug: 'balcao',
      commissionRate: 0,
      paymentFeeRate: 3.5,
      anticipationFeeRate: 0,
      fixedFee: 0,
      rateSummary: '3,5%',
      note: 'Pedido direto sem comissão de marketplace.',
    },
  ],
  defaults: {
    cmv: 16.5,
    packagingCost: 2.5,
    extraCost: 3.0,
    taxRate: 6,
    sellingPrice: 39.9,
    desiredMargin: 25,
    monthlyUnits: 150,
  },
  labels: {
    cmv: 'Custo dos ingredientes / CMV (R$)',
    cmvHint: 'Soma real dos insumos da ficha técnica',
    packaging: 'Embalagem e sacola (R$)',
    packagingHint: 'Caixa, papel acoplado, sachês e lacre',
    extra: 'Cupom / entrega grátis subsidiada (R$)',
    extraHint: 'Valor do desconto ou frete que sai do seu bolso',
    price: 'Preço no cardápio atual (R$)',
    units: 'Pedidos por mês (deste prato/combo)',
    comparisonTitle: 'Comparativo do mesmo prato por canal de delivery',
    comparisonSubtitle:
      'Veja quanto sobra no bolso em cada canal mantendo o preço atual e qual o preço ideal para manter sua margem.',
    bridgeBullets: [
      'Cadastre até 50 pratos e combos do seu cardápio com custos e taxas reais',
      'Simule promoções e cupons antes de ativar no iFood para não vender no prejuízo',
      'Proteja sua margem sempre que insumos, embalagens ou taxas de app subirem',
    ],
  },
  faqs: [
    {
      question: 'Por que somar 27,7% em cima do preço do balcão deixa o preço errado?',
      answer:
        'Porque a comissão do iFood é cobrada sobre o preço final de venda, não sobre o preço do balcão. O Markup Divisor divide o custo por (1 - taxas - imposto - margem), evitando o erro clássico de porcentagem.',
    },
    {
      question: 'Como entrar em cupons e entrega grátis sem ter prejuízo?',
      answer:
        'Coloque o valor subsidiado pela loja no campo "Cupom / entrega grátis subsidiada". Se o lucro líquido cair abaixo da sua meta, ajuste o preço de cardápio ou limite o cupom a combos com margem maior.',
    },
    {
      question: 'Preciso somar a taxa de pagamento online e antecipação?',
      answer:
        'Sim. Além dos 12% ou 23% de comissão do plano, a taxa de pagamento online (3,2%) e eventual antecipação incidem sobre cada pedido pago no app.',
    },
    {
      question: 'Por que assinar o Plano Essencial (R$ 79/mês) se a calculadora é grátis?',
      answer:
        'No delivery, o preço de carnes, queijos, embalagens e cupons muda toda semana. No Plano Essencial você mantém até 50 itens salvos e monitorados continuamente sem refazer planilhas.',
    },
  ],
  crossLink: {
    href: '/precificacao-semijoias',
    label: 'Vende semijoias, acessórios ou moda?',
    description:
      'Use a calculadora gratuita de precificação para Pix, cartão 3x–6x sem juros e Shopee.',
  },
};

export default function CalculadoraIfoodPage() {
  return <PublicNicheCalculator config={IFOOD_CONFIG} />;
}
