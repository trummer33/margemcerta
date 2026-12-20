import React from 'react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';

/**
 * Dados do responsável pelo serviço, exibidos em Termos e Privacidade.
 * `document`: CNPJ/MEI quando houver (vazio = não aparece).
 * `contactEmail`: e-mail de atendimento (vazio = texto genérico).
 */
export const LEGAL_INFO = {
  company: 'MargemCerta',
  document: process.env.NEXT_PUBLIC_COMPANY_DOCUMENT || '',
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'gmarixiss@gmail.com',
  updatedAt: '20 de dezembro de 2026',
};

/** "MargemCerta" ou "MargemCerta (CNPJ ...)" */
export const legalEntity = LEGAL_INFO.document
  ? `${LEGAL_INFO.company} (${LEGAL_INFO.document})`
  : LEGAL_INFO.company;

/** Como falar com a gente: e-mail, se houver. */
export const legalContact = LEGAL_INFO.contactEmail
  ? `pelo e-mail ${LEGAL_INFO.contactEmail}`
  : 'pelos canais de atendimento da plataforma';

export interface LegalSection {
  title: string;
  paragraphs: React.ReactNode[];
}

export function LegalPage({
  badge,
  title,
  intro,
  sections,
}: {
  badge: string;
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto max-w-3xl px-4 pt-12 pb-8 sm:px-6 sm:pt-16">
        <div className="text-center">
          <span className="inline-flex rounded-full border border-white/70 bg-white/55 px-3.5 py-1 text-xs font-medium text-[#0071E3] backdrop-blur-xl dark:border-white/15 dark:bg-white/[0.08] dark:text-[#0A84FF]">
            {badge}
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            {intro}
          </p>
          <p className="mt-2 text-xs text-zinc-500">
            Última atualização: {LEGAL_INFO.updatedAt}
          </p>
        </div>

        <div className="glass-panel mt-10 space-y-8 p-6 text-sm leading-relaxed text-zinc-700 sm:p-8 dark:text-zinc-300">
          {sections.map((section, i) => (
            <section key={section.title}>
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {i + 1}. {section.title}
              </h2>
              <div className="mt-2 space-y-2">
                {section.paragraphs.map((p, j) => (
                  <p key={j}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
