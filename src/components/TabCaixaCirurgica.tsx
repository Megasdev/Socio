"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { formatBRL } from "@/lib/format";
import type { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";

type EstadoWorkspace = ReturnType<typeof obterEstadoCompletoWorkspace>;

export function TabCaixaCirurgica(props: {
  estado: EstadoWorkspace;
  ocupado: boolean;
  onResolverCheckin: (
    notificacaoId: string,
    acao: "aprovar_proposta" | "enviar_audio_humano" | "deixa_comigo" | "descartar",
    nota?: string,
    descontoPct?: number
  ) => Promise<void>;
  onMarcarRascunhoEnviado: (mensagemId: string) => Promise<void>;
}) {
  const { estado, ocupado, onResolverCheckin, onMarcarRascunhoEnviado } = props;
  const [abertoPorQue, setAbertoPorQue] = useState<Record<string, boolean>>({});
  const [notaHumana, setNotaHumana] = useState<Record<string, string>>({});
  const [descontoPct, setDescontoPct] = useState<Record<string, number>>({});
  const [gravandoId, setGravandoId] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  async function alternarGravacaoAudio(notiId: string, nomeContato: string) {
    if (gravandoId === notiId) {
      recorderRef.current?.stop();
      setGravandoId(null);
      setNotaHumana((prev) => ({
        ...prev,
        [notiId]:
          prev[notiId] ||
          `[Áudio Pessoal de 18s Gravado]: "Oi ${nomeContato.split(" ")[0]}! Aqui é o ${
            estado.workspace.nome_fundador
          }. Já validei a prévia com meu assistente e separei vaga na minha agenda desta semana para entregar seu projeto pessoalmente."`,
      }));
      return;
    }

    try {
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        recorderRef.current = rec;
        rec.onstop = () => stream.getTracks().forEach((t) => t.stop());
        rec.start();
        setGravandoId(notiId);
      } else {
        setNotaHumana((prev) => ({
          ...prev,
          [notiId]: `[Áudio Curto de 18s]: "Oi ${nomeContato.split(" ")[0]}, aqui é o ${
            estado.workspace.nome_fundador
          }! Vou cuidar pessoalmente da entrega de vocês nesta semana."`,
        }));
      }
    } catch {
      setNotaHumana((prev) => ({
        ...prev,
        [notiId]: `[Áudio Curto de 18s]: "Oi ${nomeContato.split(" ")[0]}, aqui é o ${
          estado.workspace.nome_fundador
        }! Já reservei janela na minha agenda pra construir e entregar seu projeto."`,
      }));
    }
  }

  return (
    <div style={{ display: "grid", gap: "22px" }}>
      <section className="surface">
        <div className="section-header">
          <div>
            <h1 className="section-title">Caixa de Permissão Cirúrgica</h1>
            <p className="section-desc">
              Você só é chamado aqui quando um lead já tem dor validada, prévia vista e
              orçamento compatível. Tempo médio de decisão: menos de 45 segundos.
            </p>
          </div>
          <span className="tag tag-amber">
            {estado.checkinsPendentes.length} pendente(s)
          </span>
        </div>

        {estado.checkinsPendentes.length === 0 ? (
          <div
            className="surface-compact"
            style={{ background: "var(--bg-canvas)", textAlign: "center", padding: "36px 20px" }}
          >
            <strong style={{ fontSize: "16px" }}>
              Zero interrupções pendentes no momento.
            </strong>
            <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)", marginTop: "6px" }}>
              O Sócio está absorvendo conversas frias e qualificando nos bastidores.
            </p>
          </div>
        ) : (
          <div className="clean-list">
            {estado.checkinsPendentes.map((noti) => {
              const deal = estado.deals.find((d) => d.id === noti.deal_id);
              const lead = estado.leads.find((l) => l.id === deal?.lead_id);
              const proto = estado.prototipos.find((p) => p.deal_id === deal?.id);
              const msgs = estado.mensagens.filter((m) => m.deal_id === deal?.id);
              const desc = descontoPct[noti.id] ?? 0;

              return (
                <article
                  key={noti.id}
                  className="surface-compact"
                  style={{ display: "grid", gap: "14px" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <span className="tag tag-amber">Check-in Cirúrgico · Lead Quente</span>
                      <h2 style={{ fontSize: "19px", marginTop: "8px" }}>{noti.titulo}</h2>
                      <p style={{ fontSize: "14px", color: "var(--ink-secondary)", marginTop: "4px" }}>
                        {noti.resumo_curto}
                      </p>
                    </div>

                    {deal && (
                      <div style={{ textAlign: "right" }}>
                        <div className="mono-num" style={{ fontSize: "22px", fontWeight: 700 }}>
                          {formatBRL(Math.round(deal.valor_total_brl * (1 - desc / 100)))}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                          Sinal Pix {deal.percentual_sinal}% + Saldo na Entrega
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      padding: "12px 14px",
                      background: "var(--bg-canvas)",
                      borderRadius: "8px",
                      fontSize: "13.5px",
                    }}
                  >
                    <strong>Recomendação do Sócio:</strong> {noti.recomendacao_socio}
                  </div>

                  <div className="form-grid">
                    <div className="field-group">
                      <label className="field-label">
                        Gesto Humano Opcional (Áudio rápido de 20s ou nota pessoal)
                      </label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          className="input"
                          placeholder="Ex.: Oi Dr. Rafael, aqui é o João! Já separei agenda pra vocês..."
                          value={notaHumana[noti.id] ?? ""}
                          onChange={(e) =>
                            setNotaHumana((p) => ({ ...p, [noti.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            alternarGravacaoAudio(noti.id, lead?.nome_contato || "Cliente")
                          }
                          className={`btn btn-sm ${gravandoId === noti.id ? "btn-danger" : ""}`}
                        >
                          {gravandoId === noti.id ? "Parar ⏹" : "Gravar 20s"}
                        </button>
                      </div>
                    </div>

                    <div className="field-group">
                      <label className="field-label">
                        Desconto Especial Autorizado no Pix ({desc}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={estado.workspace.desconto_avista_max_pct}
                        step={2}
                        value={desc}
                        onChange={(e) =>
                          setDescontoPct((p) => ({
                            ...p,
                            [noti.id]: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        id={`btn-aprovar-${noti.id}`}
                        type="button"
                        disabled={ocupado}
                        onClick={() =>
                          onResolverCheckin(
                            noti.id,
                            notaHumana[noti.id] ? "enviar_audio_humano" : "aprovar_proposta",
                            notaHumana[noti.id],
                            desc
                          )
                        }
                        className="btn btn-primary"
                      >
                        Aprovar & Enviar Proposta + Termo + Pix
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setAbertoPorQue((p) => ({ ...p, [noti.id]: !p[noti.id] }))
                        }
                        className="btn btn-sm"
                      >
                        {abertoPorQue[noti.id] ? "Ocultar Racional" : "Por quê? & Conversa"}
                      </button>

                      {proto && (
                        <Link
                          href={`/preview/${proto.slug_publico}`}
                          className="btn btn-sm"
                        >
                          Ver Prévia ({proto.visualizacoes}x)
                        </Link>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => onResolverCheckin(noti.id, "descartar")}
                      className="btn btn-sm btn-danger"
                    >
                      Descartar Lead
                    </button>
                  </div>

                  {abertoPorQue[noti.id] && (
                    <div style={{ display: "grid", gap: "12px", marginTop: "4px" }}>
                      <p style={{ fontSize: "13px", color: "var(--ink-secondary)" }}>
                        <strong>Racional de Valor:</strong> {noti.racional_por_que}
                      </p>
                      <div className="chat-thread">
                        {msgs.map((m) => (
                          <div
                            key={m.id}
                            className={`chat-msg ${
                              m.autor === "cliente"
                                ? "cliente"
                                : m.autor === "fundador"
                                  ? "fundador"
                                  : "agente"
                            }`}
                          >
                            <div className="chat-meta">
                              {m.autor === "cliente"
                                ? lead?.nome_contato
                                : m.autor === "fundador"
                                  ? estado.workspace.nome_fundador
                                  : `Assistente IA (${m.canal})`}
                            </div>
                            {m.conteudo}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <h2 className="section-title" style={{ fontSize: "18px" }}>
              Fila Anti-Bloqueio de Rascunhos Assistidos (LinkedIn / Instagram / WhatsApp Opt-in)
            </h2>
            <p className="section-desc">
              Para canais onde APIs oficiais não permitem disparo frio automatizado, o Sócio
              entrega a mensagem e o protótipo prontos para envio humano seguro em 1 toque.
            </p>
          </div>
        </div>

        {estado.rascunhosPendentes.length === 0 ? (
          <p style={{ fontSize: "13.5px", color: "var(--ink-muted)" }}>
            Nenhum rascunho aguardando envio manual. Clique em &quot;Executar Ciclo Autônomo&quot;
            no Hub para gerar novas abordagens.
          </p>
        ) : (
          <div className="clean-list">
            {estado.rascunhosPendentes.map((msg) => {
              const deal = estado.deals.find((d) => d.id === msg.deal_id);
              const lead = estado.leads.find((l) => l.id === deal?.lead_id);
              return (
                <div key={msg.id} className="row-item" style={{ flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 420px" }}>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <strong>{lead?.empresa}</strong>
                      <span className="tag tag-neutral">{msg.canal.toUpperCase()}</span>
                    </div>
                    <p
                      style={{
                        fontSize: "13px",
                        color: "var(--ink-secondary)",
                        marginTop: "6px",
                        whiteSpace: "pre-line",
                      }}
                    >
                      {msg.conteudo}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(msg.conteudo)}
                      className="btn btn-sm"
                    >
                      Copiar Texto
                    </button>
                    {msg.url_acao_externa && (
                      <a
                        href={msg.url_acao_externa}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm"
                      >
                        Abrir Canal ↗
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => onMarcarRascunhoEnviado(msg.id)}
                      className="btn btn-sm btn-primary"
                    >
                      Marcar Enviado ✓
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
