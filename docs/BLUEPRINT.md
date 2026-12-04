# Sócio Comercial de IA — Blueprint de Engenharia

> Codinome do produto: **Socio** · Lema: *"Você constrói. O Sócio vende."* · Ciclo: **Ativar → Construir → Entregar → Receber** ("entrego, recebo e já era").

---

## 0. Resumo Executivo (leia isto primeiro)

**O que é:** um sistema multi-agente que descobre nichos, encontra compradores com dor real, conversa, prototipa, precifica por valor, trava o escopo, cobra o sinal via Pix e só então entrega a você um **Card de Projeto Fechado e Financiado**.

**A verdade franca que muda o desenho (resumo das seções 2 e 3):**

1. **Prospecção fria 100% autônoma em Instagram, LinkedIn, TikTok e WhatsApp não é viável nem segura hoje.** Nenhuma dessas plataformas oferece API pública para "chamar desconhecidos no privado". Os atalhos não oficiais (scraping, automação de navegador, WhatsApp não oficial) derrubam contas. O desenho correto é um **funil híbrido**: o agente *capta demanda* onde ela é pública e permitida (Google Maps, CNPJ novos, plataformas de freelas, comentários e DMs *recebidas*, e-mail B2B conforme a LGPD), e usa o *modo rascunho* nos canais de maior risco.
2. **O Sócio não "obriga" ninguém a pagar. A estrutura obriga.** Três travas: (a) **trava de banco de dados**: um deal só entra na sua fila se existir pagamento confirmado por webhook assinado + termo assinado; (b) **entrega em duas etapas**: o que é entregue antes do saldo é uma prévia com marca d'água; (c) **liberação por pagamento**: o pacote final só é liberado quando o saldo cair.
3. **O agente se identifica como assistente de IA da sua marca.** Tom natural e brasileiro, mas sem fingir ser humano. Isso é ética, mas também antibloqueio: as políticas da Meta e a LGPD punem engano. E aumenta a confiança quando você entra no "Check-in Cirúrgico".
4. **Funil realista (hipóteses a validar na Fase 1, não promessas):** 1.000 leads mapeados → ~300 contatáveis legalmente → ~100 abordados → 10–20 respostas → 4–8 qualificados → 2–3 prévias mostradas → **1 deal fechado**. Ou seja: ~1 deal a cada 100 abordagens. O sistema vale a pena porque o custo marginal de cada abordagem é centavos, não porque a conversão é alta.
5. **Meta de caixa:** micro-ofertas de **R\$ 1.500 a R\$ 8.000** por projeto, com 2–6 dias de construção para você. 3–4 deals/mês já pagam o sistema inteiro dezenas de vezes.

**Princípio de arquitetura central:** *LLMs propõem, código determinístico dispõe.* Tudo que envolve dinheiro, consentimento, limites de envio e mudança de estado do deal é **código e banco de dados**, nunca decisão de prompt.

---

## 1. Arquitetura Multi-Agente Completa

### 1.1 Visão geral

```mermaid
flowchart TD
    U["Você (Modo Só Ativo)"] -->|"Ativar / Pausar / Políticas"| ORQ
    subgraph NUCLEO["Núcleo Determinístico (código, não LLM)"]
        ORQ["Orquestrador (workflows duráveis + máquina de estados do deal)"]
        POL["Motor de Políticas: guardrails, limites, consentimento, supressão"]
        FIN["Cofre Financeiro: webhooks Pix, trava de pagamento"]
    end
    ORQ --> A1["1. Estrategista de Nicho"]
    ORQ --> A2["2. Caçador de Leads"]
    ORQ --> A3["3. Conversador / Qualificador"]
    ORQ --> A4["4. Prototipador Rápido"]
    ORQ --> A5["5. Arquiteto de Preço e Escopo"]
    ORQ --> A6["6. Guardião Financeiro"]
    ORQ --> A7["7. Gerente de Produção"]
    A1 --> MEM[("Memória: Postgres + pgvector")]
    A2 --> MEM
    A3 --> MEM
    A4 --> MEM
    A5 --> MEM
    A6 --> FIN
    A7 --> MEM
    A3 -->|"toda mensagem enviada passa por"| POL
    ORQ -->|"só 2 tipos de interrupção"| NOTI["Caixa de Permissão Cirúrgica / Card Fechado"]
    NOTI --> U
```

**Regra de ouro de interrupção:** só existem dois eventos que geram notificação: `CHECKIN_CIRURGICO` e `CARD_FINANCIADO`. Todo o resto (rejeições, "vou ver e te falo", curiosos, pechincheiros) vai para um *Arquivo Silencioso* que você só abre se quiser.

### 1.2 Os agentes

Cada agente é uma **função com contrato fixo** (entrada e saída em JSON validado por schema), ferramentas limitadas e memória própria. Eles não conversam livremente entre si: o Orquestrador passa artefatos pelo banco. Isso torna o sistema auditável, testável e barato.

#### Agente 0 — Orquestrador ("Sócio-Chefe")
- **Responsabilidade:** conduzir a máquina de estados de cada deal, agendar o trabalho dos demais agentes, escolher o que priorizar com base na sua **capacidade** (horas livres/semana) e decidir quando acionar você.
- **Não é um LLM solto:** é um **workflow durável** (Inngest/Temporal) com passos explícitos; o LLM só entra em nós de decisão, como "esse lead merece prototipagem?".
- **Loop semanal (cron):** (1) reavaliar nichos; (2) reabastecer o funil se o pipeline estiver abaixo da meta; (3) revisar experimentos; (4) recalcular capacidade; (5) enviar o *Resumo de Domingo* (opcional, 1 tela).

#### Agente 1 — Estrategista de Nicho
- **Missão:** transformar suas habilidades em **micro-ofertas afiadas para compradores específicos** (ex.: "página de aula experimental com agendamento no WhatsApp para estúdios de pilates").
- **Entradas:** inventário de habilidades, portfólio, velocidade de entrega, tipos de trabalho preferidos, sinais de mercado (volume de leads com dor, preços praticados, concorrência).
- **Ferramentas:** Google Places/Trends, dados abertos de CNPJ, plataformas de freelas (Workana, 99Freelas), pesquisa web, base interna de resultados.
- **Saída:** `Oferta` com: nicho, comprador, dor, promessa mensurável, escopo-padrão, faixa de preço, tempo de build, **score de aposta** = `(margem × urgência × facilidade de achar compradores × encaixe com você) / esforço`.
- **Estratégia de exploração (bandit):** mantém ~70% do esforço nas 2 melhores ofertas e ~30% em testes de novas, com **orçamento de teste** (ex.: 40 abordagens por oferta antes de decidir manter/matar).
- **Guardrails:** veta nichos regulados que você não quer (saúde com promessa clínica, jogos de azar, finanças reguladas etc. — lista configurável); exige que cada oferta caiba na sua capacidade de entrega.

#### Agente 2 — Caçador de Leads
- **Missão:** achar **pessoas/negócios específicos** com dor visível e monetizável, e montar um *dossiê de dor* com evidências.
- **Fontes por ordem de qualidade (ver seção 2):**
  1. **Demanda declarada:** pedidos em plataformas de freelas, grupos públicos, comentários e DMs *recebidos*.
  2. **Sinais públicos de dor:** negócio no Google Maps sem site ou com site quebrado, só Linktree, Instagram ativo sem canal de conversão, CNPJ aberto há menos de 90 dias sem presença digital.
  3. **Listas B2B de e-mail público corporativo** (com base legal de legítimo interesse e opt-out).
- **Saída:** `Lead` com score de **dor × capacidade de pagar × contatabilidade legal**, canal permitido recomendado e as evidências (prints/URLs/data).
- **Guardrails:** não coleta dados sensíveis (art. 5º, II LGPD); respeita lista de supressão global; deduplica por CNPJ/telefone/perfil; descarta menores e pessoas físicas sem atividade comercial.

#### Agente 3 — Conversador / Qualificador
- **Missão:** conduzir conversa natural em PT-BR, diagnosticar, validar urgência e **descobrir orçamento realista** sem soar como interrogatório.
- **Método de qualificação (BANT adaptado + dor):** *dor concreta → impacto em R\$ → urgência → quem decide → faixa de investimento* (sondada com perguntas de ancoragem, ex.: "Pra esse tipo de projeto, o pessoal costuma investir entre R\$ 1,5 mil e R\$ 4 mil conforme o que entra. Faz sentido pra você olhar nessa faixa?").
- **Persona:** "assistente do [Seu Nome]". Português coloquial profissional, mensagens curtas, áudio *não* simulado, sem emoji em excesso, sem fingir ser humano.
- **Saída por conversa:** `Qualificação` (dor, valor estimado do problema, orçamento declarado/inferido, decisor, urgência, objeções) + decisão: `descartar | nutrir | prototipar | check-in cirúrgico`.
- **Check-in Cirúrgico:** disparado só quando (a) o lead tem orçamento ≥ piso mínimo configurado e urgência ≥ média e (b) há um *gesto humano* que aumenta a conversão (ex.: você mandar um áudio de 20 segundos ou aprovar um desconto). Custa a você **menos de 60 segundos**.
- **Guardrails (via Motor de Políticas, não via prompt):** limite diário de novas conversas por canal, janelas de horário (8h–20h, sem domingo), parada imediata ao detectar "pare/não quero/sai fora", nunca prometer prazo ou preço fora do que o Arquiteto liberou.

#### Agente 4 — Prototipador Rápido
- **Missão:** gerar, em minutos, uma **prévia tangível e personalizada** que vira (a) arma de venda e (b) ponto de partida da construção.
- **Tipos suportados (um *gerador* por tipo):**

