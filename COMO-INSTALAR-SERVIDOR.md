# Como instalar o servidor no XAMPP (v3.0.0 — só valores reais, excluir a própria conta, saque e dinheiro em mãos, interface simples, banco financeiro mmr_, contas bancárias, login por e-mail, saldo da pessoa e backup)

Com o servidor, o app guarda os dados no MySQL do notebook e todo mundo da casa usa os mesmos dados: pelo navegador do notebook, pelo navegador do celular ou pelo APK. Cada pessoa entra com o **seu e-mail** e a sua senha, e todo e-mail é validado com um **código de 6 números** enviado para ele.

## 1. Instalar e ligar o XAMPP (uma vez só)

1. Baixe e instale o XAMPP para Windows: https://www.apachefriends.org (pasta padrão `C:\xampp`).
2. Abra o **XAMPP Control Panel** e clique em **Start** em **Apache** e em **MySQL** (os dois ficam verdes).
3. Se o Windows perguntar sobre o firewall para o Apache, marque **Redes privadas** e permita.

## 2. Copiar o app para o XAMPP

Nesta pasta, dê duplo clique em **`copiar-para-xampp.bat`**. Ele copia o app e a API para `C:\xampp\htdocs\meioameio`.

- Os arquivos `config.php` e `config-email.php` que já estiverem lá **não são sobrescritos** (suas configurações ficam).
- Não precisa criar banco nem tabelas: a API cria tudo sozinha.
- **Vindo da V13:** no primeiro acesso as tabelas antigas (login por nome de usuário) são **renomeadas** para `usuarios_v13`, `sessoes_v13` e `documentos_v13` — nada é apagado — e a V14 começa do zero.

## 3. Configurar o Gmail para enviar os códigos

| # | Passo |
|---|---|
| 1 | Use uma conta Gmail para o app (pode ser uma criada só para isso, ex.: `meioameio.casa@gmail.com`). |
| 2 | Nessa conta, ligue a **Verificação em duas etapas** (Conta Google › Segurança). |
| 3 | Abra **https://myaccount.google.com/apppasswords**, crie uma senha de app com o nome "Meio a Meio" e copie os 16 caracteres. |
| 4 | Abra `C:\xampp\htdocs\meioameio\api\config-email.php` no VS Code ou Bloco de Notas e preencha `gmail_usuario` e `gmail_senha_app`. Salve. |
| 5 | Confira se o PHP do XAMPP tem o **openssl** ligado: em `C:\xampp\php\php.ini` a linha `extension=openssl` não pode começar com `;` (no XAMPP já vem ligado). Se mudar, reinicie o Apache. |

> **Modo simulado:** enquanto o Gmail não estiver preenchido, nenhum e-mail sai. Cada código é anotado em `C:\xampp\htdocs\meioameio\api\privado\emails.log` (abra no Bloco de Notas). Serve para testar antes de configurar o Gmail. A pasta `privado` fica bloqueada para o navegador.

## 4. Primeiro acesso (no notebook)

1. Abra **http://localhost/meioameio**.
2. Tela **"Primeiro acesso: crie o administrador"**: nome, **e-mail** (obrigatório), senha e repetição da senha › **CRIAR E ENVIAR CÓDIGO**.
3. Chega um e-mail com o código de 6 números (vale 24 horas). Digite na tela **"Confirme seu e-mail"** › **CONFIRMAR E ENTRAR**.

## 5. Cadastrar as outras pessoas

Em **Ajustes › Servidor e usuários** (só o administrador vê):

| Etapa | Quem | O que faz |
|---|---|---|
| 1 | Administrador | Informa **nome e e-mail** › **Cadastrar e enviar convite** |
| 2 | A pessoa | Recebe o e-mail de convite com o código |
| 3 | A pessoa | Na tela de entrada toca em **"Tenho um código (convite)"**, informa e-mail, código e cria a senha › já entra |

Na lista de usuários: **aguardando código** = ainda não ativou (botões *Reenviar convite* e *Remover*, útil se o e-mail foi digitado errado); **ativo** = já entra (botão *Enviar código de senha*).

## 6. Esqueci minha senha

Na tela de entrada: **Esqueci minha senha** › informe o e-mail › **ENVIAR CÓDIGO** › digite o código (vale 30 minutos) e a nova senha › entra. As sessões antigas daquele usuário são encerradas.

## 7. Renda no perfil e saldo geral (V15)

