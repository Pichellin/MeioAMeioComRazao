<?php
/* Meio a Meio com Razão — envio dos e-mails com o código (token) de 6 dígitos (V14).

   COMO CONFIGURAR O GMAIL (uma vez só):
     1. Na conta Google que vai enviar os e-mails, ligue a "Verificação em duas etapas".
     2. Abra https://myaccount.google.com/apppasswords, crie uma senha de app (nome: Meio a Meio)
        e copie os 16 caracteres que aparecem.
     3. Preencha abaixo o e-mail e essa senha de app (pode colar com ou sem espaços) e salve.

   Enquanto 'gmail_usuario' estiver vazio, o servidor funciona em modo SIMULADO: nenhum e-mail sai,
   e cada código é anotado no arquivo api/privado/emails.log (abra no Bloco de Notas). Útil para testes. */
return [
  'gmail_usuario'   => '',                        // ex.: meioameio.casa@gmail.com
  'gmail_senha_app' => '',                        // ex.: abcd efgh ijkl mnop
  'remetente_nome'  => 'Meio a Meio com Razão',
  // Minutos de validade de cada código
  'validade_ativacao_min' => 1440,                // convite / validar e-mail: 24 horas
  'validade_senha_min'    => 30,                  // esqueci minha senha: 30 minutos
];