| Tipo de entrega | Artefato de prévia | Como é gerado |
|---|---|---|
| Site / landing page | Página navegável com marca/cores/textos do lead | LLM de código → projeto Next.js/HTML → deploy em *preview* |
| App / SaaS | Fluxo de 3–5 telas clicável | Geração de UI + navegação mockada |
| Vídeo | Roteiro + storyboard + 1 cena de amostra | LLM + geração de imagem |
| Apresentação | Esqueleto de slides (8–12) com conteúdo real | pptxgenjs/Marp + marca do lead |
| Treinamento | Ementa + 1 módulo-piloto | LLM estruturado |
| Ferramenta custom | Demo com dados fictícios | Script/planilha/mini-app |

- **Proteção anti-cópia (essencial):** a prévia sai com marca d'água ("Prévia — Estúdio X / [Seu Nome]"), em domínio de preview com `noindex`, **sem download do código**, funcionalidades-chave simuladas, link com expiração (ex.: 7 dias) e rastreamento de visualização. O que o cliente vê vende; o que ele leva só existe depois do pagamento.
- **Regra de qualidade:** passa por um **avaliador automático** (checklist: marca correta, sem lorem ipsum, mobile ok, links funcionam, nenhum dado falso sobre o cliente) antes de qualquer envio.
- **Custo-alvo:** < R\$ 5 por prévia (LLM + deploy). Só é acionado depois de qualificação mínima, para não gastar em curioso.

#### Agente 5 — Arquiteto de Preço e Escopo
- **Missão:** (1) precificar por **valor**, não por hora; (2) produzir o **escopo blindado** (anti-retrabalho).
- **Cálculo de preço (transparente e auditável):**
  1. `valor_anual_estimado` = ganho que a solução gera ao cliente (ex.: novos alunos/mês × mensalidade × retenção).
  2. `preço_âncora` = 10%–30% do valor do primeiro ano (faixa por tipo de projeto), limitada pelo **teto de capacidade de pagamento** (orçamento declarado, porte do negócio, sinais públicos).
  3. `piso` = seu custo-hora mínimo × horas estimadas × fator de risco. Nunca propõe abaixo do piso.
  4. **Três pacotes (Bom/Melhor/Ideal)** com ancoragem: o do meio é o alvo; o "Ideal" existe para ancorar.
  5. Desconto só dentro de uma **margem pré-autorizada** (ex.: até 10% por pagamento à vista). Acima disso → Check-in Cirúrgico.
- **Escopo blindado (documento versionado, com hash):**
  - **Entregáveis exatos** (nº de páginas/telas/vídeos/módulos/integrações).
  - **Requisitos funcionais** e **formato de entrega** (domínio, arquivos, acessos).
  - **Fora do escopo** (lista explícita; ex.: "textos jurídicos", "hospedagem paga", "novas páginas", "gestão de tráfego").
  - **Cliente fornece** (logotipo, textos, acessos, em até X dias; o prazo só começa quando chegar).
  - **Critérios de aceite** objetivos (checklist verificável).
  - **Revisões:** máx. 2 rodadas de ajustes menores em até 7 dias corridos após a entrega; mudança de escopo = **aditivo cobrado à parte**.
  - **Silêncio = aceite:** sem resposta em 5 dias após entrega, considera-se aceito e o saldo vence.
- **Validador de escopo:** um segundo LLM ("advogado do diabo") procura ambiguidades ("site moderno", "algumas páginas", "integrações") e **reprova** o documento até que cada item seja mensurável.

#### Agente 6 — Guardião Financeiro
- **Missão:** gerar proposta + Termo de Escopo e Entrega, emitir cobrança Pix, **segurar a porta** e liberar o que for devido, nada além.
- **Fluxo:** proposta aceita → termo enviado para assinatura eletrônica → assinatura registrada → Pix do sinal (50% configurável) → **webhook confirmado** → deal vira `FINANCIADO` → Card liberado para você. Na entrega: prévia → saldo → webhook → pacote final liberado.
- **Este agente tem o menor uso de LLM.** Textos de cobrança são templates. O LLM só ajuda a redigir mensagens de lembrete, e o envio passa pelo Motor de Políticas.
- **Trava dura:** implementada em banco (ver seção 5.4). Nenhum agente, nem você sem querer, consegue colocar um deal em produção sem pagamento e assinatura registrados. Só existe um *override manual* explícito ("liberar por conta e risco"), registrado em auditoria.
- **Cobrança de saldo:** lembretes escalonados (D0, D+2, D+5, D+10), juros/multa previstos no termo, entrega **gated** via cofre de entregas.

#### Agente 7 — Gerente de Produção
- **Missão:** transformar o deal financiado em **plano executável** e proteger sua agenda.
- **Produz:** roadmap passo a passo, notas de arquitetura, marcos com estimativas, checklist de aceite, pacote inicial (protótipo aprovado + repositório base + assets + briefing do cliente) e **prazo realista** calculado contra sua **fila e capacidade** (não contra o otimismo do vendedor).
- **Capacidade:** `horas_livres_semana − horas_comprometidas` por faixa; recusa/escalona deals que estourem sua capacidade (o Orquestrador reduz a prospecção quando a fila está cheia: **freio automático**).
- **Pós-entrega:** botão "Entregar & Encerrar" empacota arquivos/acessos, gera a prévia da entrega, envia o link do saldo, monitora o pagamento, libera o pacote final, pede depoimento e arquiva. Registra horas reais vs. estimadas para calibrar precificação futura.

#### Camada transversal — Sentinela de Compliance & Reputação (determinística)
Motor de regras que intercepta **toda** ação de saída: checa consentimento/base legal, lista de supressão, limites por canal, horário, conteúdo proibido (promessas de resultado, garantias falsas), e o "orçamento de reputação" (se a taxa de bloqueio/denúncia sobe, **o sistema reduz sozinho o ritmo** ou pausa o canal).

### 1.3 Modelo de memória

| Camada | O que guarda | Onde | Uso |
|---|---|---|---|
| **Memória de trabalho** | Estado do deal em curso, contexto da conversa atual | Postgres (`deals`, `conversations`) + janela de contexto | Cada passo do workflow reidrata só o necessário |
| **Memória episódica** | Todas as mensagens, prévias, propostas, resultados | Postgres + Storage | Auditoria, treino de playbooks, disputas |
| **Memória semântica** | Aprendizados por nicho: dores, objeções, preços que fecharam, textos que converteram | Postgres + `pgvector` | Recuperação (RAG) para o Estrategista, Conversador e Arquiteto |
| **Memória procedural** | Playbooks versionados: prompts, roteiros de conversa, templates de escopo | Repositório Git + tabela `playbooks` | Cada alteração é um experimento A/B com métrica |
| **Memória de política** | Seus guardrails: piso de preço, nichos vetados, horários, limites | Tabela `autonomy_policies` | Lida pelo Motor de Políticas (nunca "lembrada" pelo LLM) |
| **Perfil do builder** | Habilidades, portfólio, velocidade real vs. estimada, preferências | Postgres | Alimenta Estrategista e Gerente de Produção |

**Higiene de memória:** dados pessoais de leads descartados são anonimizados/excluídos em 90 dias (LGPD: minimização); o aprendizado agregado (por nicho) permanece sem identificar pessoas.

### 1.4 Máquina de estados do deal (o "coração")

```mermaid
stateDiagram-v2
    [*] --> DESCOBERTO
    DESCOBERTO --> ABORDADO: Motor de Políticas libera
    ABORDADO --> EM_CONVERSA: respondeu
    ABORDADO --> ARQUIVADO: sem resposta (D+10)
    EM_CONVERSA --> QUALIFICADO: dor + urgência + orçamento
    EM_CONVERSA --> ARQUIVADO: sem fit / pediu para parar
    QUALIFICADO --> PROTOTIPADO: prévia enviada
    PROTOTIPADO --> CHECKIN_CIRURGICO: lead quente (opcional)
    CHECKIN_CIRURGICO --> PROPOSTA_ENVIADA
    PROTOTIPADO --> PROPOSTA_ENVIADA
    PROPOSTA_ENVIADA --> ESCOPO_ASSINADO: termo assinado
    ESCOPO_ASSINADO --> FINANCIADO: webhook Pix do sinal confirmado
    FINANCIADO --> EM_PRODUCAO: você aceita o card
    EM_PRODUCAO --> ENTREGUE: prévia + link do saldo
    ENTREGUE --> PAGO_FINAL: webhook do saldo confirmado
    PAGO_FINAL --> ENCERRADO
    PROPOSTA_ENVIADA --> ARQUIVADO: recusa / expira
```

**Invariantes (impostas pelo banco):**
- `FINANCIADO` só existe se há `assinatura.status = 'assinado'` **e** `pagamento(tipo='sinal').status = 'confirmado'` (com `payment_event` idempotente e assinado pelo gateway).
- `EM_PRODUCAO` só a partir de `FINANCIADO`.
- `PAGO_FINAL` só com `pagamento(tipo='saldo')` confirmado; o `pacote_final` só é liberado nesse estado.

### 1.5 Loop de orquestração

