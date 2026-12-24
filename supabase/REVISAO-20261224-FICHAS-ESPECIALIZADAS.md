# Fichas de perfumaria e confecção — 24/12/2026

- Perfumaria: custo do lote adquirido/essência e diluente, volume útil (perda percentual), custo por ml, volume por frasco. A aproximação pressupõe volume aditivo e aproveitamento contínuo do restante; não é prescrição de formulação. Para produtos prontos a diluição pode ser zero.
- Confecção: metragem líquida por peça × valor do metro × (1 + acréscimo de corte), acrescido dos aviamentos. O acréscimo não é uma taxa de rendimento.
- Frasco, embalagem e mão de obra são separados do CMV; o mesmo motor de markup calcula preço, lucro e tráfego pago em ambos os nichos. Os valores das fichas são exemplos fictícios.
- O campo opcional niche_cost persiste a ficha detalhada; produtos antigos mantêm os valores originais. A mesma ficha aparece na edição e no simulador; tipos especializados são mutuamente exclusivos.
- O modelo CSV inclui uma coluna opcional "Ficha especializada" com JSON entre aspas; utilize o exemplo baixável e salve no formato UTF-8. Importações tradicionais por CMV/semijoias continuam suportadas.

## Homologação
Aplicar a migração aditiva `20261224-fichas-perfumaria-confeccao.sql` antes de disponibilizar o cadastro especializado. Ela não altera linhas existentes, RLS, permissões, autenticação ou faturamento. Validar a coluna nova e persistência apenas numa conta de testes.

`node --test scripts/fichas-especializadas.test.mjs scripts/semijoias-trafego.test.mjs`: fórmulas, casos inválidos, importação especializada e compatibilidade de auditoria.
