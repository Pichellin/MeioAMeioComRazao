<?php
/* Meio a Meio com Razão — API do servidor próprio (PHP + MySQL/MariaDB do XAMPP)
   Guarda os mesmos documentos que o app usa no link do claude.ai (carteiras, lançamentos, recorrentes),
   cada um identificado por um caminho, como "wallets/abc123/expenses/xyz".

   Todas as chamadas: POST api/index.php com JSON {"acao": "...", ...} e, depois do login, o cabeçalho X-Token.
   Ações públicas: estado, criarAdmin (só quando não há usuários), entrar.
   Ações com login: eu, sair, trocarSenha, mudancas, gravar, atualizar, apagar.
   Ações de administrador: usuarios, criarUsuario, redefinirSenha. */
declare(strict_types=1);

final class Api {
  private PDO $db; private array $cfg; private ?array $usuario = null;

  public function __construct(array $cfg){ $this->cfg = $cfg; }

  /* ---------- entrada e saída ---------- */
  public function atender(): void {
    header('Access-Control-Allow-Origin: ' . $this->cfg['cors']);
    header('Access-Control-Allow-Headers: Content-Type, X-Token');
    header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS'){ http_response_code(204); return; }
    try {
      $this->conectar();
      $corpo = json_decode(file_get_contents('php://input') ?: '{}', true) ?: [];
      $acao = (string)($corpo['acao'] ?? ($_GET['acao'] ?? 'estado'));
      $publicas = ['estado', 'criarAdmin', 'entrar'];
      if (!in_array($acao, $publicas, true)) $this->autenticar();
      $metodo = 'acao' . ucfirst($acao);
      if (!method_exists($this, $metodo)) throw new ErroApi(400, 'Ação desconhecida.');
      $this->responder($this->$metodo($corpo));
    } catch (ErroApi $e){ $this->responder(['erro' => $e->getMessage()], $e->status); }
    catch (Throwable $e){ error_log('[meioameio] ' . $e); $this->responder(['erro' => 'Erro no servidor: ' . $e->getMessage()], 500); }
  }
  private function responder(array $dados, int $status = 200): void { http_response_code($status); echo json_encode($dados, JSON_UNESCAPED_UNICODE); }
  private static function agora(): int { return (int) floor(microtime(true) * 1000); }

