import assert from "node:assert/strict";
import test from "node:test";

// Isola banco em memória para os testes automatizados
process.env.SOCIO_DB_PATH = ":memory:";

import { getDb, resetDatabaseForSeed } from "@/lib/db";
import {
  assinarTermoEscopoCliente,
  executarAcaoCardProducao,
  executarCicloAutonomoSocio,
  obterEstadoCompletoWorkspace,
  processarWebhookPagamentoPix,
  resolverCheckinCirurgico,
  selecionarPacotePropostaCliente,
} from "@/lib/agents/orchestrator";
import { validarEscopoAdvogadoDoDiabo } from "@/lib/agents/pricing-scope-architect";
import { detectarPedidoOptOut, verificarPoliticaEnvio } from "@/lib/agents/sentinel";
import { calcularCRC16Pix, gerarPixCopiaECola } from "@/lib/format";

test("1. Trava Dura SQL: impede deal de entrar em 'financiado' ou 'em_producao' sem Termo Assinado + Sinal Pix", () => {
  resetDatabaseForSeed();
  const db = getDb();

  // Deal 'deal-odontoprime' está em 'checkin_cirurgico' (ainda sem assinatura nem Pix confirmado)
  assert.throws(
    () => {
      db.prepare("UPDATE deals SET estado = 'financiado' WHERE id = 'deal-odontoprime'").run();
    },
    /TRAVA_FINANCEIRA_TERMO/,
    "Deve abortar quando o Termo de Escopo ainda não foi assinado"
  );
});

test("2. Validador 'Advogado do Diabo': detecta e corrige termos vagos anti-retrabalho", () => {
  const resultado = validarEscopoAdvogadoDoDiabo({
    entregaveis: [
      "Criar site moderno com várias páginas e integrações diversas",
      "Direito a revisões ilimitadas até gostar",
    ],
    criteriosAceite: ["Layout bonito aprovado pelo cliente"],
  });

  assert.equal(resultado.aprovado, true);
  assert.ok(resultado.alertas.length >= 3, "Deve apontar todas as ambiguidades contratuais");
  assert.ok(
    !resultado.entregaveisCorrigidos.join(" ").includes("ilimitadas"),
    "Deve eliminar revisões ilimitadas"
  );
});

test("3. Sentinela Anti-Bloqueio & LGPD: força Modo Rascunho no LinkedIn/TikTok, respeita opt-out e disjuntor de reputação", () => {
  resetDatabaseForSeed();
  const estado = obterEstadoCompletoWorkspace();
  const canalLinkedin = estado.canais.find((c) => c.tipo === "linkedin")!;
  const lead = estado.leads[0];

  assert.equal(detectarPedidoOptOut("SAIR"), true);
  assert.equal(detectarPedidoOptOut("por favor não quero mais mensagens"), true);
  assert.equal(detectarPedidoOptOut("quero fechar hoje"), false);

  const decisaoLinkedin = verificarPoliticaEnvio({
    workspace: estado.workspace,
    canal: canalLinkedin,
    lead,
    etapa: "prospeccao",
    modoConfigurado: "piloto_automatico",
    conteudoMensagem: "Olá, sou o assistente de IA.",
    suprimido: false,
    ignorarJanelaHorario: true,
  });

  assert.equal(decisaoLinkedin.permitido, true);
  assert.equal(
    decisaoLinkedin.modoEfetivo,
    "rascunho",
    "LinkedIn jamais pode disparar prospecção fria sem revisão humana"
  );

  const decisaoDisjuntor = verificarPoliticaEnvio({
    workspace: estado.workspace,
    canal: { ...canalLinkedin, taxa_bloqueio_pct: 3.1 },
    lead,
    etapa: "prospeccao",
    modoConfigurado: "rascunho",
    conteudoMensagem: "Teste",
    suprimido: false,
    ignorarJanelaHorario: true,
  });

  assert.equal(
    decisaoDisjuntor.permitido,
    false,
    "Taxa de bloqueio > 2% deve pausar o canal imediatamente"
  );
});

test("4. Pix EMVCo BRCode: gera payload Banco Central válido com checksum CRC16-CCITT exato", () => {
  const payload = gerarPixCopiaECola({
    chavePix: "pix@estudioatlantico.com.br",
    nomeRecebedor: "Estúdio Atlântico",
    cidadeRecebedor: "Curitiba",
    valorBrl: 1440.0,
    txid: "SINAL1440",
  });

  assert.ok(payload.startsWith("000201010212"), "Deve iniciar com cabeçalho EMV dinâmico");
  assert.ok(payload.includes("br.gov.bcb.pix"), "Deve conter GUI oficial do Pix BCB");
  assert.ok(payload.includes("54071440.00"), "Deve conter valor exato em BRL");
  const semCrc = payload.slice(0, -4);
  const crcInformado = payload.slice(-4);
  assert.equal(crcInformado, calcularCRC16Pix(semCrc));
});

