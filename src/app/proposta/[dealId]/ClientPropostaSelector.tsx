"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatBRL } from "@/lib/format";
import type { OpcaoPacoteProposta } from "@/lib/types";

export function ClientPropostaSelector(props: {
  dealId: string;
  pacoteInicial: "bom" | "melhor" | "ideal";
  descontoMaxPct: number;
  percentualSinal: number;
  opcoes: OpcaoPacoteProposta[];
}) {
  const router = useRouter();
  const [selecionado, setSelecionado] = useState<"bom" | "melhor" | "ideal">(
    props.pacoteInicial
  );
  const [usarPixAvista, setUsarPixAvista] = useState(false);
  const [carregando, setCarregando] = useState(false);

  async function escolherEAvancar(pacote: "bom" | "melhor" | "ideal") {
    setCarregando(true);
    setSelecionado(pacote);
    try {
      await fetch("/api/client/select-package", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealId: props.dealId,
          pacote,
          usarDescontoPixAvista: usarPixAvista,
        }),
      });
      router.push(`/assinar/${props.dealId}`);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div>
      {props.descontoMaxPct > 0 && (
        <div
          className="surface-compact"
          style={{
            marginTop: "18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <strong>Condição Especial Pix:</strong> ganhe {props.descontoMaxPct}% de
            desconto autorizado fechando hoje (mantendo divisão {props.percentualSinal}% sinal
            + {100 - props.percentualSinal}% na entrega).
          </div>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            <input
              id="chk-desconto-pix"
              type="checkbox"
              checked={usarPixAvista}
              onChange={(e) => setUsarPixAvista(e.target.checked)}
            />
            Aplicar {props.descontoMaxPct}% off no Pix
          </label>
        </div>
      )}

      <div className="packages-grid">
        {props.opcoes.map((op) => {
          const precoExibido = usarPixAvista ? op.valor_avista_pix_brl : op.valor_brl;
          const sinal = Math.round(precoExibido * (props.percentualSinal / 100));
          return (
            <div
              key={op.id}
              className={`package-box ${
                op.destaque_recomendado || selecionado === op.id ? "recommended" : ""
              }`}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "8px",
                  }}
                >
                  <h2 style={{ fontSize: "18px" }}>{op.nome}</h2>
                  {op.destaque_recomendado && (
                    <span className="tag tag-pine">Recomendado</span>
                  )}
                </div>
                <p style={{ fontSize: "13px", color: "var(--ink-secondary)" }}>
                  {op.subtitulo}
                </p>

                <div style={{ margin: "18px 0" }}>
                  <div className="mono-num" style={{ fontSize: "28px", fontWeight: 700 }}>
                    {formatBRL(precoExibido)}
                  </div>
                  <div style={{ fontSize: "12.5px", color: "var(--ink-muted)" }}>
                    Sinal de {formatBRL(sinal)} via Pix + Saldo de{" "}
                    {formatBRL(precoExibido - sinal)} somente na entrega · Prazo:{" "}
                    {op.prazo_dias_uteis} dias úteis
                  </div>
                </div>

                <ul
                  style={{
                    paddingLeft: "18px",
                    margin: 0,
                    display: "grid",
                    gap: "8px",
                    fontSize: "13.5px",
                  }}
                >
                  {op.entregaveis_resumo.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <button
                id={`btn-pacote-${op.id}`}
                type="button"
                disabled={carregando}
                onClick={() => escolherEAvancar(op.id)}
                className={`btn ${op.destaque_recomendado ? "btn-primary" : ""}`}
                style={{ width: "100%" }}
              >
                {carregando && selecionado === op.id
                  ? "Preparando Termo..."
                  : `Selecionar ${op.nome} →`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