| Passo | Onde | O que fazer |
|---|---|---|
| 1 | Ajustes › **Meu perfil** | Cada pessoa informa a sua renda **uma vez só**: salário (ex.: CLT líquido), outras rendas fixas, dia em que o salário cai e o limite do alerta (padrão 90%). |
| 2 | Ajustes › **Pessoas** | Em cada carteira, ligue cada pessoa ao login dela (campo **Login**). Ao criar uma carteira, você já entra ligado e pode escolher o login do parceiro(a). |
| 3 | Início › **Meu saldo geral** | Mostra a renda, quanto cada carteira tirou dela (100% na individual, a sua parte no casal/grupo) e quanto sobra no mês. |
| 4 | Aba **Eu** | Minhas finanças: todas as carteiras juntas, regra 50/30/20 pessoal, categorias e os últimos 6 meses. |

- O perfil fica no servidor: muda no computador e aparece no celular (e para o parceiro, na divisão "com Razão %").
- Ao salvar um gasto, o aviso diz quanto saiu do seu saldo pessoal e quanto sobra no mês.
- O salário lançado como **Receita** (categoria Salário) não é contado duas vezes: quando há renda no perfil, ele já está dentro dela.
- O que você pagou a mais ou a menos que a sua parte no casal aparece como **a receber / a pagar** até o acerto.

## 8. Usar no celular (mesma rede Wi-Fi)

1. No notebook, abra o **Prompt de Comando** e digite `ipconfig`. Anote o **Endereço IPv4** do Wi-Fi (ex.: `192.168.0.10`).
2. No celular:
   - **Navegador:** abra `http://192.168.0.10/meioameio` e, se quiser, ⋮ › **Adicionar à tela inicial**.
   - **APK:** na primeira abertura ele pede o **Endereço do servidor**: digite `192.168.0.10/meioameio`.
3. Entre com o seu e-mail e senha.

> Dica: o IP do notebook pode mudar quando o roteador reinicia. Reserve um IP fixo para o notebook no roteador ("DHCP reservado").

## Regras de segurança do código

| Regra | Valor |
|---|---|
| Tamanho | 6 números, gerado ao acaso, guardado só como hash (SHA-256) |
| Validade | Convite / validação: 24 h · Nova senha: 30 min (ajustável em `config-email.php`) |
| Tentativas | 5 erros e o código é anulado — é preciso pedir outro |
| Reenvio | No máximo 1 código por minuto para o mesmo e-mail |
| Uso | Cada código serve uma vez só; pedir um novo anula o anterior |
| "Esqueci minha senha" | Não revela se o e-mail está ou não cadastrado |

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| "Não foi possível conectar ao MySQL" | Ligue o **MySQL** no XAMPP Control Panel |
| Lançamentos não aparecem / fica em "Carregando…" depois de atualizar | Atualize a página com **Ctrl+F5** (no celular, feche e abra o app). Da V16 em diante o cache não mistura versões |
| Faixa "servidor numa versão antiga" | Rode o `copiar-para-xampp.bat` da versão nova |
| Uma carteira não entra no saldo geral | No Início dessa carteira toque em **"Sou …"** (ou escolha o Login em Ajustes › Pessoas) |
| "O Gmail recusou o login" | Confira o e-mail e a **senha de app** (não é a senha normal do Gmail) em `config-email.php` |
| "Não consegui falar com o Gmail" | Internet do notebook; `extension=openssl` no `php.ini`; antivírus bloqueando a porta 587 |
| O e-mail não chega | Veja a caixa de **Spam**; use *Reenviar código* (1 por minuto) |
| "Esse código venceu" / "errado muitas vezes" | Toque em *Reenviar código* |
| A página não abre no notebook | Ligue o **Apache**; confira se rodou o `copiar-para-xampp.bat` |
| Abre no notebook mas não no celular | Mesmo Wi-Fi; use o IP (não "localhost"); libere o Apache no firewall em "Redes privadas" |
| "Sua sessão expirou" | Entre de novo (o login vale 30 dias em cada aparelho) |

## Cópia de segurança (backup automático — v1.17.0)

| Item | Como funciona |
|---|---|
| Quando | Uma vez por dia, no primeiro acesso ao app (computador ou celular). Não precisa configurar nada no Windows |
| Onde | `C:\xampp\htdocs\meioameio\api\privado\backups\meioameio-AAAA-MM-DD.sql` (pasta bloqueada para o navegador) |
| Quantos | Os últimos 30 (ajuste `backup_dias` no `config.php`) |
| Na hora | Ajustes › Servidor e usuários › **Fazer e baixar backup agora** (só o administrador) |
| Baixar um antigo | Mesmo lugar: escolha a data e toque em **Baixar este** |
| Restaurar | **http://localhost/phpmyadmin** › banco **meioameio** › **Importar** › escolha o `.sql` › Executar. Substitui os dados atuais |

