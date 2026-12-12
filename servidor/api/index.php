<?php
/* Meio a Meio com Razão — API do servidor próprio (PHP + MySQL/MariaDB do XAMPP)
   v2.0.0: os dados financeiros ficam em tabelas relacionais com prefixo mmr_ (veja financeiro.php e BANCO-DE-DADOS.md).
   O app continua pedindo e gravando por caminhos, como "wallets/abc123/expenses/xyz"; o Financeiro traduz para as tabelas.

   V14: o login passa a ser o E-MAIL. Todo e-mail é validado com um código (token) de 6 dígitos enviado
   pelo Carteiro (Gmail ou modo simulado — veja config-email.php).
     - Primeiro acesso: criarAdmin (nome, e-mail, senha) -> chega um código -> confirmarEmail -> entra.
     - Admin cadastra (nome, e-mail) -> a pessoa recebe um convite com código -> definirSenha -> entra.
     - Esqueci minha senha: enviarCodigo -> chega um código -> definirSenha -> entra.

   Todas as chamadas: POST api/index.php com JSON {"acao": "...", ...} e, depois do login, o cabeçalho X-Token.
   Ações públicas: estado, criarAdmin, entrar, confirmarEmail, enviarCodigo, definirSenha.
   Ações com login: eu, sair, trocarSenha, pessoas, mudancas, gravar, atualizar, apagar.
   (V15) Coleção "perfis/<id do usuário>": renda e dia do pagamento de cada pessoa, lida por todos e gravada só pelo dono.
   Ações de administrador: usuarios, criarUsuario, reenviarUsuario, removerUsuario, backups, backupAgora, baixarBackup (v1.17.0). */
declare(strict_types=1);

require_once __DIR__ . '/carteiro.php';
require_once __DIR__ . '/backup.php';   // (v1.17.0) backup diário automático
require_once __DIR__ . '/financeiro.php';   // (v2.0.0) tabelas financeiras mmr_

final class Api {
  private PDO $db; private array $cfg; private ?array $usuario = null; private Carteiro $carteiro; private Financeiro $fin;
  private const MAX_TENTATIVAS = 5;          // erros de código antes de ele ser anulado
  private const INTERVALO_REENVIO = 60000;   // ms entre dois envios para o mesmo e-mail

