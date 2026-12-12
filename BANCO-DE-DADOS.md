# Banco de dados — Meio a Meio com Razão (v3.0.0)

Banco `meioameio` (MySQL/MariaDB do XAMPP). Todas as tabelas têm o prefixo **`mmr_`**. O código que cria as tabelas, migra os dados antigos e faz a tradução para o app está em `servidor/api/financeiro.php`.

## Regras

| Regra | Como o banco garante |
|---|---|
| Toda movimentação financeira passa por **`mmr_movimentacao`** | Entrada, saída, aporte, acerto e transferência sempre geram uma linha nela. As tabelas de detalhe são 1 para 1 com ela e são apagadas junto (`ON DELETE CASCADE`) |
| O usuário é o dono da informação | Carteira privada: `mmr_carteira.privada = 1` e `dono_usuario_id`; só o dono lê e grava. Conta pessoal: `mmr_conta_banco.usuario_id`; só o dono vê |
| Individual, casal e grupo não se misturam | Cada movimentação pertence a **uma** carteira (`carteira_id`). Nada é copiado de uma carteira para outra |
| O efeito no saldo se comunica | As visões `mmr_vw_` somam o efeito por pessoa e por conta, juntando todas as carteiras: a minha parte de um gasto do casal (`mmr_saida_divisao`) entra no meu saldo pessoal, e a conta de onde saiu o dinheiro diminui |
| Pendente não conta | Data futura ou conta a pagar ainda não paga ficam fora dos saldos |
| Pronto para sincronizar offline (v2.1.0) | Registros com `id` gerado no aparelho, `versao` (conta as alterações), `seq` (ordem do servidor, de `mmr_sequencia`), `apagado` (marca de exclusão) e `autor_usuario_id`. Cada gravação fica em `mmr_sincronizacao` |
| Sem tabelas repetidas | Mudanças futuras alteram as tabelas no lugar; a versão do banco fica em `mmr_meta` (chave `esquema`) |

## Tabelas

| Tabela | Guarda | Chave | Liga com |
|---|---|---|---|
| `mmr_usuario` | Login: e-mail, nome, senha (bcrypt), admin, e-mail validado | `id` | — |
| `mmr_sessao` | Logins ativos em cada aparelho (temporário) | `token` | `mmr_usuario` |
| `mmr_codigo` | Códigos de 6 números enviados por e-mail (temporário, só o hash) | `id` | `mmr_usuario` |
| `mmr_perfil_renda` | Renda da pessoa: salário, outras rendas, dia do pagamento, % do alerta, conta padrão | `usuario_id` | `mmr_usuario` |
| `mmr_carteira` | Carteira individual, casal ou grupo; privada ou compartilhada; dia de início do mês; divisão padrão; metas (`config`) | `id` | dono → `mmr_usuario` |
| `mmr_carteira_membro` | Pessoas da carteira: nome, cor, peso da divisão, renda digitada, login ligado (`usuario_id`), arquivada | `carteira_id + id` | FK `mmr_carteira` |
| `mmr_categoria` | Categorias e subcategorias (`pai_id`), grupo 50/30/20 | `carteira_id + id` | FK `mmr_carteira` |
| `mmr_projeto` | Etiquetas de projeto (viagem, reforma) | `carteira_id + id` | FK `mmr_carteira` |
| `mmr_pote` | (v3.4.0) Potes da divisão do orçamento de cada carteira, por modelo (`potes` = 6 potes, `meu` = do meu jeito): nome, cor, %, guardar. O modelo em uso fica em `mmr_carteira.modelo_divisao` (`potes` ou `meu`). (v3.5.0) O 50/30/20 saiu: carteiras com `regra` ou sem modelo passam sozinhas para `potes`; os % antigos ficam em `config.groups` só como histórico e o pote de cada categoria em `mmr_categoria.pote` | `carteira_id`, `modelo`, `id` | `mmr_carteira` |
| `mmr_conta_banco` | Contas: nome, banco, código do banco (`compe`, v3.2.0, ex.: 260 Nubank), tipo, saldo inicial. **Pessoal** (`usuario_id`) ou **conjunta** (`carteira_id`) | `id` | `mmr_usuario` ou `mmr_carteira` |
| **`mmr_movimentacao`** | **Toda** movimentação: tipo (`entrada`, `saida`, `investimento`, `acerto`, `transferencia`), valor, data, descrição, categoria, projeto, **conta**, pessoa, recorrência de origem | `id` | FK `mmr_carteira` |
| `mmr_entrada` | Receita: quem recebeu, fonte (salário, extra, reembolso…) | `movimentacao_id` | FK `mmr_movimentacao` |
| `mmr_saida` | Despesa: quem pagou, forma de pagamento, modo de divisão, parcela (grupo, n de N), conta a pagar, paga, vencimento | `movimentacao_id` | FK `mmr_movimentacao` |
| `mmr_saida_divisao` | **Parte de cada pessoa** em cada despesa (% e R$; a soma das partes é igual ao total) | `movimentacao_id + membro_id` | FK `mmr_saida` |
| `mmr_investimento` | Aporte em reserva ou investimento: quem aportou | `movimentacao_id` | FK `mmr_movimentacao` |
| `mmr_acerto` | Acerto entre pessoas: de quem, para quem | `movimentacao_id` | FK `mmr_movimentacao` |
| `mmr_transferencia` | (v2.2.0) **Saque** (conta bancária → Dinheiro em mãos) e transferência entre contas: origem e destino. Não é gasto nem receita | `movimentacao_id` | FK `mmr_movimentacao` |
| `mmr_recorrencia` | Modelos que se repetem (aluguel, salário): frequência, início, fim, gerado até; o resto do modelo em JSON | `id` | FK `mmr_carteira` |
| `mmr_sequencia` | Contador da ordem das mudanças (`seq`) | `id` | — |
| `mmr_sincronizacao` | Registro de cada gravação: quem, o quê, quando, `seq` (histórico e base da sincronização offline) | `id` | — |
| `mmr_meta` | Versão do banco e resultado da migração (`migracao_v2`) | `chave` | — |

