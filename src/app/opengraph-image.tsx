import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'MargemCerta — Precificação Inteligente e Controle de Margem Líquida';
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
          backgroundColor: '#0A0A0B',
          backgroundImage:
            'radial-gradient(circle at 15% 15%, rgba(16,185,129,0.22), transparent 50%)',
          color: '#FAFAFA',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: '#10B981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#09090B',
              fontSize: '30px',
              fontWeight: 800,
            }}
          >
            %
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '32px', fontWeight: 800, letterSpacing: '-0.02em' }}>
              MargemCerta
            </span>
            <span style={{ fontSize: '18px', color: '#10B981', fontWeight: 600 }}>
              Markup Divisor Exato · pt-BR (R$)
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '940px' }}>
          <div
            style={{
              fontSize: '54px',
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
            }}
          >
            Precificação Inteligente e Controle de Margem Líquida.
          </div>
          <div style={{ fontSize: '26px', color: '#A1A1AA', lineHeight: 1.35 }}>
            Descubra produtos em prejuízo, simule taxas reais e compare canais lado a lado.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '14px' }}>
          {['iFood', 'Mercado Livre', 'Shopee', 'Balcão / Pix'].map((ch) => (
            <div
              key={ch}
              style={{
                padding: '10px 20px',
                borderRadius: '999px',
                border: '1px solid #27272A',
                background: '#111113',
                color: '#E4E4E7',
                fontSize: '20px',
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
