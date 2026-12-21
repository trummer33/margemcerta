import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '40px',
          background:
            'linear-gradient(135deg, #0F172A 0%, #0055C4 52%, #0071E3 100%)',
          position: 'relative',
          color: '#FFFFFF',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <span
          style={{
            fontSize: '104px',
            fontWeight: 800,
            letterSpacing: '-0.05em',
            lineHeight: 1,
          }}
        >
          M
        </span>
        <div
          style={{
            position: 'absolute',
            top: '34px',
            right: '32px',
            width: '22px',
            height: '22px',
            borderRadius: '999px',
            backgroundColor: '#34D399',
          }}
        />
      </div>
    ),
    { ...size }
  );
}
