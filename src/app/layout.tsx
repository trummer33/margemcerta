import type { Metadata, Viewport } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { AmbientBackground } from '@/components/AmbientBackground';
import { MotionProvider } from '@/components/MotionProvider';
import { ToastContainer } from '@/components/ToastContainer';

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://margemcerta-657518661246.us-east1.run.app';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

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
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Syne:wght@700;800&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=localStorage.getItem('margemcerta_theme_v1')||'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans overflow-x-hidden">
        <MotionProvider>
          <AppProvider>
            <AmbientBackground />
            {children}
            <ToastContainer />
          </AppProvider>
        </MotionProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
