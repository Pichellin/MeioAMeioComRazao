# Meio a Meio com Razão

App de despesas para usar **sozinho, a dois ou em grupo** (república). Ele divide cada gasto meio a meio, proporcional à renda ("com Razão") ou do jeito que você quiser, e mostra quanto sobra no mês e quem deve a quem.

Funciona no navegador e no celular Android (APK). Com um servidor próprio no XAMPP, todos da casa usam os mesmos dados.

![Versão](https://img.shields.io/badge/versão-3.5.1-0f6e6a) ![PHP](https://img.shields.io/badge/PHP-8-777bb4) ![MySQL](https://img.shields.io/badge/MySQL%2FMariaDB-XAMPP-4479a1) ![Android](https://img.shields.io/badge/Android-Capacitor-3ddc84) ![JS](https://img.shields.io/badge/JavaScript-POO%2C%20sem%20framework-f7df1e)

<p align="center">
  <img src="docs/telas/01-inicio.png" width="230" alt="Início no modo simples">
  <img src="docs/telas/02-novo-lancamento.png" width="230" alt="Novo lançamento">
  <img src="docs/telas/06-graficos.png" width="230" alt="Gráficos">
</p>

## Recursos

| Área | O que faz |
|---|---|
| Carteiras | Individual, casal ou grupo; privada ou compartilhada. A renda fica no perfil da pessoa e o saldo das carteiras se comunica |
| Divisão | Meio a Meio, com Razão % (pelas receitas lançadas no mês anterior), personalizada %, valor exato ou "deve tudo"; **Balança da Razão** mostra quanto cada um pagou × a parte dele, quem deve a quem e o botão Acertar |
| Navegação | Abas Início · Extrato · (+) · Planejar · Relatórios; pílulas no topo para "Eu · tudo junto" e cada carteira; Ajustes na engrenagem |
| Divisão do orçamento | 6 potes (padrão) ou do seu jeito por carteira, importando os 6 potes ou criando do zero; rosquinha plano × uso, barras deslizantes, "alocado 100%" e plano × real nos Relatórios |
| Planejar | Metas da divisão e limite total, receitas lançadas × previstas, contas a pagar (Paguei) e recorrentes numa página só |
| Dia da renda | Renda em dia fixo, no Nº dia útil (com feriados nacionais, da cidade e regra do sábado) ou sem dia certo; o mês pode começar no dia 1, num dia escolhido ou no dia da renda; aviso "Hoje é dia de renda" e receita prevista |
| Lançamentos | Despesa, receita, aporte, saque/transferência e acerto; parcelado, recorrente, conta a pagar, forma de pagamento, projetos e lançar por frase |
| Contas bancárias | Pessoais e conjuntas; todo lançamento diz de qual conta saiu ou entrou (exceto cartão de crédito); página **Contas e categorias**; cadastrar a conta que falta sem sair do lançamento, com busca de bancos pela lista oficial do Banco Central; aviso vermelho quando há lançamentos sem conta |
| Dinheiro em mãos | Saldo em espécie (bolso/bolsa): sobe com o **Saque** e baixa nos gastos pagos em dinheiro |
| 6 potes | Custos fixos, Liberdade financeira, Conforto, Metas, Prazeres e Conhecimento sobre as **receitas lançadas** (só valores reais), com categorias em árvore de até 4 níveis |
| Visões | Dia, semana, mês e ano; calendário com seleção de vários dias; gráficos por categoria, por pessoa e dos últimos 6 meses |
| Modo simples / completo | Abre no simples (só o essencial); o completo mostra tudo e tem o botão "Voltar ao modo simples" no fim das telas |
| Login | Por e-mail, com código de 6 números, convite do administrador e "Esqueci minha senha" |
| Privacidade | Cada pessoa pode excluir a própria conta (aviso, 3 perguntas e senha) e baixar os seus dados em Excel antes |
| Servidor | PHP + MySQL no XAMPP, sincronização entre navegador e APK, backup diário automático (últimos 30) |
| Exportar e tema | Planilha Excel; tema Claro, Escuro ou Automático (segue o sistema), inclusive na tela de entrada; modo clássico (abas antigas e cores azuis); DESFAZER ao excluir um lançamento |

## Telas

| Início (completo) | Mais opções | Lançamentos | Minhas finanças | Ajustes |
|---|---|---|---|---|
| <img src="docs/telas/08-inicio-completo.png" width="160"> | <img src="docs/telas/03-mais-opcoes.png" width="160"> | <img src="docs/telas/04-lancamentos.png" width="160"> | <img src="docs/telas/05-eu.png" width="160"> | <img src="docs/telas/07-ajustes.png" width="160"> |

| Início v3.1.0 (Balança) | Planejar | Quem pagou (iniciais) |
|---|---|---|
| <img src="docs/telas/10-inicio-balanca.png" width="160"> | <img src="docs/telas/11-planejar.png" width="160"> | <img src="docs/telas/12-quem-pagou.png" width="160"> |

| Tema claro e escuro (entrada e Início) |
|---|
| <img src="docs/telas/13-temas-claro-escuro.png" width="640"> |

| Contas e categorias | Escolher a conta no lançamento | Cadastrar a conta que falta | Aviso de lançamentos sem conta |
|---|---|---|---|
| <img src="docs/telas/14-contas-categorias.png" width="160"> | <img src="docs/telas/15-escolher-conta.png" width="160"> | <img src="docs/telas/16-nova-conta.png" width="160"> | <img src="docs/telas/17-sem-conta.png" width="160"> |

| Renda e mês | Próximos meses | Receitas previstas | Lançar pelo aviso |
|---|---|---|---|
| <img src="docs/telas/18-renda-e-mes.png" width="160"> | <img src="docs/telas/19-proximos-meses.png" width="160"> | <img src="docs/telas/20-receitas-previstas.png" width="160"> | <img src="docs/telas/21-lancar-renda.png" width="160"> |

| Divisão do orçamento | Cada pote | Plano × real |
|---|---|---|
| <img src="docs/telas/22-divisao-orcamento.png" width="160"> | <img src="docs/telas/23-potes.png" width="160"> | <img src="docs/telas/24-plano-real.png" width="160"> |

| Do meu jeito vazio | Do meu jeito | 6 potes desativado |
|---|---|---|
| <img src="docs/telas/25-meu-jeito-vazio.png" width="160"> | <img src="docs/telas/26-meu-jeito.png" width="160"> | <img src="docs/telas/27-seis-desativado.png" width="160"> |

| Transferir entre contas | Pagar fatura | Para alguém |
|---|---|---|
| <img src="docs/telas/28-transferir.png" width="160"> | <img src="docs/telas/29-pagar-fatura.png" width="160"> | <img src="docs/telas/30-para-alguem.png" width="160"> |

| Saque (banco → Dinheiro em mãos) |
|---|
| <img src="docs/telas/09-saque.png" width="160"> |

## Como usar

| Jeito | Passos | Guia |
|---|---|---|
| Servidor no XAMPP (recomendado) | 1) Instalar o XAMPP e ligar Apache e MySQL · 2) Rodar `copiar-para-xampp.bat` · 3) Abrir `http://localhost/meioameio` e criar o administrador. O banco e as tabelas são criados sozinhos | [COMO-INSTALAR-SERVIDOR.md](COMO-INSTALAR-SERVIDOR.md) |
| Celular Android | `npm install` → `npx cap sync android` → gerar o APK no Android Studio → informar o endereço do servidor (ex.: `192.168.0.10/meioameio`) | [COMO-GERAR-APK.md](COMO-GERAR-APK.md) |
| Só no navegador (teste) | Abrir `app/index.html`; os dados ficam só naquele navegador | — |

