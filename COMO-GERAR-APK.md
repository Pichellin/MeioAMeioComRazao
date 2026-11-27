# Como gerar o APK (V12 - Android)

Este projeto empacota o app (pasta `www`) num APK Android com o Capacitor. O APK funciona sem internet: gráficos, planilha e fontes vão dentro dele.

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

O `npm install` baixa o Capacitor e os plugins (pasta `node_modules`). O `cap sync` copia a pasta `www` para dentro do projeto Android.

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

## Quando mudar o app

Depois de alterar qualquer arquivo em `www`, rode de novo `npx cap sync android` e gere o APK outra vez.

## Limites desta versão

| Item | Situação |
|---|---|
| Dados | Ficam só no celular (não sincronizam com o link nem com outra pessoa) até existir o servidor próprio |
| Preencher | Usa o leitor local por palavras-chave (a IA só funciona pelo link do claude.ai) |
| Excel | Abre a tela "Compartilhar" para enviar a planilha (WhatsApp, Drive, e-mail) |
| Botão voltar do Android | Fecha a janela aberta → volta ao Início → sai do app |
| APK de teste (debug) | Serve para instalar e testar. Para publicar na Play Store é preciso gerar um APK/AAB assinado (Build › Generate Signed Bundle / APK) |
