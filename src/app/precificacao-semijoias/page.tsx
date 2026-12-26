import type { Metadata } from 'next';
import {
  PublicNicheCalculator,
  type NicheCalculatorConfig,
} from '@/components/PublicNicheCalculator';

const PAGE_URL = 'https://margenvo.com.br/precificacao-semijoias';

export const metadata: Metadata = {
  title: 'Como Precificar Semijoias — Calculadora Gratuita de Margem | Margenvo',
  description:
    'Calcule o preço ideal de semijoias sem perder dinheiro em parcelamento 3x a 6x sem juros, caixinha, embalagem, Instagram, WhatsApp e Shopee.',
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    title: 'Calculadora Gratuita de Precificação para Semijoias | Margenvo',
    description:
      'Simule lucro líquido no Pix, Cartão 3x–6x sem juros, Shopee e Mercado Livre com Markup Divisor exato.',
    url: PAGE_URL,
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Margenvo',
  },
};

const SEMIJOIAS_CONFIG: NicheCalculatorConfig = {
  nicheTag: 'Calculadora gratuita · Semijoias',
  h1: 'Como precificar semijoias sem perder lucro nas taxas',
  subtitle:
    'Compare Pix, cartão parcelado em 3x ou 6x sem juros, Shopee e Mercado Livre já descontando caixinha, embalagem e imposto.',
  productNameDefault: 'Colar Banho Ouro 18k',
  defaultChannelId: 'insta-3x',
  channels: [
    {
      id: 'insta-pix',
      label: 'Instagram / WhatsApp (Pix)',
      channelSlug: 'balcao',
      commissionRate: 0,
      paymentFeeRate: 0,
      anticipationFeeRate: 0,
      fixedFee: 0,
      rateSummary: '0%',
      note: 'Venda direta sem taxa de intermediação.',
    },
    {
      id: 'insta-3x',
      label: 'Instagram / WhatsApp (3x s/ juros)',
      channelSlug: 'balcao',
      commissionRate: 0,
      paymentFeeRate: 5.5,
      anticipationFeeRate: 6.0,
      fixedFee: 0,
      rateSummary: '11,5%',
      note: 'Taxa média de maquininha/link + antecipação em 3x.',
    },
    {
      id: 'insta-6x',
      label: 'Instagram / WhatsApp (6x s/ juros)',
      channelSlug: 'balcao',
      commissionRate: 0,
      paymentFeeRate: 7.5,
      anticipationFeeRate: 9.0,
      fixedFee: 0,
      rateSummary: '16,5%',
      note: 'Parcelamento em 6x sem juros absorvido pela loja.',
    },
    {
      id: 'shopee',
      label: 'Shopee Padrão',
      channelSlug: 'shopee',
      commissionRate: 20,
      paymentFeeRate: 0,
      anticipationFeeRate: 0,
      fixedFee: 4.5,
      rateSummary: '20% + R$ 4,50',
      note: 'Comissão com programa de frete grátis + taxa fixa por peça.',
    },
    {
      id: 'ml-premium',
      label: 'Mercado Livre Premium',
      channelSlug: 'ml-premium',
      commissionRate: 17.5,
      paymentFeeRate: 0,
      anticipationFeeRate: 0,
      fixedFee: 6.0,
      rateSummary: '17,5% + R$ 6,00',
      note: 'Anúncio com parcelamento sem juros + tarifa fixa.',
    },
  ],
  defaults: {
    cmv: 24,
    packagingCost: 5.5,
    extraCost: 0,
    taxRate: 6,
    sellingPrice: 69.9,
    desiredMargin: 30,
    monthlyUnits: 80,
  },
  labels: {
    cmv: 'Custo da peça / banho (R$)',
    cmvHint: 'Valor pago no bruto + banho ou atacado',
    packaging: 'Caixinha, saquinho e tag (R$)',
    packagingHint: 'Embalagem, veludo, certificado e sacola',
    extra: 'Frete subsidiado / brinde (R$)',
    extraHint: 'Se você absorve parte do envio ou brinde',
    price: 'Preço de venda atual (R$)',
    units: 'Peças vendidas por mês (deste modelo)',
    comparisonTitle: 'Quanto sobra por canal na mesma semijoia',
    comparisonSubtitle:
      'Veja o impacto real de oferecer parcelamento sem juros ou vender em marketplace mantendo o mesmo preço.',
    bridgeBullets: [
      'Salve até 50 peças do seu catálogo com custo de banho, caixinha e taxa por canal',
      'Saiba na hora qual preço cobrar no Pix, no 3x/6x sem juros e na Shopee',
      'Proteja sua margem quando o fornecedor, o banho ou a maquininha reajustarem',
    ],
  },
  faqs: [
    {
      question: 'Por que multiplicar o custo da semijoia por 2 ou 3 pode dar prejuízo?',
      answer:
        'O multiplicador fixo ignora que caixinha, tag, taxa de parcelamento sem juros (3x a 6x) e comissão de marketplace incidem sobre o preço de venda. O Markup Divisor calcula o preço exato já descontando todas as porcentagens.',
    },
    {
      question: 'Devo incluir caixinha e saquinho no custo da peça?',
      answer:
        'Sim. Em semijoias, embalagem e certificado costumam custar entre R$ 3 e R$ 10 por pedido. Se ficarem fora da conta, saem direto do seu lucro líquido.',
    },
    {
      question: 'Como precificar semijoias para vender em 3x ou 6x sem juros?',
      answer:
        'Some a taxa de intermediação do cartão com a taxa de antecipação (caso receba antes) e aplique no Markup Divisor. Assim você decide se ajusta o preço de tabela ou se dá desconto exclusivo no Pix.',
    },
    {
      question: 'Qual a diferença entre usar esta calculadora e o Plano Essencial?',
      answer:
        'Aqui você simula 1 peça de cada vez. No Plano Essencial (R$ 79/mês), você cadastra até 50 peças, acompanha alertas de margem baixa e atualiza preços sempre que taxas ou custos mudarem.',
    },
  ],
  crossLink: {
    href: '/calculadora-ifood',
    label: 'Trabalha com alimentação ou delivery?',
    description:
      'Use a calculadora gratuita de margem para iFood, cupom subsidiado e balcão.',
  },
};

export default function PrecificacaoSemijoiasPage() {
  return <PublicNicheCalculator config={SEMIJOIAS_CONFIG} />;
}