> Dica: de vez em quando copie a pasta `backups` para um pendrive ou para a nuvem. Se o notebook estragar, o backup que só está nele vai junto.

## Usuário próprio no MySQL (v1.17.0)

O XAMPP vem com o usuário `root` **sem senha**. O `criar-usuario-mysql.bat` cria um usuário só do app, com senha forte:

| # | Passo |
|---|---|
| 1 | Rode antes o `copiar-para-xampp.bat` e deixe o **MySQL ligado** no XAMPP |
| 2 | Duplo clique em **`criar-usuario-mysql.bat`** (pasta da versão) |
| 3 | Ele pergunta a senha do root: se nunca colocou, só aperte **Enter** |
| 4 | O script cria o usuário `meioameio` com uma senha gerada (letras e números), com acesso **só ao banco meioameio**, testa o acesso e troca as linhas `db_usuario` e `db_senha` do `config.php` |
| 5 | Abra o app: em Ajustes › Servidor e usuários aparece "Banco: usuário meioameio · com senha" |

- O `root` e o phpMyAdmin continuam como estavam.
- Fica uma cópia do config anterior: `config.php.antes-usuario-mysql.bak`. Para voltar atrás, renomeie a cópia para `config.php`.
- Pode rodar de novo quando quiser: ele gera uma senha nova e atualiza o `config.php`.

## Banco organizado, sem tabelas repetidas (v1.17.1)

| Situação | O que acontece |
|---|---|
| Tabelas `usuarios_v13`, `sessoes_v13`, `documentos_v13` (deixadas pela V14–V16) | No primeiro acesso da v1.17.1 elas são **apagadas sozinhas**. Se tiverem algum dado, antes ele é salvo em `api\privado\backups\meioameio-antigas-v13-….sql` |
| Mudanças futuras no banco | Feitas no lugar, sem criar cópias com versão no nome. A versão do esquema fica na tabela `meta` |
| Quer **apagar tudo e recomeçar** | Rode o **`zerar-banco.bat`** (pasta da versão). Ele pede para digitar `APAGAR`, faz um backup completo em `api\privado\backups\meioameio-antigas-zerar-….sql` e só então apaga e recria o banco vazio. Ao abrir o app, ele cria as tabelas e pede o administrador. Nos celulares, é preciso entrar de novo |

A partir da **v2.0.0** as tabelas são as do banco financeiro `mmr_` (veja `BANCO-DE-DADOS.md`).

## Atualizar para a v3.0.0 (só valores reais) — MAJOR

| Passo | O que fazer |
|---|---|
| 1 | Rode o `copiar-para-xampp.bat` da pasta v3.0.0 e abra o app com **Ctrl+F5** em todos os computadores |
| 2 | Gere o APK de novo (versionCode 24) e instale em **todos** os celulares. Um aparelho antigo dividiria "com Razão" pela renda digitada |
| 3 | Nada muda no banco: o salário digitado antes fica guardado, mas não conta mais |
| 4 | Cada pessoa lança o salário como **Receita** quando ele cair. O Início pede a primeira receita do mês |

| Regra nova | Como funciona |
|---|---|
| Renda | Só receitas lançadas (todas, de qualquer carteira) |
| Metas 50/30/20 | % das receitas lançadas no próprio mês (ou ano), somando as pessoas da carteira |
| "com Razão %" | Receitas lançadas de cada pessoa no mês anterior fechado à data do gasto; sem receita de todos → meio a meio |

## Atualizar para a v2.3.0 (excluir a própria conta)

| Passo | O que fazer |
|---|---|
| 1 | Rode o `copiar-para-xampp.bat` da pasta v2.3.0 e abra o app com **Ctrl+F5** |
| 2 | Nada muda no banco |
| 3 | Gere o APK de novo (versionCode 23) |

| Excluir a conta | Onde e como |
|---|---|
| Quem pode | Cada pessoa exclui só a própria conta, em Ajustes › Meu perfil › Zona de perigo |
| Confirmação | Aviso do que some, 3 perguntas (tem certeza, digitar EXCLUIR, senha) |
| Administrador | Se for o único, escolhe quem passa a ser o administrador |
| Último usuário | O banco financeiro é limpo e o servidor volta para "Primeiro acesso" |
| Desfazer | Pelo app não dá. O administrador pode restaurar um backup diário (até 30 dias) pelo phpMyAdmin, mas isso volta o banco inteiro àquele dia |

## Atualizar para a v2.2.0 (saque, dinheiro em mãos e conta obrigatória)

