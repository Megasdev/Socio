"use client";

import { useEffect, useState } from "react";

type Status = {
  workspace: Record<string, string | number>;
  segredos: Record<string, { configurado: boolean; mascara: string }>;
  publicos: Record<string, string>;
  concluido: boolean;
};
type Check = { id: string; titulo: string; ok: boolean; aviso?: boolean; detalhe: string };

const PASSOS = [
  "Identidade & Marca",
  "Credenciais & Conectores",
  "Habilidades, Autonomia & Guardrails",
  "Diagnóstico & Ativação",
];

const SEGREDOS: { chave: string; rotulo: string; dica: string }[] = [
  { chave: "OPENAI_API_KEY", rotulo: "OpenAI (opcional)", dica: "sk-..." },
  { chave: "OPENROUTER_API_KEY", rotulo: "OpenRouter (opcional)", dica: "sk-or-..." },
  { chave: "GEMINI_API_KEY", rotulo: "Google Gemini (opcional)", dica: "AIza..." },
  { chave: "ASAAS_API_KEY", rotulo: "Asaas — chave de API", dica: "$aact_..." },
  { chave: "ASAAS_WEBHOOK_TOKEN", rotulo: "Asaas — token do webhook", dica: "token definido no painel Asaas" },
  { chave: "ZAPSIGN_API_TOKEN", rotulo: "ZapSign (opcional)", dica: "token da API" },
  { chave: "WHATSAPP_ACCESS_TOKEN", rotulo: "WhatsApp Cloud — token", dica: "EAAG..." },
  { chave: "INSTAGRAM_ACCESS_TOKEN", rotulo: "Instagram Graph — token", dica: "IGQ..." },
  { chave: "RESEND_API_KEY", rotulo: "E-mail Resend — chave", dica: "re_..." },
];
const PUBLICOS: { chave: string; rotulo: string; dica: string }[] = [
  { chave: "ASAAS_API_URL", rotulo: "Asaas — URL da API", dica: "https://sandbox.asaas.com/api/v3 (produção: https://api.asaas.com/v3)" },
  { chave: "WHATSAPP_PHONE_NUMBER_ID", rotulo: "WhatsApp — Phone Number ID", dica: "ID numérico" },
  { chave: "INSTAGRAM_BUSINESS_ID", rotulo: "Instagram — Business ID", dica: "ID numérico" },
  { chave: "EMAIL_FROM", rotulo: "E-mail remetente", dica: "voce@seudominio.com.br" },
];