```
A cada ciclo (event-driven + cron de reabastecimento):
1. Ler capacidade e políticas.  → Se fila cheia: reduzir prospecção (freio automático).
2. Estrategista: manter/matar/testar ofertas (bandit).
3. Caçador: reabastecer funil até a meta diária (respeitando limites por canal).
4. Para cada lead elegível: Sentinela → Conversador (abordagem).
5. Para cada resposta: Conversador qualifica → decisão {descartar|nutrir|prototipar|checkin}.
6. Prototipador (só se qualificado) → Avaliador de qualidade → envio.
7. Arquiteto: preço + escopo → Validador → Guardião: proposta + termo + Pix.
8. Webhook de pagamento → FINANCIADO → Gerente de Produção monta o Card → notifica você.
9. Entrega → saldo → encerramento → métricas → atualizar memória.
```

**Orçamento de custo por deal:** limite de gasto de LLM/infra por lead (ex.: R\$ 0,50 até qualificar; R\$ 5 para prototipar) com *kill switch* por deal.

---

## 2. Análise Honesta de Viabilidade & Engenharia Anti-Bloqueio

> [!WARNING]
> As regras de API e de política das plataformas mudam com frequência. Os pontos abaixo refletem o estado geral conhecido; **antes de construir cada conector, confirme a documentação oficial vigente** (Meta for Developers, LinkedIn Developer, TikTok for Developers, WhatsApp Business Platform). Valores em R\$ são ordens de grandeza.

### 2.1 Matriz de viabilidade

| Capacidade | Automação 100% hoje? | Risco de ban | Veredito |
|---|---|---|---|
| **Instagram:** responder DMs *recebidas* e comentários (API oficial) | ✅ Sim, dentro da janela de 24h | Baixo | Núcleo do canal |
| **Instagram:** *primeira* DM para desconhecido | ❌ Não existe na API | Altíssimo se feito por automação não oficial | Só manual/semiautomático |
| **Instagram:** resposta privada a comentário | ✅ Sim (1 por comentário, em até 7 dias) | Baixo | Ótimo para *comment-to-DM* |
| **Instagram:** descobrir leads por API | ⚠️ Parcial (Business Discovery e hashtags, com limites) | Baixo | Complemento |
| **LinkedIn:** mensagens e conexões por API | ❌ Sem API pública para isso (restrito a parceiros) | Alto com ferramentas de automação | Modo Rascunho |
| **LinkedIn:** publicar conteúdo próprio | ✅ API oficial para posts | Baixo | Gera inbound |
| **TikTok:** DM de prospecção | ❌ Sem API pública para isso | Alto | Não contar com isso |
| **TikTok:** publicar vídeos | ⚠️ Content Posting API exige auditoria do app | Baixo | Gera inbound |
| **WhatsApp:** responder quem escreveu (24h) | ✅ API oficial | Baixo | Núcleo do canal |
| **WhatsApp:** iniciar conversa fria | ⚠️ Só com *template* aprovado + opt-in; custo por mensagem | Médio/Alto sem opt-in | Só com consentimento |
| **WhatsApp:** API não oficial (Baileys, Z-API etc.) | ✅ Tecnicamente | **Muito alto** (ban do número) | **Não usar para prospecção** |
| **E-mail B2B:** envio frio com descadastro | ✅ Sim | Médio (reputação do domínio) | Canal frio mais viável |
| **Google Maps/Places, CNPJ aberto, freelas** | ✅ Sim (termos específicos) | Baixo | **Melhor fonte de leads** |
| **Pix/cobrança/webhook (Asaas, Mercado Pago, Stripe BR, OpenPix)** | ✅ Sim | Risco só de compliance/antifraude | Núcleo |
| **Assinatura eletrônica (ZapSign, ClickSign, D4Sign)** | ✅ Sim, por API | Baixo | Núcleo |

### 2.2 Canal por canal (o que fazer e o que nunca fazer)

#### Instagram (Meta Graph API / Instagram API)
- **O que a API oficial permite:** contas **Business/Creator** (via Meta App em modo *Live*, com *App Review* para permissões de mensagens e comentários). Você pode responder DMs recebidas na janela de 24h (e com a tag de agente humano, por até 7 dias, quando uma pessoa participa), moderar comentários e enviar **resposta privada a um comentário**.
- **O que não permite:** DM inicial a quem nunca interagiu. Não há como "chamar 50 donos de estúdio" por API.
- **Como o Sócio ganha mesmo assim (arquitetura aprovada):**
  1. **Comment-to-DM:** você (ou o Sócio em Modo Rascunho) publica conteúdo com isca ("comente QUERO e te mando o modelo"); quem comenta recebe resposta privada automática. Lead que *pediu*.
  2. **Engajamento humano guiado:** o Sócio lista 15 perfis/dia com dossiê e **rascunha** o comentário/DM; você (ou um clique no celular) envia da sua conta. Fica dentro do comportamento humano normal.
  3. **Anúncios Click-to-Message** (Meta Ads) com orçamento pequeno: o anúncio abre a conversa e libera a janela de resposta.
- **Nunca:** bots de automação de navegador, "growth tools" que curtem/seguem/enviam em massa, scraping logado, múltiplas contas descartáveis. Ban da conta principal destrói seu ativo de marca.
- **Limites práticos conservadores:** ≤ 20–30 DMs *manuais* novas/dia por conta madura; aquecimento gradual em contas novas; zero links encurtados suspeitos na primeira mensagem.

#### LinkedIn
- **Realidade:** o LinkedIn **não oferece API pública para mensagens ou conexões**; as automações de mercado (extensões, nuvem) violam os Termos e o risco de restrição/banimento da conta é real.
- **Arquitetura segura:**
  - **Modo Rascunho obrigatório** para envio: o Sócio pesquisa (manualmente a partir da busca, ou via Sales Navigator, sem scraping automatizado), cria o dossiê e prepara **mensagem + comentário em post recente** do lead; você envia (5–10 min/dia em lote, opcional).
  - **Conteúdo próprio via API oficial** (posts): prova de portfólio e cases anonimizados, gerando DMs *recebidas* (que o Sócio ajuda a responder em rascunho).
  - Limites conservadores: ≤ 15–20 convites personalizados/dia, ≤ ~100/semana; nada de mensagem idêntica em massa.
- **Veredito:** canal de **maior ticket** (decisores B2B), mas de **menor automação**. Trate como canal premium semiautomático.

#### TikTok
- **Realidade:** não há API pública para DM de prospecção; a *Content Posting API* exige auditoria (apps não auditados publicam só como privado); a *Research API* é restrita. TikTok é **canal de inbound e prova social**, não de outbound.
- **Arquitetura:** o Sócio **gera roteiros e pautas** (cases, "antes e depois", demos de protótipo) e **escuta** comentários de forma assistida (curadoria manual de links). Respostas a comentários em Modo Rascunho. Qualquer lead vindo daí é levado ao **WhatsApp** por link/QR no bio.
- **Veredito:** tratar como motor de **atração** para o seu ecossistema (perfil + link para WhatsApp), com o Sócio apenas produzindo o conteúdo.

#### WhatsApp (o canal que fecha no Brasil)
- **API oficial (WhatsApp Business Platform / Cloud API):** conversas iniciadas pelo cliente abrem janela de 24h com respostas livres; **mensagens iniciadas pela empresa fora da janela exigem template aprovado** e são cobradas por mensagem (da ordem de R\$ 0,30–0,40 para marketing; confirmar tabela vigente). A política exige **opt-in** do destinatário.
- **Como abrir a janela legitimamente (padrão do Sócio):**
  - Link/QR `wa.me` com texto pré-preenchido em: e-mail frio, bio do Instagram, protótipo enviado, anúncios Click-to-WhatsApp.
  - O lead que clicou está em **opt-in** → o Sócio conversa livremente.
- **Não usar APIs não oficiais para prospecção.** Número banido significa perder seu canal principal de vendas.
- **Atenção a políticas de IA:** a Meta tem restringido chatbots de IA de propósito geral na plataforma; o Sócio opera como **assistente de negócio com escopo definido** (qualificação/atendimento do seu serviço), sempre com transferência para humano. Verifique a política vigente antes de lançar.
- **Qualidade do número:** quality rating alto, taxa de bloqueio baixa, templates úteis, `STOP`/"sair" respeitado instantaneamente.

#### E-mail B2B (canal frio mais viável)
- **Base legal:** LGPD, art. 7º, IX (legítimo interesse), com **avaliação de impacto simples (LIA) documentada**, **opt-out em um clique**, só e-mail corporativo público e relevante para o negócio.
- **Engenharia:** domínio secundário dedicado (ex.: `seunome-studio.com.br`), SPF/DKIM/DMARC, aquecimento de 3–4 semanas, volume baixo (30–50/dia por caixa, inicialmente), texto simples sem rastreadores agressivos, personalização real (com a evidência da dor), bounce <2%, denúncias <0,1%. Respeitar as regras de remetentes em massa do Gmail/Yahoo.
- **Conteúdo:** link do protótipo/diagnóstico + botão para o WhatsApp.

#### Fontes de leads *legais e de alta intenção* (prioridade nº 1)
1. **Plataformas de freelas (Workana, 99Freelas, grupos):** quem já pediu e informa orçamento. A resposta personalizada com **protótipo anexo** é diferencial enorme. Siga os termos da plataforma (muitas proíbem levar a conversa para fora; trabalhe dentro delas).
2. **Google Maps/Places API + checagem de site:** negócios locais sem site/agenda/pagamento online.
3. **CNPJ novos (dados abertos da Receita):** empresa recém-aberta com necessidade de presença digital.
4. **Sinais de Instagram público (verificação manual assistida):** bio com "chame no direct", link só de Linktree, comentários sem resposta.
5. **Indicação:** pós-entrega, o Sócio pede 2 indicações (a fonte de menor custo).

### 2.3 Compliance e reputação (Brasil)