  /* ---------- banco: cria o banco e as tabelas na primeira vez ---------- */
  private function conectar(): void {
    $c = $this->cfg;
    $base = "mysql:host={$c['db_host']};port={$c['db_porta']};charset=utf8mb4";
    $op = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];
    try { $this->db = new PDO("$base;dbname={$c['db_nome']}", $c['db_usuario'], $c['db_senha'], $op); }
    catch (PDOException $e){
      if (strpos($e->getMessage(), '1049') === false) throw new ErroApi(503, 'Não foi possível conectar ao MySQL. Confira se ele está ligado no painel do XAMPP.');
      $tmp = new PDO($base, $c['db_usuario'], $c['db_senha'], $op);
      $tmp->exec("CREATE DATABASE IF NOT EXISTS `{$c['db_nome']}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
      $this->db = new PDO("$base;dbname={$c['db_nome']}", $c['db_usuario'], $c['db_senha'], $op);
    }
    $this->db->exec("CREATE TABLE IF NOT EXISTS usuarios (
      id VARCHAR(32) PRIMARY KEY, usuario VARCHAR(60) NOT NULL UNIQUE, nome VARCHAR(80) NOT NULL,
      senha VARCHAR(255) NOT NULL, admin TINYINT NOT NULL DEFAULT 0, criado BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS sessoes (
      token CHAR(64) PRIMARY KEY, usuario_id VARCHAR(32) NOT NULL, expira BIGINT NOT NULL, INDEX (usuario_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS documentos (
      caminho VARCHAR(400) PRIMARY KEY, colecao VARCHAR(380) NOT NULL, dados LONGTEXT NOT NULL,
      atualizado BIGINT NOT NULL, apagado TINYINT NOT NULL DEFAULT 0, autor VARCHAR(32) NULL,
      INDEX idx_colecao (colecao, atualizado)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  }

  /* ---------- usuários e sessões ---------- */
  private function autenticar(): void {
    $t = $_SERVER['HTTP_X_TOKEN'] ?? '';
    if (!preg_match('/^[a-f0-9]{64}$/', $t)) throw new ErroApi(401, 'Faça login para continuar.');
    $q = $this->db->prepare('SELECT u.id, u.usuario, u.nome, u.admin, s.expira FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token = ?');
    $q->execute([$t]); $u = $q->fetch();
    if (!$u || (int)$u['expira'] < self::agora()) throw new ErroApi(401, 'Sua sessão expirou. Entre de novo.');
    $this->usuario = $u;
  }
  private function exigirAdmin(): void { if (!(int)$this->usuario['admin']) throw new ErroApi(403, 'Só o administrador pode fazer isso.'); }
  private static function publico(array $u): array { return ['id' => $u['id'], 'usuario' => $u['usuario'], 'nome' => $u['nome'], 'admin' => (bool)(int)$u['admin']]; }
  private static function validarUsuario(string $usuario, string $senha, string $nome): void {
    if (!preg_match('/^[a-z0-9._-]{3,60}$/', $usuario)) throw new ErroApi(400, 'Usuário: de 3 a 60 caracteres, só letras minúsculas, números, ponto, hífen ou sublinhado.');
    if (mb_strlen($senha) < 6) throw new ErroApi(400, 'A senha precisa ter pelo menos 6 caracteres.');
    if (trim($nome) === '') throw new ErroApi(400, 'Informe o nome.');
  }
  private function novoUsuario(string $usuario, string $senha, string $nome, bool $admin): array {
    self::validarUsuario($usuario, $senha, $nome);
    $existe = $this->db->prepare('SELECT 1 FROM usuarios WHERE usuario = ?'); $existe->execute([$usuario]);
    if ($existe->fetch()) throw new ErroApi(409, 'Esse usuário já existe.');
    $u = ['id' => 'u' . bin2hex(random_bytes(6)), 'usuario' => $usuario, 'nome' => trim($nome), 'admin' => $admin ? 1 : 0];
    $this->db->prepare('INSERT INTO usuarios (id, usuario, nome, senha, admin, criado) VALUES (?,?,?,?,?,?)')
      ->execute([$u['id'], $usuario, $u['nome'], password_hash($senha, PASSWORD_DEFAULT), $u['admin'], self::agora()]);
    return $u;
  }
  private function novaSessao(array $u): array {
    $token = bin2hex(random_bytes(32));
    $this->db->prepare('INSERT INTO sessoes (token, usuario_id, expira) VALUES (?,?,?)')->execute([$token, $u['id'], self::agora() + $this->cfg['sessao_dias'] * 86400000]);
    $this->db->prepare('DELETE FROM sessoes WHERE expira < ?')->execute([self::agora()]);
    return ['token' => $token, 'usuario' => self::publico($u)];
  }
  private function totalUsuarios(): int { return (int)$this->db->query('SELECT COUNT(*) FROM usuarios')->fetchColumn(); }

  protected function acaoEstado(array $c): array { return ['ok' => true, 'temUsuarios' => $this->totalUsuarios() > 0, 'versao' => 'V13', 'agora' => self::agora()]; }
  protected function acaoCriarAdmin(array $c): array {
    if ($this->totalUsuarios() > 0) throw new ErroApi(403, 'O administrador já foi criado. Entre com usuário e senha.');
    $u = $this->novoUsuario(strtolower(trim((string)($c['usuario'] ?? ''))), (string)($c['senha'] ?? ''), (string)($c['nome'] ?? ''), true);
    return $this->novaSessao($u);
  }
  protected function acaoEntrar(array $c): array {
    $q = $this->db->prepare('SELECT * FROM usuarios WHERE usuario = ?'); $q->execute([strtolower(trim((string)($c['usuario'] ?? '')))]); $u = $q->fetch();
    if (!$u || !password_verify((string)($c['senha'] ?? ''), $u['senha'])) throw new ErroApi(401, 'Usuário ou senha incorretos.');
    return $this->novaSessao($u);
  }
  protected function acaoEu(array $c): array { return ['usuario' => self::publico($this->usuario)]; }
  protected function acaoSair(array $c): array { $this->db->prepare('DELETE FROM sessoes WHERE token = ?')->execute([$_SERVER['HTTP_X_TOKEN'] ?? '']); return ['ok' => true]; }
  protected function acaoTrocarSenha(array $c): array {
    $q = $this->db->prepare('SELECT senha FROM usuarios WHERE id = ?'); $q->execute([$this->usuario['id']]);
    if (!password_verify((string)($c['atual'] ?? ''), (string)$q->fetchColumn())) throw new ErroApi(400, 'A senha atual não confere.');
    $nova = (string)($c['nova'] ?? ''); if (mb_strlen($nova) < 6) throw new ErroApi(400, 'A nova senha precisa ter pelo menos 6 caracteres.');
    $this->db->prepare('UPDATE usuarios SET senha = ? WHERE id = ?')->execute([password_hash($nova, PASSWORD_DEFAULT), $this->usuario['id']]);
    return ['ok' => true];
  }
  protected function acaoUsuarios(array $c): array {
    $this->exigirAdmin();
    return ['usuarios' => array_map([self::class, 'publico'], $this->db->query('SELECT id, usuario, nome, admin FROM usuarios ORDER BY criado')->fetchAll())];
  }
  protected function acaoCriarUsuario(array $c): array {
    $this->exigirAdmin();
    return ['usuario' => self::publico($this->novoUsuario(strtolower(trim((string)($c['usuario'] ?? ''))), (string)($c['senha'] ?? ''), (string)($c['nome'] ?? ''), !empty($c['admin'])))];
  }
  protected function acaoRedefinirSenha(array $c): array {
    $this->exigirAdmin();
    $nova = (string)($c['senha'] ?? ''); if (mb_strlen($nova) < 6) throw new ErroApi(400, 'A senha precisa ter pelo menos 6 caracteres.');
    $q = $this->db->prepare('UPDATE usuarios SET senha = ? WHERE id = ?'); $q->execute([password_hash($nova, PASSWORD_DEFAULT), (string)($c['id'] ?? '')]);
    if (!$q->rowCount()) throw new ErroApi(404, 'Usuário não encontrado.');
    $this->db->prepare('DELETE FROM sessoes WHERE usuario_id = ?')->execute([(string)$c['id']]);
    return ['ok' => true];
  }

  /* ---------- documentos ---------- */
  /** Caminho válido e permitido: "wallets/…" para todos; "data/users/<id>/…" só para o próprio usuário */
  private function checarCaminho(string $p, bool $documento): void {
    $seg = explode('/', $p);
    if (strlen($p) > 380 || !$seg || count($seg) > 16) throw new ErroApi(400, 'Caminho inválido.');
    foreach ($seg as $s) if (!preg_match('/^[A-Za-z0-9_\-.~:@+]{1,120}$/', $s) || $s === '.' || $s === '..') throw new ErroApi(400, 'Caminho inválido.');
    if ($documento !== (count($seg) % 2 === 0)) throw new ErroApi(400, 'Caminho inválido.');
    if ($seg[0] === 'wallets') return;
    if ($seg[0] === 'data' && ($seg[1] ?? '') === 'users' && ($seg[2] ?? '') === $this->usuario['id']) return;
    throw new ErroApi(403, 'Sem permissão para este dado.');
  }
  private static function colecaoDe(string $p): string { return substr($p, 0, (int)strrpos($p, '/')); }
  private static function idDe(string $p): string { return substr($p, (int)strrpos($p, '/') + 1); }
  private function ler(string $p): ?array {
    $q = $this->db->prepare('SELECT dados FROM documentos WHERE caminho = ? AND apagado = 0'); $q->execute([$p]); $d = $q->fetchColumn();
    return $d === false ? null : json_decode($d, true);
  }
  private function escrever(string $p, array $dados, int $apagado = 0): void {
    $json = json_encode($dados, JSON_UNESCAPED_UNICODE);
    if (strlen($json) > 262144) throw new ErroApi(400, 'Documento grande demais.');
    $this->db->prepare('REPLACE INTO documentos (caminho, colecao, dados, atualizado, apagado, autor) VALUES (?,?,?,?,?,?)')
      ->execute([$p, self::colecaoDe($p), $json, self::agora(), $apagado, $this->usuario['id']]);
  }
  protected function acaoGravar(array $c): array {
    $p = (string)($c['caminho'] ?? ''); $this->checarCaminho($p, true);
    if (!is_array($c['dados'] ?? null)) throw new ErroApi(400, 'Dados inválidos.');
    $this->escrever($p, $c['dados']); return ['ok' => true];
  }
  /** Atualiza só os campos enviados (o documento precisa existir) */
  protected function acaoAtualizar(array $c): array {
    $p = (string)($c['caminho'] ?? ''); $this->checarCaminho($p, true);
    $atual = $this->ler($p); if ($atual === null) throw new ErroApi(404, 'Documento não encontrado.');
    if (!is_array($c['dados'] ?? null)) throw new ErroApi(400, 'Dados inválidos.');
    $this->escrever($p, array_merge($atual, $c['dados'])); return ['ok' => true];
  }
  /** Apagar marca o documento como apagado, para os outros aparelhos ficarem sabendo */
  protected function acaoApagar(array $c): array {
    $p = (string)($c['caminho'] ?? ''); $this->checarCaminho($p, true);
    $this->escrever($p, [], 1); return ['ok' => true];
  }
  /** Mudanças desde o último pedido, por coleção: {"colecoes": {"wallets": 0, "wallets/x/expenses": 1732…}} */
  protected function acaoMudancas(array $c): array {
    $agora = self::agora(); $saida = [];
    foreach ((array)($c['colecoes'] ?? []) as $col => $desde){
      $col = (string)$col; $this->checarCaminho($col, false); $desde = (int)$desde;
      $q = $desde > 0
        ? $this->db->prepare('SELECT caminho, dados, apagado, atualizado FROM documentos WHERE colecao = ? AND atualizado > ?')
        : $this->db->prepare('SELECT caminho, dados, apagado, atualizado FROM documentos WHERE colecao = ? AND apagado = 0');
      $q->execute($desde > 0 ? [$col, $desde - 3000] : [$col]);   // 3 s de folga para não perder gravações simultâneas
      $saida[$col] = array_map(fn($r) => ['id' => self::idDe($r['caminho']), 'apagado' => (bool)(int)$r['apagado'], 'dados' => (int)$r['apagado'] ? null : json_decode($r['dados'], true)], $q->fetchAll());
    }
    return ['agora' => $agora, 'colecoes' => $saida];
  }
}

final class ErroApi extends Exception { public int $status; public function __construct(int $status, string $msg){ parent::__construct($msg); $this->status = $status; } }

(new Api(require __DIR__ . '/config.php'))->atender();
