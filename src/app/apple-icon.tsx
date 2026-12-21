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
            'linear-gradient(135deg, #111827 0%, #0B2545 55%, #0055C4 100%)',
        }}
      >
        <svg
          width="136"
          height="136"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M14 47V19.5C14 17.6 16.2 16.5 17.7 17.7L32 29.2V39.2L22.5 31.4V47C22.5 48.1 21.6 49 20.5 49H16C14.9 49 14 48.1 14 47Z"
            fill="#F8FAFC"
          />
          <path
            d="M32 29.2L46.3 15.8C47.8 14.4 50 15.5 50 17.5V47C50 48.1 49.1 49 48 49H43.5C42.4 49 41.5 48.1 41.5 47V29.8L32 39.2V29.2Z"
            fill="#34D399"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
