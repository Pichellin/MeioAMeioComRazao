# Meio a Meio com Razão

App web de despesas para uso individual, casal ou grupo (república), inspirado no Balance – Despesas do Casal.

## Versões

> V01 a V16: numeração antiga (V16 = 1.16.0). Das próximas em diante: versionamento semântico, em `versoes\` (veja a seção abaixo).

| Versão | Data | Publicado em | Resumo |
|---|---|---|---|
| V01 - Meio a Meio com Razão | 2026-11-22 | https://claude.ai/artifact/Hk3TGGXCz81kHSDeAJSyYw | Carteiras (individual/casal/grupo, privada ou compartilhada), divisão igual/por razão/personalizada, saldo "quem deve a quem" e acertos, orçamentos com alertas 80%/100%, lista + calendário, recorrentes, gráficos (categoria, pessoas, 6 meses), início do mês 1–28, exportação Excel, tema claro/escuro |
| V02 - Arquivos separados | 2026-11-22 | (não publicada; código igual à V01) | Mesmo funcionamento da V01, com HTML, CSS e JS em arquivos separados e configuração do VS Code |
| V03 - Pacote Brasil | 2026-11-24 | (substituída pela V04 no link) | Compra parcelada, forma de pagamento, contas a pagar, visões dia/semana/mês/ano, projetos e etiquetas, lançar por frase (IA no link, leitor local fora dele), receitas e sobra do mês |
| V04 - Tela inicial | 2026-11-25 | (substituída pela V05 no link) | Tela de apresentação com a marca (logotipo e símbolo 60:40). Campos Usuário e Senha visíveis e desativados; botão ENTRAR abre o app. Base da futura tela de login |
| V05 - Painel e renda | 2026-11-25 | (substituída pela V06 no link) | Renda mensal por pessoa e dia de início do mês; metas em % da renda (ou R$, mantido para carteiras antigas); cor geral azul; janela de lançamento vermelha (despesa) e verde (receita); campos Item - Produto e Descritivo; Preencher com IA em despesa, receita e acerto; Início no modelo de painel (4 indicadores + calendário com receita em cima e despesa embaixo); semana de domingo a sábado; exemplos de nomes como Pessoa 01, Pessoa 02 |
| V06 - Regra 50/30/20 | 2026-11-25 | (substituída pela V07 no link) | Regra 50/30/20 ajustável (Necessidades, Desejos, Reserva e investimento); categorias em árvore até 4 níveis com subcategorias sugeridas; novo tipo Aporte para os 20%; card da regra no Início; gráfico por grupo; Preencher reconhece subcategorias (ex.: "gasolina moto" → Transporte › Moto › Combustível); Excel com Categoria, Subcategoria e Grupo |
| V07 - Correção salvamento | 2026-11-25 | (substituída pela V08 no link) | Correções: carteira recém-criada não recebia os lançamentos até recarregar a página (banco do link); a janela de lançamento era redesenhada a cada tecla no campo Valor (fechava o teclado no celular); lançamento aparece na hora, sem esperar o banco; se a gravação falhar, a janela continua aberta com aviso e nada do que foi digitado se perde |
| V08 - Calendário POO | 2026-11-25 | (substituída pela V09 no link) | Calendário virou o componente `Calendario` (classe em `js/componentes/calendario.js`), usado no Início e em Lançamentos com o mesmo visual; em Lançamentos o clique no dia filtra a lista. Correção: clicar em outro campo logo após digitar o Valor não perde mais o clique |
| V09 - Aplicação em POO | 2026-11-25 | (substituída pela V10 no link) | Toda a aplicação reescrita em classes (núcleo, componentes, formulários, telas, App), com os mesmos dados e funções. Calendário também na visão Semana de Lançamentos. Seleção de vários dias no calendário de Lançamentos: avulsos (toque a toque) ou intervalo (início e fim); no computador, Shift+clique e arrastar. Totais dos dias selecionados e lista filtrada por eles |
| V10 - Divisão Meio a Meio e com Razão | 2026-11-25 | (substituída pela V11 no link) | Divisão renomeada: Igual → Meio a Meio; Razão → com Razão %, agora proporcional à renda de cada pessoa (sem renda, usa os pesos); Personalizado com duas pessoas ajusta o outro campo sozinho e nunca passa de 100% |
| V11 - Nomes de exemplo | 2026-11-25 | https://claude.ai/artifact/Hk3TGGXCz81kHSDeAJSyYw | Nomes de exemplo sempre pessoa001, pessoa002, pessoa003… (app, testes, prévias e documentação); Preencher não confunde mais o número do nome com o valor |
| V12 - Android | 2026-11-26 | (projeto para gerar APK no notebook; o link continua na V11) | Projeto Capacitor com a pasta `www` (app da V11), bibliotecas e fontes embutidas para uso offline, ícone e tela de abertura, botão voltar do Android e exportação Excel pelo "Compartilhar". Dados só no celular até existir o servidor próprio. Passo a passo em `COMO-GERAR-APK.md` |
| V13 - Servidor XAMPP | 2026-11-29 | Servidor próprio (XAMPP); o link continua na V11 | API PHP + MySQL que cria o banco sozinha, login com usuário e senha (administrador cria os usuários), sincronização a cada 4 s entre navegador e APK, carteiras privadas por usuário, `copiar-para-xampp.bat` e `COMO-INSTALAR-SERVIDOR.md` |
| V14 - Login por E-mail | 2026-11-29 | Servidor próprio (XAMPP); o link continua na V11 | Login pelo e-mail (obrigatório e validado), código de 6 números por e-mail (Gmail com senha de app ou modo simulado) para validar o cadastro, convite do admin e "Esqueci minha senha"; tabelas da V13 guardadas como `*_v13` e começo do zero |
| V15 - Saldo da Pessoa | 2026-11-29 | Servidor próprio (XAMPP); o link continua na V11 | Renda no perfil da pessoa (uma vez só, sincronizada pelo servidor), pessoas das carteiras ligadas ao login, card "Meu saldo geral", aviso ao salvar com quanto sobra, alerta de saldo baixo e aba "Eu" (Minhas finanças) juntando todas as carteiras |
| V16 - Correção Cache e Saldo | 2026-11-29 | Servidor próprio (XAMPP); o link continua na V11 | Corrige lançamentos que não apareciam depois de atualizar (cache misturando versões), sincronização que parava em silêncio, aviso de servidor antigo e ligação automática "quem sou eu" nas carteiras antigas para o saldo geral |
| v1.17.0 - Backup e Senha MySQL (em `versoes\`) · MINOR | 2026-11-29 | Servidor próprio (XAMPP); o link continua na V11 | Backup diário automático do banco (últimos 30, baixar na hora em Ajustes, restaurar pelo phpMyAdmin) e `criar-usuario-mysql.bat` para o app usar um usuário próprio com senha em vez do root sem senha |
| v1.17.1 - Banco Sem Tabelas Repetidas (em `versoes\`) · PATCH | 2026-11-29 | Servidor próprio (XAMPP); o link continua na V11 | Apaga sozinho as tabelas `*_v13` (salva antes se tiverem dados), migrações sem cópias versionadas (versão do esquema na tabela `meta`) e `zerar-banco.bat` para recomeçar do zero com backup antes |
| v2.0.0 - Banco Financeiro mmr (em `versoes\`) · MAJOR | 2026-11-30 | Servidor próprio (XAMPP); o link continua na V11 | Banco relacional com 20 tabelas `mmr_` (toda movimentação em `mmr_movimentacao`, detalhes em entrada/saída/divisão/investimento/acerto/transferência), visões de saldo por conta e por pessoa, migração automática e conferida da antiga `documentos`, contas bancárias pessoais e conjuntas com campo Conta no lançamento; base pronta para a sincronização offline |
| v2.1.0 - Interface Simples (em `versoes\`) · MINOR | 2026-11-30 | Servidor próprio (XAMPP); o link continua na V11 | Chave **Modo simples / completo** (abre no simples): Início só com saldo do mês, calendário e metas 50/30/20; Novo lançamento com valor, item, categoria, data, quem pagou e conta ("Mais opções" mostra o resto); Ajustes em lista que abre um item por vez; Lançamentos, Eu e Gráficos enxutos. Banco igual ao da v2.0.0 |
| v2.1.1 - Voltar ao Simples (em `versoes\`) · PATCH | 2026-12-02 | Servidor próprio (XAMPP); o link continua na V11 | Botão **Voltar ao modo simples** no fim das telas no modo completo e aba "Eu" renomeada para **Minhas finanças** |
| v2.2.0 - Saque e Dinheiro em Mãos (em `versoes\`) · MINOR | 2026-12-02 | Servidor próprio (XAMPP); o link continua na V11 | Conta **Dinheiro em mãos** (bolso/bolsa, renomeável) para cada usuário; aba **Saque** (banco → dinheiro, ou transferência entre contas); gasto em dinheiro baixa o saldo em espécie; **conta obrigatória** em todo lançamento (exceto cartão de crédito e dinheiro de outra pessoa); aviso de dinheiro negativo; migração com backup que liga os lançamentos antigos a uma conta |
| v2.3.0 - Excluir Minha Conta (em `versoes\`) · MINOR | 2026-12-03 | Servidor próprio (XAMPP); o link continua na V11 | **Zona de perigo** em Meu perfil com botão gigante: aviso do que será apagado, "Baixar meus dados (Excel)", 3 perguntas (tem certeza, digitar EXCLUIR, senha); nas compartilhadas escolhe manter (vira ex-membro e a carteira passa para o parceiro) ou apagar os seus lançamentos; único admin passa o cargo; apaga de verdade no banco e, se for o último usuário, limpa tudo |
| v3.0.0 - Valores Reais (em `versoes\`) · MAJOR | 2026-12-03 | Servidor próprio (XAMPP); o link continua na V11 | **Só valores reais**: renda = receitas lançadas (some a renda digitada no perfil e na carteira); metas 50/30/20 = % das receitas do próprio mês somando as pessoas; "com Razão %" = receitas do mês anterior fechado (sem receita de todos, meio a meio); pedido mensal da primeira receita. Atualizar todos os aparelhos juntos |
| v3.1.0 - Reestruturacao (em `versoes\`) · MINOR | 2026-12-03 | Servidor próprio (XAMPP); o link continua na V11 | **Telas reorganizadas** a partir de dois apps de referência e de 183 avaliações da Play Store: abas Início · Extrato · (+) · Planejar · Relatórios; Ajustes na engrenagem; pílulas no topo **Eu · tudo junto** e cada carteira; **Balança da Razão** (Entrou × Saiu e quanto cada pessoa pagou × a parte dela); "Novembro fechou com…"; quem pagou com iniciais coloridas; **DESFAZER** ao excluir; tema quente (creme, verde-petróleo e coral) com fontes embutidas. APK versionCode 25 |
| v3.1.1 - Regra Ajustavel (em `versoes\`) · PATCH | 2026-12-03 | Servidor próprio (XAMPP); o link continua na V11 | Os % da regra escolhidos em Ajustes aparecem em todos os títulos ("Regra 60/25/15"), no aporte ("15% Reserva") e nos Relatórios; a visão **Eu · tudo junto** passa a usar os % da carteira individual (antes fixos em 50/30/20). APK versionCode 26 |
| v3.1.2 - Temas Claro e Escuro (em `versoes\`) · PATCH | 2026-12-03 | Servidor próprio (XAMPP); o link continua na V11 | **Temas reais**: cores numa fonte única (`css/tema.css`) e classe `Tema`; Automático segue o sistema operacional ao vivo; Claro e Escuro valem em tudo, inclusive na tela de entrada; sem piscar ao abrir; o Android não escurece a página sozinho; todo texto com contraste WCAG AA nos dois temas. APK versionCode 27 |
| v3.2.0 - Contas e Categorias (em `versoes\`) · MINOR | 2026-12-05 | Servidor próprio (XAMPP); o link continua na V11 | Página **Contas e categorias** (contas pessoais, conjuntas e arquivadas; categorias por grupo); no lançamento, lista de contas na própria janela com **+ Cadastrar conta que está faltando** (nada se perde; também no Saque); **busca de bancos** pela lista oficial do Banco Central guardada no app, com iniciais coloridas e código COMPE gravado (coluna nova `compe`, criada sozinha); **aviso vermelho** de lançamentos sem conta só quando a varredura no banco acha algum do usuário logado; "república" → "grupo"; Balança "+ Receita / − Despesas"; divisão **Valor exato** e **Deve tudo**; "Já está pago?" no simples; dia do mês no Planejar; **modo clássico**. APK versionCode 28 |
| v3.3.0 - Dia da Renda (em `versoes\`) · MINOR | 2026-12-10 | Servidor próprio (XAMPP); o link continua na V11 | Ajustes › **Renda e mês**: renda em **dia fixo** (antecipa/adia/mantém), **Nº dia útil** ou **sem dia certo**, valor esperado e outras rendas; **mês começa** no dia 1, num dia escolhido ou **no dia da renda** (5º dia útil muda sozinho a cada mês); **dias úteis** com sábado, Carnaval/Corpus Christi e feriados da cidade (nacionais e Páscoa calculados); aviso **"Hoje é dia de renda"**, **receita prevista** separada do real, data sugerida ao lançar; mês da carteira pode seguir a renda de uma pessoa. Sem tabela nova (perfil e carteira guardam em `extra`). APK versionCode 29 |
| v3.4.0 - Divisao em Potes (em `versoes\`) · MINOR | 2026-12-11 | Servidor próprio (XAMPP); o link continua na V11 | **Divisão do orçamento** por carteira: **50/30/20**, **6 potes** (Custos fixos, Liberdade financeira, Conforto, Metas, Prazeres, Conhecimento) ou **do meu jeito**; rosquinha plano × uso, barra deslizante e − / + por pote, "≈ R$ por mês", quanto já gastou/guardou, "alocado 100%", distribuir o que falta; base lançada ou prevista; **Plano × real** e **Potes mês a mês** nos Relatórios; categorias por pote. Banco: `mmr_pote`, `mmr_carteira.modelo_divisao`, `mmr_categoria.pote` (criados sozinhos). APK versionCode 30 |
| v3.5.0 - Seis Potes (em `versoes\`) · MINOR | 2026-12-12 | Servidor próprio (XAMPP); o link continua na V11 | **Sem 50/30/20**: os **6 potes** viram o padrão e o **Do meu jeito** é o segundo modelo; ele começa vazio com **Importar os 6 potes** e **+ Criar do zero**, e quando tem potes passa a valer e os 6 potes ficam **desativados** (guardados, com "Voltar aos 6 potes"); "Recomeçar do zero"; carteiras no 50/30/20 migram sozinhas para os 6 potes (categorias no pote mais parecido). Banco: `modelo_divisao` regra → potes, nada apagado. |
| v3.5.1 - Transferencias (em `versoes\`) · PATCH | 2026-12-12 | Servidor próprio (XAMPP); o link continua na V11 | A transferência saiu de trás do "Saque": botão **Transferir** no novo lançamento com **Entre minhas contas**, **Saque**, **Depósito**, **Pagar fatura** (cartão; não conta de novo como despesa) e **Para alguém** (Acerto com a conta de origem ou só um Pix); "Sai de" / "Entra em" com saldo de hoje e como fica, **⇅**; botão **⇆ Transferir** nas contas; frase "transferi / paguei a fatura / depositei". Banco: só `modo` e `para` no `extra`. |

## Subir as versões para o GitHub

| Item | Detalhe |
|---|---|
| Como | Dois cliques em `versoes\SUBIR-PARA-GITHUB.bat` (guia em `docs\COMO-SUBIR-NO-GITHUB.md`) |
| Repositório | https://github.com/Pichellin/MeioAMeioComRazao (cópia local em `C:\segundoCerebro\MeioAMeioComRazao-git`) |
| Tags | V01–V16 = `v0.x` (fase de desenvolvimento); depois `v1.17.0`, `v1.17.1`, `v2.0.0`, `v2.1.0`, `v2.1.1`, `v2.2.0`, `v2.3.0`, `v3.0.0`, `v3.1.0`, `v3.1.1`, `v3.1.2`, `v3.2.0`, `v3.3.0`, `v3.4.0`, `v3.5.0`, `v3.5.1`… |
| Documentação do GitHub | Pasta `docs`: `README.md` (página inicial), `CHANGELOG.md` (o que mudou em cada versão) e `telas\` (prints), mais este `LEIAME.md`. Sobem em toda execução |
| Quando rodar | Sempre que criar uma pasta nova em `versoes\` ou mudar a documentação |
| Não vão para o Git | `CONVERSA.md`, senhas de `config.php`/`config-email.php` (o script para se estiverem preenchidas), `node_modules`, `build`, backups, `docs\antigos` |
| Envio antigo | `MIGRAR-PARA-GITHUB.bat`, `migrar-para-git.ps1` e `versoes.csv` ficam em `docs\antigos` (organizados pelo `docs\ORGANIZAR-DOCS.bat`); não usar mais |

## Versionamento semântico (das próximas versões em diante)

Segue o padrão **MAJOR.MINOR.PATCH** ([Alura — Versionamento semântico](https://www.alura.com.br/artigos/versionamento-semantico-breve-introducao)). A V16 corresponde a **1.16.0** e a contagem continua a partir dela.

| Parte | Quando sobe | Exemplo |
|---|---|---|
| MAJOR | Mudança que quebra compatibilidade (dados precisam ser migrados, APK antigo deixa de funcionar com o servidor) | 1.16.0 → 2.0.0 |
| MINOR | Recurso novo, compatível com o que já existe | 1.16.0 → 1.17.0 |
| PATCH | Só correção, sem recurso novo | 1.16.0 → 1.16.1 |
| Pré-lançamento | Versão de teste antes da oficial | 1.17.0-beta.1 → 1.17.0 |

| Regra | Como fica |
|---|---|
| Pastas novas | `versoes\v1.17.0 - Nome` (subpasta **versoes**; as pastas V01–V16 ficam onde estão, sem alteração) |
| Partes à direita | Voltam a zero quando uma parte sobe (1.16.3 → 1.17.0 → 2.0.0) |
| Versão entregue | Não é mais alterada; qualquer ajuste vira uma versão nova |
| Onde o número aparece | Nome da pasta, rodapé da tela de entrada, `package.json`, `versionName` do APK, API do servidor, `?v=` dos arquivos, `CONVERSA.md` e esta tabela |
| versionCode do APK | Número inteiro que sobe sempre 1 (17, 18, 19…), exigência do Android |

## Padrão das pastas (a partir da V09 — aplicação em POO)

```
V## - Nome/
├── index.html                    estrutura da página e ordem dos scripts
├── css/estilo.css                estilos e tokens de tema (claro/escuro)
├── css/inicio.css                tela de apresentação (futuro login)
├── js/nucleo/                    dados e regras (sem desenho)
│   ├── util.js                   U: formatação, datas, localStorage
│   ├── config.js                 Config: constantes, categorias, árvore e os 6 potes
│   ├── repositorio.js            Repositorio + BancoNuvem + BancoLocal (trocar back-end aqui)
│   ├── carteira.js               Carteira: pessoas, razão, categorias em árvore, renda, metas, períodos
│   ├── financas.js               Financas: totais, saldos, recorrências, contas a pagar
│   └── estado.js                 Estado (o que está na tela) + Sincronizador (tempo real)
├── js/componentes/               peças de tela reutilizáveis
│   ├── base.js                   Botao, Pill, Ponto, Avatar, Info, Chips, Seg, Card, Barra, Linha, Vazio, Campo, Indicador, Aviso, Janela
│   ├── item-lancamento.js        ItemLancamento (linha de lista)
│   ├── calendario.js             Calendario + SelecaoCalendario
│   └── cards.js                  CardContas, CardDividas, CardRegra, CardPessoas, CardProjetos
├── js/formularios/               janelas que sobem de baixo
│   ├── lancamento.js             FormLancamento + SeletorCategoria
│   ├── leitor-frase.js           LeitorFrase (IA no link, leitor local fora dele)
│   ├── janelas.js                JanelaDia, JanelaCategoria, JanelaProjeto, JanelaRenda, JanelaCarteiras, FormNovaCarteira
│   └── exportador.js             ExportadorExcel
├── js/telas/                     uma classe por aba (todas herdam de Tela)
│   ├── inicio.js                 Tela (base) + TelaInicio
│   ├── lancamentos.js            TelaLancamentos
│   ├── graficos.js               TelaGraficos
│   └── ajustes.js                TelaAjustes
├── js/app.js                     App (liga tudo, eventos, rotas) + TelaEntrada — carrega por último
├── CONVERSA.md                   pedido e resposta que originaram a versão
├── config-vscode/                renomeie para .vscode
└── .editorconfig
```

- Scripts comuns (não são módulos ES) para o app abrir também com duplo clique. Um arquivo novo entra no `index.html` respeitando a ordem: núcleo → componentes → formulários → telas → app.
- Cliques usam `data-act="nome"`. O App procura o `nome` nesta ordem: janela aberta → ações gerais (`App.acoesGerais`) → tela atual → demais telas. Para criar um botão novo: desenhe com `Botao.html({texto, acao: "minhaAcao"})` e acrescente `minhaAcao` no `acoes()` da tela ou janela.
- Para uma tela nova: `class TelaX extends Tela { html(p){…} acoes(){…} }` e registre em `App.telas`.
- No VS Code: abra a pasta da versão, instale as extensões recomendadas e use **Go Live** (Live Server).
- Cada versão nova é uma cópia da anterior numa pasta nova; versões antigas não são alteradas.
- Nomes de exemplo (campos, testes, imagens e textos) são sempre `pessoa001`, `pessoa002`, `pessoa003`…; nunca nomes reais.
- Cada pasta de versão tem um `CONVERSA.md` com o pedido que originou a versão, as perguntas e respostas de definição e o resumo do que foi entregue. Toda versão nova segue o mesmo padrão; conversas que não geram versão (dúvidas, testes) entram no `CONVERSA.md` da versão mais recente.

## Componentes (POO)

| Classe | Arquivo | Para que serve | Exemplo |
|---|---|---|---|
| `Botao` | componentes/base.js | Botão padrão (primário, perigo, pequeno) | `Botao.html({texto: "Salvar", acao: "fsave", tom: "primary"})` |
| `Chips` / `Seg` | componentes/base.js | Escolha em pílulas / botões segmentados | `Seg.html({acao: "unit", opcoes: [["mes","Mês"]], valor})` |
| `Card` | componentes/base.js | Bloco com título, direita e corpo | `Card.html({titulo, direita, corpo})` |
| `Campo` | componentes/base.js | Campos de formulário com rótulo | `Campo.texto({rotulo, id, valor})` |
| `Indicador` | componentes/base.js | Número grande com (i) | `Indicador.html({titulo, valor, info})` |
| `Janela` / `Aviso` | componentes/base.js | Janela que sobe de baixo / aviso no rodapé | `app.janela.abrir(new JanelaDia(app, dia))` |
| `ItemLancamento` | componentes/item-lancamento.js | Linha de lançamento em qualquer lista | `new ItemLancamento(carteira, e).html()` |
| `Calendario` | componentes/calendario.js | Calendário do Início e de Lançamentos (semana, mês, ano) | `new Calendario({periodo, lancamentos, acao}).html()` |
| `SelecaoCalendario` | componentes/calendario.js | Seleção de dias avulsos ou em intervalo | `selecao.tocar(dia, shift)` |
| `CardRegra`, `CardContas`, … | componentes/cards.js | Cards do painel | `new CardRegra(c, fin, p).html()` |

## Onde os dados ficam (importante para testar)

| Como abriu o app | Onde os lançamentos ficam |
|---|---|
| Pelo link do claude.ai | No banco do claude.ai, compartilhado entre as pessoas com acesso |
| Pelo XAMPP com a API instalada (V13+): `http://IP-do-notebook/meioameio` ou APK conectado | No MySQL do notebook, compartilhado entre os usuários do servidor |
| Abrindo o `index.html` da pasta (duplo clique, Live Server) | Só no navegador daquele computador (modo local, aviso no topo da tela) |

