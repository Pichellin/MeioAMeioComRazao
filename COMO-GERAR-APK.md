# Como gerar o APK (v3.0.0)

Este projeto empacota o app (pasta `app`) num APK Android com o Capacitor. O APK funciona sem internet: gráficos, planilha e fontes vão dentro dele.

## 1. Instalar no notebook (uma vez só)

| Programa | Onde baixar | Observação |
|---|---|---|
| Node.js LTS (20 ou mais novo) | https://nodejs.org | Instalação padrão |
| Android Studio (versão atual) | https://developer.android.com/studio | Na primeira abertura, aceite baixar o Android SDK |

## 2. Preparar o projeto

Abra o **Prompt de Comando** (ou o terminal do VS Code) dentro desta pasta e rode:

```
npm install
npx cap sync android
```

O `npm install` baixa o Capacitor e os plugins (pasta `node_modules`). O `cap sync` copia a pasta `app` para dentro do projeto Android.

## 3. Gerar o APK

1. Rode `npx cap open android` (ou, no Android Studio, **File › Open** e escolha a pasta `android`).
2. Espere o Android Studio terminar o "Gradle Sync" (barra de progresso embaixo; na primeira vez demora alguns minutos).
3. Menu **Build › Build App Bundle(s) / APK(s) › Build APK(s)**.
4. Quando aparecer "APK(s) generated", clique em **locate**. O arquivo é:
   `android\app\build\outputs\apk\debug\app-debug.apk`

## 4. Instalar no celular

1. Copie o `app-debug.apk` para o celular (cabo USB, Google Drive ou WhatsApp para você mesmo).
2. Toque no arquivo e permita **"Instalar apps desconhecidos"** para o app que abriu o arquivo.
3. O app aparece como **Meio a Meio**, com o ícone azul-marinho.
4. Na primeira abertura ele pede o **Endereço do servidor** (ex.: `192.168.0.10/meioameio`, veja `COMO-INSTALAR-SERVIDOR.md`) e depois o seu e-mail e senha (ou "Tenho um código", se recebeu um convite). Sem servidor, toque em "Usar só neste celular".

## Quando mudar o app

Depois de alterar qualquer arquivo em `app`, rode de novo `npx cap sync android` e gere o APK outra vez.

## Como o APK funciona na v3.0.0

| Item | Situação |
|---|---|
| Dados | No servidor do XAMPP, iguais aos do navegador, quando o celular está no mesmo Wi-Fi. Sem servidor, ficam só no celular |
| Login | Usuário e senha do servidor; fica salvo por 30 dias |
| Preencher | Leitor local por palavras-chave (a IA só funciona pelo link do claude.ai) |
| Excel | Abre a tela "Compartilhar" |
| Botão voltar do Android | Fecha a janela → volta ao Início → sai do app |
| Modo simples / completo | Abre no modo simples; troque em Ajustes (chave no topo) ou pelo botão no fim das telas (fica salvo no aparelho) |
| Saque e dinheiro em mãos | Aba **Saque** no Novo lançamento; o saldo em espécie aparece no Início. Precisa do servidor na v2.2.0 |
| Excluir minha conta | Ajustes › Meu perfil › Zona de perigo (precisa do servidor na v2.3.0) |
| Valores reais (v3.0.0) | Renda = receitas lançadas. **Atualize todos os celulares e o XAMPP juntos**: um APK antigo dividiria "com Razão" pela renda digitada |
| APK de teste (debug) | Para publicar na Play Store é preciso um APK/AAB assinado |
