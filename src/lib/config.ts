import { getDb } from "@/lib/db";

/**
 * Cofre de configuração em tempo de execução.
 * Credenciais salvas pelo Setup (SQLite local) têm prioridade sobre variáveis de ambiente,
 * então o arquivo .env é totalmente opcional.
 */
export const CHAVES_SEGREDAS = [
  "OPENAI_API_KEY",
  "OPENROUTER_API_KEY",
  "GEMINI_API_KEY",
  "ASAAS_API_KEY",
  "ASAAS_WEBHOOK_TOKEN",
  "ZAPSIGN_API_TOKEN",
  "WHATSAPP_ACCESS_TOKEN",
  "INSTAGRAM_ACCESS_TOKEN",
  "RESEND_API_KEY",
] as const;

export const CHAVES_PUBLICAS = [
  "SOCIO_LLM_MODEL",
  "SOCIO_GEMINI_MODEL",
  "ASAAS_API_URL",
  "WHATSAPP_PHONE_NUMBER_ID",
  "INSTAGRAM_BUSINESS_ID",
  "EMAIL_FROM",
  "WHATSAPP_VERIFY_TOKEN",
  "SETUP_CONCLUIDO",
  "SETUP_ETAPA",
  "TOM_DE_VOZ",
  "BIO_ESPECIALIDADE",
  "CNPJ_EMPRESA",
] as const;

export const CHAVES_CONFIG = [...CHAVES_SEGREDAS, ...CHAVES_PUBLICAS] as string[];

function garantirTabela() {
  getDb().exec(
    `CREATE TABLE IF NOT EXISTS configuracoes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL, atualizado_em TEXT NOT NULL)`
  );
}

export function cfg(chave: string): string | undefined {
  try {
    garantirTabela();
    const row = getDb()
      .prepare(`SELECT valor FROM configuracoes WHERE chave = ?`)
      .get(chave) as { valor?: string } | undefined;
    if (row?.valor) return row.valor;
  } catch {
    /* banco indisponível: cai para ambiente */
  }
  return process.env[chave] || undefined;
}

export function salvarCfg(chave: string, valor: string): void {
  garantirTabela();
  const db = getDb();
  if (!valor) {
    db.prepare(`DELETE FROM configuracoes WHERE chave = ?`).run(chave);
    return;
  }
  db.prepare(
    `INSERT INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, ?)
     ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em`
  ).run(chave, valor, new Date().toISOString());
}

export function mascarar(valor: string | undefined): string {
  if (!valor) return "";
  if (valor.length <= 8) return "••••";
  return `${valor.slice(0, 3)}••••••${valor.slice(-3)}`;
}