test("5. Simulação Ponta a Ponta: Ciclo Autônomo -> Check-in 1-Clique -> Escolha Pacote -> Assinatura -> Webhook Pix Sinal -> Card Produção -> Entrega -> Saldo Pix -> Encerramento", async () => {
  resetDatabaseForSeed();

  // Passo A: Roda Ciclo Autônomo (caça novos leads, filtra pechincheiro, qualifica lead bom)
  const ciclo = await executarCicloAutonomoSocio({ ignorarJanelaHorario: true });
  assert.equal(ciclo.executado, true);
  assert.ok(ciclo.resumoPassos.length >= 1);

  // Passo B: Resolve Check-in Cirúrgico do deal OdontoPrime em 1 clique
  const checkRes = await resolverCheckinCirurgico({
    notificacaoId: "noti-checkin-odonto",
    acao: "enviar_audio_humano",
    notaPersonalizadaOuAudio: "Áudio 15s de boas-vindas do fundador",
    descontoAutorizadoPct: 6,
  });
  assert.equal(checkRes.ok, true);

  // Passo C: Cliente seleciona pacote 'ideal' na proposta pública
  const sel = await selecionarPacotePropostaCliente({
    dealId: "deal-odontoprime",
    pacote: "ideal",
    usarDescontoPixAvista: true,
  });
  assert.equal(sel.ok, true);
  assert.ok(sel.valorFinalBrl > 2000);

  // Passo D: Cliente assina Termo de Escopo eletronicamente
  const sig = await assinarTermoEscopoCliente({
    dealId: "deal-odontoprime",
    nomeAssinante: "Dr. Rafael Nogueira",
    documentoCpfCnpj: "29.650.114/0001-08",
    emailAssinante: "rafael@odontoprimejardins.com.br",
    ipAssinante: "200.155.10.20",
  });
  assert.equal(sig.ok, true);

  // Passo E: Webhook Asaas confirma Sinal Pix (testando também idempotência!)
  const whSinal1 = processarWebhookPagamentoPix({
    provedor: "asaas_pix",
    eventId: "evt_teste_sinal_001",
    pagamentoId: sig.pagamentoSinalId,
    payloadBruto: { event: "PAYMENT_RECEIVED" },
  });
  assert.equal(whSinal1.ok, true);
  assert.equal(whSinal1.idempotente, false);
  assert.equal(whSinal1.novoEstadoDeal, "financiado");
  assert.ok(whSinal1.cardProjetoId, "Deve criar automaticamente o Card de Projeto Fechado");

  const whSinalDuplicado = processarWebhookPagamentoPix({
    provedor: "asaas_pix",
    eventId: "evt_teste_sinal_001",
    pagamentoId: sig.pagamentoSinalId,
    payloadBruto: { event: "PAYMENT_RECEIVED" },
  });
  assert.equal(whSinalDuplicado.idempotente, true, "Repetição do mesmo event_id deve ser idempotente");

  // Passo F: Construtor entrega prévia protegida e emite cobrança do Saldo Pix
  const ent = await executarAcaoCardProducao({
    dealId: "deal-odontoprime",
    acao: "entregar_cobrar_saldo",
  });
  assert.equal(ent.ok, true);
  assert.ok(ent.pagamentoSaldoId);

  // Passo G: Cliente quita o Saldo Pix -> Desbloqueia Cofre Final e encerra deal!
  const whSaldo = processarWebhookPagamentoPix({
    provedor: "asaas_pix",
    eventId: "evt_teste_saldo_002",
    pagamentoId: ent.pagamentoSaldoId,
    payloadBruto: { event: "PAYMENT_RECEIVED" },
  });
  assert.equal(whSaldo.ok, true);
  assert.equal(whSaldo.novoEstadoDeal, "encerrado");

  const estadoFinal = obterEstadoCompletoWorkspace();
  const dealEncerrado = estadoFinal.deals.find((d) => d.id === "deal-odontoprime")!;
  const cardEncerrado = estadoFinal.cards.find((c) => c.deal_id === "deal-odontoprime")!;
  assert.equal(dealEncerrado.estado, "encerrado");
  assert.ok(
    cardEncerrado.pacote_final_conteudo?.certificado_cessao_pi.includes("CERTIFICADO DE QUITAÇÃO"),
    "Deve emitir Certificado de Quitação e Cessão de Direitos Autorais"
  );
});

test("6. Cofre de configuração: valor do Setup tem prioridade sobre o ambiente e /api/setup diagnostica", async () => {
  resetDatabaseForSeed();
  const { cfg, salvarCfg } = await import("@/lib/config");
  process.env.ASAAS_API_URL = "https://env.exemplo";
  assert.equal(cfg("ASAAS_API_URL"), "https://env.exemplo");
  salvarCfg("ASAAS_API_URL", "https://db.exemplo");
  assert.equal(cfg("ASAAS_API_URL"), "https://db.exemplo");
  salvarCfg("ASAAS_API_URL", "");
  assert.equal(cfg("ASAAS_API_URL"), "https://env.exemplo");

  const { POST } = await import("@/app/api/setup/route");
  const resp = await POST(
    new Request("http://x/api/setup", {
      method: "POST",
      body: JSON.stringify({ acao: "testar_conexoes" }),
    }) as never
  );
  const json = (await resp.json()) as { checks: { id: string; ok: boolean }[] };
  assert.ok(json.checks.length >= 5);
  assert.ok(json.checks.every((c) => c.ok), JSON.stringify(json.checks));
});