Os dois lugares não se enxergam: o que é lançado no link não aparece no arquivo local, e vice-versa.

## Estrutura dos dados

| Caminho | Conteúdo |
|---|---|
| `wallets/{id}` | Carteira compartilhada: nome, tipo, membros (nome, cor, peso), categorias, orçamentos, dia de início do mês |
| `data/users/{seu id}/{id}` | Carteira privada (só o dono vê) |
| `.../{carteira}/expenses/{id}` | Despesa (`kind: expense`) ou acerto (`kind: settle`) |
| `.../{carteira}/recurring/{id}` | Despesa recorrente; gera lançamentos `r-{id}-{data}` até hoje |

## Pendências para as próximas versões

Itens da lista de sugestões que ficaram fora da V03.

| # | Sugestão | Para quem | Esforço | Situação |
|---|---|---|---|---|
| 2 | Cartões e fatura (fechamento e vencimento; gasto cai no mês da fatura) | Todos | Médio | Pendente |
| 5 | Caixinha do grupo (fundo comum) | Grupo | Médio | Pendente |
| 6 | Rateio por consumo (dias em casa, por quarto) | Grupo | Médio | Pendente |
| 9 | Importar do Splitwise (CSV) | Casal e grupo | Baixo | Pendente |
| 10 | Importar extrato bancário (OFX/CSV) com sugestão de categoria | Todos | Médio | Pendente |
| 11 | Foto do cupom fiscal preenchendo o lançamento (IA) | Todos | Médio | Pendente |
| 13 | Resumo do mês em texto (IA) | Todos | Baixo | Pendente |
| 15 | Metas de economia com barra de progresso | Todos | Baixo | Pendente (V05 trouxe metas de gasto em % da renda) |
| 16 | Anexar comprovante (foto/PDF) | Todos | Médio | Pendente |
| 17 | Histórico de quem lançou/alterou | Casal e grupo | Baixo | Pendente |
| 18 | Comentário na despesa | Casal e grupo | Baixo | Pendente |
| 19 | Lista de compras compartilhada | Casal e grupo | Médio | Pendente |
| 20 | Modo discreto (esconder valores) | Todos | Baixo | Pendente |
| 21 | Relatório mensal em PDF | Todos | Médio | Pendente |
| 22 | App instalável (PWA) | Todos | Médio | Pendente |
| — | Back-end próprio PHP/MySQL (XAMPP) para sincronizar o APK | Todos | Médio | Entregue na V13 |
| — | Login com usuário e senha (ativar os campos da tela inicial) | Todos | Médio | Entregue na V13 (com o servidor) |
| — | Login por e-mail com validação por código (token) e recuperação de senha | Todos | Médio | Entregue na V14 |
| — | Saldo pessoal juntando carteira individual e casal (renda no perfil) | Todos | Médio | Entregue na V15 |
| — | Banco financeiro relacional (tabelas mmr_) e contas bancárias | Todos | Alto | Entregue na v2.0.0 |
| — | Interface simples (modo simples / completo) | Todos | Médio | Entregue na v2.1.0 |
| — | Saque e saldo em dinheiro (bolso/bolsa), conta obrigatória em todo lançamento | Todos | Médio | Entregue na v2.2.0 |
| — | Excluir a própria conta (com aviso, 3 perguntas e senha) | Todos | Médio | Entregue na v2.3.0 |
| — | Só valores reais (renda = receitas lançadas) | Todos | Alto | Entregue na v3.0.0 |
| — | Reestruturar as telas (simplicidade, por página), a partir de apps de referência e avaliações | Todos | Alto | Entregue na v3.1.0 |
| — | Divisão por valor exato e "me deve tudo", "Já está pago?" na tela de lançar, dia em que o mês começa, modo clássico | Todos | Médio | Entregue na v3.2.0 |
| — | Página de gestão de contas e categorias, cadastrar conta sem sair do lançamento, busca de bancos (etapa 1) | Todos | Médio | Entregue na v3.2.0 |
| — | Dia da renda (fixo, Nº dia útil, sem dia certo), mês começando na renda e regras de dia útil | Todos | Médio | Entregue na v3.3.0 |
| — | Divisão do orçamento em potes (50/30/20, 6 potes, do meu jeito) e plano × real | Todos | Médio | Entregue na v3.4.0 |
| — | Tirar o 50/30/20: 6 potes como padrão e Do meu jeito com importar / criar do zero | Todos | Médio | Entregue na v3.5.0 |
| — | Transferir entre contas, saque, depósito, pagar fatura do cartão e para alguém | Todos | Médio | Entregue na v3.5.1 |
| — | Logotipos dos bancos (etapa 2 da busca) | Todos | Baixo | Depois |
| — | Lançar sem internet: fila offline no APK e no navegador, aviso de pendentes e tela de conflito | Todos | Alto | Depois |
| — | Tela para administrar cartões de crédito (fechamento, vencimento, fatura) | Todos | Médio | Depois da v2.2.0 |

