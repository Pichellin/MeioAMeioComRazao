<?php
/* Meio a Meio com Razão — Backup (v1.17.0)
   Cópia de segurança do banco feita pelo próprio servidor, sem configurar nada no Windows:
     - uma vez por dia, no primeiro acesso ao app, grava api/privado/backups/meioameio-AAAA-MM-DD.sql
     - guarda os últimos N dias (padrão 30) e apaga os mais antigos
     - o administrador também baixa um backup na hora em Ajustes › Servidor e usuários
   O arquivo .sql é restaurado pelo phpMyAdmin (banco meioameio › Importar).
   Sessões e códigos de e-mail não entram (são temporários): só a estrutura dessas tabelas. */
declare(strict_types=1);

final class Backup {
  /** Tabelas com dados no backup; as outras vão só com a estrutura */
  /** (v2.0.0) Tabelas mmr_; sessões e códigos de e-mail só com a estrutura (são temporários). As visões mmr_vw_ são recriadas pela API. */
  private const COM_DADOS = ['mmr_usuario', 'mmr_meta', 'mmr_sequencia', 'mmr_perfil_renda', 'mmr_carteira', 'mmr_carteira_membro', 'mmr_categoria', 'mmr_pote', 'mmr_projeto',
    'mmr_conta_banco', 'mmr_movimentacao', 'mmr_entrada', 'mmr_saida', 'mmr_saida_divisao', 'mmr_investimento', 'mmr_transferencia', 'mmr_acerto',
    'mmr_recorrencia', 'mmr_sincronizacao'];
  private const SO_ESTRUTURA = ['mmr_sessao', 'mmr_codigo'];
  private const LOTE = 200;   // linhas por INSERT

  public function __construct(private PDO $db, private string $pasta, private int $dias = 30){}

  public static function nomeValido(string $n): bool { return (bool)preg_match('/^meioameio-(antigas-[a-z0-9]+-)?\d{4}-\d{2}-\d{2}(-\d{6})?\.sql$/', $n); }
  /** Só os backups comuns (diários e "agora") entram na limpeza dos 30 dias; os de tabelas antigas ficam guardados */
  private static function rotativo(string $n): bool { return (bool)preg_match('/^meioameio-\d{4}-\d{2}-\d{2}(-\d{6})?\.sql$/', $n); }

  /** (v1.17.1) Salva tabelas específicas (com dados) num arquivo próprio — usado antes de apagar tabelas antigas */
  public function salvarTabelas(array $tabelas, string $rotulo): string {
    if (!is_dir($this->pasta) && !@mkdir($this->pasta, 0775, true)) throw new RuntimeException('Não consegui criar a pasta de backups.');
    $nome = 'meioameio-antigas-' . preg_replace('/[^a-z0-9]/', '', strtolower($rotulo)) . '-' . date('Y-m-d-His') . '.sql';
    $this->gerar($nome, $tabelas, []);
    return $nome;
  }

