import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt =
  'Margenvo — Precificação Inteligente e Controle de Margem Líquida';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          backgroundColor: '#0B0B0D',
          backgroundImage:
            'radial-gradient(circle at 18% 18%, rgba(8,126,115,0.24), transparent 52%), radial-gradient(circle at 86% 80%, rgba(16,185,129,0.22), transparent 48%)',
          color: '#F5F5F7',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              background:
                '#0B1F38',
              border: '1.5px solid rgba(255,255,255,0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontSize: '32px',
              fontWeight: 800,
              letterSpacing: '-0.04em',
            }}
          >
            <svg width="49" height="49" viewBox="0 0 64 64" fill="none"><path d="M20 13H27L12 32L27 51H20L5 32Z" fill="#F7F8F5" /><path d="M37 13H44L59 32L44 51H37L52 32Z" fill="#32D5B0" /><path d="M23 27H41V37H23Z" fill="#32D5B0" /></svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontSize: '32px',
                fontWeight: 800,
                letterSpacing: '-0.02em',
              }}
            >
              Margenvo
            </span>
            <span
              style={{
                fontSize: '18px',
                color: '#34D399',
                fontWeight: 600,
              }}
            >
              Markup Divisor Exato · pt-BR (R$)
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            maxWidth: '940px',
          }}
        >
          <div
            style={{
              fontSize: '54px',
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
            }}
          >
            Preço certo. Margem no controle.
          </div>
          <div style={{ fontSize: '25px', color: '#A1A1AA', lineHeight: 1.35 }}>
            Calcule custos e taxas, compare canais de venda e identifique margens em risco.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {[
            'Semijoias',
            'Perfumaria',
            'Moda e vestuário',
            'Varejo',
            'Marketplaces',
            'Alimentação',
          ].map((ch) => (
            <div
              key={ch}
              style={{
                padding: '9px 18px',
                borderRadius: '999px',
                border: '1px solid rgba(255,255,255,0.14)',
                background: 'rgba(28,28,30,0.85)',
                color: '#F5F5F7',
                fontSize: '18px',
                fontWeight: 600,
              }}
            >
              {ch}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
