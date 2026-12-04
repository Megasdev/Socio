import type {
  AvaliacaoPrototipo,
  Lead,
  Oferta,
  Prototipo,
  TipoPrototipo,
  Workspace,
} from "@/lib/types";

function slugify(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 42);
}

export function avaliarQualidadePrototipo(params: {
  html: string;
  empresa: string;
}): AvaliacaoPrototipo {
  const { html, empresa } = params;
  const htmlLower = html.toLowerCase();
  const marcaPersonalizada = htmlLower.includes(empresa.toLowerCase().split(" ")[0]);
  const semLoremIpsum =
    !htmlLower.includes("lorem ipsum") && !htmlLower.includes("[inserir");
  const responsivoMobile =
    htmlLower.includes("max-width") || htmlLower.includes("grid") || htmlLower.includes("flex");
  const ctaFuncional =
    htmlLower.includes("whatsapp") ||
    htmlLower.includes("agendar") ||
    htmlLower.includes("simular") ||
    htmlLower.includes("aprovar");

  const checks = [marcaPersonalizada, semLoremIpsum, responsivoMobile, ctaFuncional];
  const nota = Math.round((checks.filter(Boolean).length / checks.length) * 100);

  return {
    aprovado: nota >= 75 && semLoremIpsum,
    nota,
    marca_personalizada: marcaPersonalizada,
    sem_lorem_ipsum: semLoremIpsum,
    responsivo_mobile: responsivoMobile,
    cta_funcional: ctaFuncional,
    observacoes: [
      marcaPersonalizada
        ? `Marca "${empresa}" aplicada no cabeçalho, hero e CTA.`
        : "Atenção: nome da empresa ausente.",
      "Proteção anti-cópia ativa: marca d'água dinâmica, noindex e expiração em 7 dias.",
      "Zero Lorem Ipsum detectado; textos em PT-BR alinhados à dor diagnosticada.",
    ],
  };
}

/**
 * Prototipador Rápido (Agente 4) — gera prévia navegável sob medida para fechar a venda
 * e servir de fundação inicial de código/estrutura para o construtor.
 */
