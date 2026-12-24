import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Entrar ou Testar Grátis',
  description:
    'Simule o preço sugerido para a sua margem em diferentes canais de venda. Crie sua conta grátis.',
  openGraph: {
    title: 'MargemCerta — Simule sua Margem Líquida ao Vivo',
    description:
      'Entenda o efeito dos custos, taxas e impostos sobre cada venda. Experimente o simulador.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