- **LGPD:** registrar base legal por lead, finalidade, origem do dado; **direito de exclusão e oposição** atendidos em ≤ 48h; **lista de supressão global**; minimização e expiração (90 dias para descartados); DPO = você (simples) + política de privacidade pública.
- **Identificação:** primeira mensagem diz quem é ("assistente de IA do [Nome]"); **nunca negar ser IA** se perguntado.
- **Propaganda enganosa (CDC/Conar):** proibido prometer resultado garantido ("vai dobrar suas vendas"). Promessas só de **entregáveis**.
- **Assinatura eletrônica:** válida para contratos privados (MP 2.200-2/2001; Lei 14.063/2020); use assinatura avançada com trilha de auditoria (IP, timestamp, e-mail/telefone verificado).
- **Fiscal:** emissão de NFS-e e enquadramento (MEI tem teto de faturamento anual; o Sócio acompanha o acumulado e alerta). **Valide com seu contador**.
- **Orçamento de reputação (automático):** se `taxa_bloqueio > 2%`, `denúncias > 0,3%` ou respostas negativas aumentarem, o Sentinela **pausa o canal** e reduz volume.

### 2.4 Pagamentos: o que garante que você recebe

- **Gateways:** **Asaas** (Pix com QR dinâmico, cobranças, webhooks, split) como principal por simplicidade e custo; **Mercado Pago / Stripe BR / OpenPix(Woovi)** como alternativos via **interface única de gateway** (`PaymentProvider`), trocável sem tocar nos agentes.
- **Pix:** liquidação imediata, sem chargeback clássico (existe o **MED**, mecanismo de devolução por fraude/falha operacional; mitigue com assinatura + trilha de auditoria + comprovante de entrega). Cartão tem chargeback; use apenas como opção.
- **Webhooks seguros:** validar *token/assinatura* do gateway, **idempotência** (`event_id` único), reconciliar via consulta à API antes de mudar estado, fila com reprocessamento, alerta se houver divergência.
- **Garantias estruturais:**
  1. **Sinal 50% (configurável por tipo/risco)** antes de qualquer produção.
  2. **Escopo assinado** (hash do documento anexado ao pagamento).
  3. **Entrega gated:** prévia com marca d'água/funcionalidade parcial até o saldo cair; pacote final no *Cofre de Entregas* com link liberado pelo webhook.
  4. **Retenção de acessos críticos** (domínio, código, DNS) até o saldo; cláusula de **cessão de direitos autorais só após pagamento integral**.
  5. **Multa e juros** no termo; **prazo de aceite tácito**.
- **Reputação do cliente:** para valores altos (>R\$ 8k), sinal sobe para 60–70% ou entrega em marcos.

### 2.5 O que realmente pode ser 100% automático hoje

| Etapa | Autonomia realista |
|---|---|
| Descoberta de nicho, dossiês, scoring | 100% |
| Resposta a leads **inbound** (WhatsApp/Instagram/e-mail) | 100% (com guardrails) |
| Abordagem fria **e-mail B2B** | 90% (você aprova templates/campanhas) |
| Abordagem fria WhatsApp/Instagram/LinkedIn | **Rascunho + envio humano** ou via *opt-in* gerado |
| Prototipagem | 95% (avaliador automático + amostragem sua) |
| Precificação + escopo | 90% (aprovação se fora da margem) |
| Proposta, termo, Pix, conciliação | 100% |
| Card + plano de produção | 100% |
| Cobrança do saldo e liberação | 100% |

---

## 3. Simulação Completa de Uma Venda Real (Ponta a Ponta)

> Cenário ilustrativo, com nomes e números fictícios porém plausíveis para o mercado brasileiro. **Você** = João, desenvolvedor/designer solo em Curitiba.

### Dia 0 — Ativação (3 minutos)
Tela **Hub de Ativação**:
- Conecta WhatsApp Business (Cloud API), Instagram Business, e-mail, Asaas e ZapSign.
- Revisa o **Inventário de Habilidades** (importado de portfólio/GitHub/PDF): sites, landing pages, apps simples, vídeos curtos, slides.
- Define: capacidade **20 h/semana**, **piso de projeto R\$ 1.500**, sinal **50%**, desconto máximo **10%**, nichos vetados: saúde com promessa clínica, jogos, cripto.
- Autonomia: Instagram/LinkedIn **Modo Rascunho**; WhatsApp (inbound) e e-mail **Aprovação 1-Clique**; Financeiro **Piloto Automático** dentro dos guardrails.
- Toca em **▶ ATIVAR**. A tela vira: *"Sócio ativo. Eu aviso quando houver algo que precise de você."*

### Dia 1 — O Estrategista escolhe o nicho
Cruza suas habilidades com os dados do mercado local (Google Maps, CNPJ, freelas). Resultado (Top 3 ofertas, com score de aposta):

| # | Oferta | Comprador | Dor | Preço-alvo | Build |
|---|---|---|---|---|---|
| 1 | **Página de Aula Experimental + Agendamento no WhatsApp** | Estúdios de pilates/studios fitness de bairro | Perdem alunos por não ter vitrine nem agendamento; Instagram sem conversão | R\$ 2.400–3.600 | 2–3 dias |
| 2 | Cardápio digital com pedidos Pix | Hamburguerias | Dependência de app com 25% de taxa | R\$ 1.800–2.800 | 2 dias |
| 3 | Vídeo institucional vertical de 45 s | Clínicas de estética | Falta de conteúdo | R\$ 1.500–2.500 | 2 dias |

Decide: **testar #1 (70%)** e **#3 (30%)** com orçamento de 40 abordagens cada.

### Dia 1–2 — O Caçador encontra um lead real
Filtro: *Pilates + Campinas/SP + estúdio com Instagram ativo + sem site próprio*. Dossiê do melhor lead:

> **Studio Vértice Pilates** — Campinas/SP · 4,8★ no Google (86 avaliações) · 3,1 mil seguidores · bio: "Agende pelo direct 👇" com link do Linktree quebrado · **12 comentários de "tem horário?" sem resposta nas últimas 3 semanas** · CNPJ ativo há 2 anos (porte pequeno) · Há 5 semanas, um stories diz "turmas lotadas às 7h, abrindo novas às 18h".
> **Dor:** perde aluno novo por demora/ausência de agendamento e de página de aula experimental. **Capacidade de pagar:** média. **Canal permitido:** e-mail corporativo público (contato@) → link `wa.me`; Instagram só em **Modo Rascunho**.

### Dia 2 — Abordagem (e-mail + rascunho de comentário)
O Sentinela libera (horário 10h, dentro do limite). **E-mail enviado** (assinatura clara):

> **Assunto:** Os 12 "tem horário?" sem resposta no Instagram do Vértice
> Oi, Camila! Sou o assistente de IA do João Silva, que desenvolve páginas e agendamentos para estúdios aqui no Sul/Sudeste. Vi que o Vértice tem ótimas avaliações, mas notei 12 comentários "tem horário?" ainda sem resposta no Instagram e o link do bio está fora do ar. Imagino que isso custe aula experimental toda semana.
> Montei uma **prévia de como seria uma página de aula experimental com agendamento no WhatsApp** com a cara do Vértice: [link]. Se fizer sentido, é só me chamar aqui: [wa.me/55…?text=Quero ver a prévia do Vértice].
> Se preferir não receber mais mensagens, é só responder "SAIR".

> A prévia aqui foi uma **versão leve** (1 tela), gerada porque a pontuação do lead passou do limiar. Já com marca d'água e link expira em 7 dias.

Em paralelo, no seu celular (Modo Rascunho), aparece **em lote de 12 itens** (opcional, 5 min): "Comentário sugerido no post do Vértice: *'Que estúdio lindo! Vocês fazem aula experimental? 😊'*". Você ignora; não faz falta.

### Dia 3 — A Camila responde no WhatsApp
Ela clicou no link do e-mail → abre a conversa (opt-in + janela de 24h). Conversa (resumida):

> **Camila:** oi vi seu email, ficou bonito kkk quanto custa?
> **Sócio (IA):** Oi, Camila! Que bom que gostou 😊 Sou o assistente do João. Antes de falar de valor, pra eu montar a proposta certa: hoje como chegam os alunos novos? É tudo pelo direct?
> **Camila:** é tudo pelo direct e indicação. mas eu respondo tarde e perco muita gente
> **Sócio:** Entendi. E se eu te perguntasse quantas aulas experimentais você gostaria de agendar por mês pra encher as turmas das 18h?
> **Camila:** umas 20 por mês, converte uns 8 em aluno
> **Sócio:** Perfeito. Cada aluno fica quanto tempo, em média, e qual a mensalidade?
> **Camila:** uns 8 meses, R\$ 290
> **Sócio:** Então 8 alunos novos por mês = ~R\$ 18,5 mil de receita no primeiro ciclo de cada turma. Projetos assim costumam ficar entre R\$ 2 mil e R\$ 4 mil, conforme o que entra (página, agendamento, integração). Essa faixa cabe pra você olhar?
> **Camila:** cabe, se resolver mesmo. preciso ver isso pra ontem, tá perdendo gente toda semana

**Qualificação registrada:** dor concreta ✔ · impacto estimado ≈ **R\$ 18,5 mil por ciclo** ✔ · urgência alta ✔ · decisora (dona) ✔ · orçamento declarado R\$ 2–4 mil ✔.

### Dia 3 — Check-in Cirúrgico (a única interrupção até aqui)
Notificação no seu celular (**1 por dia no máximo**):

