import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Planos e Preços (Pix)',
  description:
    'Planos Essencial, Pro e Multi-Loja com 20% OFF no anual, pagamento via Pix Nacional e ativação após confirmação.',
  openGraph: {
    title: 'Planos MargemCerta — Recupere sua Margem na 1.ª Semana',
    description:
      'Assine com Pix Nacional e libere SKUs ilimitados, reconciliação de canais e auditoria executiva em PDF.',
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
