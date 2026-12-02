# Changelog

Todas as mudanças do **Meio a Meio com Razão**, da mais nova para a mais antiga.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [versionamento semântico](https://semver.org/lang/pt-BR/) (MAJOR.MINOR.PATCH).

| Tipo | Significado |
|---|---|
| Adicionado | Recurso novo |
| Alterado | Mudança em algo que já existia |
| Corrigido | Correção de erro |

## [Não lançado] — 2.2.0
### Adicionado
- Lançar sem internet: fila no aparelho com código único por lançamento, envio automático quando a conexão volta, aviso de pendentes e tela de conflito.

## [2.1.0] — 2026-11-30 · Interface Simples
### Adicionado
- Chave **Modo simples / completo**. O app abre no simples, e a escolha fica salva no aparelho.
- Início simples: saldo do mês com entradas, saídas e quem deve a quem (botão Acertar), calendário e as metas 50/30/20.
- Novo lançamento com só o essencial (valor, item, categoria, data, quem pagou e conta). O botão **Mais opções** mostra o resto.
### Alterado
- Ajustes viram uma lista que abre um item por vez.
- Lançamentos, Eu e Gráficos mostram menos informação no modo simples; os textos de ajuda ficam escondidos.
- O banco continua igual ao da 2.0.0.

## [2.0.0] — 2026-11-30 · Banco Financeiro mmr
### Adicionado
- Banco relacional com 20 tabelas `mmr_`. Toda movimentação fica em `mmr_movimentacao`, com detalhes em entrada, saída, divisão, investimento, acerto e transferência.
- Visões de saldo por conta e por pessoa (`mmr_vw_*`).
- Contas bancárias pessoais e conjuntas, com o campo **Conta** no lançamento.
### Alterado
- **Quebra de compatibilidade:** os dados passam da tabela `documentos` para as tabelas `mmr_`. A migração é automática e conferida; para voltar, é preciso restaurar o backup.
- Tabelas de login também com o prefixo `mmr_`.

## [1.17.1] — 2026-11-29 · Banco Sem Tabelas Repetidas
### Corrigido
- As tabelas `*_v13` são apagadas sozinhas, com backup antes se tiverem dados.
- As migrações não criam mais cópias versionadas; a versão do esquema fica na tabela `meta`.
### Adicionado
- `zerar-banco.bat` para recomeçar do zero, com backup antes.

## [1.17.0] — 2026-11-29 · Backup e Senha MySQL
### Adicionado
- Backup diário automático do banco (últimos 30), com "Baixar agora" em Ajustes e restauração pelo phpMyAdmin.
- `criar-usuario-mysql.bat`: o app passa a usar um usuário MySQL próprio com senha, em vez do root sem senha.

## [0.16.0] — 2026-11-29 · V16 - Correção Cache e Saldo
### Corrigido
- Lançamentos que não apareciam depois de atualizar (cache misturando versões).
- Sincronização que parava sem avisar.
### Adicionado
- Aviso de servidor antigo e ligação automática "quem sou eu" nas carteiras antigas.

## [0.15.0] — 2026-11-29 · V15 - Saldo da Pessoa
### Adicionado
- Renda no perfil da pessoa, informada uma vez só e sincronizada.
- Card "Meu saldo geral", aviso ao salvar com quanto sobra, alerta de saldo baixo e a aba **Eu**, que junta todas as carteiras.

## [0.14.0] — 2026-11-29 · V14 - Login por E-mail
### Adicionado
- Login pelo e-mail, validado com código de 6 números (Gmail com senha de app, ou modo simulado).
- Convite do administrador e "Esqueci minha senha".

## [0.10.0] — 2026-11-29 · V13 - Servidor XAMPP
### Adicionado
- API PHP + MySQL que cria o banco sozinha, login com usuário e senha e sincronização a cada 4 s entre o navegador e o APK.
- `copiar-para-xampp.bat`.

## [0.9.0] — 2026-11-26 · V12 - Android
### Adicionado
- Projeto Capacitor para gerar o APK, com bibliotecas e fontes embutidas, ícone, tela de abertura e botão voltar do Android.

## [0.8.1] — 2026-11-25 · V11 - Nomes de exemplo
### Alterado
- Os nomes de exemplo passam a ser sempre pessoa001, pessoa002…
### Corrigido
- O Preencher não confunde mais o número do nome com o valor.

## [0.8.0] — 2026-11-25 · V10 - Divisão Meio a Meio e com Razão
### Alterado
- "Igual" virou **Meio a Meio** e "Razão" virou **com Razão %**, proporcional à renda.
- A divisão personalizada se completa sozinha até 100%.

## [0.7.0] — 2026-11-25 · V09 - Aplicação em POO
### Alterado
- O app foi reescrito em classes (núcleo, componentes, formulários, telas).
### Adicionado
- Seleção de vários dias no calendário (avulsos ou intervalo).

## [0.6.0] — 2026-11-25 · V08 - Calendário POO
### Adicionado
- Componente `Calendario`, usado no Início e em Lançamentos; o clique no dia filtra a lista.

## [0.5.1] — 2026-11-25 · V07 - Correção salvamento
### Corrigido
- Uma carteira nova não recebia lançamentos até recarregar a página.
- O teclado fechava ao digitar o valor.
- Agora, se a gravação falhar, a janela continua aberta e nada do que foi digitado se perde.

## [0.5.0] — 2026-11-25 · V06 - Regra 50/30/20
### Adicionado
- Regra 50/30/20 ajustável, categorias em árvore de até 4 níveis e o tipo **Aporte**.

## [0.4.0] — 2026-11-25 · V05 - Painel e renda
### Adicionado
- Renda por pessoa, metas em % da renda e Início em formato de painel com calendário.

## [0.3.0] — 2026-11-25 · V04 - Tela inicial
### Adicionado
- Tela de apresentação com a marca, base da futura tela de login.

## [0.2.0] — 2026-11-24 · V03 - Pacote Brasil
### Adicionado
- Compra parcelada, forma de pagamento, contas a pagar, visões dia/semana/mês/ano, projetos, lançar por frase e receitas.

## [0.1.1] — 2026-11-22 · V02 - Arquivos separados
### Alterado
- HTML, CSS e JS em arquivos separados, sem função nova.

## [0.1.0] — 2026-11-22 · V01 - Meio a Meio com Razão
### Adicionado
- Primeira versão: carteiras individuais, de casal ou de grupo; divisão; "quem deve a quem"; orçamentos com alertas; calendário; recorrentes; gráficos; exportação para Excel; tema claro e escuro.
