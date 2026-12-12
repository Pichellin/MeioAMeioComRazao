# Changelog

Todas as mudanças do **Meio a Meio com Razão**, da mais nova para a mais antiga.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [versionamento semântico](https://semver.org/lang/pt-BR/) (MAJOR.MINOR.PATCH).

| Tipo | Significado |
|---|---|
| Adicionado | Recurso novo |
| Alterado | Mudança em algo que já existia |
| Corrigido | Correção de erro |

## [Não lançado]
### Adicionado
- Logotipos dos bancos (etapa 2 da busca de bancos).
- Lançar sem internet (fila no aparelho, aviso de pendentes e tela de conflito).
- Tela para administrar cartões de crédito.

## [3.5.1] — 2026-12-12 · Transferencias
### Corrigido
- A transferência entre contas ficava escondida atrás do botão "Saque". Agora é **Transferir**, ao lado de Despesa, Receita e Aporte.
### Adicionado
- Atalhos **Entre minhas contas**, **Saque**, **Depósito**, **Pagar fatura** e **Para alguém**, cada um já com a origem e o destino.
- "Sai de" / "Entra em" com o saldo de hoje e como fica, e **⇅** para inverter.
- **Pagar fatura do cartão**: preenche o valor em aberto, baixa a dívida do cartão e não conta de novo como despesa.
- **Para alguém**: como Acerto (com a conta de origem) ou só um Pix, sem mexer nos acertos.
- Botão **⇆ Transferir** / **⇆ Pagar fatura** em Contas e categorias; frase "transferi…", "paguei a fatura", "depositei…".

## [3.5.0] — 2026-12-12 · Seis Potes
### Alterado
- O **50/30/20 saiu do app**. Os **6 potes** viram o padrão de toda carteira e o **Do meu jeito** é o segundo modelo.
- Do meu jeito começa vazio, com **Importar os 6 potes** (só traz os que faltam) e **+ Criar do zero**; importar ou criar faz ele passar a valer e os 6 potes ficam desativados (guardados, esmaecidos, com "Voltar aos 6 potes").
- "Recomeçar do zero" apaga os seus potes e volta aos 6 potes.
- Carteiras que estavam no 50/30/20 passam sozinhas para os 6 potes, com cada categoria no pote mais parecido. Nada é apagado.
- Títulos e textos de Início, Relatórios, Eu, Ajustes e Contas e categorias sem "50/30/20", "Necessidades" ou "Desejos".

## [3.4.0] — 2026-12-11 · Divisao em Potes
### Adicionado
- **Divisão do orçamento** em Planejar e em Ajustes: modelos **50/30/20**, **6 potes** (Custos fixos, Liberdade financeira, Conforto, Metas, Prazeres, Conhecimento) e **Do meu jeito** (criar, renomear, tornar pote de guardar e remover potes).
- Rosquinha com o plano (anel de fora) e o que já foi usado (anel de dentro), "X% alocado", barra deslizante e − / + em cada pote, "≈ R$ por mês", quanto já gastou ou guardou, categorias do pote, "Distribuir o que falta" e "Voltar ao modelo".
- Base do cálculo: receitas lançadas ou lançadas + previstas.
- Relatórios: **Plano × real** por pote com destaques e, no modo completo, **Potes mês a mês**.
### Alterado
- Cada carteira escolhe o seu modelo; as categorias vão para o pote mais parecido e podem ser trocadas em Contas e categorias. Voltar ao 50/30/20 não perde nada.
- Novo lançamento agrupa as categorias pelos potes; o Aporte usa os potes de guardar.
- Banco: tabela `mmr_pote`, colunas `mmr_carteira.modelo_divisao` e `mmr_categoria.pote`, criadas sozinhas.

## [3.3.0] — 2026-12-10 · Dia da Renda
### Adicionado
- Ajustes › **Renda e mês** (no perfil, vale para todas as carteiras): quando a renda cai — **dia fixo** (antecipa, adia ou mantém em fim de semana e feriado), **Nº dia útil** ou **sem dia certo** —, nome, valor esperado e outras rendas com dia certo.
- Quando o mês começa: **no dia 1**, **num dia escolhido** ou **no dia em que a renda cai** (no 5º dia útil o início muda sozinho a cada mês).
- Regras de dia útil: sábado conta ou não, Carnaval e Corpus Christi, feriados da cidade ou estado; feriados nacionais e Sexta-feira Santa calculados para cada ano.
- Aviso no Início e em Eu: "Faltam N dias para a renda" e "Hoje é dia de renda" (Caiu · lançar receita / Ainda não caiu).
- Receita **prevista** separada do que é real (Balança e Planejar › Receitas do mês); não entra na sobra nem nas metas.
- Data sugerida ao lançar receita (dia previsto da renda).
- O mês de uma carteira pode começar no dia da renda de uma pessoa com login.
### Alterado
- "Meu mês pessoal começa no dia" saiu de Meu perfil e foi para Renda e mês. Sem nada escolhido, tudo continua como antes.

## [3.2.0] — 2026-12-05 · Contas e Categorias
### Adicionado
- Página **Contas e categorias** (abre por Ajustes e por "Ver contas"): contas pessoais, conjuntas e arquivadas com total e edição; categorias por grupo com subcategorias e metas.
- No lançamento, a conta é escolhida numa lista dentro da janela, com **+ Cadastrar conta que está faltando**: nada do que foi digitado se perde e a conta nova volta escolhida (também no Saque, origem e destino).
- Busca de bancos enquanto digita, pela lista oficial do Banco Central guardada no app (nome ou código), com iniciais coloridas; o código do banco (COMPE) fica gravado na conta.
- **Aviso vermelho** de lançamentos sem conta, só quando a varredura no banco encontra lançamentos do usuário logado sem conta.
- Divisão **Valor exato** (R$ de cada pessoa) e **Deve tudo**.
- "Já está pago?" na despesa do modo simples (Não vira conta a pagar).
- Dia em que o mês começa à vista no Planejar.
- **Modo clássico**: abas antigas e paleta azul (Ajustes › Exportar e tema).
### Alterado
- "República" virou "grupo" em todo o app.
- Balança do Início: "+ Receita" e "− Despesas" (antes Entrou/Saiu).
- Banco: coluna `compe` em `mmr_conta_banco`, criada sozinha no primeiro acesso.

## [3.1.2] — 2026-12-03 · Temas Claro e Escuro
### Corrigido
- **Automático** segue o sistema operacional e troca na hora quando o sistema muda; **Claro** e **Escuro** valem em todas as telas.
- A tela de entrada segue o tema (antes era sempre escura).
- O Android não escurece mais a página por conta própria (a página declara que suporta claro e escuro).
- Textos pequenos coloridos e etiquetas com contraste abaixo do mínimo de leitura; agora todo texto passa na regra WCAG AA nos dois temas.
- Gráficos redesenham ao trocar o tema em Ajustes.
### Alterado
- Cores reunidas numa fonte única (`css/tema.css`) e lógica na classe `Tema` (`js/nucleo/tema.js`); saíram os três conjuntos antigos de cores e as cores fixas do CSS.
- O tema é aplicado antes da primeira pintura (sem piscar ao abrir).

## [3.1.1] — 2026-12-03 · Regra Ajustavel
### Corrigido
- Os % da regra escolhidos em Ajustes › Regra aparecem em todos os títulos ("Regra 60/25/15"), em Relatórios e no lançamento de aporte ("15% Reserva e investimento"); antes alguns textos ficavam em 50/30/20.
- A visão **Eu · tudo junto** usava 50/30/20 fixo: agora segue os % da sua carteira individual (sem individual, os da carteira atual), no título, nas metas e nas barras.

## [3.1.0] — 2026-12-03 · Reestruturacao
### Alterado
- Abas de baixo: **Início · Extrato · (+) · Planejar · Relatórios**; o botão + fica no meio da barra.
- Ajustes saiu das abas e abre pela engrenagem no canto de cima.
- "Minhas finanças" e a troca de carteira viraram pílulas no topo: **Eu · tudo junto** e uma para cada carteira (▾ gerencia as carteiras).
- Visual novo: tema quente (creme, verde-petróleo e coral) e tema escuro quente; fontes Fraunces e Plus Jakarta Sans embutidas.
- Quem pagou / recebeu aparece como cartões com as iniciais coloridas de cada pessoa.
### Adicionado
- **Balança da Razão**: no saldo, Entrou × Saiu; nas carteiras compartilhadas, quanto cada pessoa pagou × a parte dela, quem deve a quem e o botão Acertar.
- Linha "Novembro fechou com + R$ X" com a sobra pessoal do mês anterior.
- Página **Planejar**: Metas (50/30/20 e limite total), Contas a pagar e Recorrentes.
- **DESFAZER** por alguns segundos depois de excluir um lançamento.

## [3.0.0] — 2026-12-03 · Valores Reais
### Alterado (quebra compatibilidade: atualize todos os aparelhos juntos)
- **Renda = receitas lançadas.** A renda digitada no perfil e nas pessoas da carteira deixa de existir; os valores antigos ficam guardados, sem uso.
- "Sobra no mês" e "Meu saldo geral" passam a ser receitas lançadas − gastos − aportes.
- Metas 50/30/20 em % das receitas lançadas no próprio período, somando as pessoas da carteira.
- "com Razão %" pelas receitas lançadas de cada pessoa no mês anterior fechado à data do gasto. Se alguém não teve receita lançada, a divisão é meio a meio. Os pesos saíram.
- Alerta de gasto em % das entradas lançadas no mês.
### Adicionado
- Pedido mensal "Primeira receita do mês" enquanto não houver receita lançada.
- Ajustes › Receitas e mês financeiro mostra as receitas reais de cada pessoa (mês anterior e atual).

## [2.3.0] — 2026-12-03 · Excluir Minha Conta
### Adicionado
- **Zona de perigo** em Ajustes › Meu perfil, com um botão gigante "Excluir minha conta".
- Aviso com tudo o que será apagado e o botão "Baixar meus dados (Excel)", com uma aba por carteira, as contas e o perfil.
- Três perguntas: "tem certeza?", digitar **EXCLUIR** e a **senha**. Com a senha errada, nada é apagado.
- Nas carteiras compartilhadas, a pessoa escolhe manter os lançamentos para os outros (vira "ex-membro" e a carteira passa para o parceiro) ou apagá-los.
- Quem é o único administrador escolhe o próximo.
- Os dados são apagados de verdade no banco. Se for o último usuário, o banco financeiro fica vazio e o servidor volta para "Primeiro acesso".

## [2.2.0] — 2026-12-02 · Saque e Dinheiro em Mãos
### Adicionado
- Conta **Dinheiro em mãos** (dinheiro em espécie: bolso, bolsa), criada sozinha para cada usuário e renomeável.
- Aba **Saque** no Novo lançamento: tira de uma conta bancária e põe no Dinheiro em mãos. Também serve para transferência entre contas; não conta como gasto nem receita.
- Linha "Dinheiro em mãos: R$ … · Lançar saque" no Início e aviso quando o saldo em dinheiro fica negativo.
- Filtros "Só saques e transferências", "Sem conta (para revisar)" e "Conta: …" em Lançamentos; a frase "saquei 100" abre como saque.
### Alterado
- **Conta obrigatória** em todo lançamento. As exceções são o cartão de crédito e o dinheiro de outra pessoa da carteira.
- Gasto pago em dinheiro sai do Dinheiro em mãos (a forma de pagamento e a conta se acertam sozinhas).
- Migração única com backup antes: os lançamentos antigos são ligados ao Dinheiro em mãos (pagos em dinheiro) ou à conta padrão de quem pagou. Um aviso no Início mostra quantos foram ligados.

## [2.1.1] — 2026-12-02 · Voltar ao Simples
### Adicionado
- Botão **Voltar ao modo simples** no fim do Início, Lançamentos, Minhas finanças e Gráficos quando o modo completo está ligado.
### Alterado
- A aba "Eu" passa a se chamar **Minhas finanças**.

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
- Card "Meu saldo geral", aviso ao salvar com quanto sobra, alerta de saldo baixo e a aba **Eu** (hoje **Minhas finanças**), que junta todas as carteiras.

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
