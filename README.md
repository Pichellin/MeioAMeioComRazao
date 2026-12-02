# Meio a Meio com Razão

App de despesas para usar **sozinho, a dois ou em grupo** (república). Ele divide cada gasto meio a meio, proporcional à renda ("com Razão") ou do jeito que você quiser, e mostra quanto sobra no mês e quem deve a quem.

Funciona no navegador e no celular Android (APK). Com um servidor próprio no XAMPP, todos da casa usam os mesmos dados.

![Versão](https://img.shields.io/badge/versão-2.1.0-1f6feb) ![PHP](https://img.shields.io/badge/PHP-8-777bb4) ![MySQL](https://img.shields.io/badge/MySQL%2FMariaDB-XAMPP-4479a1) ![Android](https://img.shields.io/badge/Android-Capacitor-3ddc84) ![JS](https://img.shields.io/badge/JavaScript-POO%2C%20sem%20framework-f7df1e)

<p align="center">
  <img src="docs/telas/01-inicio.png" width="230" alt="Início no modo simples">
  <img src="docs/telas/02-novo-lancamento.png" width="230" alt="Novo lançamento">
  <img src="docs/telas/06-graficos.png" width="230" alt="Gráficos">
</p>

## Recursos

| Área | O que faz |
|---|---|
| Carteiras | Individual, casal ou grupo; privada ou compartilhada. A renda fica no perfil da pessoa e o saldo das carteiras se comunica |
| Divisão | Meio a Meio, com Razão % (pela renda) ou personalizada; "quem deve a quem" e botão Acertar |
| Lançamentos | Despesa, receita, aporte e acerto; parcelado, recorrente, conta a pagar, forma de pagamento, projetos e lançar por frase |
| Contas bancárias | Pessoais e conjuntas; cada lançamento diz de qual conta saiu ou entrou |
| Regra 50/30/20 | Necessidades, desejos, reserva e investimento, com categorias em árvore de até 4 níveis |
| Visões | Dia, semana, mês e ano; calendário com seleção de vários dias; gráficos por categoria, por pessoa e dos últimos 6 meses |
| Modo simples / completo | Abre no simples (só o essencial); o completo mostra tudo |
| Login | Por e-mail, com código de 6 números, convite do administrador e "Esqueci minha senha" |
| Servidor | PHP + MySQL no XAMPP, sincronização entre navegador e APK, backup diário automático (últimos 30) |
| Exportar | Planilha Excel; tema claro e escuro |

## Telas

| Início (completo) | Mais opções | Lançamentos | Eu | Ajustes |
|---|---|---|---|---|
| <img src="docs/telas/08-inicio-completo.png" width="160"> | <img src="docs/telas/03-mais-opcoes.png" width="160"> | <img src="docs/telas/04-lancamentos.png" width="160"> | <img src="docs/telas/05-eu.png" width="160"> | <img src="docs/telas/07-ajustes.png" width="160"> |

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

Usa 20 tabelas com o prefixo `mmr_`. Toda movimentação passa por `mmr_movimentacao`, com detalhes em entrada, saída, divisão, investimento, acerto e transferência. Os saldos por conta e por pessoa vêm de visões (`mmr_vw_*`), sem copiar dados. Cada informação tem dono: o que é individual não se mistura com o casal ou o grupo, mas o efeito no saldo aparece em todos. Detalhes em [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md).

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
| **2.1.0** | Interface simples (modo simples / completo) |
| 2.0.0 | Banco financeiro relacional `mmr_` e contas bancárias |
| 1.17.x | Backup automático, usuário MySQL com senha, banco sem tabelas repetidas |
| 0.x (V01–V16) | Da primeira versão ao servidor XAMPP, login por e-mail e saldo da pessoa |
| Próxima: 2.2.0 | Lançar sem internet (fila offline, aviso de pendentes e tela de conflito) |

## Licença

Projeto de uso pessoal. **Todos os direitos reservados** a picheLLiN (Célio). O código está visível para consulta, mas não pode ser copiado, modificado nem redistribuído sem autorização.
