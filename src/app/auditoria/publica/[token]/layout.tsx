import type { Metadata } from 'next';
import { formatBRL } from '@/lib/pricing';
import { sharedAuditMemoryStore } from '@/lib/server/audit-store';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;

  let record = sharedAuditMemoryStore.get(token);

  if (!record) {
    const supabase = createSupabaseAdminClient();
    if (supabase) {
      try {
        const { data } = await supabase
          .from('shared_audits')
          .select('token, payload, expires_at, created_at')
          .eq('token', token)
          .maybeSingle();
        if (data && new Date(data.expires_at).getTime() > Date.now()) {
          record = {
            token: data.token,
            payload: data.payload,
            expiresAt: data.expires_at,
            createdAt: data.created_at,
          };
        }
      } catch {
        // Fallback to generic metadata
      }
    }
  }

  if (record && new Date(record.expiresAt).getTime() > Date.now()) {
    const p = record.payload;
    const title = `Diagnóstico de Margem — ${p.companyName}`;
    const description = `${p.totalSkus} SKUs auditados · ${p.dangerCount} itens críticos · Ganho potencial de +${formatBRL(p.totalMonthlyUpsideBRL)}/mês com Markup Divisor.`;
    return {
      title,
      description,
      openGraph: {
        title: `${title} | MargemCerta`,
        description,
        images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
      },
      robots: { index: false, follow: false },
    };
  }

  return {
    title: 'Diagnóstico Executivo de Margem',
    description:
      'Relatório executivo de precificação e margem líquida gerado via MargemCerta.',
    openGraph: {
      title: 'Diagnóstico Executivo de Margem | MargemCerta',
      description:
        'Visualize o resumo de margem líquida, itens prioritários e canal vencedor por SKU.',
      images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
    },
    robots: { index: false, follow: false },
  };
}

export default function PublicAuditLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
