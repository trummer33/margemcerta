import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Planos e Preços (Pix e Cartão)',
  description:
    'Planos Essencial, Pro e Multi-Loja com 20% OFF no anual, pagamento via Cartão ou Pix Nacional e ativação imediata.',
  openGraph: {
    title: 'Planos MargemCerta — Recupere sua Margem na 1.ª Semana',
    description:
      'Assine com Cartão ou Pix Nacional e libere SKUs ilimitados, reconciliação de canais e auditoria executiva em PDF.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
};

export default function PrecosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
