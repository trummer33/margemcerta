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
            'linear-gradient(135deg, #0F172A 0%, #0B1933 55%, #0B3B8C 100%)',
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
            d="M13 47V17.5C13 15.2 15.7 13.9 17.5 15.3L32 26.8V39.2L22.5 31.4V47C22.5 48.7 21.1 50 19.5 50H16C14.3 50 13 48.7 13 47Z"
            fill="#FFFFFF"
          />
          <path
            d="M32 26.8L46.5 14.3C48.3 12.8 51 14 51 16.4V47C51 48.7 49.7 50 48 50H44.5C42.9 50 41.5 48.7 41.5 47V28.4L32 39.2V26.8Z"
            fill="#10B981"
          />
          <path
            d="M32 26.8L41.5 18.6V28.4L32 39.2V26.8Z"
            fill="#A7F3D0"
            fillOpacity="0.25"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
