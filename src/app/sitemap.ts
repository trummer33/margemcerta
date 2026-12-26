import type { MetadataRoute } from 'next';

const BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL || 'https://margenvo.com.br';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'weekly', priority: 1.0 },
    {
      path: '/precificacao-semijoias',
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      path: '/calculadora-ifood',
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    { path: '/como-funciona', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/canais', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/precos', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/entrar', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/termos', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/privacidade', changeFrequency: 'yearly', priority: 0.4 },
  ];

  return routes.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
