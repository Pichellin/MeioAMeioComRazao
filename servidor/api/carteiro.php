<?php
/* Meio a Meio com Razão — Carteiro: envia os e-mails com o código (V14).
   Gmail (SMTP smtp.gmail.com:587 com senha de app) usando o PHPMailer que vai na pasta lib/.
   Sem Gmail configurado, trabalha em modo simulado e grava os e-mails em privado/emails.log. */
declare(strict_types=1);

use PHPMailer\PHPMailer\PHPMailer;

final class Carteiro {
  private array $cfg;
  public function __construct(array $cfg){ $this->cfg = $cfg; }

  /** "gmail" ou "simulado" */
  public function modo(): string { return trim((string)($this->cfg['gmail_usuario'] ?? '')) !== '' ? 'gmail' : 'simulado'; }

  /** Monta e envia o e-mail com o código. Lança ErroApi se o Gmail recusar. */
  public function enviarCodigo(string $para, string $nome, string $codigo, string $tipo, int $minutos): void {
    $validade = $minutos >= 120 ? intdiv($minutos, 60) . ' horas' : $minutos . ' minutos';
    [$assunto, $intro, $passo] = match ($tipo) {
      'convite' => ['Seu convite para o Meio a Meio com Razão', 'Você foi cadastrado(a) no <b>Meio a Meio com Razão</b>.', 'Abra o app, toque em <b>"Tenho um código"</b>, informe seu e-mail, este código e crie sua senha.'],
      'ativar'  => ['Confirme seu e-mail — Meio a Meio com Razão', 'Falta só confirmar o seu e-mail.', 'Digite este código na tela do app para liberar o acesso.'],
      default   => ['Código para criar uma nova senha — Meio a Meio com Razão', 'Recebemos um pedido para criar uma nova senha.', 'Abra o app, toque em <b>"Esqueci minha senha"</b> e informe este código. Se não foi você, ignore este e-mail.'],
    };
    $html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto;color:#1f2937">'
      . '<h2 style="color:#2563eb;margin:0 0 12px">Meio a Meio <i>com Razão</i></h2>'
      . '<p>Olá, ' . htmlspecialchars($nome) . '!</p><p>' . $intro . '</p><p>' . $passo . '</p>'
      . '<p style="font-size:32px;letter-spacing:8px;font-weight:bold;background:#eff6ff;border-radius:10px;padding:14px;text-align:center">' . $codigo . '</p>'
      . '<p style="color:#6b7280;font-size:13px">O código vale por ' . $validade . ' e só pode ser usado uma vez.</p></div>';
    $texto = "Olá, $nome!\n" . strip_tags($intro) . "\n" . strip_tags($passo) . "\n\nCÓDIGO: $codigo\n\nVale por $validade e só pode ser usado uma vez.";

    if ($this->modo() === 'simulado'){ $this->anotar($para, $assunto, $codigo, $texto); return; }

    require_once __DIR__ . '/lib/PHPMailer/Exception.php';
    require_once __DIR__ . '/lib/PHPMailer/PHPMailer.php';
    require_once __DIR__ . '/lib/PHPMailer/SMTP.php';
    $m = new PHPMailer(true);
    try {
      $m->isSMTP(); $m->Host = 'smtp.gmail.com'; $m->Port = 587; $m->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS; $m->SMTPAuth = true;
      $m->Username = trim((string)$this->cfg['gmail_usuario']);
      $m->Password = str_replace(' ', '', (string)$this->cfg['gmail_senha_app']);
      $m->CharSet = 'UTF-8'; $m->Timeout = 15;
      $m->setFrom($m->Username, (string)($this->cfg['remetente_nome'] ?? 'Meio a Meio com Razão'));
      $m->addAddress($para, $nome);
      $m->isHTML(true); $m->Subject = $assunto; $m->Body = $html; $m->AltBody = $texto;
      $m->send();
    } catch (Throwable $e){
      error_log('[meioameio] e-mail: ' . $m->ErrorInfo);
      $info = $m->ErrorInfo;
      $dica = stripos($info, 'authenticate') !== false ? 'O Gmail recusou o login: confira o e-mail e a senha de app (16 letras) em api/config-email.php.'
        : (stripos($info, 'connect') !== false ? 'Não consegui falar com o Gmail: confira a internet do notebook e se a extensão openssl está ligada no PHP do XAMPP.'
        : 'Confira o e-mail e a senha de app em api/config-email.php.');
      throw new ErroApi(502, "Não consegui enviar o e-mail. $dica ($info)");
    }
  }

  /** Modo simulado: grava em privado/emails.log (pasta bloqueada para o navegador) */
  private function anotar(string $para, string $assunto, string $codigo, string $texto): void {
    $dir = __DIR__ . '/privado'; if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $linha = str_repeat('-', 60) . "\n" . date('Y-m-d H:i:s') . "  PARA: $para\nASSUNTO: $assunto\nCÓDIGO: $codigo\n$texto\n";
    if (@file_put_contents($dir . '/emails.log', $linha, FILE_APPEND | LOCK_EX) === false)
      throw new ErroApi(500, 'Modo simulado: não consegui gravar api/privado/emails.log.');
  }
}
