<?php
/* Meio a Meio com Razão — configuração do servidor (XAMPP).
   Padrão do XAMPP: MySQL/MariaDB em localhost, usuário root, sem senha.
   O banco "meioameio" e as tabelas são criados sozinhos no primeiro acesso. */
return [
  'db_host'    => '127.0.0.1',
  'db_porta'   => 3306,
  'db_nome'    => 'meioameio',
  'db_usuario' => 'root',
  'db_senha'   => '',
  // Quantos dias o login fica válido em cada aparelho
  'sessao_dias' => 30,
  // Origens que podem chamar a API (o APK usa https://localhost). "*" libera qualquer origem da rede.
  'cors' => '*',
];