  /** Faz o backup do dia se ainda não existe. Nunca derruba a requisição: falha vira log. */
  public function diario(): void {
    try {
      if (!is_dir($this->pasta) && !@mkdir($this->pasta, 0775, true)) return;
      if (is_file($this->pasta . '/meioameio-' . date('Y-m-d') . '.sql')) return;
      $trava = @fopen($this->pasta . '/.trava', 'c'); if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) return;   // outro acesso já está fazendo
      try { if (!is_file($this->pasta . '/meioameio-' . date('Y-m-d') . '.sql')) $this->gerar('meioameio-' . date('Y-m-d') . '.sql'); }
      finally { flock($trava, LOCK_UN); fclose($trava); }
      $this->limpar();
    } catch (Throwable $e){ error_log('[meioameio] backup: ' . $e->getMessage()); }
  }

  /** Gera um backup agora (nome com hora) e devolve o nome do arquivo */
  public function agora(): string {
    if (!is_dir($this->pasta) && !@mkdir($this->pasta, 0775, true)) throw new RuntimeException('Não consegui criar a pasta de backups.');
    $nome = 'meioameio-' . date('Y-m-d-His') . '.sql';
    $this->gerar($nome); $this->limpar();
    return $nome;
  }

  /** Lista os backups, do mais novo para o mais antigo: [{nome, bytes, data}] */
  public function listar(): array {
    $out = [];
    foreach (glob($this->pasta . '/meioameio-*.sql') ?: [] as $f){ $n = basename($f); if (self::nomeValido($n)) $out[] = ['nome' => $n, 'bytes' => filesize($f), 'data' => filemtime($f) * 1000]; }
    usort($out, fn($a, $b) => $b['data'] <=> $a['data']);
    return $out;
  }
  public function ler(string $nome): string {
    if (!self::nomeValido($nome) || !is_file($this->pasta . '/' . $nome)) throw new RuntimeException('Backup não encontrado.');
    return (string)file_get_contents($this->pasta . '/' . $nome);
  }

  /** Mantém só os backups diários dos últimos N dias (os feitos "agora" contam junto) */
  private function limpar(): void {
    $lista = $this->listar();
    $lista = array_values(array_filter($lista, fn($b) => self::rotativo($b['nome'])));
    foreach (array_slice($lista, max(1, $this->dias)) as $b) @unlink($this->pasta . '/' . $b['nome']);
  }

  /** Escreve o .sql em um arquivo temporário e só renomeia no fim (nunca fica um backup pela metade) */
  private function gerar(string $nome, ?array $comDados = null, ?array $soEstrutura = null): void {
    $comDados ??= self::COM_DADOS; $soEstrutura ??= self::SO_ESTRUTURA;
    $tmp = $this->pasta . '/' . $nome . '.tmp'; $f = fopen($tmp, 'w'); if (!$f) throw new RuntimeException('Não consegui gravar o backup.');
    try {
      $banco = (string)$this->db->query('SELECT DATABASE()')->fetchColumn();
      fwrite($f, "-- Meio a Meio com Razão — backup do banco `$banco`\n-- Gerado em " . date('d/m/Y H:i:s') . "\n-- Para restaurar: phpMyAdmin › banco $banco › Importar › escolha este arquivo.\n-- ATENÇÃO: restaurar substitui os dados atuais.\n\n");
      fwrite($f, "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n-- Depois de importar, abra o app: ele recria as visões de saldo (mmr_vw_...).\n\n");
      foreach (array_merge($comDados, $soEstrutura) as $t){
        if (!$this->db->query("SHOW TABLES LIKE " . $this->db->quote($t))->fetchColumn()) continue;
        $criar = $this->db->query("SHOW CREATE TABLE `$t`")->fetch(PDO::FETCH_NUM)[1];
        fwrite($f, "DROP TABLE IF EXISTS `$t`;\n$criar;\n\n");
        if (!in_array($t, $comDados, true)) continue;
        $q = $this->db->query("SELECT * FROM `$t`"); $linhas = [];
        while ($r = $q->fetch(PDO::FETCH_ASSOC)){
          $linhas[] = '(' . implode(',', array_map(fn($v) => $v === null ? 'NULL' : $this->db->quote((string)$v), $r)) . ')';
          if (count($linhas) >= self::LOTE){ fwrite($f, $this->insert($t, $r, $linhas)); $linhas = []; }
          $ultima = $r;
        }
        if ($linhas) fwrite($f, $this->insert($t, $ultima, $linhas));
        fwrite($f, "\n");
      }
      fwrite($f, "SET FOREIGN_KEY_CHECKS=1;\n-- fim do backup\n");
    } finally { fclose($f); }
    if (!@rename($tmp, $this->pasta . '/' . $nome)){ @unlink($tmp); throw new RuntimeException('Não consegui finalizar o backup.'); }
  }
  private function insert(string $t, array $exemplo, array $linhas): string {
    $cols = implode(',', array_map(fn($c) => "`$c`", array_keys($exemplo)));
    return "INSERT INTO `$t` ($cols) VALUES\n" . implode(",\n", $linhas) . ";\n";
  }
}