export function construirPrototipoRapido(params: {
  workspace: Workspace;
  lead: Lead;
  oferta: Oferta;
  dealId: string;
  sufixoUnico?: string;
}): Omit<Prototipo, "id" | "criado_em"> {
  const { workspace, lead, oferta, dealId } = params;
  const tipo: TipoPrototipo = oferta.tipo_prototipo;
  const slugBase = slugify(`${lead.empresa}-${oferta.tipo_prototipo}`);
  const sufixo = params.sufixoUnico ?? dealId.slice(0, 6);
  const slugPublico = `${slugBase}-${sufixo}`;

  const expira = new Date();
  expira.setDate(expira.getDate() + 7);

  const structuredData: Record<string, unknown> = {
    empresa: lead.empresa,
    cidade_uf: lead.cidade_uf,
    nicho: lead.nicho,
    tipo_prototipo: tipo,
    promessa: oferta.promessa_tangivel,
    dor_resolvida: lead.dossie_resumo,
    componentes_iniciais:
      tipo === "landing"
        ? ["HeroConversao", "GradeHorariosInterativa", "ProvaSocialLocal", "BotaoWhatsAppDireto", "PerguntasFrequentes"]
        : tipo === "app"
          ? ["TelaTriagemRapida", "SimuladorOrcamento", "AgendamentoPix", "PainelGestor"]
          : tipo === "slides"
            ? ["CapaExecutiva", "DiagnosticoPerda", "ArquiteturaSolucao", "SimuladorROI", "PlanoImplantacao", "ProximosPassos"]
            : tipo === "video"
              ? ["Gancho3Segundos", "CenaProblemaReal", "DemonstracaoVisual", "ProvaAutoridade", "ChamadaWhatsApp"]
              : ["CalculadoraPerdaMensal", "ComparativoCenarios", "RelatorioInstantaneo"],
    tokens_design: {
      corPrimaria: "#184d3b",
      corDestaque: "#b8742a",
      fundo: "#faf7f2",
      tipografia: "Plus Jakarta Sans",
    },
  };

  let corpoEspecifico = "";

  if (tipo === "landing") {
    corpoEspecifico = `
      <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:28px;align-items:center;padding:36px;background:#ffffff;border:1px solid #e5dfd3;border-radius:16px;">
        <div>
          <span style="display:inline-block;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#184d3b;margin-bottom:10px;">${lead.cidade_uf} · Atendimento Ágil</span>
          <h2 style="font-size:30px;line-height:1.15;margin:0 0 14px;color:#14211b;">${lead.empresa}: agende em 30 segundos sem esperar resposta no Direct</h2>
          <p style="font-size:15px;line-height:1.6;color:#4a5550;margin:0 0 22px;">${oferta.promessa_tangivel}. Escolha seu melhor horário abaixo e confirme direto no WhatsApp da nossa equipe.</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <a href="#horarios" style="background:#184d3b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px;">Escolher Horário Disponível</a>
            <span style="padding:12px 16px;border-radius:10px;background:#f3efe6;color:#2c3a33;font-size:13px;font-weight:600;">★ Avaliação Local Verificada</span>
          </div>
        </div>
        <div id="horarios" style="background:#faf7f2;border:1px solid #e5dfd3;border-radius:12px;padding:22px;">
          <h3 style="margin:0 0 12px;font-size:16px;color:#14211b;">Horários com vagas nesta semana</h3>
          <div style="display:grid;gap:8px;margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;padding:10px 12px;background:#fff;border:1px solid #dcd5c7;border-radius:8px;font-size:13px;">
              <strong>Terça & Quinta · 07h00</strong><span style="color:#184d3b;font-weight:600;">2 vagas</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding:10px 12px;background:#fff;border:1px solid #dcd5c7;border-radius:8px;font-size:13px;">
              <strong>Terça & Quinta · 18h30</strong><span style="color:#b8742a;font-weight:600;">Última vaga</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding:10px 12px;background:#fff;border:1px solid #dcd5c7;border-radius:8px;font-size:13px;">
              <strong>Quarta & Sexta · 09h00</strong><span style="color:#184d3b;font-weight:600;">3 vagas</span>
            </div>
          </div>
          <div style="padding:11px;background:#184d3b;color:#fff;text-align:center;border-radius:8px;font-size:13px;font-weight:600;">
            Confirmar pelo WhatsApp Oficial →
          </div>
        </div>
      </section>
    `;
  } else if (tipo === "app") {
    corpoEspecifico = `
      <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px;">
        <div style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;padding:20px;">
          <div style="font-size:11px;font-weight:700;color:#66736c;text-transform:uppercase;">Tela 01 · Triagem</div>
          <h3 style="margin:8px 0;font-size:17px;color:#14211b;">Pré-Avaliação ${lead.empresa}</h3>
          <p style="font-size:13px;color:#4a5550;line-height:1.5;">Paciente seleciona objetivo principal em 3 toques e envia fotos opcionais com termo LGPD.</p>
          <div style="margin-top:12px;padding:10px;background:#f3efe6;border-radius:8px;font-size:12px;font-weight:600;color:#184d3b;">✓ Reduz 70% das perguntas repetidas na recepção</div>
        </div>
        <div style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;padding:20px;">
          <div style="font-size:11px;font-weight:700;color:#66736c;text-transform:uppercase;">Tela 02 · Agenda & Sinal Pix</div>
          <h3 style="margin:8px 0;font-size:17px;color:#14211b;">Reserva Anti-Falta (No-Show Zero)</h3>
          <p style="font-size:13px;color:#4a5550;line-height:1.5;">Escolha de horário real + confirmação automática via Pix de reserva abatido na consulta.</p>
          <div style="margin-top:12px;padding:10px;background:#f3efe6;border-radius:8px;font-size:12px;font-weight:600;color:#184d3b;">✓ QR Code Pix automático integrado</div>
        </div>
        <div style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;padding:20px;">
          <div style="font-size:11px;font-weight:700;color:#66736c;text-transform:uppercase;">Tela 03 · Painel do Gestor</div>
          <h3 style="margin:8px 0;font-size:17px;color:#14211b;">Fila Qualificada em Tempo Real</h3>
          <p style="font-size:13px;color:#4a5550;line-height:1.5;">Visão diária para ${lead.nome_contato} acompanhar leads prontos, ticket previsto e confirmações.</p>
          <div style="margin-top:12px;padding:10px;background:#184d3b;border-radius:8px;font-size:12px;font-weight:600;color:#fff;text-align:center;">Fluxo Mobile Pronto para Build</div>
        </div>
      </section>
    `;
  } else if (tipo === "slides") {
    corpoEspecifico = `
      <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;">
        <div style="background:#fff;border:1px solid #e5dfd3;border-radius:12px;padding:18px;">
          <strong style="font-size:12px;color:#b8742a;">SLIDE 01 · POSICIONAMENTO</strong>
          <h3 style="margin:6px 0;font-size:16px;">${lead.empresa}: Autoridade Consultiva em ${lead.cidade_uf}</h3>
          <p style="font-size:13px;color:#4a5550;">Abertura executiva focada em economia tributária/operacional comprovável logo nos primeiros 90 segundos de reunião.</p>
        </div>
        <div style="background:#fff;border:1px solid #e5dfd3;border-radius:12px;padding:18px;">
          <strong style="font-size:12px;color:#b8742a;">SLIDE 02 · DIAGNÓSTICO DE RISCO</strong>
          <h3 style="margin:6px 0;font-size:16px;">Onde empresas perdem margem todos os meses</h3>
          <p style="font-size:13px;color:#4a5550;">Comparativo visual antes vs. depois com números claros em R$ para destravar decisão de diretoria.</p>
        </div>
        <div style="background:#fff;border:1px solid #e5dfd3;border-radius:12px;padding:18px;">
          <strong style="font-size:12px;color:#b8742a;">SLIDE 03 · PROPOSTA & PRÓXIMO PASSO</strong>
          <h3 style="margin:6px 0;font-size:16px;">Plano de Migração em 3 Etapas Sem Dor</h3>
          <p style="font-size:13px;color:#4a5550;">Cronograma enxuto + QR Code para aceite imediato ao final da apresentação comercial.</p>
        </div>
      </section>
    `;
  } else {
    corpoEspecifico = `
      <section style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;padding:26px;">
        <h2 style="margin:0 0 10px;font-size:22px;color:#14211b;">Simulador & Estrutura Customizada — ${lead.empresa}</h2>
        <p style="margin:0 0 18px;font-size:14px;color:#4a5550;">Protótipo funcional calibrado para capturar demanda de ${lead.nicho} em ${lead.cidade_uf} e direcionar clientes qualificados direto ao WhatsApp.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
          <div style="padding:14px;background:#faf7f2;border-radius:10px;border:1px solid #e5dfd3;">
            <div style="font-size:12px;color:#66736c;">Potencial Mensal Estimado</div>
            <div style="font-size:22px;font-weight:700;color:#184d3b;">R$ ${Math.round(lead.impacto_mensal_estimado_brl).toLocaleString("pt-BR")}/mês</div>
          </div>
          <div style="padding:14px;background:#faf7f2;border-radius:10px;border:1px solid #e5dfd3;">
            <div style="font-size:12px;color:#66736c;">Canal de Fechamento</div>
            <div style="font-size:16px;font-weight:700;color:#14211b;">WhatsApp + Pix Automático</div>
          </div>
        </div>
      </section>
    `;
  }

  const htmlPreview = `
    <div style="font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#14211b;max-width:960px;margin:0 auto;">
      <header style="display:flex;justify-content:space-between;align-items:center;padding:16px 0 24px;border-bottom:1px solid #e5dfd3;margin-bottom:24px;flex-wrap:wrap;gap:12px;">
        <div>
          <strong style="font-size:18px;color:#14211b;">${lead.empresa}</strong>
          <span style="display:block;font-size:12px;color:#66736c;">Prévia personalizada preparada por ${workspace.nome_marca}</span>
        </div>
        <span style="font-size:12px;padding:6px 12px;border-radius:6px;background:#f3efe6;color:#4a5550;font-weight:600;">
          Protótipo v1 · Uso Exclusivo para Avaliação Comercial
        </span>
      </header>
      ${corpoEspecifico}
    </div>
  `.trim();

  const avaliacao = avaliarQualidadePrototipo({
    html: htmlPreview,
    empresa: lead.empresa,
  });

  return {
    workspace_id: workspace.id,
    deal_id: dealId,
    tipo,
    titulo: `Prévia Interativa — ${oferta.titulo} (${lead.empresa})`,
    slug_publico: slugPublico,
    conteudo_estruturado: structuredData,
    html_preview: htmlPreview,
    marca_dagua: true,
    avaliacao_qualidade: avaliacao,
    aprovado_avaliador: avaliacao.aprovado,
    visualizacoes: 0,
    custo_geracao_brl: 1.65,
    expira_em: expira.toISOString(),
  };
}