Campos de controle presentes nas tabelas sincronizadas: `seq`, `versao`, `apagado`, `autor_usuario_id`, `criado`, `atualizado` (ms). Colunas `extra`/`config`/`modelo` (JSON) guardam campos do app que não têm coluna própria (cores, metas, campos de versões antigas), para nada se perder.

## Dinheiro em espécie e conta obrigatória (v2.2.0)

| Regra | Como fica no banco |
|---|---|
| Todo usuário tem a conta **Dinheiro em mãos** | Linha em `mmr_conta_banco` com `tipo = 'dinheiro'`, criada sozinha no login (id `din-<usuário>`). Pode ser renomeada (Bolso, Bolsa…) |
| Saque | `mmr_movimentacao.tipo = 'transferencia'`, `conta_banco_id` = conta de origem, e `mmr_transferencia` com origem e destino |
| Gasto pago em dinheiro | `mmr_saida.forma_pagamento = 'dinheiro'` e `conta_banco_id` = Dinheiro em mãos de quem pagou |
| Conta obrigatória | O app só salva lançamento meu com conta. Exceções: cartão de crédito (`forma_pagamento = 'credito'`) e dinheiro de outra pessoa da carteira |
| Saldo em dinheiro negativo | O app avisa e deixa salvar |

| Migração (uma vez só, ao atualizar) | O que faz |
|---|---|
| Backup antes | `api/privado/backups/meioameio-antigas-antesv220-<data>.sql` (contas, movimentações, recorrências e perfis) |
| Pago em dinheiro | Ligado ao Dinheiro em mãos de quem pagou |
| Cartão de crédito | Fica sem conta (a tela de cartões vem depois) |
| Os outros | Ligados à conta padrão de quem pagou (a do perfil ou a primeira conta pessoal) |
| Quem não tinha conta bancária | Fica sem conta; o app mostra "N lançamentos sem conta — revisar" |
| Recorrências | O modelo também ganha a conta |
| Resumo | `mmr_meta`, chave `migracao_220` (a coluna `valor` passou a `MEDIUMTEXT`) |

## Excluir a própria conta (v2.3.0)

| Dado da pessoa | O que acontece |
|---|---|
| `mmr_usuario`, `mmr_sessao`, `mmr_codigo`, `mmr_sincronizacao` | Linhas apagadas (DELETE) |
| Carteiras privadas ou individuais dela | `DELETE` em `mmr_carteira`: membros, categorias, projetos, movimentações (e detalhes) e recorrências saem em cascata |
| `mmr_conta_banco` pessoais (e Dinheiro em mãos) | DELETE |
| `mmr_perfil_renda` | Fica só a linha com `apagado = 1` e todos os campos vazios (os outros aparelhos sincronizam a remoção) |
| Carteiras compartilhadas — Manter | O membro dela fica com `usuario_id = NULL` e o nome "… (ex-membro)"; `conta_banco_id` das contas dela vira NULL |
| Carteiras compartilhadas — Apagar | Movimentações e recorrências dela ficam só com `apagado = 1`, valor 0 e campos vazios |
| `dono_usuario_id` das compartilhadas | Passa para a próxima pessoa com login (ou NULL) |
| `autor_usuario_id` | NULL nos registros que ficam |
| Último usuário | Todas as tabelas financeiras são esvaziadas |