export function MasterSetupWizard(props: {
  ocupado: boolean;
  onAtualizado: () => void;
  onAtivado: () => void;
  habilidadesAutonomia: React.ReactNode;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [passo, setPasso] = useState(1);
  const [ws, setWs] = useState<Record<string, string>>({});
  const [segs, setSegs] = useState<Record<string, string>>({});
  const [pubs, setPubs] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [trabalhando, setTrabalhando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function chamar(payload: Record<string, unknown>) {
    setTrabalhando(true);
    try {
      const r = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = (await r.json()) as { status: Status; checks?: Check[] };
      setStatus(j.status);
      if (j.checks) setChecks(j.checks);
      return j;
    } finally {
      setTrabalhando(false);
    }
  }

  useEffect(() => {
    fetch("/api/setup")
      .then((r) => r.json())
      .then((s: Status) => {
        setStatus(s);
        const w: Record<string, string> = {};
        for (const [k, v] of Object.entries(s.workspace)) w[k] = String(v ?? "");
        setWs(w);
        setPubs(s.publicos);
      });
  }, []);

  if (!status) return <div className="surface">Carregando setup…</div>;

  async function salvarEAvancar(proximo: number) {
    await chamar({ acao: "salvar", workspace: ws, config: { ...segs, ...pubs }, etapa: proximo });
    setSegs({});
    setMsg("Configurações salvas neste computador.");
    props.onAtualizado();
    setPasso(proximo);
  }

  const campo = (k: string, rotulo: string, tipo = "text") => (
    <div className="field-group" key={k}>
      <label className="field-label" htmlFor={`ws-${k}`}>{rotulo}</label>
      <input
        id={`ws-${k}`}
        className="input"
        type={tipo}
        value={ws[k] ?? ""}
        onChange={(e) => setWs({ ...ws, [k]: e.target.value })}
      />
    </div>
  );

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Setup Completo da Máquina Comercial</h1>
        <p className="section-desc">
          Tudo em um só lugar, sem editar arquivos. Credenciais ficam guardadas no banco local e
          nunca voltam por inteiro para a tela.
        </p>
      </div>

      <nav className="nav-tabs" aria-label="Passos do setup" style={{ marginBottom: 16 }}>
        {PASSOS.map((p, i) => (
          <button
            key={p}
            type="button"
            className={`nav-tab ${passo === i + 1 ? "active" : ""}`}
            onClick={() => setPasso(i + 1)}
          >
            {i + 1}. {p}
          </button>
        ))}
      </nav>

      {msg && <p className="section-desc" role="status">{msg}</p>}

      {passo === 1 && (
        <section className="surface">
          <h2 className="section-title">Quem é o sócio humano</h2>
          <div className="form-grid">
            {campo("nome_fundador", "Seu nome")}
            {campo("nome_marca", "Nome da marca / estúdio")}
            {campo("cidade_base", "Cidade base (aparece no Pix)")}
            {campo("chave_pix_recebedor", "Chave Pix para receber")}
            <div className="field-group">
              <label className="field-label" htmlFor="ws-regime">Regime</label>
              <select
                id="ws-regime"
                className="select"
                value={ws.regime_tributario ?? "MEI"}
                onChange={(e) => setWs({ ...ws, regime_tributario: e.target.value })}
              >
                <option value="MEI">MEI</option>
                <option value="SIMPLES">Simples Nacional</option>
                <option value="LUCRO_PRESUMIDO">Lucro Presumido</option>
                <option value="PF">Pessoa Física</option>
              </select>
            </div>
            {campo("meta_mensal_brl", "Meta mensal (R$)", "number")}
            {campo("horas_livres_semana", "Horas livres por semana", "number")}
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="pub-tom">Tom de voz do assistente</label>
            <input
              id="pub-tom"
              className="input"
              placeholder="Ex.: direto, caloroso, sem jargão"
              value={pubs.TOM_DE_VOZ ?? ""}
              onChange={(e) => setPubs({ ...pubs, TOM_DE_VOZ: e.target.value })}
            />
          </div>
          <button type="button" className="btn btn-primary" disabled={trabalhando} onClick={() => salvarEAvancar(2)}>
            Salvar e continuar
          </button>
        </section>
      )}

      {passo === 2 && (
        <section className="surface">
          <h2 className="section-title">Cofre de credenciais</h2>
          <p className="section-desc">
            Tudo é opcional. Sem chaves, o app roda com motor local, Pix BRCode direto e canais em
            modo rascunho. Deixe em branco para manter o valor atual; digite{" "}
            <span className="mono-num">__remover__</span> para apagar.
          </p>
          <div className="form-grid">
            {SEGREDOS.map((s) => (
              <div className="field-group" key={s.chave}>
                <label className="field-label" htmlFor={`seg-${s.chave}`}>
                  {s.rotulo}{" "}
                  {status.segredos[s.chave]?.configurado && (
                    <span className="tag tag-pine">salva {status.segredos[s.chave].mascara}</span>
                  )}
                </label>
                <input
                  id={`seg-${s.chave}`}
                  className="input"
                  type="password"
                  autoComplete="off"
                  placeholder={s.dica}
                  value={segs[s.chave] ?? ""}
                  onChange={(e) => setSegs({ ...segs, [s.chave]: e.target.value })}
                />
              </div>
            ))}
            {PUBLICOS.map((s) => (
              <div className="field-group" key={s.chave}>
                <label className="field-label" htmlFor={`pub-${s.chave}`}>{s.rotulo}</label>
                <input
                  id={`pub-${s.chave}`}
                  className="input"
                  placeholder={s.dica}
                  value={pubs[s.chave] ?? ""}
                  onChange={(e) => setPubs({ ...pubs, [s.chave]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <p className="section-desc">
            LinkedIn e TikTok não têm API para prospecção ativa: ficam sempre em rascunho assistido
            para proteger suas contas.
          </p>
          <button type="button" className="btn btn-primary" disabled={trabalhando} onClick={() => salvarEAvancar(3)}>
            Salvar e continuar
          </button>
        </section>
      )}

      {passo === 3 && (
        <div>
          {props.habilidadesAutonomia}
          <div style={{ marginTop: 16 }}>
            <button type="button" className="btn btn-primary" onClick={() => setPasso(4)}>
              Continuar para o diagnóstico
            </button>
          </div>
        </div>
      )}

      {passo === 4 && (
        <section className="surface">
          <h2 className="section-title">Diagnóstico das travas</h2>
          <button
            type="button"
            className="btn"
            disabled={trabalhando}
            onClick={() => chamar({ acao: "testar_conexoes" })}
          >
            Rodar diagnóstico completo
          </button>
          {checks && (
            <ul className="clean-list" style={{ marginTop: 12 }}>
              {checks.map((c) => (
                <li className="row-item" key={c.id}>
                  <div>
                    <strong>{c.titulo}</strong>
                    <div className="section-desc">{c.detalhe}</div>
                  </div>
                  <span className={`tag ${!c.ok ? "tag-danger" : c.aviso ? "tag-amber" : "tag-pine"}`}>
                    {!c.ok ? "Falhou" : c.aviso ? "Modo local" : "OK"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="divider" />
          <button
            type="button"
            className="btn btn-primary"
            disabled={trabalhando || (checks?.some((c) => !c.ok) ?? false)}
            onClick={async () => {
              await chamar({ acao: "concluir", workspace: ws, config: pubs, etapa: 4 });
              props.onAtivado();
            }}
          >
            Concluir setup e ativar Sócio Comercial
          </button>
          {status.concluido && <p className="section-desc">Setup já concluído anteriormente.</p>}
        </section>
      )}
    </div>
  );
}