> **🔥 Lead quente: Studio Vértice (Pilates, Campinas)**
> Dona quer resolver "pra ontem". Orçamento R\$ 2–4 mil. Prévia já vista 3×.
> **Sugestão do Sócio:** pacote **Melhor R\$ 3.200** (desc. possível até R\$ 2.880 à vista). 
> **[ Enviar áudio de 20s ]  [ Aprovar proposta ]  [ Deixa comigo, Sócio ]**

Você grava um áudio de 18 segundos ("Oi Camila, aqui é o João, vou cuidar do seu projeto pessoalmente. Pode confiar!"), que o Sócio envia da conversa. **Tempo gasto: 40 segundos.** (Também poderia ter tocado em "Deixa comigo".)

### Dia 3–4 — Preço e escopo blindado
**Preço (explicação transparente):**
- Valor estimado: 8 alunos/mês × R\$ 290 × 8 meses ≈ **R\$ 18,5 mil por ciclo**; a ancoragem de 10–20% sobre o 1º ciclo e o teto de pagamento declarado levam a **R\$ 2.400 / R\$ 3.200 / R\$ 4.200**.
- Custo mínimo (piso): 18 h × R\$ 100/h × 1,3 = **R\$ 2.340** → o pacote **Bom (R\$ 2.400)** é viável, mas apertado; o alvo é o **Melhor**.

**Proposta (3 pacotes):**

| | Bom — R\$ 2.400 | **Melhor — R\$ 3.200** | Ideal — R\$ 4.200 |
|---|---|---|---|
| Página de aula experimental (1 página, responsiva) | ✔ | ✔ | ✔ |
| Agendamento com botão para WhatsApp (mensagem pré-pronta) | ✔ | ✔ | ✔ |
| Calendário de horários com vagas | — | ✔ | ✔ |
| Cobrança de aula experimental com Pix | — | — | ✔ |
| Pixel + Google Analytics | — | ✔ | ✔ |
| Domínio e publicação | ✔ | ✔ | ✔ |
| Vídeo curto de 30 s para o Instagram | — | — | ✔ |

**Termo de Escopo e Entrega — trecho do pacote Melhor:**

> **Entregáveis:** (1) 1 landing page responsiva (mobile + desktop) com 6 seções (hero, aula experimental, professores, horários, depoimentos, perguntas); (2) calendário de horários com no máximo 10 turmas editáveis; (3) botão de agendamento no WhatsApp com mensagem automática pré-preenchida; (4) pixel Meta e Google Analytics instalados; (5) publicação em domínio fornecido pela CONTRATANTE.
> **Fora do escopo:** logotipo/identidade visual nova; fotos e vídeos (fornecidos pela CONTRATANTE); textos jurídicos; hospedagem/domínio pagos; gestão de tráfego pago; integração com sistemas de gestão (Tecnofit, etc.); páginas adicionais; blog.
> **A CONTRATANTE fornece em até 3 dias úteis:** logotipo, 10 fotos, textos de professores, acesso ao domínio. O prazo só começa quando tudo for recebido.
> **Prazo:** 6 dias úteis após o sinal e o recebimento do material.
> **Critérios de aceite:** checklist de 14 itens (carrega em < 3 s no 4G, formulário/botão funcionando, pixel disparando, etc.).
> **Revisões:** até **2 rodadas** de ajustes menores em até **7 dias corridos** da entrega. Mudanças fora do escopo serão orçadas à parte.
> **Aceite tácito:** 5 dias sem manifestação após a entrega = aceito.
> **Pagamento:** R\$ 3.200 = **50% (R\$ 1.600) no aceite do termo** + **50% (R\$ 1.600) na entrega**, antes da liberação dos acessos finais e da cessão de direitos autorais.

O **Validador de Escopo** reprova a 1ª versão ("calendário editável" sem quantidade) → corrige para "até 10 turmas".

### Dia 4 — Negociação
> **Camila:** Tá bom, mas dá pra fazer por R\$ 2.500?
> **Sócio:** O pacote Bom é R\$ 2.400 e já entrega a página + agendamento no WhatsApp, só sem o calendário de vagas. Já o Melhor, que é o que eu recomendo pra você, posso fechar em **R\$ 2.880 à vista no Pix** (10% off). Qual faz mais sentido?
> **Camila:** Melhor então, R\$ 2.880.

O desconto está **dentro da margem pré-autorizada**; **sem necessidade de falar com você**. Termo atualizado e versionado (v2, novo hash).

### Dia 4 — Assinatura e sinal (Guardião Financeiro)
1. Termo v2 enviado por ZapSign (assinatura por WhatsApp/e-mail) → **assinado em 12 min**.
2. Asaas gera **Pix de R\$ 1.440 (50%)** com QR dinâmico e *copia e cola*, vencimento 24h.
3. Camila paga → **webhook** `PAYMENT_RECEIVED` → validação de token + idempotência + conferência na API → `pagamento.sinal = confirmado` → o banco permite `FINANCIADO`.
4. Se ela *não* pagasse, **nada** chegaria até você. Lembretes a cada 24h por 3 dias; depois, arquiva e retorna o slot de capacidade.

### Dia 4 — Seu Card de Projeto Fechado chega (a 2ª e última interrupção)

> **📦 NOVO PROJETO FINANCIADO — Studio Vértice Pilates**
> **Cliente:** Camila Rocha, dona. Estúdio de bairro em Campinas; perde alunos por demora de resposta e falta de vitrine.
> **Produto:** Landing page de aula experimental + calendário + WhatsApp + pixel/GA.
> **Valor:** R\$ 2.880 · **Sinal pago:** R\$ 1.440 ✔ (Pix, 14h12) · **Saldo na entrega:** R\$ 1.440.
> **Prazo:** 6 dias úteis → **entrega até 12/12** (você tem 20h/semana; este projeto usa ~14h).
> **Protótipo aprovado:** [link] (repo base já criado, tokens de marca aplicados).
> **Checklist de escopo:** 14 itens ✔ **Fora do escopo:** 7 itens (ver termo).
> **Plano:** D1 base + design (4h) · D2 seções + conteúdo (4h) · D3 calendário + WhatsApp (3h) · D4 pixel/GA + publicação (2h) · D5 QA mobile + checklist (1h).
> **Material pendente do cliente:** logotipo e 10 fotos (vence em 3 dias úteis). O Sócio cobra.
> **[ Aceitar e iniciar ]  [ Pedir ajuste de prazo ]**

### Dia 5–10 — Você constrói
Você abre o repositório base: não começa em tela em branco. O Sócio cobra o material do cliente por você, responde dúvidas simples e **registra cada pedido fora do escopo** como aditivo (ex.: "pode colocar um blog?" → *"Isso é um aditivo de R\$ 600; posso incluir?"*).

### Dia 10 — Entrega e encerramento
Você clica **[ Entregar & Encerrar ]**. O Guardião Financeiro:
1. Publica a **versão de entrega** em um link privado, com **marca d'água/acessos finais retidos**.
2. Envia para a Camila o checklist de aceite + **Pix de R\$ 1.440**.
3. Ela revisa; pede 1 ajuste de cor (dentro das 2 revisões). Você ajusta em 20 min.
4. Aprova e **paga o saldo** → webhook `PAYMENT_RECEIVED` → `PAGO_FINAL`.
5. O **Cofre de Entregas** libera: código-fonte, acessos, domínio, guia de uso em PDF, + **cessão de direitos**.
6. O Sócio pede um depoimento e **duas indicações** (a fonte de menor custo), e arquiva o projeto.

**Resultado:** R\$ 2.880 recebidos (−~R\$ 6 de taxas Pix/serviços), ~15 h de seu tempo (~R\$ 190/h), **zero** horas gastas pesquisando mercado, prospectando, cobrando ou negociando. **Interrupções totais:** 2 notificações, ~40 segundos de ação humana, mais o esforço de construção.

### O que o sistema fez que você nunca viu (Arquivo Silencioso)
- 118 leads mapeados; 64 contatáveis legalmente; 37 e-mails enviados; 9 respostas; 5 conversas; 3 qualificados; 2 prévias; **1 deal**. (Exatamente o funil realista descrito na seção 0.)

---

## 4. Estrutura do Aplicativo & UX Anti-Ruído

### 4.1 Princípios de UX ("Modo Só Ativo")

1. **A tela inicial quase sempre está vazia, e isso é sucesso.** Estado padrão: *"Tudo sob controle. Nada precisa de você agora."*
2. **Orçamento de atenção:** no máx. **1 notificação push por dia** (exceto Card Financiado, que sempre notifica). Se houver vários check-ins, vira **um resumo** com fila ordenada por valor esperado.
3. **Só dois tipos de interrupção:** `Check-in Cirúrgico` e `Card Financiado`. Nenhum contador de "leads novos" ou "mensagens" na tela inicial (anti-CRM).
4. **Ação em ≤ 2 toques e ≤ 60 segundos.** Cada check-in traz tudo pronto: resumo em 3 linhas, recomendação do Sócio e botões.
5. **Arquivo Silencioso:** existe, mas fica atrás de um link discreto ("Ver bastidores"), para auditoria e curiosidade, nunca como lista de tarefas.
6. **Transparência sob demanda:** todo número tem "Por quê?" que abre a justificativa (preço, nicho, decisão do agente).

### 4.2 Mapa de telas (5 telas + 1 de ajustes)

```
┌─ Barra inferior ──────────────────────────────────────────────┐
│  ● Hub   ✋ Caixa   📦 Projeto   💰 Cofre   🔌 Canais          │
└───────────────────────────────────────────────────────────────┘
```