| Ferramenta | Para quê |
|---|---|
| `criar-usuario-mysql.bat` | Cria um usuário MySQL com senha só para o app (em vez do root sem senha) |
| `zerar-banco.bat` | Recomeça o banco do zero, fazendo um backup antes |

> As senhas ficam só em `C:\xampp\htdocs\meioameio\api\config.php` e `config-email.php`. No repositório esses arquivos vão em branco.

## Estrutura

```
app/                      app web (HTML, CSS e JS em classes, sem framework)
├── index.html            ordem dos scripts: núcleo → componentes → formulários → telas → app
├── css/                  estilo.css (tema claro/escuro) e inicio.css (tela de entrada)
├── js/nucleo/            dados e regras: util, config, repositório, carteira, finanças, perfil, estado, servidor
├── js/componentes/       peças de tela: base, calendário, cards, item de lançamento
├── js/formularios/       janelas: lançamento, leitor de frase, janelas, exportador
├── js/telas/             uma classe por aba: início, lançamentos, eu, gráficos, ajustes, entrada
└── js/app.js             liga tudo (rotas, eventos, modo simples/completo)
servidor/api/             API PHP: index.php, financeiro.php (tabelas mmr_), backup.php, carteiro.php (e-mail)
android/                  projeto Capacitor para gerar o APK
ferramentas/              scripts PowerShell chamados pelos .bat
BANCO-DE-DADOS.md         tabelas mmr_ e visões de saldo
```

