import type { Metadata, Viewport } from 'next';
import { PrivacyAwareTelemetry } from '@/components/PrivacyAwareTelemetry';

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
    'Precificação com Markup Divisor e análise de margem para negócios de diferentes segmentos. Calcule custos, comissões, impostos e tráfego pago em um só lugar.',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'MargemCerta',
    title: 'MargemCerta — Precificação Inteligente e Controle de Margem Líquida',
    description:
      'Simule preços, identifique produtos em risco e compare vendas diretas, revenda e marketplaces.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MargemCerta — Precificação Inteligente',
    description:
      'Calcule custos e taxas, compare canais de venda e acompanhe suas margens.',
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
        <PrivacyAwareTelemetry />
      </body>
    </html>
  );
}