#### Tela 1 — Hub de Ativação
```
┌──────────────────────────────────────────┐
│  SÓCIO COMERCIAL                  [⚙]    │
│                                          │
│         ┌──────────────────┐             │
│         │   ▶  ATIVO       │  ← botão    │
│         └──────────────────┘    grande   │
│  "Trabalhando em silêncio há 6 dias"     │
│                                          │
│  Capacidade desta semana:  ▓▓▓▓▓░░░ 12h  │
│  Fila: 1 projeto em produção             │
│  Próxima entrega: Studio Vértice (12/12) │
│                                          │
│  Nada precisa de você agora. ✅           │
│                                          │
│  Meta do mês: R$ 6.000 ▓▓▓▓▓▓░░ R$ 4.320 │
│  [Ver bastidores]                        │
└──────────────────────────────────────────┘
```
- **Elementos:** botão Ativar/Pausar (com "Pausar por 7 dias"), capacidade, meta do mês (recebido, não pipeline), status de saúde dos canais (apenas semáforo, sem detalhes), *Modo Férias* (para a prospecção e recusa novos deals).
- **Onboarding (1 vez, ≤ 10 min):** (1) habilidades/portfólio, (2) capacidade e piso de preço, (3) conectar canais, (4) conectar Asaas + assinatura, (5) escolher modo de autonomia por canal, (6) Ativar.

#### Tela 2 — Caixa de Permissão Cirúrgica
```
┌──────────────────────────────────────────┐
│  PRECISO DE 1 MINUTO                     │
│  ────────────────────────────────────    │
│  🔥 Studio Vértice · Pilates · Campinas  │
│  "Dona quer resolver pra ontem.          │
│   Orçamento R$ 2–4 mil. Viu a prévia 3x" │
│                                          │
│  Sugestão: Pacote Melhor R$ 3.200        │
│  (aceito até R$ 2.880 à vista)           │
│                                          │
│  [🎙 Áudio de 20s] [✔ Aprovar] [Deixa comigo]│
│  [Por quê?]  [Ver conversa]  [Descartar] │
└──────────────────────────────────────────┘
```
- **Tipos de pedido (taxonomia fechada):** (1) *Confirmar lead quente*, (2) *Gesto humano* (áudio/mensagem), (3) *Desconto acima da margem*, (4) *Enviar mensagem em canal em Modo Rascunho* (lote), (5) *Risco* (conversa sensível, ameaça, tom agressivo).
- **Timeout inteligente:** sem resposta em 4h → "Deixa comigo" automático se a política permitir; senão, o lead aguarda sem perder o contexto.
- **Modo Rascunho em lote:** cartões "copiar e enviar" (abre o app com o texto pronto) ou "Enviar tudo" (onde permitido).

#### Tela 3 — Card de Projeto Fechado (Execução)
```
┌──────────────────────────────────────────┐
│ 📦 STUDIO VÉRTICE PILATES                │
│ [Nicho/Cliente] [Escopo] [Protótipo]     │
│ [Financeiro] [Plano] [Prazo]             │
│ ──────────────────────────────────────   │
│ Valor R$ 2.880 · Sinal ✔ R$ 1.440        │
│ Saldo na entrega R$ 1.440                │
│ Prazo: 12/12 (6 dias úteis)              │
│                                          │
│ ESCOPO BLINDADO ☑ 14 itens  ⛔ 7 fora     │
│ ☐ Landing 6 seções   ☐ Calendário (10)   │
│ ☐ WhatsApp  ☐ Pixel/GA  ☐ Publicação...  │
│                                          │
│ PLANO: D1 base · D2 seções · D3 ...      │
│ Cliente deve: logotipo ⏳ fotos ⏳         │
│                                          │
│ [▶ Iniciar]  [📎 Pacote inicial]          │
│ [📤 ENTREGAR & ENCERRAR]                  │
└──────────────────────────────────────────┘
```
- **Abas:** Cliente · Produto & Escopo · Protótipo · Financeiro · Plano · Linha do tempo.
- **Botão "Entregar & Encerrar":** gera pacote, publica entrega gated, envia link do saldo, acompanha pagamento, libera o cofre e encerra. Estados do botão: *Entregar → Aguardando aceite/saldo → Liberar pacote → Encerrado.*
- **Registro de aditivos:** botão "Cliente pediu algo fora do escopo" → o Sócio orça e negocia.

#### Tela 4 — Cofre Financeiro
```
┌──────────────────────────────────────────┐
│  COFRE                                   │
│  Recebido no mês    R$ 4.320             │
│  Garantido (sinais) R$ 2.880  ← em prod. │
│  Saldos a receber   R$ 1.440             │
│  ──────────────────────────────────────  │
│  Studio Vértice  ✔ Sinal   ⏳ Saldo       │
│  Hamburgueria X  ✔ Sinal ✔ Saldo         │
│  Alerta: faturamento acumulado 62% do    │
│  limite MEI                              │
│  [Config. split 50/50] [Taxas] [Exportar]│
└──────────────────────────────────────────┘
```
- Mostra **apenas dinheiro real** (recebido, sinal confirmado, saldo a receber). **Nada de "pipeline potencial".**
- Configurações: percentual do sinal por faixa de valor, juros/multa, gateway padrão, emissão de NFS-e, exportação para contador.

#### Tela 5 — Permissões de Canais & Autonomia
```
┌──────────────────────────────────────────┐
│ CANAIS            Modo           Saúde   │
│ WhatsApp   [Aprovação 1-Clique ▾]  🟢    │
│ Instagram  [Rascunho ▾]            🟢    │
│ LinkedIn   [Rascunho ▾]            🟡    │
│ TikTok     [Rascunho ▾]            —     │
│ E-mail     [Piloto Automático ▾]   🟢    │
│ ─ POR ETAPA ─                            │
│ Abordagem  [Aprovação 1-Clique ▾]        │
│ Preço      [Piloto (até -10%) ▾]         │
│ Contrato   [Piloto ▾]                    │
│ ─ GUARDRAILS ─                           │
│ Piso R$ 1.500 · Máx. desconto 10%        │
│ Máx. 25 abordagens/dia · 8h–20h seg-sáb  │
│ Nichos vetados: …  Tom: "profissional"   │
│ [🛑 Botão de pânico: pausar tudo]         │
└──────────────────────────────────────────┘
```
- **Três modos:** **Rascunho** (IA prepara, você envia), **Aprovação 1-Clique** (IA conduz, pausa em pontos críticos), **Piloto Automático** (autonomia total dentro dos guardrails).
- **Matriz canal × etapa:** cada célula tem um modo; padrões seguros por canal (Instagram/LinkedIn/TikTok = Rascunho).
- **Promoção gradual (confiança):** após N interações aprovadas sem edição (ex.: 30 sem correção), o app sugere "Subir para Piloto Automático?"; qualquer incidente rebaixa automaticamente.
- **Botão de pânico** e **escopo de permissões visível** (o que o Sócio pode e não pode fazer em cada conta, com revogação em um toque).

### 4.3 Matriz de notificações

| Evento | Notifica? | Como |
|---|---|---|
| Lead descartado/ignorado/pechincha | ❌ | Arquivo Silencioso |
| Lead qualificado, dentro da margem | ❌ | Segue sozinho |
| Lead quente que precisa de gesto humano | ✅ | Check-in Cirúrgico (1/dia, agrupado) |
| Desconto acima da margem | ✅ | Check-in Cirúrgico |
| Sinal confirmado (deal financiado) | ✅ | **Card Financiado** (sempre) |
| Saldo recebido | ✅ discreto | Banner no Cofre |
| Risco de reputação/ban em canal | ✅ | Alerta de risco |
| Cliente atrasou material | ❌ | O Sócio cobra; só avisa se travar o prazo |

---

## 5. Stack Tecnológica & Modelo de Dados (Individual → SaaS)

### 5.1 Princípios
- **Uma linguagem (TypeScript) de ponta a ponta** e o mínimo de infra para você manter sozinho.
- **Serviços gerenciados** onde o custo é baixo; evitar Kubernetes e microsserviços.
- **Multi-tenant desde o dia 1:** toda tabela tem `workspace_id`; você é só o *workspace #1*.
- **Abstrações nas bordas** (LLM, gateway de pagamento, canal, assinatura) para trocar fornecedores sem mexer nos agentes.

### 5.2 Stack recomendada

