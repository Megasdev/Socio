"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ClientAssinaturaForm(props: {
  dealId: string;
  nomePadrao: string;
  documentoPadrao: string;
  emailPadrao: string;
  jaAssinado: boolean;
  pagamentoSinalId?: string;
}) {
  const router = useRouter();
  const [nome, setNome] = useState(props.nomePadrao);
  const [documento, setDocumento] = useState(props.documentoPadrao);
  const [email, setEmail] = useState(props.emailPadrao);
  const [aceitouTermos, setAceitouTermos] = useState(true);
  const [enviando, setEnviando] = useState(false);

  async function assinar(e: React.FormEvent) {
    e.preventDefault();
    if (!aceitouTermos) return;
    setEnviando(true);
    try {
      const resp = await fetch("/api/client/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealId: props.dealId,
          nomeAssinante: nome,
          documentoCpfCnpj: documento,
          emailAssinante: email,
        }),
      });
      const json = (await resp.json()) as { ok: boolean; pagamentoSinalId?: string };
      if (json.ok && json.pagamentoSinalId) {
        router.push(`/pagar/${json.pagamentoSinalId}`);
      }
    } finally {
      setEnviando(false);
    }
  }

  if (props.jaAssinado && props.pagamentoSinalId) {
    return (
      <div className="surface-compact" style={{ marginTop: "20px" }}>
        <span className="tag tag-pine">Termo Assinado Eletronicamente</span>
        <p style={{ marginTop: "10px", fontSize: "14px" }}>
          Este Termo de Escopo já foi assinado com validade jurídica (MP 2.200-2/2001).
        </p>
        <button
          type="button"
          onClick={() => router.push(`/pagar/${props.pagamentoSinalId}`)}
          className="btn btn-primary"
          style={{ marginTop: "12px" }}
        >
          Ir para o Pagamento Pix →
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={assinar} className="surface" style={{ marginTop: "20px" }}>
      <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>
        Assinatura Eletrônica (MP 2.200-2/2001 & Lei 14.063/2020)
      </h2>

      <div className="form-grid">
        <div className="field-group">
          <label htmlFor="inp-nome-assinante" className="field-label">
            Nome Completo do Representante
          </label>
          <input
            id="inp-nome-assinante"
            required
            className="input"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="inp-doc-assinante" className="field-label">
            CPF ou CNPJ
          </label>
          <input
            id="inp-doc-assinante"
            required
            className="input mono-num"
            value={documento}
            onChange={(e) => setDocumento(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="inp-email-assinante" className="field-label">
            E-mail Corporativo para Comprovante
          </label>
          <input
            id="inp-email-assinante"
            required
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>

      <label
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "10px",
          marginTop: "16px",
          fontSize: "13.5px",
          cursor: "pointer",
        }}
      >
        <input
          id="chk-aceite-termo"
          type="checkbox"
          checked={aceitouTermos}
          onChange={(e) => setAceitouTermos(e.target.checked)}
          style={{ marginTop: "4px" }}
        />
        <span>
          Declaro que li e concordo integralmente com os Entregáveis Exatos, Exclusões
          Fora do Escopo, Limite de Revisões e Condição de Pagamento Pix acima.
        </span>
      </label>

      <div style={{ marginTop: "18px", display: "flex", justifyContent: "flex-end" }}>
        <button
          id="btn-assinar-termo"
          type="submit"
          disabled={enviando || !aceitouTermos}
          className="btn btn-primary"
        >
          {enviando
            ? "Registrando Hash SHA-256..."
            : "Assinar Termo & Gerar QR Code Pix do Sinal →"}
        </button>
      </div>
    </form>
  );
}
