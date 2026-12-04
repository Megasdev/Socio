"use client";

import { useState } from "react";

type DealMin = { id: string; titulo: string; estado: string };

const VISOES = [
  { id: "proposta", rotulo: "Proposta", caminho: (id: string) => `/proposta/${id}` },
  { id: "assinar", rotulo: "Assinatura", caminho: (id: string) => `/assinar/${id}` },
  { id: "entrega", rotulo: "Cofre de Entrega", caminho: (id: string) => `/entrega/${id}` },
];

export function ClientViewDrawer(props: { deals: DealMin[]; onFechar: () => void }) {
  const [dealId, setDealId] = useState(props.deals[0]?.id ?? "");
  const [visao, setVisao] = useState("proposta");
  const atual = VISOES.find((v) => v.id === visao)!;
  const url = dealId ? atual.caminho(dealId) : "";

  return (
    <aside
      role="dialog"
      aria-label="Visão do cliente"
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        width: "min(720px, 100vw)",
        background: "var(--paper, #faf7f2)",
        borderLeft: "1px solid #d8d2c6",
        zIndex: 50,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div className="row-item" style={{ padding: 12 }}>
        <strong>Visão do cliente</strong>
        <button type="button" className="btn btn-sm" onClick={props.onFechar}>
          Fechar
        </button>
      </div>
      <div style={{ display: "flex", gap: 8, padding: "0 12px 8px", flexWrap: "wrap" }}>
        <select
          className="select"
          aria-label="Negócio"
          value={dealId}
          onChange={(e) => setDealId(e.target.value)}
        >
          {props.deals.map((d) => (
            <option key={d.id} value={d.id}>
              {d.titulo} ({d.estado})
            </option>
          ))}
        </select>
        {VISOES.map((v) => (
          <button
            key={v.id}
            type="button"
            className={`btn btn-sm ${visao === v.id ? "btn-primary" : ""}`}
            onClick={() => setVisao(v.id)}
          >
            {v.rotulo}
          </button>
        ))}
        {url && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => navigator.clipboard?.writeText(window.location.origin + url)}
          >
            Copiar link do cliente
          </button>
        )}
      </div>
      {url ? (
        <iframe key={url} src={url} title={atual.rotulo} style={{ flex: 1, border: 0, width: "100%" }} />
      ) : (
        <p className="section-desc" style={{ padding: 12 }}>Nenhum negócio ainda.</p>
      )}
    </aside>
  );
}
