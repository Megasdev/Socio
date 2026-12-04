import crypto from "node:crypto";
import QRCode from "qrcode";

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const brlCompactFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

export function formatBRL(valor: number, compacto = false): string {
  if (!Number.isFinite(valor)) return "R$ 0,00";
  return compacto ? brlCompactFormatter.format(valor) : brlFormatter.format(valor);
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(d);
}

export function formatDateTimeBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(d);
}

export function addBusinessDaysISO(days: number, from = new Date()): string {
  const result = new Date(from);
  let remaining = Math.max(1, Math.round(days));
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    const dow = result.getDay();
    if (dow !== 0 && dow !== 6) {
      remaining -= 1;
    }
  }
  return result.toISOString();
}

export function sha256Hex(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

export function newId(): string {
  return crypto.randomUUID();
}

function emvField(id: string, value: string): string {
  const clean = value.slice(0, 99);
  const len = String(clean.length).padStart(2, "0");
  return `${id}${len}${clean}`;
}

/**
 * Calcula CRC16-CCITT (0x1021, init 0xFFFF) oficial do Banco Central para BRCode Pix (EMVCo).
 */
export function calcularCRC16Pix(payloadSemCrc: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadSemCrc.length; i++) {
    crc ^= payloadSemCrc.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera payload Pix Copia e Cola compatível com o padrão BRCode do Banco Central do Brasil.
 */
export function gerarPixCopiaECola(params: {
  chavePix: string;
  nomeRecebedor: string;
  cidadeRecebedor: string;
  valorBrl: number;
  txid: string;
  descricao?: string;
}): string {
  const nome = params.nomeRecebedor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .toUpperCase()
    .slice(0, 25);

  const cidade = params.cidadeRecebedor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .toUpperCase()
    .slice(0, 15);

  const txidClean = params.txid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 25) || "SOCIOPIX01";
  const gui = emvField("00", "br.gov.bcb.pix");
  const chave = emvField("01", params.chavePix.trim());
  const info = params.descricao
    ? emvField(
        "02",
        params.descricao
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .slice(0, 35)
      )
    : "";

  const merchantAccount = emvField("26", `${gui}${chave}${info}`);
  const valorFormatado = params.valorBrl.toFixed(2);
  const additionalData = emvField("62", emvField("05", txidClean));

  const semCrc =
    emvField("00", "01") +
    emvField("01", "12") +
    merchantAccount +
    emvField("52", "0000") +
    emvField("53", "986") +
    emvField("54", valorFormatado) +
    emvField("58", "BR") +
    emvField("59", nome || "SOCIO COMERCIAL") +
    emvField("60", cidade || "CURITIBA") +
    additionalData +
    "6304";

  return semCrc + calcularCRC16Pix(semCrc);
}

export async function gerarQrCodeSvg(texto: string): Promise<string> {
  return QRCode.toString(texto, {
    type: "svg",
    margin: 1,
    width: 228,
    color: {
      dark: "#14211b",
      light: "#fbf9f4",
    },
  });
}
