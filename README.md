# MargemCerta

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Demo-margemcerta--six.vercel.app-0071E3)](https://margemcerta-six.vercel.app)

Plataforma SaaS B2B **open source** de **Precificação Inteligente (Markup Divisor)**, **Reconciliação de Taxas de Canais** e **Controle de Margem Líquida** para restaurantes (iFood/delivery), lojas físicas e sellers (Mercado Livre e Shopee).

- **Demo ao vivo:** https://margemcerta-six.vercel.app
- **Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Framer Motion · Lucide React · Recharts · Supabase (PostgreSQL + Auth + RLS)
- **Idioma e Moeda:** 100% pt-BR (BRL / R$)

---

## Rodando localmente

```bash
git clone https://github.com/trummer33/margemcerta.git
cd margemcerta
npm install
cp .env.local.example .env.local # opcional (Supabase / Stripe / Pix)
npm run dev
```

Acesse `http://localhost:8080`.

---

## Checklist de Produção (Google Cloud Run)

### 1. Banco de Dados (Supabase)
1. Crie um projeto no Supabase e execute [supabase/schema.sql](supabase/schema.sql) no SQL Editor (script idempotente com políticas RLS por `organization_id`).
2. Habilite autenticação por **Email/Password** em *Authentication → Providers*.

### 2. Variáveis de Ambiente (Cloud Run)

> Em produção sem gateway de pagamento configurado, os endpoints de checkout/Pix recusam cobranças simuladas (`503`) para evitar ativação de planos sem pagamento. Para testar checkout simulado em homologação, defina `BILLING_SANDBOX=true`.

| Variável | Obrigatória | Escopo | Finalidade |
| :--- | :---: | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | Recomendada | Build + Runtime | URL pública HTTPS do app (OpenGraph/WhatsApp, retorno de checkout e `notification_url` do Mercado Pago) |
| `NEXT_PUBLIC_SUPABASE_URL` | Produção | Build + Runtime | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Produção | Build + Runtime | Chave pública anon do Supabase (client + SSR) |
| `SUPABASE_SERVICE_ROLE_KEY` | Produção | Runtime (Secret) | Sincronização server-side de webhooks, entitlements e links públicos |
| `AUTH_SESSION_SECRET` | Opcional | Runtime (Secret) | Chave HMAC dos cookies de sessão quando operando sem Supabase |
| `BILLING_SANDBOX` | Opcional | Runtime | Defina `true` apenas em homologação para habilitar checkout/Pix simulado |
| `STRIPE_SECRET_KEY` | Opcional | Runtime (Secret) | Checkout e Portal do Cliente Stripe (Cartão) |
| `STRIPE_WEBHOOK_SECRET` | Opcional | Runtime (Secret) | Verificação HMAC-SHA256 em `POST /api/billing/webhook` |
| `MERCADOPAGO_ACCESS_TOKEN` | Opcional | Runtime (Secret) | Geração de Pix nativo via Mercado Pago em `POST /api/billing/pix` |
| `ASAAS_API_KEY` | Opcional | Runtime (Secret) | Geração de Pix nativo via Asaas (usado se Mercado Pago não estiver ativo) |
| `ASAAS_BASE_URL` | Opcional | Runtime | Endpoint Asaas (padrão `https://api.asaas.com/v3`, use sandbox para testes) |
| `PIX_WEBHOOK_TOKEN` | Opcional | Runtime (Secret) | Token compartilhado (`asaas-access-token` / `x-webhook-token`) em `POST /api/billing/pix/webhook` |

### 3. Webhooks de Pagamento
- **Stripe:** aponte para `https://<sua-url>/api/billing/webhook` (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`).
- **Pix (Mercado Pago / Asaas):** aponte para `https://<sua-url>/api/billing/pix/webhook`. Ambos os endpoints são idempotentes via `billing_webhook_events`.

### 4. Build Standalone, Deploy e Testes E2E

```bash
# 1. Validar tipos e gerar build standalone
npm run typecheck
npm run build
rm -rf .next/standalone/.next/static && cp -r .next/static .next/standalone/.next/static

# 2. Deploy no Google Cloud Run (us-east1)
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy margemcerta \
  --project=<PROJECT_ID> \
  --source . --no-build --base-image=nodejs22 --run-upload \
  --region=us-east1 --allow-unauthenticated \
  --labels=managed-by=antigravity --quiet

# 3. Executar suíte E2E contra a URL publicada
E2E_BASE_URL=https://<sua-url-cloud-run> npm run test:e2e
```

---

## Contribuindo

Contribuições são muito bem-vindas! Veja o guia em [CONTRIBUTING.md](CONTRIBUTING.md).

**Contato / Contribuidores:**
- `gmarixiss@gmail.com`
- `adrianbr2017br@gmail.com`

## Licença

Distribuído sob a licença **MIT**. Consulte [LICENSE](LICENSE) para mais informações.

## Supabase Auth: proteção de rotas

As rotas internas são protegidas por middleware que valida a identidade no Supabase Auth, sem confiar no cookie isoladamente. A landing page, login, recuperação, preços e links públicos de auditoria não exigem login. APIs continuam verificando o usuário, o vínculo com a organização, as assinaturas e o MFA administrativo independentemente do middleware. O modo local/demonstração sem configuração Supabase permanece apenas no desenvolvimento.

- Configure `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ou a chave anon legada). Nunca exponha `SUPABASE_SERVICE_ROLE_KEY` no frontend.
- Confira **Authentication → URL Configuration**: URL da aplicação e callbacks permitidos (`/auth/callback`, `/entrar`, `/redefinir-senha` e as variações necessárias de `/auth/callback?next=...`). Mantenha confirmação de email ativa e teste recuperação.
- Depois dos scripts SQL existentes de segurança, revise/aplique `supabase/migrations/20261224155142_auth_route_rls_hardening.sql`. Não execute novamente o schema base sobre produção após migrar sem revisar as funções e políticas.
- Testes: `bun test scripts/auth-routes.test.mjs`, `npm run typecheck`, `npm run build`, `E2E_BASE_URL=https://preview.exemplo node scripts/auth-routes-smoke.mjs`. Verifique login, recuperação, Google, MFA e isolamento com duas contas de homologação antes de publicar.
