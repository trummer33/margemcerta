import type { MetadataRoute } from 'next';

const BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL || 'https://margenvo.com.br';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/precificacao-semijoias',
          '/calculadora-ifood',
          '/como-funciona',
          '/canais',
          '/precos',
          '/entrar',
          '/termos',
          '/privacidade',
        ],
        disallow: [
          '/api/',
          '/dashboard',
          '/produtos',
          '/simulador',
          '/auditoria',
          '/configuracoes',
          '/redefinir-senha',
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
