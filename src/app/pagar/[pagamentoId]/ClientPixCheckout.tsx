"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ClientPixCheckout(props: {
  pagamentoId: string;
  cobrancaExternaId: string;
  dealId: string;
  tipo: "sinal" | "saldo" | "aditivo";
  statusInicial: "aguardando" | "confirmado" | "vencido" | "estornado";
  pixCopiaECola: string;
}) {
  const router = useRouter();
  const [copiado, setCopiado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [status, setStatus] = useState(props.statusInicial);
  const [erro, setErro] = useState<string | null>(null);

  async function copiarCodigo() {
    await navigator.clipboard.writeText(props.pixCopiaECola);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  }

  async function simularConfirmacaoWebhookAsaas() {
    setConfirmando(true);
    setErro(null);
    try {
      const resp = await fetch("/api/webhooks/asaas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: `evt_pix_${props.pagamentoId}`,
          event: "PAYMENT_RECEIVED",
          pagamentoId: props.pagamentoId,
          payment: {
            id: props.cobrancaExternaId,
            status: "RECEIVED",
          },
        }),
      });
      const json = (await resp.json()) as {
        ok: boolean;
        erroTrava?: string;
      };
      if (!json.ok) {
        setErro(json.erroTrava || "Falha ao validar trava financeira.");
        return;
      }
      setStatus("confirmado");
      router.refresh();
    } finally {
      setConfirmando(false);
    }
  }

  return (
    <div style={{ marginTop: "18px" }}>
      <div className="field-group">
        <label htmlFor="txt-pix-copia" className="field-label">
          Código Pix Copia e Cola (Padrão EMVCo Banco Central · CRC16 Verificado)
        </label>
        <textarea
          id="txt-pix-copia"
          readOnly
          rows={3}
          className="textarea mono-num"
          style={{ fontSize: "12px" }}
          value={props.pixCopiaECola}
        />
      </div>

      <div
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          marginTop: "14px",
        }}
      >
        <button
          id="btn-copiar-pix"
          type="button"
          onClick={copiarCodigo}
          className="btn"
        >
          {copiado ? "✓ Código Pix Copiado!" : "Copiar Pix Copia e Cola"}
        </button>

        {status !== "confirmado" ? (
          <button
            id="btn-simular-webhook-pix"
            type="button"
            disabled={confirmando}
            onClick={simularConfirmacaoWebhookAsaas}
            className="btn btn-primary"
          >
            {confirmando
              ? "Conciliando Webhook Pix..."
              : "Simular Pagamento Bancário Pix (Disparar Webhook Asaas)"}
          </button>
        ) : (
          <button
            id="btn-pos-pagamento"
            type="button"
            onClick={() =>
              router.push(
                props.tipo === "saldo" ? `/entrega/${props.dealId}` : "/?aba=projetos"
              )
            }
            className="btn btn-primary"
          >
            {props.tipo === "saldo"
              ? "Abrir Cofre de Entregas Desbloqueado →"
              : "Ver Card Financiado no Console →"}
          </button>
        )}
      </div>

      {erro && (
        <div
          className="tag tag-danger"
          style={{ marginTop: "12px", padding: "10px 12px" }}
        >
          {erro}
        </div>
      )}
    </div>
  );
}
