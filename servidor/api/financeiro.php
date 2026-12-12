<?php
/* Meio a Meio com Razão — Financeiro (v2.0.0)
   Banco financeiro relacional com prefixo mmr_. Substitui a antiga tabela "documentos" (JSON).

   O app continua conversando por "caminhos" (ex.: wallets/<carteira>/expenses/<lançamento>), e esta classe
   traduz cada caminho para as tabelas:
     wallets/<id>  ou  data/users/<usuário>/<id>      → mmr_carteira (+ mmr_carteira_membro, mmr_categoria, mmr_projeto)
     <carteira>/expenses/<id>                          → mmr_movimentacao (+ mmr_saida, mmr_saida_divisao, mmr_entrada,
                                                          mmr_investimento, mmr_acerto, mmr_transferencia)
     <carteira>/recurring/<id>                         → mmr_recorrencia
     perfis/<usuário>                                  → mmr_perfil_renda
     contas/<id>                                       → mmr_conta_banco (pessoal: usuario_id; conjunta: carteira_id)

   REGRA: toda movimentação financeira passa obrigatoriamente por mmr_movimentacao; as tabelas de detalhe só
   complementam (1 para 1, apagadas em cascata). Cada registro pertence a uma carteira (individual, casal ou grupo)
   e os dados não se misturam; o que se comunica entre carteiras é só o EFEITO no saldo, calculado nas visões
   mmr_vw_saldo_conta, mmr_vw_saldo_pessoal(_mes) e mmr_vw_acerto (nada é copiado de uma carteira para outra).

   Preparado para a sincronização offline (v2.1.0): todo registro tem id gerado no aparelho, "versao" (conta as
   alterações), "seq" (número sequencial do servidor, dá a ordem das mudanças) e "apagado" (marca de exclusão). */
declare(strict_types=1);

if (!function_exists('array_is_list')){   // PHP 8.0 (algumas versões do XAMPP)
  function array_is_list(array $a): bool { $i = 0; foreach ($a as $k => $_) if ($k !== $i++) return false; return true; }
}

final class Financeiro {
  public function __construct(private PDO $db){}

  /** Tabelas na ordem de dependência (usada no backup e na conferência) */
  public const TABELAS = ['mmr_perfil_renda', 'mmr_carteira', 'mmr_carteira_membro', 'mmr_categoria', 'mmr_pote', 'mmr_projeto', 'mmr_conta_banco',
    'mmr_movimentacao', 'mmr_entrada', 'mmr_saida', 'mmr_saida_divisao', 'mmr_investimento', 'mmr_transferencia', 'mmr_acerto',
    'mmr_recorrencia', 'mmr_sequencia', 'mmr_sincronizacao'];
  private const TIPO_MOV = ['expense' => 'saida', 'income' => 'entrada', 'aporte' => 'investimento', 'settle' => 'acerto', 'transfer' => 'transferencia'];
  private const SYNC = "seq BIGINT NOT NULL DEFAULT 0, versao INT NOT NULL DEFAULT 1, apagado TINYINT NOT NULL DEFAULT 0, autor_usuario_id VARCHAR(32) NULL,
      criado BIGINT NULL, atualizado BIGINT NOT NULL DEFAULT 0";