## Só valores reais (v3.0.0)

| Regra | No banco |
|---|---|
| Renda de uma pessoa | Soma de `mmr_movimentacao` tipo `entrada` (com `mmr_entrada.recebido_por_membro` = pessoa dela, ou sem pessoa numa carteira individual/privada), data até hoje |
| `mmr_perfil_renda.salario` e `outras` | Continuam guardados, **sem uso** |
| Divisão "com Razão %" | Gravada em `mmr_saida_divisao` no momento do gasto, pela renda do mês anterior fechado |
| Ação `entradasReais` | Devolve só totais por pessoa e dia (de quem divide carteira com quem pediu) |

```sql
-- renda real de cada pessoa por mês
SELECT u.nome, DATE_FORMAT(m.data, '%Y-%m') AS mes, SUM(m.valor) AS receitas
FROM mmr_movimentacao m JOIN mmr_entrada e ON e.movimentacao_id = m.id JOIN mmr_carteira c ON c.id = m.carteira_id
JOIN mmr_carteira_membro mb ON mb.carteira_id = m.carteira_id AND (mb.id = e.recebido_por_membro OR (e.recebido_por_membro IS NULL AND (c.privada = 1 OR c.tipo = 'individual')))
JOIN mmr_usuario u ON u.id COLLATE utf8mb4_unicode_ci = mb.usuario_id COLLATE utf8mb4_unicode_ci
WHERE m.apagado = 0 AND m.tipo = 'entrada' AND m.data <= CURDATE() GROUP BY u.nome, mes ORDER BY mes;
```

## Visões de saldo

| Visão | Mostra | Fórmula |
|---|---|---|
| `mmr_vw_saldo_conta` | Saldo atual de cada conta bancária | saldo inicial + entradas − saídas − aportes − acertos − transferências de saída + transferências de entrada |
| `mmr_vw_saldo_pessoal` | Por pessoa, carteira e mês (calendário) | salário lançado, outras entradas, **minha parte** das saídas, meus aportes |
| `mmr_vw_saldo_pessoal_mes` | Por pessoa e mês, juntando todas as carteiras | renda do perfil (ou o salário lançado, se não houver renda) + outras entradas − minha parte − meus aportes = **sobra** |
| `mmr_vw_acerto` | Quem deve a quem em cada carteira | pagou − sua parte + acertos pagos − acertos recebidos |

## Consultas úteis (phpMyAdmin › SQL)

```sql
-- (v2.2.0) lançamentos ainda sem conta (fora cartão de crédito e saques)
SELECT m.id, m.data, m.descricao, m.valor FROM mmr_movimentacao m LEFT JOIN mmr_saida s ON s.movimentacao_id = m.id
WHERE m.apagado = 0 AND m.conta_banco_id IS NULL AND m.tipo <> 'transferencia' AND COALESCE(s.forma_pagamento, '') <> 'credito';
-- (v2.2.0) saldo do dinheiro em espécie de cada pessoa
SELECT u.nome, v.nome AS conta, v.saldo_atual FROM mmr_vw_saldo_conta v JOIN mmr_usuario u ON u.id = v.usuario_id WHERE v.tipo = 'dinheiro';
```


```sql
-- Saldo das contas
SELECT nome, tipo, saldo_inicial, saldo_atual FROM mmr_vw_saldo_conta;

-- Quanto sobrou para cada pessoa em cada mês (todas as carteiras juntas)
SELECT u.nome, v.mes, v.renda_perfil, v.minha_parte_saidas, v.meus_aportes, v.sobra
FROM mmr_vw_saldo_pessoal_mes v JOIN mmr_usuario u ON u.id = v.usuario_id ORDER BY v.mes DESC;

-- Lançamentos de uma carteira com a parte de cada pessoa
SELECT m.data, m.descricao, m.valor, mb.nome AS pessoa, d.percentual, d.valor AS parte
FROM mmr_movimentacao m JOIN mmr_saida_divisao d ON d.movimentacao_id = m.id
JOIN mmr_carteira_membro mb ON mb.carteira_id = m.carteira_id AND mb.id = d.membro_id
WHERE m.apagado = 0 ORDER BY m.data DESC;
```
