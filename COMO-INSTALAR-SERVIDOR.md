# Como instalar o servidor no XAMPP (V13)

Com o servidor, o app guarda os dados no MySQL do notebook e todo mundo da casa usa os mesmos dados: pelo navegador do notebook, pelo navegador do celular ou pelo APK, cada pessoa com o seu usuário e senha.

## 1. Instalar e ligar o XAMPP (uma vez só)

1. Baixe e instale o XAMPP para Windows: https://www.apachefriends.org (pasta padrão `C:\xampp`).
2. Abra o **XAMPP Control Panel** e clique em **Start** em **Apache** e em **MySQL** (os dois ficam verdes).
3. Se o Windows perguntar sobre o firewall para o Apache, marque **Redes privadas** e permita.

## 2. Copiar o app para o XAMPP

Nesta pasta, dê duplo clique em **`copiar-para-xampp.bat`**. Ele copia o app e a API para `C:\xampp\htdocs\meioameio`.

> Não precisa criar banco nem tabelas: no primeiro acesso a API cria o banco `meioameio` sozinha.

## 3. Primeiro acesso (no notebook)

1. Abra **http://localhost/meioameio** no navegador.
2. A tela inicial pede **"Primeiro acesso: crie o administrador"**: informe nome, usuário e senha (mínimo 6).
3. Pronto: crie sua carteira normalmente.

## 4. Criar os usuários das outras pessoas

Em **Ajustes › Servidor e usuários** (só o administrador vê esta parte): preencha nome, usuário e senha e toque em **Criar usuário**. Passe o usuário e a senha para a pessoa. Na mesma tela dá para redefinir a senha de alguém e trocar a sua.

## 5. Usar no celular (mesma rede Wi-Fi)

1. No notebook, abra o **Prompt de Comando** e digite `ipconfig`. Anote o **Endereço IPv4** do Wi-Fi (ex.: `192.168.0.10`).
2. No celular:
   - **Navegador:** abra `http://192.168.0.10/meioameio` e, se quiser, ⋮ › **Adicionar à tela inicial**.
   - **APK:** na primeira abertura ele pede o **Endereço do servidor**: digite `192.168.0.10/meioameio`.
3. Entre com o seu usuário e senha.

> Dica: o IP do notebook pode mudar quando o roteador reinicia. Para evitar, reserve um IP fixo para o notebook no roteador (opção "DHCP reservado" / "IP fixo").

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| "Não foi possível conectar ao MySQL" | Ligue o **MySQL** no XAMPP Control Panel |
| A página não abre no notebook | Ligue o **Apache**; confira se rodou o `copiar-para-xampp.bat` |
| Abre no notebook mas não no celular | Celular no mesmo Wi-Fi; use o IP (não "localhost"); libere o Apache no firewall do Windows em "Redes privadas" |
| "Sem conexão com o servidor" no topo | O notebook desligou, dormiu ou mudou de IP |
| "Sua sessão expirou" | Entre de novo (o login vale 30 dias em cada aparelho) |
| Esqueci a senha do administrador | Outro administrador redefine em Ajustes; se não houver, apague a linha do usuário na tabela `usuarios` pelo phpMyAdmin e crie de novo |

## Cópia de segurança

**http://localhost/phpmyadmin** › banco **meioameio** › **Exportar** › Executar. Guarde o arquivo `.sql`.

## Segurança

O servidor foi feito para a **rede de casa**. O MySQL do XAMPP vem com o usuário `root` sem senha; por isso **não** deixe o notebook acessível pela internet (sem abrir portas no roteador). As senhas dos usuários do app são guardadas com criptografia (bcrypt). Se mudar a senha do MySQL, ajuste `C:\xampp\htdocs\meioameio\api\config.php`.
