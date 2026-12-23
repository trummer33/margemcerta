import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Relatório compartilhado',
  robots: {index:false,follow:false,nocache:true},
  referrer: 'no-referrer',
};
export const dynamic='force-dynamic';
export const revalidate=0;

export default function PublicAuditLayout({children}:{children:ReactNode}) { return children; }