| Passo | O que fazer |
|---|---|
| 1 | Rode o `copiar-para-xampp.bat` da pasta v2.2.0 e abra o app com **Ctrl+F5** |
| 2 | No primeiro acesso o servidor faz sozinho, uma vez só: backup (`api\privado\backups\meioameio-antigas-antesv220-….sql`), cria o **Dinheiro em mãos** de cada usuário e liga os lançamentos antigos a uma conta |
| 3 | No Início, cada pessoa vê o aviso "Atualização 2.2.0" com quantos lançamentos foram ligados; os que ficaram sem conta aparecem em "revisar" |
| 4 | Gere o APK de novo (versionCode 22) e atualize os celulares. O APK antigo continua abrindo e os totais ficam certos, mas ele não tem a aba Saque nem a conta obrigatória e mostra um saque na lista como se fosse despesa |

| Para voltar atrás | Como |
|---|---|
| Desfazer a ligação das contas | Restaure o backup `antesv220` pelo phpMyAdmin (Importar) e use a pasta v2.1.1 |

## Atualizar para a v2.1.1 (voltar ao simples)

| Passo | O que fazer |
|---|---|
| 1 | Rode o `copiar-para-xampp.bat` da pasta v2.1.1 e abra o app com **Ctrl+F5** |
| 2 | Nada muda no banco |

## Atualizar para a v2.1.0 (interface simples)

| Passo | O que fazer |
|---|---|
| 1 | Rode o `copiar-para-xampp.bat` da pasta v2.1.0 e abra o app com **Ctrl+F5** |
| 2 | Nada muda no banco: as tabelas `mmr_` da v2.0.0 continuam iguais |
| 3 | O app abre no **modo simples**; para ver tudo, toque em "Mostrar tudo" no Início ou em Ajustes → Simples/Completo |

## Atualizar para a v2.0.0 (banco financeiro mmr_)

| # | O que acontece | Você faz |
|---|---|---|
| 1 | — | Rode o `copiar-para-xampp.bat` da pasta v2.0.0 e abra o app com **Ctrl+F5** |
| 2 | Backup completo do banco antigo em `api\privado\backups\meioameio-antigas-antesv2-….sql` | nada |
| 3 | `usuarios`, `sessoes`, `codigos` e `meta` passam a se chamar `mmr_usuario`, `mmr_sessao`, `mmr_codigo` e `mmr_meta` (mesmos dados) | nada |
| 4 | Cria as tabelas financeiras `mmr_` e as visões de saldo `mmr_vw_` | nada |
| 5 | Copia cada carteira, pessoa, categoria, lançamento, recorrente e perfil da tabela `documentos` para as tabelas novas e **confere documento por documento** e a soma de cada carteira | nada |
| 6 | Só se tudo conferir, apaga `documentos`. Se algo não bater, desfaz a cópia, nada é apagado e o app mostra o motivo | se aparecer erro, me mande a mensagem |

- Lançamentos de carteiras que já tinham sido apagadas não são copiados; ficam em `meioameio-antigas-naomigrados-….sql`.
- O resultado fica registrado na tabela `mmr_meta` (chave `migracao_v2`).
- O APK e as páginas já abertas continuam funcionando (mesma forma de conversar com o servidor), mas só o APK da v2.0.0 tem o campo **Conta**.

## Contas bancárias (v2.0.0)

| Onde | O que fazer |
|---|---|
| Ajustes › **Minhas contas** | Cadastre nome, tipo (corrente, poupança, dinheiro, cartão, investimento, conta digital), banco e o **saldo de hoje**. Escolha se é **pessoal** (só você vê) ou **conjunta** da carteira (todos da carteira veem) |
| Lançamento | Campo **Saiu da conta / Entrou na conta**. Vem escolhida a conta **padrão** |
| Aba **Eu** | Saldo de cada conta = saldo de hoje + entradas − saídas, aportes e acertos lançados com ela, em todas as suas carteiras |
| phpMyAdmin | A visão `mmr_vw_saldo_conta` mostra o mesmo saldo calculado no banco |

## Segurança

O servidor foi feito para a **rede de casa**. O MySQL do XAMPP vem com o usuário `root` sem senha; use o `criar-usuario-mysql.bat` (acima) e, mesmo assim, **não** deixe o notebook acessível pela internet (sem abrir portas no roteador). As senhas são guardadas com bcrypt, os códigos só como hash, e os arquivos `config*.php`, `lib/` e `privado/` ficam bloqueados para o navegador (arquivos `.htaccess`). A senha de app do Gmail fica só no `config-email.php` do notebook — não compartilhe esse arquivo.
