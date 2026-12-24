# Semijoias e custo de tráfego pago — revisão de 24/12/2026

## O que muda
- Simulador e cadastro de produtos: ficha de semijoias com bruto, banho cotado ou estimado, pedras, montagem, embalagem e acréscimo de perdas.
- Comissão configurável, quatro presets ilustrativos e taxa de cartão, impostos e taxas fixas utilizam o mesmo motor. A comissão é percentual sobre o preço vendido.
- Tráfego pago por peça: gasto atribuído à campanha dividido pelas unidades vendidas atribuídas. O valor integra o custo unitário no simulador, catálogo, auditoria, laboratório e comparador. ROAS é ilustrativo, não representa lucro nem integração de Ads.
- Reajuste de cotação: projeção percentual no simulador e listagem por metal no catálogo, com aplicação manual do custo (não muda os preços de venda).
- CSV: importação assistida do custo consolidado ou de bruto/banho pronto/pedras/montagem/embalagem/perdas, com taxa de comissão e tráfego por unidade.

## Cenário de validação (valores fictícios)
Bruto R$4; banho 4 g × 5 ÷ 1000 × R$700/g + R$2 = R$16; montagem R$3; embalagem R$2; perdas 4% sobre R$25 = R$1. Total R$26.
Com comissão 30%, imposto 6%, cartão 4% e meta 20%, preço ideal R$65 e lucro R$13.
Metal +10%, mesmo preço: lucro R$11,54; margem 17,75%, preço ideal R$68,65.
Anúncios R$500 / 50 unidades atribuídas = R$10/un; lucro R$3 e preço ideal R$90 com cotação original.

A fórmula por milésimos segue a hipótese de precificação do exemplo; confirmar com a galvanoplastia. O usuário pode preencher o custo pronto. Não double-count anúncios como custo fixo. Se não houver unidades atribuídas positivas, não calcular custo por unidade.

## Publicação segura
1. Aplicar `20261224-semijoias-trafego-pago.sql` em homologação e verificar que as duas colunas novas foram criadas, os registros antigos mantêm paid_traffic_cost zero e a política RLS existente continua aplicada por organização.
2. Em conta de teste/homologação, criar, recarregar, editar, importar e recalcular uma peça; confirmar que outra organização não consegue acessá-la.
3. Somente após validações e autorização para produção, aplicar a migração aditiva no banco correto antes de publicar o código. O código antigo continua compatível com as colunas novas. Não rodar DDL em projeto não confirmado.
4. Commit/branch desta entrega deve ser integrado ao main somente após validação da migração. Para reversão do código, conservar colunas até avaliar os dados gravados; não removê-las automaticamente.

## Testes
`node --test scripts/semijoias-trafego.test.mjs` — testes de fórmulas, arredondamento, cenário do metal, tráfego, auditoria e compatibilidade.
`npm run typecheck` e `npm run build` — compilação e tipos.
