import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { ToastContainer } from '@/components/ToastContainer';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://margemcerta-657518661246.us-east1.run.app';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'MargemCerta — Precificação Inteligente e Controle de Margem Líquida',
    template: '%s | MargemCerta',
  },
  description:
    'Plataforma de precificação inteligente com Markup Divisor, simulação de taxas e controle de margem líquida para restaurantes (iFood), lojas físicas e sellers (Mercado Livre e Shopee).',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'MargemCerta',
    title: 'MargemCerta — Precificação Inteligente e Controle de Margem Líquida',
    description:
      'Calcule o preço ideal com Markup Divisor, elimine itens em prejuízo e compare taxas de iFood, Mercado Livre, Shopee e Balcão.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MargemCerta — Precificação Inteligente',
    description:
      'Controle sua margem líquida real no iFood, Mercado Livre, Shopee e Balcão.',
    images: ['/opengraph-image'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">
        <AppProvider>
          {children}
          <ToastContainer />
        </AppProvider>
      </body>
    </html>
  );
}