  public const VERSAO = '3.5.1';
  public function __construct(array $cfg, array $cfgEmail){
    $this->cfg = $cfg + ['email' => $cfgEmail, 'backup_dias' => 30, 'fuso' => 'America/Sao_Paulo'];
    @date_default_timezone_set((string)$this->cfg['fuso']);   // o XAMPP vem com o fuso da Alemanha: datas dos backups no horário de Brasília
    $this->carteiro = new Carteiro($cfgEmail);
  }
  private function backup(): Backup { return new Backup($this->db, __DIR__ . '/privado/backups', max(1, (int)$this->cfg['backup_dias'])); }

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
      $publicas = ['estado', 'criarAdmin', 'entrar', 'confirmarEmail', 'enviarCodigo', 'definirSenha'];
      if (!in_array($acao, $publicas, true)) $this->autenticar();
      $metodo = 'acao' . ucfirst($acao);
      if (!method_exists($this, $metodo)) throw new ErroApi(400, 'Ação desconhecida.');
      $this->responder($this->$metodo($corpo));
    } catch (ErroApi $e){
      if ($this->db ?? null) { try { if ($this->db->inTransaction()) $this->db->rollBack(); } catch (Throwable $x) {} }
      $this->responder(['erro' => $e->getMessage()] + ($e->motivo ? ['motivo' => $e->motivo] : []) + $e->extra, $e->status);
    }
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
    $this->organizarTabelas();
    $this->renomearLegado();
    $this->db->exec("CREATE TABLE IF NOT EXISTS mmr_usuario (
      id VARCHAR(32) PRIMARY KEY, email VARCHAR(190) NOT NULL UNIQUE, nome VARCHAR(80) NOT NULL,
      senha VARCHAR(255) NULL, admin TINYINT NOT NULL DEFAULT 0, verificado TINYINT NOT NULL DEFAULT 0, criado BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS mmr_sessao (
      token CHAR(64) PRIMARY KEY, usuario_id VARCHAR(32) NOT NULL, expira BIGINT NOT NULL, INDEX (usuario_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS mmr_codigo (
      id INT AUTO_INCREMENT PRIMARY KEY, usuario_id VARCHAR(32) NOT NULL, tipo VARCHAR(10) NOT NULL,
      hash CHAR(64) NOT NULL, expira BIGINT NOT NULL, tentativas INT NOT NULL DEFAULT 0, criado BIGINT NOT NULL, INDEX (usuario_id, tipo)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    // (v2.0.0) banco financeiro relacional: cria as tabelas mmr_ e, se ainda existir, migra a antiga "documentos"
    $this->fin = new Financeiro($this->db);
    if (!$this->esquemaEm(self::VERSAO)){
      $this->fin->criarEsquema();
      $mig = $this->fin->migrarDocumentos($this->backup());
      if ($mig !== null) $this->db->prepare("REPLACE INTO mmr_meta (chave, valor) VALUES ('migracao_v2', ?)")->execute([json_encode($mig + ['quando' => date('Y-m-d H:i:s')])]);
      // (v2.2.0) "Dinheiro em mãos" de cada usuário e lançamentos antigos ligados a uma conta (uma vez só, com backup antes)
      $m220 = $this->fin->migrarContas220($this->backup());
      if ($m220 !== null){
        $this->db->exec("ALTER TABLE mmr_meta MODIFY valor MEDIUMTEXT NOT NULL");
        $this->db->prepare("REPLACE INTO mmr_meta (chave, valor) VALUES ('migracao_220', ?)")->execute([json_encode($m220, JSON_UNESCAPED_UNICODE)]);
      }
      $this->marcarEsquema();
    }
  }
  /** (v1.17.1) Banco sem tabelas repetidas: nada de cópias "_v13". O esquema tem versão na tabela meta e,
      quando mudar, muda no lugar (ALTER), sem duplicar tabela. Tabelas antigas encontradas são salvas num
      arquivo .sql em privado/backups (se tiverem dados) e apagadas. */
  private function organizarTabelas(): void {
    $backup = $this->backup();
    // 1) banco ainda no formato da V13 (login por nome de usuário): salva e apaga as tabelas antigas
    if ($this->db->query("SHOW TABLES LIKE 'usuarios'")->fetchColumn() && !$this->db->query("SHOW COLUMNS FROM usuarios LIKE 'email'")->fetchColumn())
      $this->aposentar(array_values(array_filter(['usuarios', 'sessoes', 'documentos'], fn($t) => (bool)$this->db->query("SHOW TABLES LIKE '$t'")->fetchColumn())), 'v13', $backup);
    // 2) cópias "_v13" deixadas pela V14–V16
    $velhas = array_values(array_filter($this->db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN), fn($t) => (bool)preg_match('/^(usuarios|sessoes|documentos|codigos)_v\d+(_\d+)?$/', (string)$t)));
    if ($velhas) $this->aposentar($velhas, 'v13', $backup);
  }
  /** Salva (se houver algum dado) e apaga tabelas que não são mais usadas */
  private function aposentar(array $tabelas, string $rotulo, Backup $backup): void {
    if (!$tabelas) return;
    $linhas = 0; foreach ($tabelas as $t) $linhas += (int)$this->db->query("SELECT COUNT(*) FROM `$t`")->fetchColumn();
    if ($linhas > 0) $backup->salvarTabelas($tabelas, $rotulo);   // se não conseguir salvar, lança erro e não apaga nada
    $this->db->exec('DROP TABLE IF EXISTS ' . implode(', ', array_map(fn($t) => "`$t`", $tabelas)));
  }
  /** (v2.0.0) Prefixo mmr_ também nas tabelas de login: só muda o nome, os dados ficam */
  private function renomearLegado(): void {
    $ren = [];
    foreach (['usuarios' => 'mmr_usuario', 'sessoes' => 'mmr_sessao', 'codigos' => 'mmr_codigo', 'meta' => 'mmr_meta'] as $de => $para)
      if ($this->db->query("SHOW TABLES LIKE '$de'")->fetchColumn() && !$this->db->query("SHOW TABLES LIKE '$para'")->fetchColumn()) $ren[] = "`$de` TO `$para`";
    if ($ren) $this->db->exec('RENAME TABLE ' . implode(', ', $ren));
  }
  /** O banco já está nesta versão? (evita recriar visões e conferir a migração a cada pedido) */
  private function esquemaEm(string $v): bool {
    if (!$this->db->query("SHOW TABLES LIKE 'mmr_meta'")->fetchColumn() || !$this->db->query("SHOW TABLES LIKE 'mmr_movimentacao'")->fetchColumn()) return false;
    if ($this->db->query("SHOW TABLES LIKE 'documentos'")->fetchColumn()) return false;
    return $this->db->query("SELECT valor FROM mmr_meta WHERE chave = 'esquema'")->fetchColumn() === $v;
  }
  /** Versão do esquema do banco (tabela mmr_meta) */
  private function marcarEsquema(): void {
    $this->db->exec("CREATE TABLE IF NOT EXISTS mmr_meta (chave VARCHAR(40) PRIMARY KEY, valor VARCHAR(255) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->prepare("REPLACE INTO mmr_meta (chave, valor) VALUES ('esquema', ?)")->execute([self::VERSAO]);
  }

  /* ---------- usuários e sessões ---------- */
  private function autenticar(): void {
    $t = $_SERVER['HTTP_X_TOKEN'] ?? '';
    if (!preg_match('/^[a-f0-9]{64}$/', $t)) throw new ErroApi(401, 'Faça login para continuar.');
    $q = $this->db->prepare('SELECT u.id, u.email, u.nome, u.admin, u.verificado, s.expira FROM mmr_sessao s JOIN mmr_usuario u ON u.id = s.usuario_id WHERE s.token = ?');
    $q->execute([$t]); $u = $q->fetch();
    if (!$u || (int)$u['expira'] < self::agora()) throw new ErroApi(401, 'Sua sessão expirou. Entre de novo.');
    $this->usuario = $u;
  }
  private function exigirAdmin(): void { if (!(int)$this->usuario['admin']) throw new ErroApi(403, 'Só o administrador pode fazer isso.'); }
  /** "usuario" continua existindo (= e-mail) para as telas antigas que mostravam o nome de usuário */
  private static function publico(array $u): array {
    return ['id' => $u['id'], 'email' => $u['email'], 'usuario' => $u['email'], 'nome' => $u['nome'], 'admin' => (bool)(int)$u['admin'],
      'verificado' => (bool)(int)($u['verificado'] ?? 1), 'pendente' => !(int)($u['verificado'] ?? 1)];
  }
  /** E-mail obrigatório e válido; sempre em minúsculas */
  private static function email($valor): string {
    $e = mb_strtolower(trim((string)$valor));
    if ($e === '') throw new ErroApi(400, 'Informe o e-mail.');
    if (strlen($e) > 190 || !filter_var($e, FILTER_VALIDATE_EMAIL) || !preg_match('/@[^@]+\.[a-z]{2,}$/', $e)) throw new ErroApi(400, 'E-mail inválido. Confira se está no formato nome@provedor.com.');
    return $e;
  }
  private static function validarSenha(string $senha): void { if (mb_strlen($senha) < 6) throw new ErroApi(400, 'A senha precisa ter pelo menos 6 caracteres.'); }
  private static function validarNome(string $nome): string { $n = trim($nome); if ($n === '') throw new ErroApi(400, 'Informe o nome.'); return mb_substr($n, 0, 80); }
  private function buscarPorEmail(string $email): ?array { $q = $this->db->prepare('SELECT * FROM mmr_usuario WHERE email = ?'); $q->execute([$email]); return $q->fetch() ?: null; }
  private function buscarPorId(string $id): ?array { $q = $this->db->prepare('SELECT * FROM mmr_usuario WHERE id = ?'); $q->execute([$id]); return $q->fetch() ?: null; }
  private function novoUsuario(string $email, ?string $senha, string $nome, bool $admin): array {
    if ($this->buscarPorEmail($email)) throw new ErroApi(409, 'Esse e-mail já está cadastrado.');
    $u = ['id' => 'u' . bin2hex(random_bytes(6)), 'email' => $email, 'nome' => $nome, 'admin' => $admin ? 1 : 0, 'verificado' => 0];
    $this->db->prepare('INSERT INTO mmr_usuario (id, email, nome, senha, admin, verificado, criado) VALUES (?,?,?,?,?,0,?)')
      ->execute([$u['id'], $email, $nome, $senha === null ? null : password_hash($senha, PASSWORD_DEFAULT), $u['admin'], self::agora()]);
    return $u;
  }
  private function novaSessao(array $u): array {
    try { $this->fin?->garantirDinheiro($u['id']); } catch (Throwable $e) {}   // (v2.2.0) todo usuário tem o "Dinheiro em mãos"
    $token = bin2hex(random_bytes(32));
    $this->db->prepare('INSERT INTO mmr_sessao (token, usuario_id, expira) VALUES (?,?,?)')->execute([$token, $u['id'], self::agora() + $this->cfg['sessao_dias'] * 86400000]);
    $this->db->prepare('DELETE FROM mmr_sessao WHERE expira < ?')->execute([self::agora()]);
    return ['token' => $token, 'usuario' => self::publico($u)];
  }
  private function totalUsuarios(): int { return (int)$this->db->query('SELECT COUNT(*) FROM mmr_usuario')->fetchColumn(); }

  /* ---------- códigos (token de 6 dígitos) ---------- */
  private static function hashCodigo(string $uid, string $codigo): string { return hash('sha256', $uid . '|' . $codigo); }
  /** Gera um código novo (anula os anteriores do mesmo tipo) e manda por e-mail.
      $tipo: "ativar" (validar e-mail / convite) ou "senha" (esqueci minha senha). $modelo: texto do e-mail. */
  private function emitirCodigo(array $u, string $tipo, string $modelo, bool $respeitarIntervalo = true): void {
    if ($respeitarIntervalo){
      $q = $this->db->prepare('SELECT MAX(criado) FROM mmr_codigo WHERE usuario_id = ?'); $q->execute([$u['id']]);
      $falta = (int)$q->fetchColumn() + self::INTERVALO_REENVIO - self::agora();
      if ($falta > 0) throw new ErroApi(429, 'Um código acabou de ser enviado. Aguarde ' . (int)ceil($falta / 1000) . ' segundos para pedir outro.');
    }
    $min = (int)($this->cfg['email'][$tipo === 'senha' ? 'validade_senha_min' : 'validade_ativacao_min'] ?? ($tipo === 'senha' ? 30 : 1440));
    $codigo = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $proprio = !$this->db->inTransaction(); if ($proprio) $this->db->beginTransaction();   // e-mail falhou = código não fica gravado
    $this->db->prepare('DELETE FROM mmr_codigo WHERE usuario_id = ? AND tipo = ?')->execute([$u['id'], $tipo]);
    $this->db->prepare('INSERT INTO mmr_codigo (usuario_id, tipo, hash, expira, criado) VALUES (?,?,?,?,?)')
      ->execute([$u['id'], $tipo, self::hashCodigo($u['id'], $codigo), self::agora() + $min * 60000, self::agora()]);
    $this->carteiro->enviarCodigo($u['email'], $u['nome'], $codigo, $modelo, $min);
    if ($proprio) $this->db->commit();
  }
  /** Confere o código; se certo, ele é consumido. Aceita qualquer um dos tipos informados. */
  private function conferirCodigo(array $u, array $tipos, $codigo): string {
    $codigo = preg_replace('/\D/', '', (string)$codigo);
    if (strlen($codigo) !== 6) throw new ErroApi(400, 'O código tem 6 números.');
    $marcas = implode(',', array_fill(0, count($tipos), '?'));
    $q = $this->db->prepare("SELECT * FROM mmr_codigo WHERE usuario_id = ? AND tipo IN ($marcas) ORDER BY criado DESC");
    $q->execute(array_merge([$u['id']], $tipos)); $lista = $q->fetchAll();
    if (!$lista) throw new ErroApi(400, 'Não há código válido para este e-mail. Peça um novo.', 'sem_codigo');
    foreach ($lista as $c){
      if ((int)$c['expira'] >= self::agora() && (int)$c['tentativas'] < self::MAX_TENTATIVAS && hash_equals($c['hash'], self::hashCodigo($u['id'], $codigo))){
        $this->db->prepare('DELETE FROM mmr_codigo WHERE usuario_id = ? AND tipo = ?')->execute([$u['id'], $c['tipo']]);
        return $c['tipo'];
      }
    }
    $c = $lista[0];
    if ((int)$c['expira'] < self::agora()) throw new ErroApi(400, 'Esse código venceu. Peça um novo.', 'sem_codigo');
    $this->db->prepare('UPDATE mmr_codigo SET tentativas = tentativas + 1 WHERE id = ?')->execute([$c['id']]);
    $resta = self::MAX_TENTATIVAS - (int)$c['tentativas'] - 1;
    if ($resta <= 0){ $this->db->prepare('DELETE FROM mmr_codigo WHERE id = ?')->execute([$c['id']]); throw new ErroApi(400, 'Código errado muitas vezes. Peça um novo.', 'sem_codigo'); }
    throw new ErroApi(400, "Código incorreto. Você ainda tem $resta tentativa" . ($resta > 1 ? 's' : '') . '.');
  }
  private function mensagemEnvio(string $email): string {
    return $this->carteiro->modo() === 'simulado'
      ? "Modo simulado (Gmail não configurado): o código para $email está no arquivo api/privado/emails.log do servidor."
      : "Enviamos um código de 6 números para $email. Confira também a caixa de spam.";
  }

  /* ---------- ações públicas ---------- */
  protected function acaoEstado(array $c): array {
    $tem = $this->totalUsuarios() > 0;
    if ($tem) $this->backup()->diario();   // (v1.17.0) primeiro acesso do dia faz o backup
    return ['ok' => true, 'temUsuarios' => $tem, 'email' => $this->carteiro->modo(), 'versao' => self::VERSAO, 'agora' => self::agora()];
  }
  /** Primeiro acesso: cria o administrador e manda o código para validar o e-mail */
  protected function acaoCriarAdmin(array $c): array {
    if ($this->totalUsuarios() > 0) throw new ErroApi(403, 'O administrador já foi criado. Entre com e-mail e senha.');
    $email = self::email($c['email'] ?? ''); $nome = self::validarNome((string)($c['nome'] ?? '')); $senha = (string)($c['senha'] ?? ''); self::validarSenha($senha);
    $this->db->beginTransaction();
    $u = $this->novoUsuario($email, $senha, $nome, true);
    $this->emitirCodigo($u, 'ativar', 'ativar', false);   // se o e-mail não sair, nada fica gravado
    $this->db->commit();
    return ['pendente' => true, 'email' => $email, 'mensagem' => $this->mensagemEnvio($email)];
  }
  protected function acaoEntrar(array $c): array {
    $email = self::email($c['email'] ?? ($c['usuario'] ?? ''));
    $u = $this->buscarPorEmail($email);
    if ($u && $u['senha'] === null) throw new ErroApi(403, 'Este e-mail recebeu um convite. Toque em "Tenho um código" para criar sua senha.', 'convite');
    if (!$u || !password_verify((string)($c['senha'] ?? ''), (string)$u['senha'])) throw new ErroApi(401, 'E-mail ou senha incorretos.');
    if (!(int)$u['verificado']) throw new ErroApi(403, 'Seu e-mail ainda não foi validado. Digite o código que enviamos.', 'validar');
    return $this->novaSessao($u);
  }
  /** Valida o e-mail de quem já tem senha (o administrador do primeiro acesso) e já entra */
  protected function acaoConfirmarEmail(array $c): array {
    $u = $this->buscarPorEmail(self::email($c['email'] ?? ''));
    if (!$u || (int)$u['verificado']) throw new ErroApi(400, 'Este e-mail não está aguardando validação. Entre com e-mail e senha.');
    if ($u['senha'] === null) throw new ErroApi(400, 'Use "Tenho um código" para criar sua senha.', 'convite');
    $this->conferirCodigo($u, ['ativar'], $c['codigo'] ?? '');
    $this->db->prepare('UPDATE mmr_usuario SET verificado = 1 WHERE id = ?')->execute([$u['id']]); $u['verificado'] = 1;
    return $this->novaSessao($u);
  }
  /** Pede um código por e-mail: convite/validação (quem ainda não validou) ou nova senha (quem já validou).
      Não revela se o e-mail existe. */
  protected function acaoEnviarCodigo(array $c): array {
    $email = self::email($c['email'] ?? ''); $u = $this->buscarPorEmail($email);
    if ($u){
      if (!(int)$u['verificado']) $this->emitirCodigo($u, 'ativar', $u['senha'] === null ? 'convite' : 'ativar');
      else $this->emitirCodigo($u, 'senha', 'senha');
    }
    return ['ok' => true, 'mensagem' => $u ? $this->mensagemEnvio($email) : "Se $email estiver cadastrado, um código de 6 números foi enviado para ele."];
  }
  /** Código + senha nova: ativa o convite ou troca a senha esquecida. Valida o e-mail e já entra. */
  protected function acaoDefinirSenha(array $c): array {
    $u = $this->buscarPorEmail(self::email($c['email'] ?? ''));
    if (!$u) throw new ErroApi(400, 'Não há código válido para este e-mail. Peça um novo.', 'sem_codigo');
    $senha = (string)($c['senha'] ?? ''); self::validarSenha($senha);
    $this->conferirCodigo($u, ['ativar', 'senha'], $c['codigo'] ?? '');
    $this->db->prepare('UPDATE mmr_usuario SET senha = ?, verificado = 1 WHERE id = ?')->execute([password_hash($senha, PASSWORD_DEFAULT), $u['id']]);
    $this->db->prepare('DELETE FROM mmr_sessao WHERE usuario_id = ?')->execute([$u['id']]);
    $u['verificado'] = 1;
    return $this->novaSessao($u);
  }

  /* ---------- ações com login ---------- */
  protected function acaoEu(array $c): array { return ['usuario' => self::publico($this->usuario)]; }
  protected function acaoSair(array $c): array { $this->db->prepare('DELETE FROM mmr_sessao WHERE token = ?')->execute([$_SERVER['HTTP_X_TOKEN'] ?? '']); return ['ok' => true]; }
  protected function acaoTrocarSenha(array $c): array {
    $q = $this->db->prepare('SELECT senha FROM mmr_usuario WHERE id = ?'); $q->execute([$this->usuario['id']]);
    if (!password_verify((string)($c['atual'] ?? ''), (string)$q->fetchColumn())) throw new ErroApi(400, 'A senha atual não confere.');
    $nova = (string)($c['nova'] ?? ''); if (mb_strlen($nova) < 6) throw new ErroApi(400, 'A nova senha precisa ter pelo menos 6 caracteres.');
    $this->db->prepare('UPDATE mmr_usuario SET senha = ? WHERE id = ?')->execute([password_hash($nova, PASSWORD_DEFAULT), $this->usuario['id']]);
    return ['ok' => true];
  }

  /** (V15) Pessoas com login ativo, para ligar cada pessoa da carteira ao seu usuário */
  /** (v2.2.0) O que a migração da v2.2.0 fez com os lançamentos deste usuário (para o aviso no app) */
  protected function acaoMigracao(array $c): array {
    $v = $this->db->query("SELECT valor FROM mmr_meta WHERE chave = 'migracao_220'")->fetchColumn();
    $m = $v ? (json_decode((string)$v, true) ?: []) : [];
    $meu = $m['porUsuario'][$this->usuario['id']] ?? null;
    return ['feita' => (bool)$m, 'quando' => $m['quando'] ?? null, 'meu' => $meu, 'backup' => $m['backup'] ?? null];
  }
  protected function acaoPessoas(array $c): array {
    return ['pessoas' => array_map(fn($u) => ['id' => $u['id'], 'nome' => $u['nome'], 'email' => $u['email']],
      $this->db->query('SELECT id, nome, email FROM mmr_usuario WHERE verificado = 1 ORDER BY nome')->fetchAll())];
  }

  /* ---------- ações de administrador ---------- */
  protected function acaoUsuarios(array $c): array {
    $this->exigirAdmin();
    return ['usuarios' => array_map([self::class, 'publico'], $this->db->query('SELECT id, email, nome, admin, verificado FROM mmr_usuario ORDER BY criado')->fetchAll())];
  }
  /** Cadastra nome + e-mail e envia o convite com o código; a própria pessoa cria a senha */
  protected function acaoCriarUsuario(array $c): array {
    $this->exigirAdmin();
    $email = self::email($c['email'] ?? ''); $nome = self::validarNome((string)($c['nome'] ?? ''));
    $this->db->beginTransaction();
    $u = $this->novoUsuario($email, null, $nome, !empty($c['admin']));
    $this->emitirCodigo($u, 'ativar', 'convite', false);
    $this->db->commit();
    return ['usuario' => self::publico($u), 'mensagem' => $this->mensagemEnvio($email)];
  }
  /** Reenvia o convite (pendente) ou manda um código de nova senha (já ativo) */
  protected function acaoReenviarUsuario(array $c): array {
    $this->exigirAdmin();
    $u = $this->buscarPorId((string)($c['id'] ?? '')); if (!$u) throw new ErroApi(404, 'Usuário não encontrado.');
    if (!(int)$u['verificado']) $this->emitirCodigo($u, 'ativar', $u['senha'] === null ? 'convite' : 'ativar');
    else $this->emitirCodigo($u, 'senha', 'senha');
    return ['ok' => true, 'mensagem' => $this->mensagemEnvio($u['email'])];
  }
  /** (v1.17.0) Backups guardados no servidor e quantos dias são mantidos */
  protected function acaoBackups(array $c): array {
    $this->exigirAdmin();
    return ['backups' => $this->backup()->listar(), 'dias' => (int)$this->cfg['backup_dias'], 'usuarioBanco' => (string)$this->cfg['db_usuario']];
  }
  /** Faz um backup agora e devolve o conteúdo para baixar */
  protected function acaoBackupAgora(array $c): array {
    $this->exigirAdmin();
    try { $b = $this->backup(); $nome = $b->agora(); return ['nome' => $nome, 'sql' => $b->ler($nome)]; }
    catch (RuntimeException $e){ throw new ErroApi(500, $e->getMessage()); }
  }
  /** Baixa um backup já guardado */
  protected function acaoBaixarBackup(array $c): array {
    $this->exigirAdmin();
    try { $nome = (string)($c['nome'] ?? ''); return ['nome' => $nome, 'sql' => $this->backup()->ler($nome)]; }
    catch (RuntimeException $e){ throw new ErroApi(404, $e->getMessage()); }
  }
  /** Remove um cadastro que ainda não foi ativado (ex.: e-mail digitado errado) */
  protected function acaoRemoverUsuario(array $c): array {
    $this->exigirAdmin();
    $u = $this->buscarPorId((string)($c['id'] ?? '')); if (!$u) throw new ErroApi(404, 'Usuário não encontrado.');
    if ((int)$u['verificado']) throw new ErroApi(400, 'Só dá para remover cadastros que ainda não foram ativados.');
    $this->db->prepare('DELETE FROM mmr_codigo WHERE usuario_id = ?')->execute([$u['id']]);
    $this->db->prepare('DELETE FROM mmr_usuario WHERE id = ?')->execute([$u['id']]);
    return ['ok' => true];
  }

  /* ---------- (v3.0.0) renda real: receitas lançadas, por pessoa e por dia (dos últimos 25 meses) ---------- */
  /** (v3.2.0) Quantos lançamentos meus estão sem conta, em todas as carteiras (faixa vermelha do Início) */
  protected function acaoSemConta(array $c): array { return $this->fin->semContaDe($this->usuario['id']); }
  protected function acaoEntradasReais(array $c): array {
    return $this->fin->entradasReais($this->usuario['id'], date('Y-m-d', strtotime('-25 months')));
  }

  /* ---------- (v2.3.0) excluir a própria conta ---------- */
  /** Outros usuários ativos (candidatos a administrador) e se eu sou o único administrador */
  private function situacaoAdmin(): array {
    $uid = $this->usuario['id'];
    $outros = $this->db->prepare('SELECT id, nome, email, admin FROM mmr_usuario WHERE id <> ? AND verificado = 1 ORDER BY nome'); $outros->execute([$uid]); $outros = $outros->fetchAll();
    $outrosAdmins = count(array_filter($outros, fn($u) => (int)$u['admin']));
    return ['souAdmin' => (bool)(int)$this->usuario['admin'], 'precisaNovoAdmin' => (int)$this->usuario['admin'] && !$outrosAdmins && $outros,
      'candidatos' => array_map(fn($u) => ['id' => $u['id'], 'nome' => $u['nome'], 'email' => $u['email']], $outros)];
  }
  /** O que será apagado, para o aviso antes das três perguntas */
  protected function acaoResumoExclusao(array $c): array {
    return $this->fin->resumoExclusao($this->usuario['id']) + $this->situacaoAdmin() + ['email' => $this->usuario['email']];
  }
  /** Exclui a conta de quem está logado: confere a palavra EXCLUIR e a senha, passa o admin (se preciso) e apaga os dados.
      Tudo numa transação: se algo falhar, nada é apagado. */
  protected function acaoExcluirConta(array $c): array {
    $uid = $this->usuario['id'];
    if (mb_strtoupper(trim((string)($c['confirmacao'] ?? ''))) !== 'EXCLUIR') throw new ErroApi(400, 'Digite EXCLUIR para confirmar.');
    $modo = (string)($c['modo'] ?? 'manter'); if (!in_array($modo, ['manter', 'apagar'], true)) throw new ErroApi(400, 'Escolha o que fazer com os lançamentos nas carteiras compartilhadas.');
    $q = $this->db->prepare('SELECT senha FROM mmr_usuario WHERE id = ?'); $q->execute([$uid]);
    if (!password_verify((string)($c['senha'] ?? ''), (string)$q->fetchColumn())) throw new ErroApi(400, 'Senha incorreta. Nada foi apagado.', 'senha');
    $adm = $this->situacaoAdmin(); $novoAdmin = null;
    if ($adm['precisaNovoAdmin']){
      $novoAdmin = (string)($c['novoAdmin'] ?? '');
      if (!in_array($novoAdmin, array_column($adm['candidatos'], 'id'), true)) throw new ErroApi(400, 'Escolha quem passa a ser o administrador do servidor.');
    }
    $this->db->beginTransaction();
    if ($novoAdmin) $this->db->prepare('UPDATE mmr_usuario SET admin = 1 WHERE id = ?')->execute([$novoAdmin]);
    $res = $this->fin->excluirDados($uid, $modo);
    foreach (['mmr_codigo', 'mmr_sessao'] as $t) $this->db->prepare("DELETE FROM $t WHERE usuario_id = ?")->execute([$uid]);
    $this->db->prepare('DELETE FROM mmr_usuario WHERE id = ?')->execute([$uid]);
    $vazio = $this->totalUsuarios() === 0;
    if ($vazio) $this->fin->limparTudo();   // ninguém mais usa: carteiras compartilhadas que sobraram também saem
    $this->db->commit();
    return ['ok' => true, 'resumo' => $res, 'novoAdmin' => $novoAdmin, 'servidorVazio' => $vazio];
  }

  /* ---------- dados financeiros (v2.0.0: tabelas mmr_, via Financeiro) ---------- */
  /** Caminho válido e permitido: "wallets/…" para todos; "data/users/<id>/…" só para o próprio usuário;
      "perfis/<id>": todos leem (renda usada na divisão do casal), só o próprio usuário grava;
      "contas/<id>": cada um vê as próprias contas e as conjuntas das carteiras que enxerga (regra no Financeiro). */
  private function checarCaminho(string $p, bool $documento, bool $escrita = false): void {
    $seg = explode('/', $p);
    if (strlen($p) > 380 || !$seg || count($seg) > 16) throw new ErroApi(400, 'Caminho inválido.');
    foreach ($seg as $s) if (!preg_match('/^[A-Za-z0-9_\-.~:@+]{1,120}$/', $s) || $s === '.' || $s === '..') throw new ErroApi(400, 'Caminho inválido.');
    if ($documento !== (count($seg) % 2 === 0)) throw new ErroApi(400, 'Caminho inválido.');
    if ($seg[0] === 'wallets' || $seg[0] === 'contas') return;
    if ($seg[0] === 'perfis' && count($seg) <= 2){ if (!$escrita || ($seg[1] ?? '') === $this->usuario['id']) return; throw new ErroApi(403, 'Só dá para alterar o próprio perfil.'); }
    if ($seg[0] === 'data' && ($seg[1] ?? '') === 'users' && ($seg[2] ?? '') === $this->usuario['id']) return;
    throw new ErroApi(403, 'Sem permissão para este dado.');
  }
  /** Registra cada gravação em mmr_sincronizacao (histórico e base da sincronização offline da v2.1.0) */
  private function registrar(string $acao, string $p, int $seq, array $c): void {
    $this->db->prepare('INSERT INTO mmr_sincronizacao (usuario_id, acao, caminho, seq, op_id, dispositivo, recebido) VALUES (?,?,?,?,?,?,?)')
      ->execute([$this->usuario['id'], $acao, $p, $seq, isset($c['op']) ? mb_substr((string)$c['op'], 0, 64) : null, isset($c['dispositivo']) ? mb_substr((string)$c['dispositivo'], 0, 64) : null, self::agora()]);
  }
  /** Executa uma gravação inteira ou nada (movimentação + detalhes + registro) */
  private function transacao(callable $fn){
    $this->db->beginTransaction();
    try { $r = $fn(); $this->db->commit(); return $r; } catch (Throwable $e){ if ($this->db->inTransaction()) $this->db->rollBack(); throw $e; }
  }
  protected function acaoGravar(array $c): array {
    $p = (string)($c['caminho'] ?? ''); $this->checarCaminho($p, true, true);
    if (!is_array($c['dados'] ?? null)) throw new ErroApi(400, 'Dados inválidos.');
    if (strlen(json_encode($c['dados'])) > 262144) throw new ErroApi(400, 'Documento grande demais.');
    $this->transacao(function() use ($p, $c){ $seq = $this->fin->gravar($p, $c['dados'], $this->usuario['id']); $this->registrar('gravar', $p, $seq, $c); });
    return ['ok' => true];
  }
  /** Atualiza só os campos enviados (o documento precisa existir) */
  protected function acaoAtualizar(array $c): array {
    $p = (string)($c['caminho'] ?? ''); $this->checarCaminho($p, true, true);
    if (!is_array($c['dados'] ?? null)) throw new ErroApi(400, 'Dados inválidos.');
    $this->transacao(function() use ($p, $c){ $seq = $this->fin->atualizar($p, $c['dados'], $this->usuario['id']); $this->registrar('atualizar', $p, $seq, $c); });
    return ['ok' => true];
  }
  /** Apagar marca o registro como apagado, para os outros aparelhos ficarem sabendo */
  protected function acaoApagar(array $c): array {
    $p = (string)($c['caminho'] ?? ''); $this->checarCaminho($p, true, true);
    $this->transacao(function() use ($p, $c){ $seq = $this->fin->apagar($p, $this->usuario['id']); $this->registrar('apagar', $p, $seq, $c); });
    return ['ok' => true];
  }
  /** Mudanças desde o último pedido, por coleção: {"colecoes": {"wallets": 0, "wallets/x/expenses": 152}} — o número é a sequência do servidor */
  protected function acaoMudancas(array $c): array {
    $agora = $this->fin->seqAtual(); $saida = []; $erros = [];
    foreach ((array)($c['colecoes'] ?? []) as $col => $desde){
      $col = (string)$col;
      // (V16) uma coleção recusada não derruba as outras: vai em "erros" e o resto sincroniza normalmente
      try { $this->checarCaminho($col, false); $saida[$col] = $this->fin->mudancas($col, (int)$desde, $this->usuario['id']); }
      catch (ErroApi $e){ $erros[$col] = $e->getMessage(); }
    }
    return ['agora' => $agora, 'colecoes' => $saida] + ($erros ? ['erros' => $erros] : []);
  }
}

/** Erro com status HTTP e, às vezes, um "motivo" que o app usa para mudar de tela (validar, convite, sem_codigo) */
final class ErroApi extends Exception {
  public int $status; public string $motivo; public array $extra;
  public function __construct(int $status, string $msg, string $motivo = '', array $extra = []){ parent::__construct($msg); $this->status = $status; $this->motivo = $motivo; $this->extra = $extra; }
}

$cfgEmail = is_file(__DIR__ . '/config-email.php') ? require __DIR__ . '/config-email.php' : [];
(new Api(require __DIR__ . '/config.php', is_array($cfgEmail) ? $cfgEmail : []))->atender();
