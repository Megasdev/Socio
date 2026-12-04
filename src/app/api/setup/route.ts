import { NextRequest, NextResponse } from "next/server";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import {
  CHAVES_CONFIG,
  CHAVES_SEGREDAS,
  cfg,
  mascarar,
  salvarCfg,
} from "@/lib/config";
import { DEFAULT_WORKSPACE_ID, getDb, lerWorkspace } from "@/lib/db";
import { calcularCRC16Pix, gerarPixCopiaECola, gerarQrCodeSvg } from "@/lib/format";

export const dynamic = "force-dynamic";

const CAMPOS_WORKSPACE_TEXTO = [
  "nome_marca",
  "nome_fundador",
  "cidade_base",
  "chave_pix_recebedor",
  "regime_tributario",
] as const;
const CAMPOS_WORKSPACE_NUM = [
  "piso_projeto_brl",
  "percentual_sinal_padrao",
  "desconto_avista_max_pct",
  "horas_livres_semana",
  "meta_mensal_brl",
  "custo_hora_minimo_brl",
  "limite_diario_abordagens",
  "janela_horario_inicio",
  "janela_horario_fim",
] as const;

function lerStatus() {
  const ws = lerWorkspace();
  const segredos: Record<string, { configurado: boolean; mascara: string }> = {};
  for (const k of CHAVES_SEGREDAS) {
    const v = cfg(k);
    segredos[k] = { configurado: !!v, mascara: mascarar(v) };
  }
  const publicos: Record<string, string> = {};
  for (const k of CHAVES_CONFIG) {
    if (!(CHAVES_SEGREDAS as readonly string[]).includes(k)) publicos[k] = cfg(k) ?? "";
  }
  return { workspace: ws, segredos, publicos, concluido: publicos.SETUP_CONCLUIDO === "1" };
}

export async function GET() {
  return NextResponse.json(lerStatus());
}

type Check = { id: string; titulo: string; ok: boolean; aviso?: boolean; detalhe: string };

