import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, legalContact, legalEntity } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Termos de Uso',
  description: 'Termos de Uso da plataforma MargemCerta.',
};

export default function TermosPage() {
  return (
    <LegalPage
      badge="Termos de Uso"
      title="Termos de Uso"
      intro="Regras para usar a plataforma MargemCerta. Ao criar uma conta, você concorda com estes termos."
      sections={[
        {
          title: 'Quem somos',
          paragraphs: [
            `A MargemCerta é uma plataforma on-line de precificação e controle de margem, operada por ${legalEntity}. Dúvidas sobre estes termos: fale com a gente ${legalContact}.`,
          ],
        },
        {
          title: 'O serviço',
          paragraphs: [
            'A plataforma calcula preços de venda, margens e lucro estimado a partir dos custos, taxas de canais (como iFood, Mercado Livre, Shopee e maquininhas) e impostos informados por você, além de oferecer simulações, auditorias e relatórios.',
            'Os resultados são estimativas baseadas nos dados que você cadastra. Taxas de marketplaces e alíquotas mudam com frequência: confira-as no seu contrato e com seu contador. A MargemCerta não presta consultoria contábil, fiscal ou jurídica.',
          ],
        },
        {
          title: 'Sua conta',
          paragraphs: [
            'Para usar os recursos completos você precisa criar uma conta com e-mail e senha. Você é responsável por manter sua senha em sigilo e por toda atividade feita na sua conta.',
            'Você deve informar dados verdadeiros e ter capacidade legal para contratar em nome da empresa cadastrada.',
          ],
        },
        {
          title: 'Modo Demonstração',
          paragraphs: [
            'O Modo Demonstração usa dados fictícios, fica salvo apenas no seu navegador e pode ser apagado a qualquer momento. Não use o modo demonstração para guardar informações reais.',
          ],
        },
        {
          title: 'Planos e pagamento',
          paragraphs: [
            <>
              Os planos pagos e seus valores estão na página de{' '}
              <Link href="/precos" className="text-[#0071E3] underline dark:text-[#0A84FF]">
                Preços
              </Link>
              . A cobrança é recorrente (mensal ou anual) e processada por parceiros de pagamento. Você pode cancelar quando quiser; o acesso pago segue até o fim do período já pago.
            </>,
            'Pelo Código de Defesa do Consumidor, contratações feitas pela internet podem ser canceladas em até 7 dias após a assinatura, com reembolso integral.',
          ],
        },
        {
          title: 'Uso permitido',
          paragraphs: [
            'Não é permitido tentar acessar dados de outras empresas, sobrecarregar ou atacar o sistema, fazer engenharia reversa da plataforma ou usá-la para atividades ilegais. Contas que violarem estas regras podem ser suspensas.',
          ],
        },
        {
          title: 'Seus dados',
          paragraphs: [
            <>
              Os produtos, custos e preços que você cadastra são seus. Como tratamos dados pessoais está descrito na{' '}
              <Link href="/privacidade" className="text-[#0071E3] underline dark:text-[#0A84FF]">
                Política de Privacidade
              </Link>
              .
            </>,
          ],
        },
        {
          title: 'Disponibilidade e responsabilidade',
          paragraphs: [
            'Trabalhamos para manter a plataforma disponível, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros. Na máxima extensão permitida pela lei, não nos responsabilizamos por decisões comerciais tomadas com base nas estimativas da plataforma.',
          ],
        },
        {
          title: 'Mudanças nestes termos',
          paragraphs: [
            'Podemos atualizar estes termos. Mudanças relevantes serão avisadas por e-mail ou dentro da plataforma antes de entrarem em vigor.',
          ],
        },
        {
          title: 'Lei aplicável',
          paragraphs: [
            'Estes termos seguem as leis da República Federativa do Brasil.',
          ],
        },
      ]}
    />
  );
}