Entregues na V03: 1 (parcelado), 3 (forma de pagamento), 4 (contas a pagar), 7 (visões), 8 (projetos), 12 (lançar por frase), 14 (receitas).

## Regras da V03 (para quem for mexer no código)

| Regra | Onde |
|---|---|
| Lançamento pendente (data futura, previsto de recorrente ou conta não paga) não entra em totais nem em saldos | `isPendingItem` em `js/estado.js` |
| Parcelado vira N lançamentos `{grupo}-{n}`, um por mês; centavos que sobram vão para a 1ª parcela | `saveForm` e `installmentAmounts` em `js/formularios.js` |
| Conta paga pelo botão "Paguei" passa a ter a data do pagamento; o vencimento fica em `due` | `markBillPaid` em `js/formularios.js` |
| Recorrentes nunca sobrescrevem um lançamento já existente | `materialize` em `js/estado.js` |
| Meta/orçamento é mensal; na visão Ano vale 12×; em Dia e Semana não aparece | `budgetFactor` em `js/estado.js` |
| (V05) Metas em % usam a soma das rendas das pessoas; carteiras com limites em R$ continuam em R$ até mudar o modo | `rendaTotal`, `budgetMode`, `limTotal`, `limCat` em `js/estado.js` |
| (V05) Saldo em conta = todas as receitas − todas as despesas efetivadas até hoje (V06: menos os aportes) | `homeHTML` em `js/interface.js` |
| (V06) Categorias ficam numa lista plana com `parent`; a raiz guarda cor e grupo (`nec`, `des`, `inv`), as filhas herdam | `catChain`, `catById`, `catDescIds` em `js/estado.js` |
| (V06) Total de uma categoria soma todas as subcategorias | `inCat` em `js/estado.js` |
| (V06) Aporte (`kind: "aporte"`) conta só para o grupo de 20%; não entra em Despesas, no calendário nem em "quem deve a quem" | `aportes`, `balances` em `js/estado.js` |
| (V06) Carteiras antigas ganham grupos e subcategorias sugeridas automaticamente na primeira abertura, sem mexer nos lançamentos nem renomear categorias | `catsUpgradePatch` em `js/estado.js` |
| (V06) Categoria com lançamentos é arquivada, não apagada | evento `rmcat` em `js/eventos.js` |
| (V10) "com Razão %" = proporcional à renda das pessoas ativas; se alguém não tem renda, usa os pesos | `Carteira.partesRazao`, `Carteira.razaoPelaRenda` |
| (V10) Personalizado: 2 pessoas se completam até 100%; 3 ou mais nunca passam de 100% | `FormLancamento.ajustarPersonalizado` |
| (V06) Árvore padrão e palavras-chave do Preencher | `DEFAULT_TREE` em `js/utils.js` |
| "Lançar por frase" usa a IA do Claude quando aberto pelo link; fora dele usa o leitor local por palavras-chave | `fillFromPhrase` e `localParse` em `js/formularios.js` |
| Dados da V01/V02 abrem na V03 sem conversão (campos novos são opcionais) | — |