| Camada | Escolha (principal) | Alternativa | Por quê |
|---|---|---|---|
| **App web/PWA** | Next.js (App Router) + Tailwind + shadcn/ui | Remix/SvelteKit | PWA no celular para notificações push; uma base de código |
| **Banco + Auth + Storage** | **Supabase** (Postgres, RLS, Auth, Storage, `pgvector`) | Neon + Clerk + R2 | Multi-tenant com RLS, barato, tudo em um |
| **Workflows duráveis** | **Inngest** ou **Trigger.dev** | Temporal (mais pesado) | Retries, delays, esperas por evento (webhook), cron, sem servidor |
| **Orquestração dos agentes** | Código próprio TypeScript com **Vercel AI SDK** + schemas **Zod** (saídas estruturadas) | LangGraph | Menos abstração, mais controle e testabilidade |
| **LLMs** | Roteador multi-modelo: modelo *top* para escopo/precificação/código; modelo *rápido e barato* para triagem/rascunho; via gateway (OpenRouter/AI Gateway) | Modelos abertos para triagem | Custo por lead controlado |
| **Embeddings/RAG** | `pgvector` | Qdrant | Zero infra nova |
| **Prototipagem (web)** | LLM de código → projeto Next.js/HTML → deploy de *preview* na **Vercel/Cloudflare Pages** por API | v0/Lovable (sem API estável p/ pipeline) | Preview com URL, noindex, expiração |
| **Prototipagem (slides)** | `pptxgenjs` / Marp | Gamma API | Controle de marca |
| **Prototipagem (vídeo)** | Roteiro + storyboard (LLM + geração de imagem); cena-amostra com ferramenta de vídeo por API | Remotion (vídeo por código) | Barato e rápido |
| **WhatsApp** | **Cloud API oficial** (direto ou por BSP: 360dialog, Twilio, Zenvia, Gupshup) | Take Blip | Oficial = sem ban; BSP se quiser suporte |
| **Instagram** | **Meta Graph/Instagram API** (conta Business) | — | Oficial |
| **E-mail** | **Amazon SES** ou Resend + domínio dedicado; leitura via Gmail API/IMAP | Instantly (gestão de warm-up) | Custo baixo; reputação isolada |
| **Descoberta de leads** | Google Places API, dados abertos de CNPJ, plataformas de freelas (assistido) | Apify (respeitando ToS) | Fontes legais |
| **Pagamentos** | **Asaas** (Pix, cobranças, webhooks, split) por trás de `PaymentProvider` | Mercado Pago, Stripe BR, OpenPix | Interface única |
| **Assinatura eletrônica** | **ZapSign** (API simples, custo baixo) | ClickSign, D4Sign, Autentique | Trilha de auditoria |
| **Agenda** | Cal.com | Google Calendar | Check-ins/reuniões, se houver |
| **Observabilidade** | **Langfuse** (traces de LLM e custos) + Sentry + logs | Helicone | Auditoria e custo por deal |
| **Segredos** | Cofre cifrado (Supabase Vault/KMS) para tokens OAuth | Doppler | Tokens de canais criptografados |
| **Push** | Web Push (PWA) + WhatsApp pessoal pelo seu número | OneSignal | 1 alerta/dia |
| **CI/CD** | GitHub Actions + Vercel | — | Simples |

**Custo mensal estimado (individual, início):** R\$ 400–900 (Supabase ~R\$ 125; Vercel ~R\$ 100; Inngest free/baixo; LLMs R\$ 150–500 conforme volume; WhatsApp templates R\$ 50–150; domínio/SES R\$ 30; Langfuse free). Um único deal paga isso várias vezes.

### 5.3 Arquitetura de componentes

```mermaid
flowchart LR
    subgraph Cliente["PWA Next.js"]
      UI["5 telas"]
    end
    subgraph Edge["Backend"]
      API["API / Server Actions"]
      WH["Webhooks: Pix, WhatsApp, Instagram, ZapSign"]
      WF["Inngest: workflows e cron"]
      POL["Motor de Políticas"]
    end
    subgraph Dados["Supabase"]
      PG[("Postgres + RLS + pgvector")]
      ST[("Storage: prévias, cofre de entregas")]
    end
    subgraph Ext["Conectores (interfaces)"]
      WA["WhatsApp Cloud API"]
      IG["Instagram API"]
      EM["SES / Gmail"]
      PAY["PaymentProvider (Asaas)"]
      SIG["SignatureProvider (ZapSign)"]
      LLM["Gateway de LLM"]
    end
    UI --> API --> PG
    WH --> WF
    WF --> POL --> Ext
    WF --> LLM
    WF --> PG
    PAY --> WH
    WA --> WH
    IG --> WH
    SIG --> WH
```

### 5.4 Modelo de dados (core em SQL, multi-tenant)

```sql
-- ============ MULTI-TENANCY ============
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  plano text not null default 'privado',          -- 'privado' | 'solo' | 'pro'
  criado_em timestamptz default now()
);
create table membros (
  workspace_id uuid references workspaces(id),
  user_id uuid references auth.users(id),
  papel text not null default 'dono',             -- dono | colaborador
  primary key (workspace_id, user_id)
);
-- RLS em TODAS as tabelas: using (workspace_id in (select workspace_id from membros where user_id = auth.uid()))

-- ============ PERFIL DO BUILDER ============
create table habilidades (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  tipo text not null,            -- site | app | video | slides | treinamento | ferramenta
  nivel int, horas_tipicas numeric, preferencia int,   -- 1..5
  portfolio jsonb default '[]'
);
create table capacidade (
  workspace_id uuid not null, semana date not null, horas_livres numeric not null,
  primary key (workspace_id, semana)
);

-- ============ NICHOS E OFERTAS ============
create table ofertas (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  nicho text not null, comprador text, dor text, promessa text,
  escopo_padrao jsonb, faixa_preco_min numeric, faixa_preco_max numeric,
  horas_estimadas numeric, score_aposta numeric,
  status text default 'teste',   -- teste | ativa | pausada | morta
  orcamento_abordagens int default 40,
  playbook_versao text
);

-- ============ LEADS E CONSENTIMENTO ============
create table leads (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  oferta_id uuid references ofertas(id),
  nome text, empresa text, cnpj text,
  fonte text not null,            -- google_maps | cnpj_novo | freelas | inbound_ig | inbound_wa | email_b2b | indicacao
  dossie jsonb,                   -- evidências da dor (urls, datas, prints)
  score_dor numeric, score_pagar numeric, score_contato numeric,
  base_legal text not null,       -- legitimo_interesse | consentimento | contrato
  origem_dado text not null,
  expira_em date,                 -- minimização LGPD
  status text default 'descoberto'
);
create table canais_contato (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  lead_id uuid references leads(id), tipo text not null, valor text not null,
  opt_in boolean default false, opt_in_origem text, opt_in_em timestamptz
);
create table supressao (        -- lista global de "não contatar"
  workspace_id uuid not null, tipo text, valor_hash text, motivo text, criado_em timestamptz default now(),
  primary key (workspace_id, tipo, valor_hash)
);

-- ============ CANAIS E AUTONOMIA ============
create table canais (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  tipo text not null,              -- whatsapp | instagram | linkedin | tiktok | email
  credencial_ref text,             -- referência ao cofre; NUNCA token em texto puro
  escopos text[], saude text default 'verde', limite_dia int
);
create table politicas_autonomia (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  canal text, etapa text,          -- null = global
  modo text not null,              -- rascunho | aprovacao_1clique | piloto
  guardrails jsonb                 -- piso, desconto_max, horario, limite_dia, nichos_vetados
);

-- ============ CONVERSAS ============
create table conversas (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  lead_id uuid references leads(id), canal text, estado text, humano_assumiu boolean default false
);
create table mensagens (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  conversa_id uuid references conversas(id), direcao text, autor text,   -- agente | humano | lead
  conteudo text, status text, enviado_em timestamptz default now(),
  aprovada_por uuid, politica_checada boolean not null default false
);

-- ============ PROTÓTIPOS ============
create table prototipos (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  lead_id uuid references leads(id), tipo text, url_preview text, expira_em timestamptz,
  artefatos_ref text, avaliacao jsonb, visualizacoes int default 0, custo_brl numeric
);

-- ============ DEALS, PREÇO E ESCOPO ============
create table deals (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  lead_id uuid references leads(id), oferta_id uuid references ofertas(id),
  estado text not null default 'descoberto',
  valor_total numeric, percentual_sinal numeric default 50,
  prazo_dias_uteis int, entrega_prevista date,
  criado_em timestamptz default now()
);
create table propostas (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, deal_id uuid references deals(id),
  pacote text, valor numeric, racional_preco jsonb, validade date, status text
);
create table escopos (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, deal_id uuid references deals(id),
  versao int not null, entregaveis jsonb not null, fora_do_escopo jsonb not null,
  cliente_fornece jsonb, criterios_aceite jsonb not null,
  max_revisoes int default 2, janela_revisao_dias int default 7, aceite_tacito_dias int default 5,
  hash_documento text not null, validado_por_agente boolean default false
);
create table assinaturas (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  deal_id uuid references deals(id), escopo_id uuid references escopos(id),
  provedor text, status text, assinado_em timestamptz, trilha jsonb
);

-- ============ FINANCEIRO ============
create table pagamentos (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null,
  deal_id uuid references deals(id),
  tipo text not null,                 -- sinal | saldo | aditivo
  valor numeric not null, provedor text, provedor_id text unique,
  pix_copia_cola text, status text default 'pendente',  -- pendente | confirmado | estornado
  confirmado_em timestamptz
);
create table eventos_pagamento (       -- idempotência de webhook
  provedor text, event_id text, payload jsonb, processado boolean default false,
  recebido_em timestamptz default now(), primary key (provedor, event_id)
);

-- ============ PRODUÇÃO ============
create table cards_projeto (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, deal_id uuid unique references deals(id),
  resumo_cliente jsonb, plano jsonb, marcos jsonb, pacote_inicial_ref text, status text
);
create table entregas (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, deal_id uuid references deals(id),
  pacote_final_ref text, link_previa text, liberado boolean default false, liberado_em timestamptz
);
create table revisoes (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, deal_id uuid references deals(id),
  numero int, descricao text, dentro_do_escopo boolean, aditivo_pagamento_id uuid
);

-- ============ OBSERVABILIDADE E AUDITORIA ============
create table execucoes_agente (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, deal_id uuid,
  agente text, modelo text, tokens_in int, tokens_out int, custo_brl numeric, entrada jsonb, saida jsonb, criado_em timestamptz default now()
);
create table auditoria (
  id bigserial primary key, workspace_id uuid not null, ator text, acao text, entidade text, entidade_id uuid, detalhe jsonb, criado_em timestamptz default now()
);
create table notificacoes (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null, tipo text not null
    check (tipo in ('checkin_cirurgico','card_financiado','alerta_risco','saldo_recebido')),
  deal_id uuid, payload jsonb, lida boolean default false, criado_em timestamptz default now()
);
```