## Banco de dados

Usa 20 tabelas com o prefixo `mmr_`. Saques e transferências ficam em `mmr_transferencia`, e cada usuário tem a conta "Dinheiro em mãos". Toda movimentação passa por `mmr_movimentacao`, com detalhes em entrada, saída, divisão, investimento, acerto e transferência. Os saldos por conta e por pessoa vêm de visões (`mmr_vw_*`), sem copiar dados. Cada informação tem dono: o que é individual não se mistura com o casal ou o grupo, mas o efeito no saldo aparece em todos. Detalhes em [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md).

## Versões

Segue o versionamento semântico **MAJOR.MINOR.PATCH**:

| Parte | Quando sobe |
|---|---|
| MAJOR | Mudança que quebra compatibilidade |
| MINOR | Recurso novo |
| PATCH | Correção |

Cada versão é uma tag do repositório (aba **Tags**), e o que mudou em cada uma está no [CHANGELOG.md](CHANGELOG.md). O histórico detalhado, com regras e pendências, está no [LEIAME.md](LEIAME.md).

| Versão | Destaque |
|---|---|
| **3.5.1** | Transferir no novo lançamento: entre contas, saque, depósito, pagar fatura do cartão e para alguém |
| 3.5.0 | Sem 50/30/20: 6 potes como padrão e Do meu jeito (importar os 6 potes ou criar do zero) |
| 3.4.0 | Divisão do orçamento em potes, plano × real |
| 3.3.0 | Dia da renda (fixo, Nº dia útil ou sem dia certo), mês começando na renda, regras de dia útil, aviso e receita prevista |
| 3.2.0 | Página Contas e categorias, cadastrar conta sem sair do lançamento, busca de bancos, aviso de sem conta, valor exato, modo clássico |
| 3.1.2 | Temas claro e escuro reais; Automático segue o sistema; tela de entrada também |
| 3.1.1 | Os % da regra escolhidos em Ajustes valem em todas as telas, inclusive na visão "Eu" |
| 3.1.0 | Telas reorganizadas (Início · Extrato · + · Planejar · Relatórios), Balança da Razão, DESFAZER e tema quente |
| 3.0.0 | Só valores reais: renda = receitas lançadas; metas e "com Razão %" sobre elas |
| 2.3.0 | Excluir a própria conta, com aviso, três perguntas e senha |
| 2.2.0 | Saque, Dinheiro em mãos e conta obrigatória em todo lançamento |
| 2.1.1 | Botão "Voltar ao modo simples" e aba Minhas finanças |
| 2.1.0 | Interface simples (modo simples / completo) |
| 2.0.0 | Banco financeiro relacional `mmr_` e contas bancárias |
| 1.17.x | Backup automático, usuário MySQL com senha, banco sem tabelas repetidas |
| 0.x (V01–V16) | Da primeira versão ao servidor XAMPP, login por e-mail e saldo da pessoa |
| Próximas | Divisão por valor exato e "me deve tudo", dia em que o mês começa, modo clássico; lançar sem internet; cartões |

## Licença

Projeto de uso pessoal. **Todos os direitos reservados** a picheLLiN (Célio). O código está visível para consulta, mas não pode ser copiado, modificado nem redistribuído sem autorização.
