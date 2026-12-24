import React from 'react';

interface ChannelBadgeProps {
  slug?: string;
  name: string;
  size?: 'sm' | 'md';
}

interface BadgeStyle {
  bg: string;
  fg: string;
  text: string;
}

function resolveChannelStyle(slug: string, name: string): BadgeStyle {
  const key = `${slug} ${name}`.toLowerCase();

  if (key.includes('ifood')) {
    return { bg: '#EA1D2C', fg: '#FFFFFF', text: 'iF' };
  }
  if (key.includes('mercado livre') || key.includes('ml-')) {
    return { bg: '#FFE600', fg: '#2D3277', text: 'ML' };
  }
  if (key.includes('shopee')) {
    return { bg: '#EE4D2D', fg: '#FFFFFF', text: 'S' };
  }
  if (key.includes('amazon')) {
    return { bg: '#232F3E', fg: '#FF9900', text: 'a' };
  }
  if (key.includes('magalu')) {
    return { bg: '#0086FF', fg: '#FFFFFF', text: 'M' };
  }
  if (key.includes('shein')) {
    return { bg: '#18181B', fg: '#FFFFFF', text: 'SH' };
  }
  if (key.includes('rappi')) {
    return { bg: '#FF441F', fg: '#FFFFFF', text: 'R' };
  }
  if (key.includes('99food') || key.includes('99')) {
    return { bg: '#FACC15', fg: '#18181B', text: '99' };
  }
  if (key.includes('nuvemshop')) {
    return { bg: '#2C3357', fg: '#FFFFFF', text: 'N' };
  }
  if (key.includes('balc') || key.includes('whatsapp') || key.includes('pix')) {
    return { bg: '#10B981', fg: '#FFFFFF', text: 'PIX' };
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return { bg: '#087E73', fg: '#FFFFFF', text: initials || 'MC' };
}

export function ChannelBadge({
  slug = '',
  name,
  size = 'md',
}: ChannelBadgeProps) {
  const style = resolveChannelStyle(slug, name);
  const dim =
    size === 'sm'
      ? 'h-6 w-6 rounded-lg text-[9px]'
      : 'h-8 w-8 rounded-xl text-[11px]';

  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: style.bg, color: style.fg }}
      className={`inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight shadow-sm ring-1 ring-black/10 dark:ring-white/15 ${dim}`}
    >
      {style.text}
    </span>
  );
}