**A trava dura (anti "produzir sem sinal"):**

```sql
create or replace function trava_financiamento() returns trigger as $$
begin
  if new.estado in ('financiado','em_producao') then
    if not exists (select 1 from assinaturas a where a.deal_id = new.id and a.status = 'assinado')
       or not exists (select 1 from pagamentos p where p.deal_id = new.id and p.tipo = 'sinal' and p.status = 'confirmado') then
      raise exception 'Deal % não pode avançar: falta assinatura ou sinal confirmado', new.id;
    end if;
  end if;
  if new.estado = 'pago_final' and not exists (
      select 1 from pagamentos p where p.deal_id = new.id and p.tipo = 'saldo' and p.status = 'confirmado') then
    raise exception 'Deal % sem saldo confirmado', new.id;
  end if;
  return new;
end; $$ language plpgsql;

create trigger deals_trava before insert or update of estado on deals
for each row execute function trava_financiamento();
```
Somente o **serviço de webhook** (papel `service_role` com RLS própria) pode marcar `pagamentos.status = 'confirmado'`; agentes e UI não têm esse privilégio.

### 5.5 Do privado ao SaaS (sem reescrever)

| Preocupação | Fase privada | Fase SaaS |
|---|---|---|
| Tenancy | 1 workspace, RLS ativa desde o começo | N workspaces, cobrança por assinatura |
| Credenciais de canais | OAuth do dono | OAuth por tenant, cofre por tenant, *App Review* da Meta para uso multi-conta |
| Gateways | Sua conta Asaas | **Subcontas** (Asaas white label/split) ou Stripe Connect; cada usuário recebe na própria conta; comissão opcional |
| Habilidades/ofertas | Seu perfil | Perfil por tenant; **memória semântica agregada e anonimizada** entre tenants (opt-in) |
| Playbooks | Seus prompts | Biblioteca de playbooks versionados + *marketplace* |
| LGPD | Você é controlador | Você vira **operador/controlador conjunto**: DPA, termos, DPO, registro de tratamento |
| Limites/custos | Orçamento fixo | Quotas por plano, cobrança por uso de LLM (créditos) |
| Antiban | 1 número/1 conta | Isolamento por tenant: reputação de um não contamina outro (domínios, números, IPs separados) |
| Admin | Nenhum | Painel de suporte, *feature flags*, métricas de coorte |

> [!IMPORTANT]
> O maior risco de escalar para SaaS é **plataforma/política**: Meta (App Review, política de IA no WhatsApp) e LinkedIn. Por isso o produto SaaS deve ser vendido como **"motor de demanda inbound + qualificação + fechamento financeiro"**, não como "robô de prospecção em massa".

---

## 6. Roadmap de Construção em 3 Fases

### Fase 1 — "Caixa Rápido" (MVP funcional · 3–4 semanas · meta: 1º deal pago)

**Filosofia:** provar o *dinheiro*, não a tecnologia. Tudo que for arriscado ou caro de integrar fica **manual com apoio de IA**.

| Semana | Entregas |
|---|---|
| **1** | Next.js + Supabase (modelo de dados core + RLS + trava de financiamento). Perfil de habilidades. **Estrategista de Nicho** (relatório de top 3 ofertas com dados de Google Maps/CNPJ). **Caçador v0:** gera lista de 50–100 leads por oferta com dossiê (CSV/tela simples). |
| **2** | **Conversador v0 em Modo Rascunho:** você cola/importa a resposta do lead e recebe sugestão de resposta + qualificação. **Prototipador v0** para *site/landing page* (um único tipo) com preview protegido (marca d'água, noindex, expiração). Envio manual via seu WhatsApp/Instagram/e-mail. |
| **3** | **Arquiteto de Preço e Escopo** (3 pacotes + escopo blindado + validador) + **proposta/termo em PDF** (PT-BR). **Asaas:** Pix de sinal e saldo, **webhook com idempotência**, trava de banco. Assinatura via ZapSign (ou aceite eletrônico simples no início). |
| **4** | **Card de Projeto Fechado v1** + **Gerente de Produção v0** (plano, prazo, pacote inicial) + botão **Entregar & Encerrar** (entrega gated). Rodar a campanha real: 150–200 abordagens manuais assistidas. |

**Critério de saída:** **1 projeto pago de ponta a ponta** (sinal e saldo via Pix, escopo assinado, zero retrabalho fora do escopo). **Métricas a medir:** taxa de resposta, nº de qualificados, % que vê a prévia, % que paga sinal, horas reais vs. estimadas, margem por hora.
**Sinais de pare/ajuste:** < 3% de resposta após 150 abordagens → mudar oferta/nicho; prévia vista mas sem conversão → rever preço/escopo.

### Fase 2 — "Motor Semi-Autônomo & Escudo Anti-Ruído" (4–6 semanas)

| Bloco | Entregas |
|---|---|
| **Canais oficiais** | WhatsApp Cloud API (inbound + templates + opt-in por link `wa.me`); Instagram Graph API (DMs recebidas, *comment-to-DM*); e-mail com domínio dedicado + aquecimento + opt-out; Modo Rascunho para LinkedIn/TikTok com cartões "copiar e enviar". |
| **Escudo Anti-Ruído** | **Motor de Políticas** completo (limites, horários, supressão, parada automática); **Arquivo Silencioso**; **Caixa de Permissão Cirúrgica** com taxonomia fechada; orçamento de atenção (1 push/dia). |
| **Automação financeira** | Fluxo 100% automático: proposta → termo → Pix → webhook → Card. Lembretes de saldo, multa/juros, **Cofre de Entregas** com liberação automática. |
| **Aprovação 1-Clique** | Matriz canal × etapa, promoção gradual de autonomia, botão de pânico. |
| **Prototipador v1** | + slides e roteiro/storyboard de vídeo; avaliador automático de qualidade. |
| **Observabilidade** | Langfuse, custo por deal, painel de funil (apenas para você, fora do app principal). |

**Critério de saída:** 3–5 deals/mês com **< 10 min/semana** de interação sua antes da produção; zero banimentos; reputação de canais estável (bloqueio < 2%).

### Fase 3 — "Sócio Autônomo Completo & Empacotamento SaaS" (8–12 semanas)

| Bloco | Entregas |
|---|---|
| **Autonomia total (Piloto Automático)** | Estrategista com bandit completo; Orquestrador com freio de capacidade; Piloto Automático por canal/etapa dentro de guardrails; auto-experimentos A/B de playbooks e promoção do que converte. |
| **Aprendizado** | Memória semântica por nicho; calibração de preço com histórico real; previsão de prazo com horas reais; relatório mensal de "o que aprendi". |
| **Pós-venda** | Pedido automático de depoimento/indicação; upsell de manutenção recorrente (R\$/mês); reuso de entregas como *templates*. |
| **Empacotamento SaaS** | Onboarding self-service; multi-workspace; assinatura (planos *Solo* e *Pro*); subcontas de pagamento (split/Connect); cofre de credenciais por tenant; **App Review da Meta**; isolamento de reputação por tenant; painel administrativo; termos, privacidade, DPA e operação LGPD. |
| **Go-to-market** | Beta fechado com 5–10 builders; preço sugerido: mensalidade + comissão sobre deals fechados (alinhamento de incentivos); posicionamento: *"Seu sócio comercial: você só constrói."* |

**Critério de saída:** ≥ 5 usuários externos com ao menos 1 deal fechado cada, custo de suporte controlado e nenhum incidente grave de compliance/ban.

### Painel de riscos e mitigações

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Conta/canal banido | Média | Só APIs oficiais, Modo Rascunho, limites conservadores, orçamento de reputação |
| Baixa conversão do outbound frio | Alta | Priorizar demanda declarada (freelas) e inbound; prévia personalizada; bandit de ofertas |
| Cliente some após prévia (cópia da ideia) | Média | Marca d'água, preview sem código, funcionalidade simulada, expiração |
| Calote do saldo | Baixa/Média | Sinal 50%, entrega gated, direitos só após pagamento, termo com multa |
| Escopo "escorrega" | Alta | Validador de escopo, fora-do-escopo explícito, aditivos automáticos |
| Alucinação/promessa indevida do agente | Média | Saídas estruturadas, Motor de Políticas, templates para temas financeiros, auditoria total |
| Sobrecarga da sua agenda | Média | Capacidade como restrição dura, freio automático de prospecção |
| Mudança de política das plataformas | Alta | Camada de conectores trocável; canais com fallback; foco em inbound |
| Questões fiscais/jurídicas | Média | NFS-e, alerta de limite MEI, revisão do termo por advogado e contador |

### Próximos passos imediatos (esta semana)
1. Validar com seu contador/advogado: enquadramento fiscal e modelo do **Termo de Escopo e Entrega**.
2. Criar conta **Asaas** (sandbox) + **WhatsApp Business** (Cloud API) + Meta App (modo desenvolvimento).
3. Reservar um **domínio secundário** e iniciar o aquecimento de e-mail (leva semanas).
4. Escolher **a primeira oferta** (sugestão: *Página de Aula Experimental + Agendamento no WhatsApp* para estúdios, ou a que seu inventário indicar) e rodar o **Estrategista v0** manualmente com 100 leads.
5. Subir o repositório com o **schema da seção 5.4** e a trava de financiamento antes de qualquer outra coisa.