async function diagnostico(): Promise<Check[]> {
  const out: Check[] = [];
  const db = getDb();

  try {
    const tr = db
      .prepare(`SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'trg_deals_trava_financeira%'`)
      .all();
    out.push({
      id: "banco",
      titulo: "Banco de dados local e trava anti-calote",
      ok: tr.length >= 2,
      detalhe:
        tr.length >= 2
          ? `SQLite ativo com ${tr.length} gatilhos: nenhum projeto entra em produção sem termo assinado e sinal Pix confirmado.`
          : "Gatilhos financeiros ausentes — reinicie o app para recriar o esquema.",
    });
  } catch (e) {
    out.push({ id: "banco", titulo: "Banco de dados local", ok: false, detalhe: String(e) });
  }

  try {
    const ws = lerWorkspace();
    const brcode = gerarPixCopiaECola({
      chavePix: ws.chave_pix_recebedor,
      nomeRecebedor: ws.nome_marca,
      cidadeRecebedor: ws.cidade_base,
      valorBrl: 1,
      txid: "SETUPTESTE01",
    });
    const crcOk = calcularCRC16Pix(brcode.slice(0, -4)) === brcode.slice(-4);
    const svg = await gerarQrCodeSvg(brcode);
    out.push({
      id: "pix",
      titulo: "Gerador Pix (BRCode EMVCo + QR)",
      ok: crcOk && svg.includes("<svg"),
      detalhe: crcOk
        ? `Copia-e-Cola válido (CRC16 conferido) para a chave ${ws.chave_pix_recebedor}.`
        : "CRC16 do BRCode inválido.",
    });
  } catch (e) {
    out.push({ id: "pix", titulo: "Gerador Pix", ok: false, detalhe: String(e) });
  }

  const llm = cfg("OPENAI_API_KEY")
    ? "OpenAI"
    : cfg("OPENROUTER_API_KEY")
      ? "OpenRouter"
      : cfg("GEMINI_API_KEY")
        ? "Gemini"
        : null;
  out.push({
    id: "llm",
    titulo: "Motor de IA",
    ok: true,
    aviso: !llm,
    detalhe: llm
      ? `${llm} configurado; agentes usam o modelo em nuvem com validação estrita e fallback local.`
      : "Sem chave externa: o motor especialista local determinístico (PT-BR) opera os agentes. Adicione uma chave para conversas mais ricas.",
  });

  const asaas = cfg("ASAAS_API_KEY");
  let asaasDetalhe = "Sem Asaas: cobranças usam Pix BRCode direto na sua chave. A confirmação do sinal é manual até conectar o Asaas.";
  let asaasOk = true;
  if (asaas) {
    try {
      const base = cfg("ASAAS_API_URL") || "https://sandbox.asaas.com/api/v3";
      const r = await fetch(`${base}/finance/balance`, {
        headers: { access_token: asaas },
        signal: AbortSignal.timeout(8000),
      });
      asaasOk = r.ok;
      asaasDetalhe = r.ok
        ? "Asaas respondeu: chave válida, webhooks de confirmação automática disponíveis."
        : `Asaas recusou a chave (HTTP ${r.status}).`;
    } catch {
      asaasOk = false;
      asaasDetalhe = "Não foi possível alcançar o Asaas (rede ou URL).";
    }
  }
  out.push({ id: "asaas", titulo: "Gateway de pagamento", ok: asaasOk, aviso: !asaas, detalhe: asaasDetalhe });

  const wa = cfg("WHATSAPP_ACCESS_TOKEN") && cfg("WHATSAPP_PHONE_NUMBER_ID");
  const ig = cfg("INSTAGRAM_ACCESS_TOKEN") && cfg("INSTAGRAM_BUSINESS_ID");
  const em = cfg("RESEND_API_KEY");
  out.push({
    id: "canais",
    titulo: "Canais oficiais",
    ok: true,
    aviso: !(wa || ig || em),
    detalhe: [
      `WhatsApp Cloud: ${wa ? "conectado" : "modo rascunho"}`,
      `Instagram Graph: ${ig ? "conectado" : "modo rascunho"}`,
      `E-mail Resend: ${em ? "conectado" : "modo rascunho"}`,
      "LinkedIn/TikTok: sempre rascunho assistido (anti-ban).",
    ].join(" · "),
  });

  out.push({
    id: "assinatura",
    titulo: "Assinatura do Termo de Escopo",
    ok: true,
    aviso: !cfg("ZAPSIGN_API_TOKEN"),
    detalhe: cfg("ZAPSIGN_API_TOKEN")
      ? "ZapSign configurado."
      : "Assinatura nativa com hash SHA-256, IP e carimbo de data/hora.",
  });

  return out;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    acao: "salvar" | "testar_conexoes" | "concluir" | "reabrir";
    workspace?: Record<string, string | number>;
    config?: Record<string, string>;
    etapa?: number;
  };
  const db = getDb();

  if (body.acao === "salvar" || body.acao === "concluir") {
    if (body.workspace) {
      for (const c of CAMPOS_WORKSPACE_TEXTO) {
        const v = body.workspace[c];
        if (typeof v === "string" && v.trim()) {
          db.prepare(`UPDATE workspaces SET ${c} = ? WHERE id = ?`).run(v.trim(), DEFAULT_WORKSPACE_ID);
        }
      }
      for (const c of CAMPOS_WORKSPACE_NUM) {
        const v = Number(body.workspace[c]);
        if (body.workspace[c] !== undefined && Number.isFinite(v) && v >= 0) {
          db.prepare(`UPDATE workspaces SET ${c} = ? WHERE id = ?`).run(v, DEFAULT_WORKSPACE_ID);
        }
      }
    }
    if (body.config) {
      for (const [k, v] of Object.entries(body.config)) {
        if (!CHAVES_CONFIG.includes(k) || typeof v !== "string") continue;
        // Segredos: string vazia = manter valor atual; "__remover__" apaga.
        if ((CHAVES_SEGREDAS as readonly string[]).includes(k)) {
          if (v === "") continue;
          salvarCfg(k, v === "__remover__" ? "" : v.trim());
        } else {
          salvarCfg(k, v.trim());
        }
      }
    }
    if (body.etapa) salvarCfg("SETUP_ETAPA", String(body.etapa));
    if (body.acao === "concluir") {
      salvarCfg("SETUP_CONCLUIDO", "1");
      db.prepare(`UPDATE workspaces SET socio_ativo = 1, modo_ferias = 0 WHERE id = ?`).run(DEFAULT_WORKSPACE_ID);
    }
  }

  if (body.acao === "reabrir") salvarCfg("SETUP_CONCLUIDO", "");

  const checks = body.acao === "testar_conexoes" ? await diagnostico() : undefined;
  return NextResponse.json({
    ok: true,
    status: lerStatus(),
    checks,
    estado: obterEstadoCompletoWorkspace(),
  });
}
