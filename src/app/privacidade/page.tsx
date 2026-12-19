import type { Metadata } from 'next';
import { LegalPage, legalContact, legalEntity } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Política de Privacidade',
  description:
    'Como a MargemCerta coleta, usa e protege seus dados pessoais (LGPD).',
};

export default function PrivacidadePage() {
  return (
    <LegalPage
      badge="Privacidade"
      title="Política de Privacidade"
      intro="Como a MargemCerta coleta, usa e protege seus dados, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018)."
      sections={[
        {
          title: 'Controlador dos dados',
          paragraphs: [
            `${legalEntity} é o controlador dos dados pessoais tratados na plataforma. Para assuntos de privacidade, fale com a gente ${legalContact}.`,
          ],
        },
        {
          title: 'Dados que coletamos',
          paragraphs: [
            'Conta: e-mail e senha (a senha é guardada de forma criptografada; não temos acesso a ela).',
            'Empresa: nome da empresa, tipo de negócio, regime tributário e alíquota de imposto informados por você.',
            'Uso da plataforma: produtos, custos, preços, canais de venda, taxas, custos fixos, histórico de reajustes e relatórios de auditoria que você cadastra ou gera.',
            'Contato comercial: se você pedir contato pelo formulário, guardamos nome, e-mail, WhatsApp (opcional) e nome da empresa.',
            'Dados técnicos: cookies e armazenamento local do navegador necessários para manter você conectado e lembrar preferências, como o tema claro ou escuro.',
          ],
        },
        {
          title: 'Para que usamos',
          paragraphs: [
            'Para criar e manter sua conta, calcular preços e margens, gerar relatórios, processar pagamentos de planos, responder pedidos de contato, prevenir fraudes e abusos, e cumprir obrigações legais.',
            'Não vendemos seus dados e não os usamos para publicidade de terceiros.',
          ],
        },
        {
          title: 'Base legal',
          paragraphs: [
            'Tratamos seus dados para executar o contrato de uso da plataforma (art. 7º, V, da LGPD), por legítimo interesse em manter o serviço seguro (art. 7º, IX), para cumprir obrigações legais (art. 7º, II) e, no formulário de contato, com o seu consentimento (art. 7º, I).',
          ],
        },
        {
          title: 'Com quem compartilhamos',
          paragraphs: [
            'Usamos fornecedores que processam dados em nosso nome: infraestrutura em nuvem para hospedagem da aplicação (como Google Cloud Run ou Vercel), banco de dados e autenticação (como Supabase) e, quando houver assinatura paga, o processador de pagamento escolhido (por exemplo, Stripe, Mercado Pago ou Asaas). Esses serviços podem armazenar dados fora do Brasil, com salvaguardas contratuais de proteção.',
            'Relatórios de auditoria só ficam acessíveis a outras pessoas se você gerar um link de compartilhamento, que expira automaticamente.',
          ],
        },
        {
          title: 'Por quanto tempo guardamos',
          paragraphs: [
            'Mantemos os dados enquanto sua conta estiver ativa. Ao excluir a conta, apagamos ou anonimizamos os dados, exceto o que a lei nos obriga a guardar (por exemplo, registros fiscais de pagamentos).',
          ],
        },
        {
          title: 'Seus direitos',
          paragraphs: [
            `Você pode pedir a qualquer momento: confirmação de que tratamos seus dados, acesso, correção, portabilidade, exclusão, informação sobre compartilhamento e revogação do consentimento. Basta falar com a gente ${legalContact}. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
          ],
        },
        {
          title: 'Segurança',
          paragraphs: [
            'Os dados de cada empresa são isolados no banco de dados (Row Level Security), as conexões são criptografadas (HTTPS) e o acesso é protegido por senha. Nenhum sistema é 100% seguro; se houver um incidente relevante, avisaremos você e a ANPD conforme a lei.',
          ],
        },
        {
          title: 'Mudanças nesta política',
          paragraphs: [
            'Podemos atualizar esta política. A data da última atualização fica no topo da página, e mudanças relevantes serão avisadas por e-mail ou na plataforma.',
          ],
        },
      ]}
    />
  );
}
