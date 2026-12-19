# Contribuindo com o MargemCerta

Obrigado pelo interesse em contribuir com o **MargemCerta**! Este projeto é open source sob a licença [MIT](LICENSE) e contribuições de correções, melhorias de UX, novos presets de canais e testes são muito bem-vindas.

## Como começar

1. Faça um **fork** do repositório e clone localmente:
   ```bash
   git clone https://github.com/<seu-usuario>/margemcerta.git
   cd margemcerta
   ```
2. Instale as dependências:
   ```bash
   npm install
   ```
3. (Opcional) Copie `.env.local.example` para `.env.local` caso queira conectar um projeto Supabase, Stripe, Mercado Pago ou Asaas:
   ```bash
   cp .env.local.example .env.local
   ```
4. Rode o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```

## Antes de abrir um Pull Request

Execute as verificações locais para garantir que o build e os tipos continuam íntegros:

```bash
npm run typecheck
npm run build
```

Se alterar rotas, APIs de billing, autenticação ou leads, execute também a suíte E2E contra o servidor local:

```bash
E2E_BASE_URL=http://127.0.0.1:8080 npm run test:e2e
```

## Diretrizes

- Mantenha a interface e as mensagens ao usuário em **pt-BR** (moeda BRL / `R$`).
- Nunca commite chaves, tokens ou arquivos `.env.local`.
- Prefira PRs pequenos e focados, descrevendo claramente o problema resolvido e como testar.

## Contato / Contribuidores

- `gmarixiss@gmail.com`
- `adrianbr2017br@gmail.com`
