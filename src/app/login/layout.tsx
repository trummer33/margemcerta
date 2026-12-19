import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Entrar ou Testar Grátis',
  description:
    'Simule seu preço ideal ao vivo no iFood, Mercado Livre, Shopee e Balcão ou teste o MargemCerta no Modo Demonstração com 8 produtos reais.',
  openGraph: {
    title: 'MargemCerta — Simule sua Margem Líquida ao Vivo',
    description:
      'Pare de perder dinheiro nas taxas de delivery e marketplaces. Teste agora sem cadastro.',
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
