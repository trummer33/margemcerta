import type { MetadataRoute } from 'next';

const BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL || 'https://margemcerta-six.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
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
