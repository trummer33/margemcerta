import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0B1F38' }}>
        <svg width="180" height="180" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 13H27L12 32L27 51H20L5 32Z" fill="#F7F8F5" />
          <path d="M37 13H44L59 32L44 51H37L52 32Z" fill="#32D5B0" />
          <path d="M23 27H41V37H23Z" fill="#32D5B0" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