  /* =========================================================== esquema */
  public function criarEsquema(): void {
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $s = self::SYNC;
    $sql = [
      "CREATE TABLE IF NOT EXISTS mmr_sequencia (id TINYINT PRIMARY KEY, valor BIGINT NOT NULL) $e",
      "CREATE TABLE IF NOT EXISTS mmr_perfil_renda (
        usuario_id VARCHAR(32) PRIMARY KEY, nome VARCHAR(80) NULL, salario DECIMAL(14,2) NULL, outras DECIMAL(14,2) NULL,
        dia_pagto TINYINT NULL, alerta_pct TINYINT NULL, conta_padrao_id VARCHAR(64) NULL, extra JSON NULL, $s, INDEX (seq)) $e",
      "CREATE TABLE IF NOT EXISTS mmr_carteira (
        id VARCHAR(64) PRIMARY KEY, tipo VARCHAR(12) NULL, nome VARCHAR(80) NULL, privada TINYINT NOT NULL DEFAULT 0,
        dono_usuario_id VARCHAR(32) NULL, dia_inicio TINYINT NULL, divisao_padrao VARCHAR(12) NULL, config JSON NULL,
        $s, INDEX (privada, dono_usuario_id), INDEX (seq)) $e",
      "CREATE TABLE IF NOT EXISTS mmr_carteira_membro (
        carteira_id VARCHAR(64) NOT NULL, id VARCHAR(64) NOT NULL, ordem SMALLINT NOT NULL DEFAULT 0, nome VARCHAR(80) NULL,
        cor VARCHAR(16) NULL, peso DECIMAL(10,4) NULL, renda DECIMAL(14,2) NULL, usuario_id VARCHAR(32) NULL, arquivado TINYINT NULL, extra JSON NULL,
        PRIMARY KEY (carteira_id, id), INDEX (usuario_id),
        CONSTRAINT fk_mmr_membro_carteira FOREIGN KEY (carteira_id) REFERENCES mmr_carteira(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_categoria (
        carteira_id VARCHAR(64) NOT NULL, id VARCHAR(64) NOT NULL, ordem SMALLINT NOT NULL DEFAULT 0, pai_id VARCHAR(64) NULL, nome VARCHAR(80) NULL,
        cor VARCHAR(16) NULL, grupo VARCHAR(8) NULL, arquivada TINYINT NULL, extra JSON NULL, PRIMARY KEY (carteira_id, id),
        CONSTRAINT fk_mmr_categoria_carteira FOREIGN KEY (carteira_id) REFERENCES mmr_carteira(id) ON DELETE CASCADE) $e",
      // (v3.4.0) potes da divisão do orçamento de cada carteira: "potes" (6 potes) e "meu" (do meu jeito). (v3.5.0) Sem 50/30/20; os % antigos ficam em config.groups só como histórico.
      "CREATE TABLE IF NOT EXISTS mmr_pote (
        carteira_id VARCHAR(64) NOT NULL, modelo VARCHAR(8) NOT NULL, id VARCHAR(32) NOT NULL, ordem SMALLINT NOT NULL DEFAULT 0, nome VARCHAR(60) NULL,
        cor VARCHAR(16) NULL, pct DECIMAL(6,2) NOT NULL DEFAULT 0, guardar TINYINT NOT NULL DEFAULT 0, extra JSON NULL, PRIMARY KEY (carteira_id, modelo, id),
        CONSTRAINT fk_mmr_pote_carteira FOREIGN KEY (carteira_id) REFERENCES mmr_carteira(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_projeto (
        carteira_id VARCHAR(64) NOT NULL, id VARCHAR(64) NOT NULL, ordem SMALLINT NOT NULL DEFAULT 0, nome VARCHAR(80) NULL,
        cor VARCHAR(16) NULL, arquivado TINYINT NULL, extra JSON NULL, PRIMARY KEY (carteira_id, id),
        CONSTRAINT fk_mmr_projeto_carteira FOREIGN KEY (carteira_id) REFERENCES mmr_carteira(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_conta_banco (
        id VARCHAR(64) PRIMARY KEY, usuario_id VARCHAR(32) NULL, carteira_id VARCHAR(64) NULL, nome VARCHAR(80) NULL, banco VARCHAR(80) NULL,
        tipo VARCHAR(16) NULL, saldo_inicial DECIMAL(14,2) NOT NULL DEFAULT 0, cor VARCHAR(16) NULL, arquivada TINYINT NULL, extra JSON NULL,
        $s, INDEX (usuario_id), INDEX (carteira_id), INDEX (seq)) $e",
      "CREATE TABLE IF NOT EXISTS mmr_movimentacao (
        id VARCHAR(64) PRIMARY KEY, carteira_id VARCHAR(64) NOT NULL, tipo VARCHAR(16) NOT NULL, valor DECIMAL(14,2) NOT NULL,
        data DATE NULL, descricao VARCHAR(255) NULL, observacao TEXT NULL, categoria_id VARCHAR(64) NULL, projeto_id VARCHAR(64) NULL,
        conta_banco_id VARCHAR(64) NULL, membro_id VARCHAR(64) NULL, recorrencia_id VARCHAR(64) NULL, extra JSON NULL,
        $s, INDEX (carteira_id, data), INDEX (conta_banco_id), INDEX (seq),
        CONSTRAINT fk_mmr_mov_carteira FOREIGN KEY (carteira_id) REFERENCES mmr_carteira(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_entrada (
        movimentacao_id VARCHAR(64) PRIMARY KEY, recebido_por_membro VARCHAR(64) NULL, fonte VARCHAR(32) NULL,
        CONSTRAINT fk_mmr_entrada_mov FOREIGN KEY (movimentacao_id) REFERENCES mmr_movimentacao(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_saida (
        movimentacao_id VARCHAR(64) PRIMARY KEY, pago_por_membro VARCHAR(64) NULL, forma_pagamento VARCHAR(16) NULL, modo_divisao VARCHAR(12) NULL,
        parcela_grupo VARCHAR(64) NULL, parcela_n SMALLINT NULL, parcela_de SMALLINT NULL, conta_a_pagar TINYINT NULL, pago TINYINT NULL, vencimento DATE NULL,
        CONSTRAINT fk_mmr_saida_mov FOREIGN KEY (movimentacao_id) REFERENCES mmr_movimentacao(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_saida_divisao (
        movimentacao_id VARCHAR(64) NOT NULL, membro_id VARCHAR(64) NOT NULL, percentual DECIMAL(9,4) NOT NULL, valor DECIMAL(14,2) NOT NULL,
        PRIMARY KEY (movimentacao_id, membro_id), INDEX (membro_id),
        CONSTRAINT fk_mmr_divisao_saida FOREIGN KEY (movimentacao_id) REFERENCES mmr_saida(movimentacao_id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_investimento (
        movimentacao_id VARCHAR(64) PRIMARY KEY, aportado_por_membro VARCHAR(64) NULL, tipo VARCHAR(16) NOT NULL DEFAULT 'aporte',
        CONSTRAINT fk_mmr_invest_mov FOREIGN KEY (movimentacao_id) REFERENCES mmr_movimentacao(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_transferencia (
        movimentacao_id VARCHAR(64) PRIMARY KEY, conta_origem_id VARCHAR(64) NULL, conta_destino_id VARCHAR(64) NULL,
        CONSTRAINT fk_mmr_transf_mov FOREIGN KEY (movimentacao_id) REFERENCES mmr_movimentacao(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_acerto (
        movimentacao_id VARCHAR(64) PRIMARY KEY, de_membro VARCHAR(64) NULL, para_membro VARCHAR(64) NULL,
        CONSTRAINT fk_mmr_acerto_mov FOREIGN KEY (movimentacao_id) REFERENCES mmr_movimentacao(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_recorrencia (
        id VARCHAR(64) PRIMARY KEY, carteira_id VARCHAR(64) NOT NULL, tipo VARCHAR(16) NULL, valor DECIMAL(14,2) NULL, descricao VARCHAR(255) NULL,
        frequencia VARCHAR(12) NULL, inicio DATE NULL, fim DATE NULL, gerado_ate DATE NULL, modelo JSON NULL,
        $s, INDEX (carteira_id), INDEX (seq),
        CONSTRAINT fk_mmr_rec_carteira FOREIGN KEY (carteira_id) REFERENCES mmr_carteira(id) ON DELETE CASCADE) $e",
      "CREATE TABLE IF NOT EXISTS mmr_sincronizacao (
        id BIGINT AUTO_INCREMENT PRIMARY KEY, usuario_id VARCHAR(32) NULL, acao VARCHAR(12) NOT NULL, caminho VARCHAR(400) NOT NULL,
        seq BIGINT NULL, op_id VARCHAR(64) NULL, dispositivo VARCHAR(64) NULL, recebido BIGINT NOT NULL, INDEX (usuario_id), INDEX (op_id)) $e",
    ];
    foreach ($sql as $q) $this->db->exec($q);
    $this->colunaSeFaltar('mmr_conta_banco', 'compe', "VARCHAR(8) NULL AFTER banco");
    $this->colunaSeFaltar('mmr_carteira', 'modelo_divisao', "VARCHAR(8) NULL AFTER divisao_padrao");   // (v3.4.0) potes | meu (v3.5.0: "regra" foi aposentado)
    $this->colunaSeFaltar('mmr_categoria', 'pote', "VARCHAR(32) NULL AFTER grupo");                    // (v3.4.0) pote da categoria nos 6 potes / do meu jeito   // (v3.2.0) código do banco no Banco Central (ex.: 260 = Nubank)
    // (v3.5.0) o 50/30/20 saiu: carteiras sem modelo ou no 50/30/20 passam para os 6 potes (categorias e % antigos ficam guardados)
    $this->db->exec("UPDATE mmr_carteira SET modelo_divisao = 'potes' WHERE modelo_divisao IS NULL OR modelo_divisao = '' OR modelo_divisao = 'regra'");
    $this->db->exec("INSERT IGNORE INTO mmr_sequencia (id, valor) VALUES (1, 0)");
    $this->criarVisoes();
  }

  /** (v3.2.0) Acrescenta uma coluna se ela ainda não existe (atualização sem apagar nada) */
  private function colunaSeFaltar(string $tabela, string $coluna, string $definicao): void {
    $q = $this->db->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?");
    $q->execute([$tabela, $coluna]);
    if (!(int)$q->fetchColumn()) $this->db->exec("ALTER TABLE `$tabela` ADD COLUMN `$coluna` $definicao");
  }

  /** Visões de saldo: calculam o efeito entre carteiras sem copiar dados. Pendente (data futura ou conta não paga) fica de fora. */
  private function criarVisoes(): void {
    $efetiva = "m.apagado = 0 AND m.data <= CURDATE() AND NOT EXISTS (SELECT 1 FROM mmr_saida sp WHERE sp.movimentacao_id = m.id AND sp.conta_a_pagar = 1 AND COALESCE(sp.pago, 0) = 0)";
    $this->db->exec("CREATE OR REPLACE VIEW mmr_vw_saldo_conta AS
      SELECT c.id AS conta_id, c.nome, c.banco, c.tipo, c.usuario_id, c.carteira_id, c.saldo_inicial,
             c.saldo_inicial + COALESCE(x.total, 0) AS saldo_atual
      FROM mmr_conta_banco c
      LEFT JOIN (
        SELECT u.conta_id, SUM(u.valor) AS total FROM (
          SELECT m.conta_banco_id AS conta_id, CASE WHEN m.tipo = 'entrada' THEN m.valor ELSE -m.valor END AS valor
            FROM mmr_movimentacao m WHERE m.conta_banco_id IS NOT NULL AND $efetiva
          UNION ALL
          SELECT t.conta_destino_id, m.valor FROM mmr_transferencia t JOIN mmr_movimentacao m ON m.id = t.movimentacao_id
            WHERE t.conta_destino_id IS NOT NULL AND m.apagado = 0 AND m.data <= CURDATE()
        ) u GROUP BY u.conta_id
      ) x ON x.conta_id = c.id
      WHERE c.apagado = 0");
    $this->db->exec("CREATE OR REPLACE VIEW mmr_vw_saldo_pessoal AS
      SELECT mb.usuario_id, m.carteira_id, DATE_FORMAT(m.data, '%Y-%m') AS mes,
        SUM(CASE WHEN m.tipo = 'entrada' AND (e.recebido_por_membro = mb.id OR e.recebido_por_membro IS NULL) AND e.fonte = 'salario' THEN m.valor ELSE 0 END) AS salario_lancado,
        SUM(CASE WHEN m.tipo = 'entrada' AND (e.recebido_por_membro = mb.id OR e.recebido_por_membro IS NULL) AND COALESCE(e.fonte, '') <> 'salario' THEN m.valor ELSE 0 END) AS outras_entradas,
        SUM(CASE WHEN m.tipo = 'saida' THEN COALESCE(d.valor, 0) ELSE 0 END) AS minha_parte_saidas,
        SUM(CASE WHEN m.tipo = 'investimento' AND (i.aportado_por_membro = mb.id OR i.aportado_por_membro IS NULL) THEN m.valor ELSE 0 END) AS meus_aportes
      FROM mmr_carteira_membro mb
      JOIN mmr_carteira ct ON ct.id = mb.carteira_id AND ct.apagado = 0
      JOIN mmr_movimentacao m ON m.carteira_id = mb.carteira_id AND $efetiva
      LEFT JOIN mmr_entrada e ON e.movimentacao_id = m.id
      LEFT JOIN mmr_saida_divisao d ON d.movimentacao_id = m.id AND d.membro_id = mb.id
      LEFT JOIN mmr_investimento i ON i.movimentacao_id = m.id
      WHERE mb.usuario_id IS NOT NULL AND COALESCE(mb.arquivado, 0) = 0
      GROUP BY mb.usuario_id, m.carteira_id, DATE_FORMAT(m.data, '%Y-%m')");
    $this->db->exec("CREATE OR REPLACE VIEW mmr_vw_saldo_pessoal_mes AS
      SELECT v.usuario_id, v.mes, COALESCE(p.salario, 0) + COALESCE(p.outras, 0) AS renda_perfil,
        SUM(v.salario_lancado) AS salario_lancado, SUM(v.outras_entradas) AS outras_entradas,
        SUM(v.minha_parte_saidas) AS minha_parte_saidas, SUM(v.meus_aportes) AS meus_aportes,
        CASE WHEN COALESCE(p.salario, 0) + COALESCE(p.outras, 0) > 0 THEN COALESCE(p.salario, 0) + COALESCE(p.outras, 0) ELSE SUM(v.salario_lancado) END
          + SUM(v.outras_entradas) - SUM(v.minha_parte_saidas) - SUM(v.meus_aportes) AS sobra
      FROM mmr_vw_saldo_pessoal v LEFT JOIN mmr_perfil_renda p ON p.usuario_id = v.usuario_id AND p.apagado = 0
      GROUP BY v.usuario_id, v.mes, p.salario, p.outras");
    $this->db->exec("CREATE OR REPLACE VIEW mmr_vw_acerto AS
      SELECT mb.carteira_id, mb.id AS membro_id, mb.nome, mb.usuario_id,
        COALESCE((SELECT SUM(m.valor) FROM mmr_movimentacao m JOIN mmr_saida s ON s.movimentacao_id = m.id
                  WHERE m.carteira_id = mb.carteira_id AND s.pago_por_membro = mb.id AND $efetiva), 0)
      - COALESCE((SELECT SUM(d.valor) FROM mmr_saida_divisao d JOIN mmr_movimentacao m ON m.id = d.movimentacao_id
                  WHERE m.carteira_id = mb.carteira_id AND d.membro_id = mb.id AND $efetiva), 0)
      + COALESCE((SELECT SUM(m.valor) FROM mmr_movimentacao m JOIN mmr_acerto a ON a.movimentacao_id = m.id
                  WHERE m.carteira_id = mb.carteira_id AND a.de_membro = mb.id AND $efetiva), 0)
      - COALESCE((SELECT SUM(m.valor) FROM mmr_movimentacao m JOIN mmr_acerto a ON a.movimentacao_id = m.id
                  WHERE m.carteira_id = mb.carteira_id AND a.para_membro = mb.id AND $efetiva), 0) AS saldo
      FROM mmr_carteira_membro mb JOIN mmr_carteira ct ON ct.id = mb.carteira_id AND ct.apagado = 0");
  }

  /* =========================================================== utilidades */
  public static function agora(): int { return (int) floor(microtime(true) * 1000); }
  /** Próximo número sequencial do servidor (ordem das mudanças, usado pela sincronização) */
  public function proximoSeq(): int {
    $this->db->exec("UPDATE mmr_sequencia SET valor = LAST_INSERT_ID(valor + 1) WHERE id = 1");
    return (int)$this->db->query("SELECT LAST_INSERT_ID()")->fetchColumn();
  }
  public function seqAtual(): int { return (int)$this->db->query("SELECT valor FROM mmr_sequencia WHERE id = 1")->fetchColumn(); }
  private static function num($v): ?float { return ($v === null || $v === '' || !is_numeric($v)) ? null : (float)$v; }
  private static function inteiro($v): ?int { return ($v === null || $v === '' || !is_numeric($v)) ? null : (int)$v; }
  private static function bool($v): ?int { return $v === null ? null : ($v ? 1 : 0); }
  private static function texto($v, int $max = 255): ?string { return $v === null ? null : mb_substr(is_scalar($v) ? (string)$v : json_encode($v, JSON_UNESCAPED_UNICODE), 0, $max); }
  private static function data($v): ?string { return is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : null; }
  private static function json(array $a): ?string { return $a ? json_encode($a, JSON_UNESCAPED_UNICODE) : null; }
  private static function dejson($s): array { if ($s === null || $s === '') return []; $d = json_decode((string)$s, true); return is_array($d) ? $d : []; }
  /** Separa os campos conhecidos (viram colunas) do resto (vai para a coluna "extra", para não perder nada) */
  private static function sobra(array $doc, array $conhecidos): array { $r = $doc; unset($r['id']); foreach ($conhecidos as $k) unset($r[$k]); return $r; }
  /** Monta o documento: só entra o que não é nulo (nulo = campo ausente) */
  private static function montar(array $campos, array $extra = []): array { $d = $extra; foreach ($campos as $k => $v) if ($v !== null) $d[$k] = $v; return $d; }
  private static function f($v): ?float { return $v === null ? null : (float)$v; }
  private static function i($v): ?int { return $v === null ? null : (int)$v; }
  private static function b($v): ?bool { return $v === null ? null : (bool)(int)$v; }

  /* =========================================================== caminhos */
  /** Interpreta um caminho de documento do app */
  public static function interpretar(string $p): ?array {
    $s = explode('/', $p); $n = count($s);
    if ($n === 2 && $s[0] === 'wallets') return ['tipo' => 'carteira', 'wid' => $s[1], 'privada' => 0, 'dono' => null];
    if ($n === 4 && $s[0] === 'data' && $s[1] === 'users') return ['tipo' => 'carteira', 'wid' => $s[3], 'privada' => 1, 'dono' => $s[2]];
    if ($n === 2 && $s[0] === 'perfis') return ['tipo' => 'perfil', 'uid' => $s[1]];
    if ($n === 2 && $s[0] === 'contas') return ['tipo' => 'conta', 'id' => $s[1]];
    $base = null;
    if ($n === 4 && $s[0] === 'wallets') $base = ['wid' => $s[1], 'privada' => 0, 'dono' => null, 'sub' => $s[2], 'id' => $s[3]];
    if ($n === 6 && $s[0] === 'data' && $s[1] === 'users') $base = ['wid' => $s[3], 'privada' => 1, 'dono' => $s[2], 'sub' => $s[4], 'id' => $s[5]];
    if ($base && $base['sub'] === 'expenses') return ['tipo' => 'mov'] + $base;
    if ($base && $base['sub'] === 'recurring') return ['tipo' => 'rec'] + $base;
    return null;
  }
  /** Interpreta um caminho de coleção do app */
  public static function interpretarColecao(string $c): ?array {
    $s = explode('/', $c); $n = count($s);
    if ($c === 'wallets') return ['tipo' => 'carteiras', 'privada' => 0, 'dono' => null];
    if ($n === 3 && $s[0] === 'data' && $s[1] === 'users') return ['tipo' => 'carteiras', 'privada' => 1, 'dono' => $s[2]];
    if ($c === 'perfis') return ['tipo' => 'perfis'];
    if ($c === 'contas') return ['tipo' => 'contas'];
    if ($n === 3 && $s[0] === 'wallets') return ['tipo' => $s[2] === 'expenses' ? 'movs' : ($s[2] === 'recurring' ? 'recs' : '?'), 'wid' => $s[1], 'privada' => 0, 'dono' => null];
    if ($n === 5 && $s[0] === 'data' && $s[1] === 'users') return ['tipo' => $s[4] === 'expenses' ? 'movs' : ($s[4] === 'recurring' ? 'recs' : '?'), 'wid' => $s[3], 'privada' => 1, 'dono' => $s[2]];
    return null;
  }
  /** A carteira existe e é do tipo que o caminho diz (compartilhada, ou privada daquele dono)? */
  private function carteiraConfere(string $wid, int $privada, ?string $dono): bool {
    $q = $this->db->prepare("SELECT privada, dono_usuario_id, apagado FROM mmr_carteira WHERE id = ?"); $q->execute([$wid]); $r = $q->fetch();
    if (!$r) return false;
    if ((int)$r['privada'] !== $privada) return false;
    return !$privada || $r['dono_usuario_id'] === $dono;
  }
  /** Carteiras que um usuário enxerga: todas as compartilhadas + as privadas dele */
  private function carteirasVisiveis(string $uid): array {
    $q = $this->db->prepare("SELECT id FROM mmr_carteira WHERE apagado = 0 AND (privada = 0 OR dono_usuario_id = ?)"); $q->execute([$uid]);
    return $q->fetchAll(PDO::FETCH_COLUMN);
  }

  /* =========================================================== leitura e escrita genéricas */
  public function ler(string $p, string $uid): ?array {
    $c = self::interpretar($p); if (!$c) throw new ErroApi(400, 'Caminho inválido.');
    switch ($c['tipo']){
      case 'carteira': return $this->carteiraConfere($c['wid'], $c['privada'], $c['dono']) ? $this->lerCarteira($c['wid']) : null;
      case 'mov': return $this->carteiraConfere($c['wid'], $c['privada'], $c['dono']) ? $this->lerMov($c['id'], $c['wid']) : null;
      case 'rec': return $this->carteiraConfere($c['wid'], $c['privada'], $c['dono']) ? $this->lerRec($c['id'], $c['wid']) : null;
      case 'perfil': return $this->lerPerfil($c['uid']);
      case 'conta': return $this->lerConta($c['id'], $uid);
    }
    return null;
  }
  /** Grava (cria ou substitui) o documento do caminho */
  public function gravar(string $p, array $doc, string $uid): int {
    $c = self::interpretar($p); if (!$c) throw new ErroApi(400, 'Caminho inválido.');
    $seq = $this->proximoSeq();
    switch ($c['tipo']){
      case 'carteira': $this->gravarCarteira($c['wid'], $c['privada'], $c['dono'], $doc, $uid, $seq); break;
      case 'mov': $this->exigirCarteira($c); $this->gravarMov($c['id'], $c['wid'], $doc, $uid, $seq); break;
      case 'rec': $this->exigirCarteira($c); $this->gravarRec($c['id'], $c['wid'], $doc, $uid, $seq); break;
      case 'perfil': $this->gravarPerfil($c['uid'], $doc, $uid, $seq); break;
      case 'conta': $this->gravarConta($c['id'], $doc, $uid, $seq); break;
    }
    return $seq;
  }
  /** Atualiza só os campos enviados (o documento precisa existir) */
  public function atualizar(string $p, array $patch, string $uid): int {
    $atual = $this->ler($p, $uid); if ($atual === null) throw new ErroApi(404, 'Documento não encontrado.');
    return $this->gravar($p, array_merge($atual, $patch), $uid);
  }
  /** Apagar marca o registro como apagado (os outros aparelhos ficam sabendo); o histórico fica no banco */
  public function apagar(string $p, string $uid): int {
    $c = self::interpretar($p); if (!$c) throw new ErroApi(400, 'Caminho inválido.');
    $seq = $this->proximoSeq(); $t = self::agora();
    $marcar = function(string $tabela, string $where, array $par) use ($seq, $t, $uid){
      $this->db->prepare("UPDATE $tabela SET apagado = 1, seq = ?, versao = versao + 1, atualizado = ?, autor_usuario_id = ? WHERE $where")->execute(array_merge([$seq, $t, $uid], $par));
    };
    switch ($c['tipo']){
      case 'carteira': if ($this->carteiraConfere($c['wid'], $c['privada'], $c['dono'])) $marcar('mmr_carteira', 'id = ?', [$c['wid']]); break;
      case 'mov': if ($this->carteiraConfere($c['wid'], $c['privada'], $c['dono'])) $marcar('mmr_movimentacao', 'id = ? AND carteira_id = ?', [$c['id'], $c['wid']]); break;
      case 'rec': if ($this->carteiraConfere($c['wid'], $c['privada'], $c['dono'])) $marcar('mmr_recorrencia', 'id = ? AND carteira_id = ?', [$c['id'], $c['wid']]); break;
      case 'perfil': if ($c['uid'] !== $uid) throw new ErroApi(403, 'Só dá para alterar o próprio perfil.'); $marcar('mmr_perfil_renda', 'usuario_id = ?', [$c['uid']]); break;
      case 'conta': $this->exigirDonoConta($c['id'], $uid); $marcar('mmr_conta_banco', 'id = ?', [$c['id']]); break;
    }
    return $seq;
  }
  private function exigirCarteira(array $c): void { if (!$this->carteiraConfere($c['wid'], $c['privada'], $c['dono'])) throw new ErroApi(404, 'Carteira não encontrada.'); }

  /** Mudanças de uma coleção desde um número de sequência: [{id, apagado, dados}] */
  public function mudancas(string $col, int $desde, string $uid): array {
    $c = self::interpretarColecao($col); if (!$c || ($c['tipo'] ?? '') === '?') throw new ErroApi(400, 'Coleção inválida.');
    if ($desde > 1000000000000) $desde = 0;          // número antigo (hora em ms, antes da v2.0.0): manda tudo de novo
    $filtro = $desde > 0 ? 'seq > ?' : 'apagado = 0'; $par = $desde > 0 ? [max(0, $desde - 20)] : [];   // folga de 20 para gravações simultâneas
    $saida = [];
    $add = function(array $rows, callable $ler) use (&$saida){ foreach ($rows as $r) $saida[] = ['id' => $r['id'], 'apagado' => (bool)(int)$r['apagado'], 'dados' => (int)$r['apagado'] ? null : $ler($r['id'])]; };
    switch ($c['tipo']){
      case 'carteiras':
        $q = $this->db->prepare("SELECT id, apagado FROM mmr_carteira WHERE privada = ? AND " . ($c['privada'] ? 'dono_usuario_id = ?' : '1') . " AND $filtro");
        $q->execute(array_merge([$c['privada']], $c['privada'] ? [$c['dono']] : [], $par)); $add($q->fetchAll(), fn($id) => $this->lerCarteira($id)); break;
      case 'movs': case 'recs':
        if (!$this->carteiraConfere($c['wid'], $c['privada'], $c['dono'])) break;
        $tab = $c['tipo'] === 'movs' ? 'mmr_movimentacao' : 'mmr_recorrencia';
        $q = $this->db->prepare("SELECT id, apagado FROM $tab WHERE carteira_id = ? AND $filtro"); $q->execute(array_merge([$c['wid']], $par));
        $add($q->fetchAll(), $c['tipo'] === 'movs' ? fn($id) => $this->lerMov($id, $c['wid']) : fn($id) => $this->lerRec($id, $c['wid'])); break;
      case 'perfis':
        $q = $this->db->prepare("SELECT usuario_id AS id, apagado FROM mmr_perfil_renda WHERE $filtro"); $q->execute($par); $add($q->fetchAll(), fn($id) => $this->lerPerfil($id)); break;
      case 'contas':
        $vis = $this->carteirasVisiveis($uid); $in = $vis ? implode(',', array_fill(0, count($vis), '?')) : "''";
        $q = $this->db->prepare("SELECT id, apagado FROM mmr_conta_banco WHERE (usuario_id = ? OR carteira_id IN ($in)) AND $filtro");
        $q->execute(array_merge([$uid], $vis, $par)); $add($q->fetchAll(), fn($id) => $this->lerConta($id, $uid)); break;
    }
    return $saida;
  }

  /* =========================================================== carteira */
  private const CARTEIRA = ['name', 'type', 'monthStart', 'defaultSplit', 'modelo', 'potes6', 'potesMeu', 'members', 'categories', 'projects', 'createdAt'];
  private const MODELOS_POTE = ['potes6' => 'potes', 'potesMeu' => 'meu'];
  private function gravarCarteira(string $wid, int $privada, ?string $dono, array $d, string $uid, int $seq): void {
    $q = $this->db->prepare("SELECT privada, dono_usuario_id FROM mmr_carteira WHERE id = ?"); $q->execute([$wid]); $ex = $q->fetch();
    if ($ex && ((int)$ex['privada'] !== $privada || ($privada && $ex['dono_usuario_id'] !== $dono))) throw new ErroApi(403, 'Sem permissão para esta carteira.');
    $donoFinal = $privada ? $dono : ($ex['dono_usuario_id'] ?? $uid);
    $this->db->prepare("INSERT INTO mmr_carteira (id, tipo, nome, privada, dono_usuario_id, dia_inicio, divisao_padrao, modelo_divisao, config, criado, atualizado, seq, versao, apagado, autor_usuario_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,0,?)
      ON DUPLICATE KEY UPDATE tipo = VALUES(tipo), nome = VALUES(nome), dia_inicio = VALUES(dia_inicio), divisao_padrao = VALUES(divisao_padrao), modelo_divisao = VALUES(modelo_divisao),
        config = VALUES(config), criado = VALUES(criado), atualizado = VALUES(atualizado), seq = VALUES(seq), versao = versao + 1, apagado = 0, autor_usuario_id = VALUES(autor_usuario_id)")
      ->execute([$wid, self::texto($d['type'] ?? null, 12), self::texto($d['name'] ?? null, 80), $privada, $donoFinal, self::inteiro($d['monthStart'] ?? null),
        self::texto($d['defaultSplit'] ?? null, 12), self::texto($d['modelo'] ?? null, 8), self::json(self::sobra($d, self::CARTEIRA)), self::inteiro($d['createdAt'] ?? null), self::agora(), $seq, $uid]);
    foreach (['mmr_carteira_membro', 'mmr_categoria', 'mmr_pote', 'mmr_projeto'] as $t) $this->db->prepare("DELETE FROM $t WHERE carteira_id = ?")->execute([$wid]);
    // (v3.4.0) potes dos modelos "6 potes" e "do meu jeito"
    $insP = $this->db->prepare("INSERT INTO mmr_pote (carteira_id, modelo, id, ordem, nome, cor, pct, guardar, extra) VALUES (?,?,?,?,?,?,?,?,?)");
    foreach (self::MODELOS_POTE as $campo => $modelo) foreach (array_values((array)($d[$campo] ?? [])) as $i => $pt) if (is_array($pt) && isset($pt['id']))
      $insP->execute([$wid, $modelo, self::texto((string)$pt['id'], 32), $i, self::texto($pt['name'] ?? null, 60), self::texto($pt['color'] ?? null, 16), self::num($pt['pct'] ?? null) ?? 0,
        self::bool($pt['guardar'] ?? null) ?? 0, self::json(self::sobra($pt, ['id', 'name', 'color', 'pct', 'guardar']))]);
    $ins = $this->db->prepare("INSERT INTO mmr_carteira_membro (carteira_id, id, ordem, nome, cor, peso, renda, usuario_id, arquivado, extra) VALUES (?,?,?,?,?,?,?,?,?,?)");
    foreach (array_values((array)($d['members'] ?? [])) as $i => $m) if (is_array($m) && isset($m['id']))
      $ins->execute([$wid, (string)$m['id'], $i, self::texto($m['name'] ?? null, 80), self::texto($m['color'] ?? null, 16), self::num($m['weight'] ?? null), self::num($m['income'] ?? null),
        self::texto($m['uid'] ?? null, 32), self::bool($m['archived'] ?? null), self::json(self::sobra($m, ['name', 'color', 'weight', 'income', 'uid', 'archived']))]);
    $ins = $this->db->prepare("INSERT INTO mmr_categoria (carteira_id, id, ordem, pai_id, nome, cor, grupo, pote, arquivada, extra) VALUES (?,?,?,?,?,?,?,?,?,?)");
    $temParent = [];
    foreach (array_values((array)($d['categories'] ?? [])) as $i => $k) if (is_array($k) && isset($k['id'])){
      $extra = self::sobra($k, ['name', 'color', 'group', 'pote', 'parent', 'archived']);
      if (array_key_exists('parent', $k) && $k['parent'] === null) $extra['__parentNull'] = true;   // diferença entre "parent: null" e sem parent
      $ins->execute([$wid, (string)$k['id'], $i, self::texto($k['parent'] ?? null, 64), self::texto($k['name'] ?? null, 80), self::texto($k['color'] ?? null, 16),
        self::texto($k['group'] ?? null, 8), self::texto($k['pote'] ?? null, 32), self::bool($k['archived'] ?? null), self::json($extra)]);
    }
    $ins = $this->db->prepare("INSERT INTO mmr_projeto (carteira_id, id, ordem, nome, cor, arquivado, extra) VALUES (?,?,?,?,?,?,?)");
    foreach (array_values((array)($d['projects'] ?? [])) as $i => $p) if (is_array($p) && isset($p['id']))
      $ins->execute([$wid, (string)$p['id'], $i, self::texto($p['name'] ?? null, 80), self::texto($p['color'] ?? null, 16), self::bool($p['archived'] ?? null),
        self::json(self::sobra($p, ['name', 'color', 'archived']))]);
    // marca quais listas existiam (mesmo vazias), para devolver o documento igual
    $listas = array_values(array_filter(['members', 'categories', 'projects'], fn($k) => array_key_exists($k, $d)));
    $this->db->prepare("UPDATE mmr_carteira SET config = JSON_SET(COALESCE(config, '{}'), '$.__listas', JSON_EXTRACT(?, '$')) WHERE id = ?")->execute([json_encode($listas), $wid]);
  }
  public function lerCarteira(string $wid): ?array {
    $q = $this->db->prepare("SELECT * FROM mmr_carteira WHERE id = ? AND apagado = 0"); $q->execute([$wid]); $r = $q->fetch(); if (!$r) return null;
    $cfg = self::dejson($r['config']); $listas = $cfg['__listas'] ?? ['members', 'categories', 'projects']; unset($cfg['__listas']);
    $d = self::montar(['name' => $r['nome'], 'type' => $r['tipo'], 'monthStart' => self::i($r['dia_inicio']), 'defaultSplit' => $r['divisao_padrao'], 'modelo' => $r['modelo_divisao'] ?? null, 'createdAt' => self::i($r['criado'])], $cfg);
    $pq = $this->db->prepare("SELECT * FROM mmr_pote WHERE carteira_id = ? ORDER BY modelo, ordem"); $pq->execute([$wid]);
    foreach ($pq->fetchAll() as $pt){ $campo = array_search($pt['modelo'], self::MODELOS_POTE, true); if (!$campo) continue;
      $d[$campo][] = self::montar(['id' => $pt['id'], 'name' => $pt['nome'], 'color' => $pt['cor'], 'pct' => (float)$pt['pct'], 'guardar' => (bool)$pt['guardar']], self::dejson($pt['extra'])); }
    $ms = $this->db->prepare("SELECT * FROM mmr_carteira_membro WHERE carteira_id = ? ORDER BY ordem"); $ms->execute([$wid]);
    $membros = array_map(fn($m) => self::montar(['id' => $m['id'], 'name' => $m['nome'], 'color' => $m['cor'], 'weight' => self::f($m['peso']), 'income' => self::f($m['renda']),
      'uid' => $m['usuario_id'], 'archived' => self::b($m['arquivado'])], self::dejson($m['extra'])), $ms->fetchAll());
    $cs = $this->db->prepare("SELECT * FROM mmr_categoria WHERE carteira_id = ? ORDER BY ordem"); $cs->execute([$wid]);
    $cats = array_map(function($k){ $x = self::dejson($k['extra']); $pn = !empty($x['__parentNull']); unset($x['__parentNull']);
      $o = self::montar(['id' => $k['id'], 'name' => $k['nome'], 'color' => $k['cor'], 'group' => $k['grupo'], 'pote' => $k['pote'] ?? null, 'parent' => $k['pai_id'], 'archived' => self::b($k['arquivada'])], $x);
      if ($pn && !isset($o['parent'])) $o['parent'] = null; return $o; }, $cs->fetchAll());
    $ps = $this->db->prepare("SELECT * FROM mmr_projeto WHERE carteira_id = ? ORDER BY ordem"); $ps->execute([$wid]);
    $projs = array_map(fn($p) => self::montar(['id' => $p['id'], 'name' => $p['nome'], 'color' => $p['cor'], 'archived' => self::b($p['arquivado'])], self::dejson($p['extra'])), $ps->fetchAll());
    foreach (['members' => $membros, 'categories' => $cats, 'projects' => $projs] as $k => $v) if ($v || in_array($k, $listas, true)) $d[$k] = $v;
    return $d;
  }

  /* =========================================================== movimentação */
  private const MOV = ['kind', 'amount', 'date', 'desc', 'note', 'cat', 'project', 'conta', 'recurringId', 'createdAt',
    'paidBy', 'receivedBy', 'splitMode', 'shares', 'pay', 'installment', 'bill', 'paid', 'due', 'from', 'to', 'contaDestino'];
  private function gravarMov(string $id, string $wid, array $d, string $uid, int $seq): void {
    $kind = (string)($d['kind'] ?? 'expense'); $tipo = self::TIPO_MOV[$kind] ?? null;
    if (!$tipo) throw new ErroApi(400, 'Tipo de lançamento desconhecido.');
    $valor = self::num($d['amount'] ?? null); if ($valor === null) throw new ErroApi(400, 'Lançamento sem valor.');
    $q = $this->db->prepare("SELECT carteira_id FROM mmr_movimentacao WHERE id = ?"); $q->execute([$id]); $outra = $q->fetchColumn();
    if ($outra !== false && $outra !== $wid) throw new ErroApi(409, 'Esse lançamento pertence a outra carteira.');
    $extra = self::sobra($d, self::MOV);
    if (!array_key_exists('kind', $d)) $extra['__semKind'] = true;
    $cat = in_array($kind, ['expense', 'aporte'], true) ? self::texto($d['cat'] ?? null, 64) : null;
    if ($kind === 'income' || $kind === 'settle'){ if (array_key_exists('cat', $d) && $kind === 'settle') $extra['cat'] = $d['cat']; }
    $membro = $kind === 'income' ? ($d['receivedBy'] ?? null) : ($kind === 'settle' ? ($d['from'] ?? null) : ($d['paidBy'] ?? null));
    if ($kind !== 'expense'){ foreach (['shares', 'splitMode', 'pay', 'installment', 'bill', 'paid', 'due'] as $k) if (array_key_exists($k, $d)) $extra[$k] = $d[$k]; }
    if ($kind !== 'expense' && $kind !== 'aporte' && array_key_exists('paidBy', $d)) $extra['paidBy'] = $d['paidBy'];
    if ($kind !== 'income' && array_key_exists('receivedBy', $d)) $extra['receivedBy'] = $d['receivedBy'];
    if ($kind !== 'settle'){ foreach (['from', 'to'] as $k) if (array_key_exists($k, $d)) $extra[$k] = $d[$k]; }
    if ($kind !== 'transfer' && array_key_exists('contaDestino', $d)) $extra['contaDestino'] = $d['contaDestino'];
    if ($kind === 'transfer' && array_key_exists('cat', $d)) $extra['cat'] = $d['cat'];
    $this->db->prepare("INSERT INTO mmr_movimentacao (id, carteira_id, tipo, valor, data, descricao, observacao, categoria_id, projeto_id, conta_banco_id, membro_id, recorrencia_id, extra,
        criado, atualizado, seq, versao, apagado, autor_usuario_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?)
      ON DUPLICATE KEY UPDATE tipo = VALUES(tipo), valor = VALUES(valor), data = VALUES(data), descricao = VALUES(descricao), observacao = VALUES(observacao),
        categoria_id = VALUES(categoria_id), projeto_id = VALUES(projeto_id), conta_banco_id = VALUES(conta_banco_id), membro_id = VALUES(membro_id),
        recorrencia_id = VALUES(recorrencia_id), extra = VALUES(extra), criado = VALUES(criado), atualizado = VALUES(atualizado), seq = VALUES(seq),
        versao = versao + 1, apagado = 0, autor_usuario_id = VALUES(autor_usuario_id)")
      ->execute([$id, $wid, $tipo, $valor, self::data($d['date'] ?? null), self::texto($d['desc'] ?? null), self::texto($d['note'] ?? null, 65000), $cat,
        self::texto($d['project'] ?? null, 64), self::texto($d['conta'] ?? null, 64), self::texto($membro, 64), self::texto($d['recurringId'] ?? null, 64),
        self::json($extra), self::inteiro($d['createdAt'] ?? null), self::agora(), $seq, $uid]);
    if (isset($d['date']) && self::data($d['date']) === null) $this->marcarExtra($id, 'date', $d['date']);
    foreach (['mmr_entrada', 'mmr_saida', 'mmr_investimento', 'mmr_acerto', 'mmr_transferencia'] as $t) $this->db->prepare("DELETE FROM $t WHERE movimentacao_id = ?")->execute([$id]);
    if ($tipo === 'saida'){
      $inst = is_array($d['installment'] ?? null) ? $d['installment'] : null;
      $this->db->prepare("INSERT INTO mmr_saida (movimentacao_id, pago_por_membro, forma_pagamento, modo_divisao, parcela_grupo, parcela_n, parcela_de, conta_a_pagar, pago, vencimento) VALUES (?,?,?,?,?,?,?,?,?,?)")
        ->execute([$id, self::texto($d['paidBy'] ?? null, 64), self::texto($d['pay'] ?? null, 16), self::texto($d['splitMode'] ?? null, 12), self::texto($inst['group'] ?? null, 64),
          self::inteiro($inst['n'] ?? null), self::inteiro($inst['of'] ?? null), self::bool($d['bill'] ?? null), self::bool($d['paid'] ?? null), self::data($d['due'] ?? null)]);
      if ($inst){ $ie = array_diff_key($inst, ['group' => 1, 'n' => 1, 'of' => 1]); if ($ie) $this->marcarExtra($id, '__installmentExtra', $ie); }
      if (array_key_exists('shares', $d)){
        $sh = is_array($d['shares']) ? $d['shares'] : [];
        $ins = $this->db->prepare("INSERT INTO mmr_saida_divisao (movimentacao_id, membro_id, percentual, valor) VALUES (?,?,?,?)");
        // valor de cada parte em centavos; a diferença do arredondamento vai para a última parte (a soma bate com o total)
        $partes = []; foreach ($sh as $mid => $pct) $partes[(string)$mid] = round($valor * (float)$pct / 100, 2);
        $somaPct = array_sum(array_map('floatval', $sh));
        if ($partes && abs($somaPct - 100) < 0.01){ $ult = array_key_last($partes); $partes[$ult] = round($valor - (array_sum($partes) - $partes[$ult]), 2); }
        foreach ($sh as $mid => $pct) $ins->execute([$id, (string)$mid, (float)$pct, $partes[(string)$mid]]);
        if (!$sh) $this->marcarExtra($id, '__sharesVazio', true);
      }
    } elseif ($tipo === 'entrada'){
      $this->db->prepare("INSERT INTO mmr_entrada (movimentacao_id, recebido_por_membro, fonte) VALUES (?,?,?)")->execute([$id, self::texto($d['receivedBy'] ?? null, 64), self::texto($d['cat'] ?? null, 32)]);
    } elseif ($tipo === 'investimento'){
      $this->db->prepare("INSERT INTO mmr_investimento (movimentacao_id, aportado_por_membro) VALUES (?,?)")->execute([$id, self::texto($d['paidBy'] ?? null, 64)]);
    } elseif ($tipo === 'acerto'){
      $this->db->prepare("INSERT INTO mmr_acerto (movimentacao_id, de_membro, para_membro) VALUES (?,?,?)")->execute([$id, self::texto($d['from'] ?? null, 64), self::texto($d['to'] ?? null, 64)]);
    } elseif ($tipo === 'transferencia'){
      $this->db->prepare("INSERT INTO mmr_transferencia (movimentacao_id, conta_origem_id, conta_destino_id) VALUES (?,?,?)")->execute([$id, self::texto($d['conta'] ?? null, 64), self::texto($d['contaDestino'] ?? null, 64)]);
    }
  }
  private function marcarExtra(string $id, string $k, $v): void {
    $this->db->prepare("UPDATE mmr_movimentacao SET extra = JSON_SET(COALESCE(extra, '{}'), ?, JSON_EXTRACT(?, '$')) WHERE id = ?")->execute(['$."' . $k . '"', json_encode($v, JSON_UNESCAPED_UNICODE), $id]);
  }
  public function lerMov(string $id, string $wid): ?array {
    $q = $this->db->prepare("SELECT m.*, s.pago_por_membro, s.forma_pagamento, s.modo_divisao, s.parcela_grupo, s.parcela_n, s.parcela_de, s.conta_a_pagar, s.pago, s.vencimento,
        e.recebido_por_membro, e.fonte, i.aportado_por_membro, a.de_membro, a.para_membro, t.conta_destino_id
      FROM mmr_movimentacao m LEFT JOIN mmr_saida s ON s.movimentacao_id = m.id LEFT JOIN mmr_entrada e ON e.movimentacao_id = m.id
      LEFT JOIN mmr_investimento i ON i.movimentacao_id = m.id LEFT JOIN mmr_acerto a ON a.movimentacao_id = m.id LEFT JOIN mmr_transferencia t ON t.movimentacao_id = m.id
      WHERE m.id = ? AND m.carteira_id = ? AND m.apagado = 0");
    $q->execute([$id, $wid]); $r = $q->fetch(); if (!$r) return null;
    $x = self::dejson($r['extra']); $kind = array_search($r['tipo'], self::TIPO_MOV, true) ?: 'expense';
    $semKind = !empty($x['__semKind']); $instExtra = $x['__installmentExtra'] ?? []; $sharesVazio = !empty($x['__sharesVazio']);
    unset($x['__semKind'], $x['__installmentExtra'], $x['__sharesVazio']);
    $base = ['kind' => $semKind ? null : $kind, 'amount' => (float)$r['valor'], 'date' => $r['data'], 'desc' => $r['descricao'], 'note' => $r['observacao'],
      'project' => $r['projeto_id'], 'conta' => $r['conta_banco_id'], 'recurringId' => $r['recorrencia_id'], 'createdAt' => self::i($r['criado'])];
    if ($r['tipo'] === 'saida'){
      $base += ['cat' => $r['categoria_id'], 'paidBy' => $r['pago_por_membro'], 'splitMode' => $r['modo_divisao'], 'pay' => $r['forma_pagamento'],
        'bill' => self::b($r['conta_a_pagar']), 'paid' => self::b($r['pago']), 'due' => $r['vencimento']];
      if ($r['parcela_grupo'] !== null || $r['parcela_n'] !== null) $base['installment'] = self::montar(['group' => $r['parcela_grupo'], 'n' => self::i($r['parcela_n']), 'of' => self::i($r['parcela_de'])], $instExtra);
      $ds = $this->db->prepare("SELECT membro_id, percentual FROM mmr_saida_divisao WHERE movimentacao_id = ?"); $ds->execute([$id]); $sh = [];
      foreach ($ds->fetchAll() as $dv) $sh[$dv['membro_id']] = (float)$dv['percentual'];
      if ($sh || $sharesVazio) $base['shares'] = $sh ?: new stdClass();
    } elseif ($r['tipo'] === 'entrada') $base += ['cat' => $r['fonte'], 'receivedBy' => $r['recebido_por_membro']];
    elseif ($r['tipo'] === 'investimento') $base += ['cat' => $r['categoria_id'], 'paidBy' => $r['aportado_por_membro']];
    elseif ($r['tipo'] === 'acerto') $base += ['from' => $r['de_membro'], 'to' => $r['para_membro']];
    elseif ($r['tipo'] === 'transferencia') $base += ['contaDestino' => $r['conta_destino_id']];
    return self::montar($base, $x);
  }

  /* =========================================================== recorrência */
  private const REC = ['kind', 'amount', 'desc', 'freq', 'start', 'end', 'generatedUntil'];
  private function gravarRec(string $id, string $wid, array $d, string $uid, int $seq): void {
    $modelo = self::sobra($d, self::REC);
    foreach (['start', 'end', 'generatedUntil'] as $k) if (array_key_exists($k, $d) && ($d[$k] === null || self::data($d[$k]) === null)) $modelo['__' . $k] = $d[$k];
    if (array_key_exists('kind', $d) && !isset(self::TIPO_MOV[(string)$d['kind']])) $modelo['__kind'] = $d['kind'];
    if (!array_key_exists('kind', $d)) $modelo['__semKind'] = true;
    $this->db->prepare("INSERT INTO mmr_recorrencia (id, carteira_id, tipo, valor, descricao, frequencia, inicio, fim, gerado_ate, modelo, criado, atualizado, seq, versao, apagado, autor_usuario_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?)
      ON DUPLICATE KEY UPDATE tipo = VALUES(tipo), valor = VALUES(valor), descricao = VALUES(descricao), frequencia = VALUES(frequencia), inicio = VALUES(inicio),
        fim = VALUES(fim), gerado_ate = VALUES(gerado_ate), modelo = VALUES(modelo), atualizado = VALUES(atualizado), seq = VALUES(seq), versao = versao + 1, apagado = 0,
        autor_usuario_id = VALUES(autor_usuario_id)")
      ->execute([$id, $wid, self::TIPO_MOV[(string)($d['kind'] ?? 'expense')] ?? 'saida', self::num($d['amount'] ?? null), self::texto($d['desc'] ?? null), self::texto($d['freq'] ?? null, 12),
        self::data($d['start'] ?? null), self::data($d['end'] ?? null), self::data($d['generatedUntil'] ?? null), self::json($modelo), self::inteiro($d['createdAt'] ?? null), self::agora(), $seq, $uid]);
  }
  public function lerRec(string $id, string $wid): ?array {
    $q = $this->db->prepare("SELECT * FROM mmr_recorrencia WHERE id = ? AND carteira_id = ? AND apagado = 0"); $q->execute([$id, $wid]); $r = $q->fetch(); if (!$r) return null;
    $m = self::dejson($r['modelo']); $d = [];
    $kind = array_key_exists('__kind', $m) ? $m['__kind'] : (array_search($r['tipo'], self::TIPO_MOV, true) ?: 'expense');
    if (empty($m['__semKind'])) $d['kind'] = $kind;
    foreach (['amount' => self::f($r['valor']), 'desc' => $r['descricao'], 'freq' => $r['frequencia'], 'start' => $r['inicio'], 'end' => $r['fim'], 'generatedUntil' => $r['gerado_ate']] as $k => $v) if ($v !== null) $d[$k] = $v;
    foreach (['start', 'end', 'generatedUntil'] as $k) if (array_key_exists('__' . $k, $m)){ $d[$k] = $m['__' . $k]; unset($m['__' . $k]); }
    unset($m['__kind'], $m['__semKind']);
    return $d + $m;
  }

  /* =========================================================== perfil */
  private const PERFIL = ['nome', 'salario', 'outras', 'diaPagto', 'alertaPct', 'contaPadrao'];
  private function gravarPerfil(string $dono, array $d, string $uid, int $seq): void {
    if ($dono !== $uid) throw new ErroApi(403, 'Só dá para alterar o próprio perfil.');
    $this->db->prepare("INSERT INTO mmr_perfil_renda (usuario_id, nome, salario, outras, dia_pagto, alerta_pct, conta_padrao_id, extra, criado, atualizado, seq, versao, apagado, autor_usuario_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,1,0,?)
      ON DUPLICATE KEY UPDATE nome = VALUES(nome), salario = VALUES(salario), outras = VALUES(outras), dia_pagto = VALUES(dia_pagto), alerta_pct = VALUES(alerta_pct),
        conta_padrao_id = VALUES(conta_padrao_id), extra = VALUES(extra), atualizado = VALUES(atualizado), seq = VALUES(seq), versao = versao + 1, apagado = 0,
        autor_usuario_id = VALUES(autor_usuario_id)")
      ->execute([$dono, self::texto($d['nome'] ?? null, 80), self::num($d['salario'] ?? null), self::num($d['outras'] ?? null), self::inteiro($d['diaPagto'] ?? null),
        self::inteiro($d['alertaPct'] ?? null), self::texto($d['contaPadrao'] ?? null, 64), self::json(self::sobra($d, self::PERFIL)), self::agora(), self::agora(), $seq, $uid]);
  }
  public function lerPerfil(string $dono): ?array {
    $q = $this->db->prepare("SELECT * FROM mmr_perfil_renda WHERE usuario_id = ? AND apagado = 0"); $q->execute([$dono]); $r = $q->fetch(); if (!$r) return null;
    return self::montar(['nome' => $r['nome'], 'salario' => self::f($r['salario']), 'outras' => self::f($r['outras']), 'diaPagto' => self::i($r['dia_pagto']),
      'alertaPct' => self::i($r['alerta_pct']), 'contaPadrao' => $r['conta_padrao_id']], self::dejson($r['extra']));
  }

  /* =========================================================== conta bancária */
  private const CONTA = ['nome', 'banco', 'compe', 'tipo', 'saldoInicial', 'dono', 'carteira', 'cor', 'arquivada', 'criado'];
  /** Pessoal: só o dono altera. Conjunta: quem enxerga a carteira altera. */
  private function exigirDonoConta(string $id, string $uid): void {
    $q = $this->db->prepare("SELECT usuario_id, carteira_id FROM mmr_conta_banco WHERE id = ?"); $q->execute([$id]); $r = $q->fetch(); if (!$r) return;
    if ($r['usuario_id'] !== null && $r['usuario_id'] !== $uid) throw new ErroApi(403, 'Essa conta é de outra pessoa.');
    if ($r['carteira_id'] !== null && !in_array($r['carteira_id'], $this->carteirasVisiveis($uid), true)) throw new ErroApi(403, 'Sem permissão para essa conta.');
  }
  private function gravarConta(string $id, array $d, string $uid, int $seq): void {
    $this->exigirDonoConta($id, $uid);
    $dono = $d['dono'] ?? null; $cart = $d['carteira'] ?? null;
    if (!$dono && !$cart) $dono = $uid;   // sem nada dito, é pessoal de quem criou
    if ($dono && $dono !== $uid) throw new ErroApi(403, 'Só dá para criar contas pessoais para você mesmo.');
    if ($cart && !in_array($cart, $this->carteirasVisiveis($uid), true)) throw new ErroApi(403, 'Carteira da conta conjunta não encontrada.');
    $this->db->prepare("INSERT INTO mmr_conta_banco (id, usuario_id, carteira_id, nome, banco, compe, tipo, saldo_inicial, cor, arquivada, extra, criado, atualizado, seq, versao, apagado, autor_usuario_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?)
      ON DUPLICATE KEY UPDATE usuario_id = VALUES(usuario_id), carteira_id = VALUES(carteira_id), nome = VALUES(nome), banco = VALUES(banco), compe = VALUES(compe), tipo = VALUES(tipo),
        saldo_inicial = VALUES(saldo_inicial), cor = VALUES(cor), arquivada = VALUES(arquivada), extra = VALUES(extra), atualizado = VALUES(atualizado), seq = VALUES(seq),
        versao = versao + 1, apagado = 0, autor_usuario_id = VALUES(autor_usuario_id)")
      ->execute([$id, $cart ? null : $dono, $cart ?: null, self::texto($d['nome'] ?? null, 80), self::texto($d['banco'] ?? null, 80), self::texto(isset($d['compe']) ? preg_replace('/\D/', '', (string)$d['compe']) : null, 8), self::texto($d['tipo'] ?? null, 16),
        self::num($d['saldoInicial'] ?? null) ?? 0, self::texto($d['cor'] ?? null, 16), self::bool($d['arquivada'] ?? null), self::json(self::sobra($d, self::CONTA)),
        self::inteiro($d['criado'] ?? null) ?? self::agora(), self::agora(), $seq, $uid]);
  }
  public function lerConta(string $id, string $uid): ?array {
    $q = $this->db->prepare("SELECT * FROM mmr_conta_banco WHERE id = ? AND apagado = 0"); $q->execute([$id]); $r = $q->fetch(); if (!$r) return null;
    if ($r['usuario_id'] !== null && $r['usuario_id'] !== $uid) return null;
    if ($r['carteira_id'] !== null && !in_array($r['carteira_id'], $this->carteirasVisiveis($uid), true)) return null;
    return self::montar(['nome' => $r['nome'], 'banco' => $r['banco'], 'compe' => $r['compe'] ?? null, 'tipo' => $r['tipo'], 'saldoInicial' => (float)$r['saldo_inicial'], 'dono' => $r['usuario_id'],
      'carteira' => $r['carteira_id'], 'cor' => $r['cor'], 'arquivada' => self::b($r['arquivada']), 'criado' => self::i($r['criado'])], self::dejson($r['extra']));
  }

  /* =========================================================== (v3.2.0) lançamentos sem conta */
  /** Varre o banco: lançamentos de quem está logado que ainda não têm conta (ignora saque/transferência, cartão de crédito,
      previstos e apagados). "De quem está logado" = a pessoa da carteira ligada ao login; na carteira individual ou privada, o dono.
      Devolve {total, porCarteira: {wid: n}}. Mesma regra do filtro "Sem conta" do Extrato. */
  public function semContaDe(string $uid): array {
    $vis = $this->carteirasVisiveis($uid); if (!$vis) return ['total' => 0, 'porCarteira' => []];
    $in = implode(',', array_fill(0, count($vis), '?'));
    $q = $this->db->prepare("SELECT m.carteira_id AS wid, COUNT(*) AS n
      FROM mmr_movimentacao m JOIN mmr_carteira c ON c.id = m.carteira_id
      LEFT JOIN mmr_saida s ON s.movimentacao_id = m.id
      LEFT JOIN mmr_carteira_membro mb ON mb.carteira_id = m.carteira_id AND mb.id = m.membro_id
      WHERE m.apagado = 0 AND m.carteira_id IN ($in) AND m.conta_banco_id IS NULL AND m.tipo <> 'transferencia'
        AND NOT (m.tipo = 'saida' AND COALESCE(s.forma_pagamento, '') = 'credito')
        AND (mb.usuario_id = ? OR (mb.usuario_id IS NULL AND (c.tipo = 'individual' OR c.privada = 1) AND c.dono_usuario_id = ?))
      GROUP BY m.carteira_id");
    $q->execute(array_merge($vis, [$uid, $uid]));
    $por = []; $total = 0;
    foreach ($q->fetchAll() as $r){ $por[$r['wid']] = (int)$r['n']; $total += (int)$r['n']; }
    return ['total' => $total, 'porCarteira' => $por];
  }

  /* =========================================================== (v2.2.0) dinheiro em espécie e conta obrigatória */
  /** Garante que o usuário tenha a conta "Dinheiro em mãos" (tipo dinheiro): é para onde vai o saque e de onde
      saem os gastos pagos em dinheiro. A pessoa pode renomear (Bolso, Bolsa…). Devolve [id, criou]. */
  public function garantirDinheiro(string $uid): array {
    $q = $this->db->prepare("SELECT id FROM mmr_conta_banco WHERE usuario_id = ? AND tipo = 'dinheiro' AND apagado = 0 ORDER BY criado, id LIMIT 1"); $q->execute([$uid]);
    $id = $q->fetchColumn(); if ($id) return [$id, false];
    $id = 'din-' . $uid;
    $this->gravarConta($id, ['nome' => 'Dinheiro em mãos', 'tipo' => 'dinheiro', 'saldoInicial' => 0, 'dono' => $uid, 'criado' => self::agora()], $uid, $this->proximoSeq());
    return [$id, true];
  }
  /** Conta bancária padrão do usuário para ligar lançamentos antigos: a do perfil ou, se não houver, a primeira
      conta pessoal que não seja dinheiro nem cartão de crédito. */
  private function contaPadraoDe(string $uid): ?string {
    $q = $this->db->prepare("SELECT c.id FROM mmr_perfil_renda p JOIN mmr_conta_banco c ON c.id = p.conta_padrao_id
      WHERE p.usuario_id = ? AND c.apagado = 0 AND COALESCE(c.tipo, '') NOT IN ('dinheiro', 'cartao')"); $q->execute([$uid]);
    $id = $q->fetchColumn(); if ($id) return $id;
    $q = $this->db->prepare("SELECT id FROM mmr_conta_banco WHERE usuario_id = ? AND apagado = 0 AND COALESCE(arquivada, 0) = 0
      AND COALESCE(tipo, '') NOT IN ('dinheiro', 'cartao') ORDER BY criado, id LIMIT 1"); $q->execute([$uid]);
    return $q->fetchColumn() ?: null;
  }
  /** Migração da v2.2.0 (uma vez só): cria o "Dinheiro em mãos" de cada usuário e liga os lançamentos antigos sem conta:
      pago em dinheiro → Dinheiro em mãos de quem pagou; cartão de crédito → fica sem conta (exceção);
      o resto → conta padrão de quem pagou. Quem não tem conta bancária fica sem conta e o app pede para revisar.
      Antes de mexer, salva as tabelas num backup. Devolve o resumo ou null se já foi feita. */
  public function migrarContas220(Backup $backup): ?array {
    $this->db->exec("CREATE TABLE IF NOT EXISTS mmr_meta (chave VARCHAR(40) PRIMARY KEY, valor VARCHAR(255) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    if ($this->db->query("SELECT 1 FROM mmr_meta WHERE chave = 'migracao_220'")->fetchColumn()) return null;
    $semConta = "m.apagado = 0 AND m.conta_banco_id IS NULL AND m.tipo <> 'transferencia'";
    $total = (int)$this->db->query("SELECT COUNT(*) FROM mmr_movimentacao m WHERE $semConta")->fetchColumn();
    $res = ['quando' => date('Y-m-d H:i:s'), 'contasDinheiro' => 0, 'analisados' => $total, 'dinheiro' => 0, 'padrao' => 0, 'credito' => 0, 'semConta' => 0, 'semDono' => 0,
      'recorrentes' => 0, 'backup' => null, 'porUsuario' => []];
    if ($total > 0) $res['backup'] = basename($backup->salvarTabelas(['mmr_conta_banco', 'mmr_movimentacao', 'mmr_recorrencia', 'mmr_perfil_renda'], 'antes-v2.2.0'));
    $din = []; $pad = [];
    foreach ($this->db->query("SELECT id FROM mmr_usuario")->fetchAll(PDO::FETCH_COLUMN) as $u){
      [$din[$u], $criou] = $this->garantirDinheiro($u); if ($criou) $res['contasDinheiro']++;
      $pad[$u] = $this->contaPadraoDe($u);
      $res['porUsuario'][$u] = ['dinheiro' => 0, 'padrao' => 0, 'credito' => 0, 'semConta' => 0];
    }
    // quem é o dono do lançamento: o login ligado à pessoa; numa carteira privada ou individual, o dono da carteira
    $dono = function(?string $uidMembro, $privada, ?string $donoCart, ?string $tipoCart) use ($din){
      $u = $uidMembro ?: (((int)$privada || $tipoCart === 'individual') ? $donoCart : null);
      return ($u && isset($din[$u])) ? $u : null;
    };
    $escolher = function(?string $u, ?string $pay) use ($din, $pad, &$res){
      if (!$u){ $res['semDono']++; return null; }
      if ($pay === 'credito'){ $res['credito']++; $res['porUsuario'][$u]['credito']++; return null; }
      if ($pay === 'dinheiro'){ $res['dinheiro']++; $res['porUsuario'][$u]['dinheiro']++; return $din[$u]; }
      if ($pad[$u]){ $res['padrao']++; $res['porUsuario'][$u]['padrao']++; return $pad[$u]; }
      $res['semConta']++; $res['porUsuario'][$u]['semConta']++; return null;
    };
    $q = $this->db->query("SELECT m.id, s.forma_pagamento, mb.usuario_id AS uid_membro, c.privada, c.dono_usuario_id, c.tipo AS tipo_cart
      FROM mmr_movimentacao m JOIN mmr_carteira c ON c.id = m.carteira_id LEFT JOIN mmr_saida s ON s.movimentacao_id = m.id
      LEFT JOIN mmr_carteira_membro mb ON mb.carteira_id = m.carteira_id AND mb.id = m.membro_id WHERE $semConta");
    $upd = $this->db->prepare("UPDATE mmr_movimentacao SET conta_banco_id = ?, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?");
    foreach ($q->fetchAll() as $r){
      $conta = $escolher($dono($r['uid_membro'], $r['privada'], $r['dono_usuario_id'], $r['tipo_cart']), $r['forma_pagamento']);
      if ($conta) $upd->execute([$conta, $this->proximoSeq(), self::agora(), $r['id']]);
    }
    // recorrências: o modelo também ganha a conta, para os próximos lançamentos já virem ligados
    $q = $this->db->query("SELECT r.id, r.carteira_id, r.tipo, r.modelo, c.privada, c.dono_usuario_id, c.tipo AS tipo_cart FROM mmr_recorrencia r
      JOIN mmr_carteira c ON c.id = r.carteira_id WHERE r.apagado = 0 AND r.tipo <> 'transferencia'");
    $mb = $this->db->prepare("SELECT usuario_id FROM mmr_carteira_membro WHERE carteira_id = ? AND id = ?");
    $updR = $this->db->prepare("UPDATE mmr_recorrencia SET modelo = ?, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?");
    foreach ($q->fetchAll() as $r){
      $m = self::dejson($r['modelo']); if (!empty($m['conta'])) continue;
      $membro = $r['tipo'] === 'entrada' ? ($m['receivedBy'] ?? null) : ($r['tipo'] === 'acerto' ? ($m['from'] ?? null) : ($m['paidBy'] ?? null));
      $uidM = null; if ($membro){ $mb->execute([$r['carteira_id'], $membro]); $uidM = $mb->fetchColumn() ?: null; }
      $u = $dono($uidM, $r['privada'], $r['dono_usuario_id'], $r['tipo_cart']); if (!$u) continue;
      $pay = $m['pay'] ?? null; $conta = $pay === 'credito' ? null : ($pay === 'dinheiro' ? $din[$u] : $pad[$u]);
      if (!$conta) continue;
      $m['conta'] = $conta; $updR->execute([json_encode($m, JSON_UNESCAPED_UNICODE), $this->proximoSeq(), self::agora(), $r['id']]); $res['recorrentes']++;
    }
    return $res;
  }

  /* =========================================================== (v3.0.0) renda real */
  /** Receitas lançadas (já efetivas) por pessoa e por dia, para quem divide carteira comigo e para mim.
      Só totais: nenhum detalhe das carteiras privadas dos outros sai daqui. Base das metas 50/30/20 e da "com Razão %". */
  public function entradasReais(string $uid, string $desde): array {
    $q = $this->db->prepare("SELECT DISTINCT mb2.usuario_id FROM mmr_carteira_membro mb1 JOIN mmr_carteira c ON c.id = mb1.carteira_id AND c.apagado = 0
      JOIN mmr_carteira_membro mb2 ON mb2.carteira_id = mb1.carteira_id WHERE mb1.usuario_id = ? AND mb2.usuario_id IS NOT NULL");
    $q->execute([$uid]); $uids = array_values(array_unique(array_merge([$uid], $q->fetchAll(PDO::FETCH_COLUMN))));
    $in = implode(',', array_fill(0, count($uids), '?'));
    $q = $this->db->prepare("SELECT mb.usuario_id AS uid, m.data, SUM(m.valor) AS total
      FROM mmr_movimentacao m JOIN mmr_entrada e ON e.movimentacao_id = m.id JOIN mmr_carteira c ON c.id = m.carteira_id AND c.apagado = 0
      JOIN mmr_carteira_membro mb ON mb.carteira_id = m.carteira_id
        AND (mb.id = e.recebido_por_membro OR (e.recebido_por_membro IS NULL AND (c.privada = 1 OR c.tipo = 'individual')))
      WHERE m.apagado = 0 AND m.tipo = 'entrada' AND m.data IS NOT NULL AND m.data >= ? AND m.data <= CURDATE() AND mb.usuario_id IN ($in)
      GROUP BY mb.usuario_id, m.data ORDER BY m.data");
    $q->execute(array_merge([$desde], $uids));
    return ['usuarios' => $uids, 'entradas' => array_map(fn($r) => ['u' => $r['uid'], 'd' => $r['data'], 'v' => (float)$r['total']], $q->fetchAll())];
  }

  /* =========================================================== (v2.3.0) excluir a própria conta */
  /** Carteiras do usuário: "minhas" somem inteiras (privadas dele e individuais dele); "compartilhadas" ficam com os outros. */
  private function carteirasDoUsuario(string $uid): array {
    $q = $this->db->prepare("SELECT c.id, c.nome, c.tipo, c.privada, c.dono_usuario_id,
        (SELECT mb.id FROM mmr_carteira_membro mb WHERE mb.carteira_id = c.id AND mb.usuario_id = ? LIMIT 1) AS meu_membro
      FROM mmr_carteira c WHERE c.apagado = 0 AND ((c.privada = 1 AND c.dono_usuario_id = ?) OR (c.privada = 0 AND (c.dono_usuario_id = ?
        OR EXISTS (SELECT 1 FROM mmr_carteira_membro mb WHERE mb.carteira_id = c.id AND mb.usuario_id = ?))))");
    $q->execute([$uid, $uid, $uid, $uid]);
    $minhas = []; $comp = [];
    foreach ($q->fetchAll() as $r){ if ((int)$r['privada'] === 1 || $r['tipo'] === 'individual') $minhas[] = $r; else $comp[] = $r; }
    return [$minhas, $comp];
  }
  /** Outras pessoas com login numa carteira (id do usuário e nome), para passar a carteira adiante */
  private function outrosDaCarteira(string $wid, string $uid): array {
    $q = $this->db->prepare("SELECT mb.usuario_id AS id, mb.nome FROM mmr_carteira_membro mb JOIN mmr_usuario u ON u.id COLLATE utf8mb4_unicode_ci = mb.usuario_id COLLATE utf8mb4_unicode_ci
      WHERE mb.carteira_id = ? AND mb.usuario_id <> ? ORDER BY mb.ordem"); $q->execute([$wid, $uid]);
    return $q->fetchAll();
  }
  private function contar(string $sql, array $par): int { $q = $this->db->prepare($sql); $q->execute($par); return (int)$q->fetchColumn(); }
  /** O que será apagado (para o aviso antes das perguntas) */
  public function resumoExclusao(string $uid): array {
    [$minhas, $comp] = $this->carteirasDoUsuario($uid);
    $ind = array_map(fn($w) => ['nome' => $w['nome'], 'lancamentos' => $this->contar("SELECT COUNT(*) FROM mmr_movimentacao WHERE carteira_id = ? AND apagado = 0", [$w['id']])], $minhas);
    $cmp = array_map(function($w) use ($uid){
      $outros = $this->outrosDaCarteira($w['id'], $uid);
      return ['nome' => $w['nome'], 'tipo' => $w['tipo'], 'outros' => array_column($outros, 'nome'), 'souDono' => $w['dono_usuario_id'] === $uid,
        'novoDono' => $w['dono_usuario_id'] === $uid ? ($outros[0]['nome'] ?? null) : null,
        'meusLancamentos' => $w['meu_membro'] ? $this->contar("SELECT COUNT(*) FROM mmr_movimentacao WHERE carteira_id = ? AND membro_id = ? AND apagado = 0", [$w['id'], $w['meu_membro']]) : 0];
    }, $comp);
    return ['individuais' => $ind, 'compartilhadas' => $cmp,
      'contas' => $this->contar("SELECT COUNT(*) FROM mmr_conta_banco WHERE usuario_id = ? AND apagado = 0", [$uid]),
      'perfil' => $this->contar("SELECT COUNT(*) FROM mmr_perfil_renda WHERE usuario_id = ? AND apagado = 0", [$uid]) > 0];
  }
  /** Lançamento apagado nas carteiras que outros usam: some o conteúdo, fica só a marca "apagado" para os outros aparelhos saberem */
  private function lapide(string $id): void {
    foreach (['mmr_entrada', 'mmr_saida', 'mmr_investimento', 'mmr_acerto', 'mmr_transferencia'] as $t) $this->db->prepare("DELETE FROM $t WHERE movimentacao_id = ?")->execute([$id]);
    $this->db->prepare("UPDATE mmr_movimentacao SET apagado = 1, valor = 0, data = NULL, descricao = NULL, observacao = NULL, categoria_id = NULL, projeto_id = NULL,
      conta_banco_id = NULL, membro_id = NULL, recorrencia_id = NULL, extra = NULL, autor_usuario_id = NULL, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?")
      ->execute([$this->proximoSeq(), self::agora(), $id]);
  }
  private function lapideRec(string $id): void {
    $this->db->prepare("UPDATE mmr_recorrencia SET apagado = 1, valor = NULL, descricao = NULL, modelo = NULL, autor_usuario_id = NULL, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?")
      ->execute([$this->proximoSeq(), self::agora(), $id]);
  }
  /** Apaga os dados do usuário. $modo: "manter" (lançamentos dele nas compartilhadas ficam para os outros) ou "apagar" (somem).
      Carteiras individuais/privadas, contas pessoais, perfil e renda são apagados de verdade. Nas compartilhadas ele vira
      "ex-membro" (sem login) e, se era o dono, a carteira passa para outra pessoa com login. Rode dentro de uma transação. */
  public function excluirDados(string $uid, string $modo): array {
    [$minhas, $comp] = $this->carteirasDoUsuario($uid);
    $res = ['carteirasApagadas' => 0, 'lancamentosApagados' => 0, 'lancamentosMantidos' => 0, 'contasApagadas' => 0, 'carteirasPassadas' => 0];
    $contas = $this->db->prepare("SELECT id FROM mmr_conta_banco WHERE usuario_id = ?"); $contas->execute([$uid]); $minhasContas = $contas->fetchAll(PDO::FETCH_COLUMN);
    // 1) carteiras só dele: apagadas de verdade (membros, categorias, projetos, lançamentos e recorrências vão junto pelo ON DELETE CASCADE)
    foreach ($minhas as $w){
      $res['lancamentosApagados'] += $this->contar("SELECT COUNT(*) FROM mmr_movimentacao WHERE carteira_id = ? AND apagado = 0", [$w['id']]);
      $this->db->prepare("DELETE FROM mmr_conta_banco WHERE carteira_id = ?")->execute([$w['id']]);
      $this->db->prepare("DELETE FROM mmr_carteira WHERE id = ?")->execute([$w['id']]);
      $res['carteirasApagadas']++;
    }
    // 2) carteiras compartilhadas: ficam para os outros
    $in = $minhasContas ? implode(',', array_fill(0, count($minhasContas), '?')) : null;
    foreach ($comp as $w){
      $wid = $w['id']; $mid = $w['meu_membro'];
      // saques/transferências que usam as contas pessoais dele: só diziam respeito a ele
      if ($in){
        $q = $this->db->prepare("SELECT m.id FROM mmr_movimentacao m JOIN mmr_transferencia t ON t.movimentacao_id = m.id WHERE m.carteira_id = ? AND m.apagado = 0
          AND (t.conta_origem_id IN ($in) OR t.conta_destino_id IN ($in))"); $q->execute(array_merge([$wid], $minhasContas, $minhasContas));
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id){ $this->lapide($id); $res['lancamentosApagados']++; }
      }
      if ($mid && $modo === 'apagar'){
        $q = $this->db->prepare("SELECT id FROM mmr_movimentacao WHERE carteira_id = ? AND membro_id = ? AND apagado = 0"); $q->execute([$wid, $mid]);
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id){ $this->lapide($id); $res['lancamentosApagados']++; }
        $q = $this->db->prepare("SELECT id, tipo, modelo FROM mmr_recorrencia WHERE carteira_id = ? AND apagado = 0"); $q->execute([$wid]);
        foreach ($q->fetchAll() as $r){ $m = self::dejson($r['modelo']); $quem = $r['tipo'] === 'entrada' ? ($m['receivedBy'] ?? null) : ($r['tipo'] === 'acerto' ? ($m['from'] ?? null) : ($m['paidBy'] ?? null));
          if ($quem === $mid) $this->lapideRec($r['id']); }
      } elseif ($mid){
        $res['lancamentosMantidos'] += $this->contar("SELECT COUNT(*) FROM mmr_movimentacao WHERE carteira_id = ? AND membro_id = ? AND apagado = 0", [$wid, $mid]);
      }
      // lançamentos que ficam: tira a ligação com as contas pessoais dele (que vão sumir)
      if ($in){
        $q = $this->db->prepare("SELECT id FROM mmr_movimentacao WHERE carteira_id = ? AND apagado = 0 AND conta_banco_id IN ($in)"); $q->execute(array_merge([$wid], $minhasContas));
        $upd = $this->db->prepare("UPDATE mmr_movimentacao SET conta_banco_id = NULL, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?");
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) $upd->execute([$this->proximoSeq(), self::agora(), $id]);
        $q = $this->db->prepare("SELECT id, modelo FROM mmr_recorrencia WHERE carteira_id = ? AND apagado = 0"); $q->execute([$wid]);
        $updR = $this->db->prepare("UPDATE mmr_recorrencia SET modelo = ?, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?");
        foreach ($q->fetchAll() as $r){ $m = self::dejson($r['modelo']); if (!empty($m['conta']) && in_array($m['conta'], $minhasContas, true)){ unset($m['conta']); $updR->execute([json_encode($m, JSON_UNESCAPED_UNICODE), $this->proximoSeq(), self::agora(), $r['id']]); } }
      }
      // vira "ex-membro" (sem login); se era o dono, a carteira passa para a próxima pessoa com login
      if ($mid) $this->db->prepare("UPDATE mmr_carteira_membro SET usuario_id = NULL, nome = CASE WHEN nome LIKE '%(ex-membro)' THEN nome ELSE CONCAT(COALESCE(nome, 'pessoa'), ' (ex-membro)') END
        WHERE carteira_id = ? AND id = ?")->execute([$wid, $mid]);
      $novoDono = $w['dono_usuario_id'];
      if ($w['dono_usuario_id'] === $uid){ $novoDono = $this->outrosDaCarteira($wid, $uid)[0]['id'] ?? null; $res['carteirasPassadas']++; }
      $this->db->prepare("UPDATE mmr_carteira SET dono_usuario_id = ?, seq = ?, versao = versao + 1, atualizado = ? WHERE id = ?")->execute([$novoDono, $this->proximoSeq(), self::agora(), $wid]);
    }
    // 3) contas pessoais: só ele via; apagadas de verdade
    $res['contasApagadas'] = count($minhasContas);
    if ($in) $this->db->prepare("DELETE FROM mmr_conta_banco WHERE id IN ($in)")->execute($minhasContas);
    // 4) perfil e renda: os outros aparelhos usam a renda na divisão "com Razão", então fica só a marca "apagado", sem nenhum dado
    $this->db->prepare("UPDATE mmr_perfil_renda SET apagado = 1, nome = NULL, salario = NULL, outras = NULL, dia_pagto = NULL, alerta_pct = NULL, conta_padrao_id = NULL,
      extra = NULL, autor_usuario_id = NULL, seq = ?, versao = versao + 1, atualizado = ? WHERE usuario_id = ?")->execute([$this->proximoSeq(), self::agora(), $uid]);
    // 5) rastros: autoria dos registros que ficam e o histórico de sincronização
    foreach (['mmr_movimentacao', 'mmr_recorrencia', 'mmr_carteira', 'mmr_conta_banco'] as $t) $this->db->prepare("UPDATE $t SET autor_usuario_id = NULL WHERE autor_usuario_id = ?")->execute([$uid]);
    $this->db->prepare("DELETE FROM mmr_sincronizacao WHERE usuario_id = ?")->execute([$uid]);
    return $res;
  }

  /** (v2.3.0) Último usuário saiu: não sobra ninguém para ver os dados, então o banco financeiro fica vazio */
  public function limparTudo(): void {
    foreach (['mmr_carteira', 'mmr_conta_banco', 'mmr_perfil_renda', 'mmr_sincronizacao'] as $t) $this->db->exec("DELETE FROM $t");   // carteira apaga o resto em cascata
  }

  /* =========================================================== migração da tabela "documentos" (v1.x → v2.0.0) */
  /** Copia tudo de "documentos" para as tabelas mmr_, confere documento por documento e só então apaga "documentos".
      Se qualquer conferência falhar, desfaz a cópia e não apaga nada. */
  public function migrarDocumentos(Backup $backup): ?array {
    if (!$this->db->query("SHOW TABLES LIKE 'documentos'")->fetchColumn()) return null;
    $backup->salvarTabelas(array_values(array_filter(['mmr_usuario', 'documentos'], fn($t) => (bool)$this->db->query("SHOW TABLES LIKE '$t'")->fetchColumn())), 'antesv2');
    $docs = $this->db->query("SELECT caminho, dados, autor FROM documentos WHERE apagado = 0")->fetchAll();
    $ordem = ['carteira' => 0, 'perfil' => 1, 'conta' => 1, 'rec' => 2, 'mov' => 3];
    $itens = []; $ignorados = [];
    foreach ($docs as $r){ $c = self::interpretar($r['caminho']); if (!$c){ $ignorados[] = $r['caminho']; continue; } $itens[] = [$ordem[$c['tipo']], $r, $c]; }
    usort($itens, fn($a, $b) => $a[0] <=> $b[0]);
    $cont = ['carteira' => 0, 'mov' => 0, 'rec' => 0, 'perfil' => 0, 'conta' => 0, 'orfaos' => 0];
    $this->db->beginTransaction();
    try {
      foreach ($itens as [, $r, $c]){
        $doc = json_decode($r['dados'], true); if (!is_array($doc)){ $ignorados[] = $r['caminho']; continue; }
        $uid = (string)($r['autor'] ?? '');
        if (in_array($c['tipo'], ['mov', 'rec'], true) && !$this->carteiraConfere($c['wid'], $c['privada'], $c['dono'])){ $cont['orfaos']++; $ignorados[] = $r['caminho']; continue; }
        if ($c['tipo'] === 'carteira' && !isset($doc['members'])){ $ignorados[] = $r['caminho']; continue; }   // não é carteira (ex.: preferência antiga)
        if ($c['tipo'] === 'perfil') $uid = $c['uid'];
        if ($c['tipo'] === 'conta') $uid = (string)($doc['dono'] ?? $uid);
        $this->gravar($r['caminho'], $doc, $uid);
        $volta = $this->ler($r['caminho'], $uid);
        if (self::normalizar($volta) !== self::normalizar($doc)) throw new RuntimeException('Conferência falhou em ' . $r['caminho'] . ': ' . json_encode($doc, JSON_UNESCAPED_UNICODE) . ' ≠ ' . json_encode($volta, JSON_UNESCAPED_UNICODE));
        $cont[$c['tipo']]++;
      }
      // conferência dos totais: soma dos valores por carteira
      $soma = []; foreach ($itens as [, $r, $c]) if ($c['tipo'] === 'mov' && !in_array($r['caminho'], $ignorados, true)){ $d = json_decode($r['dados'], true); $soma[$c['wid']] = round(($soma[$c['wid']] ?? 0) + (float)($d['amount'] ?? 0), 2); }
      foreach ($soma as $wid => $v){ $q = $this->db->prepare("SELECT ROUND(COALESCE(SUM(valor), 0), 2) FROM mmr_movimentacao WHERE carteira_id = ? AND apagado = 0"); $q->execute([$wid]);
        if (abs((float)$q->fetchColumn() - $v) > 0.009) throw new RuntimeException("Soma da carteira $wid não confere."); }
      $this->db->commit();
    } catch (Throwable $e){
      if ($this->db->inTransaction()) $this->db->rollBack();
      error_log('[meioameio] migração v2: ' . $e->getMessage());
      throw new ErroApi(503, 'A atualização do banco para a v2.0.0 não foi concluída e nada foi alterado. Detalhe: ' . mb_substr($e->getMessage(), 0, 400));
    }
    if ($ignorados) $backup->salvarTabelas(['documentos'], 'naomigrados');
    $this->db->exec("DROP TABLE documentos");
    return $cont + ['ignorados' => count($ignorados)];
  }
  /** Forma comparável de um documento: chaves em ordem, números como float, nulos removidos */
  public static function normalizar($v){
    if (is_array($v)){
      $lista = array_is_list($v); $o = [];
      foreach ($v as $k => $x){ if ($x === null) continue; $o[$k] = self::normalizar($x); }
      if (!$lista) ksort($o); else $o = array_values($o);
      return json_encode($o, JSON_UNESCAPED_UNICODE);
    }
    if ($v instanceof stdClass) return '[]';
    if (is_int($v) || is_float($v)) return 'n' . round((float)$v, 4);
    if (is_bool($v)) return $v ? 'T' : 'F';
    return 's' . (string)$v;
  }
}
