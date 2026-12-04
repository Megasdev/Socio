# Sócio Comercial de IA ("Socio")

Plataforma multi-agente em **Português Brasileiro (PT-BR)** projetada sob a filosofia **Modo Só Ativo**:

> **Ativar → Construir → Entregar → Receber** (*"entrego, recebo e já era"*).

## Arquitetura Implementada (Todos os 9 Módulos)

1. **Hub de Ativação & Escudo Anti-Ruído (`src/components/TabHub.tsx`)**: oculta >95% do ruído operacional (pechincheiros, leads sem resposta, opt-outs LGPD) em um *Arquivo Silencioso* auditável e interrompe apenas para **Check-in Cirúrgico** ou **Card Financiado**.
2. **Ingestão de Habilidades & Estrategista de Nicho (`src/lib/agents/niche-strategist.ts`)**: cruza habilidades ativas, velocidade e nichos vetados para priorizar micro-ofertas em R\$ com alocação Multi-Armed Bandit (70% campeãs / 30% exploração).
3. **Caçador de Leads & Sentinela Anti-Bloqueio (`src/lib/agents/lead-hunter.ts`, `src/lib/agents/sentinel.ts`)**: registra base legal LGPD, lista de supressão global em SHA-256, janela comercial de São Paulo, disjuntor de reputação (>2% bloqueio pausa o canal) e degradação obrigatória para Modo Rascunho em LinkedIn/TikTok/DM fria sem opt-in.
4. **Conversador & Qualificador Consultivo (`src/lib/agents/qualifier.ts`)**: conduz diagnóstico natural em PT-BR identificando-se com transparência como assistente de IA da marca, filtra orçamentos abaixo do piso e aciona handoff cirúrgico com gravador de nota de voz de 20s (`TabCaixaCirurgica.tsx`).
5. **Prototipador Rápido + Avaliador de Qualidade (`src/lib/agents/prototyper.ts`, `/preview/[slug]`)**: gera prévias navegáveis sob medida (Landing Page, Web/Mobile App, Slides B2B, Vídeo/Ferramenta) com marca d'água, `noindex`, contador de visualizações e expiração em 7 dias.
6. **Arquiteto de Preço por Valor & Validador "Advogado do Diabo" (`src/lib/agents/pricing-scope-architect.ts`, `/proposta/[dealId]`, `/assinar/[dealId]`)**: calcula 3 pacotes ancorados em ROI (Essencial, Completo, Aceleração Total), gera Termo de Escopo versionado com hash SHA-256, remove termos vagos automaticamente e precifica Aditivos Fora do Escopo.
7. **Guardião Financeiro & Trava Dura em SQL (`src/lib/agents/financial-guardian.ts`, `/pagar/[pagamentoId]`, `/api/webhooks/asaas`)**: emite BRCode Pix oficial (padrão EMVCo Banco Central com CRC16-CCITT + integração Asaas API v3) e aplica **triggers SQL** que impedem fisicamente qualquer deal de entrar na fila de produção sem Termo Assinado + Sinal Pix confirmado.
8. **Card Executivo de Projeto Fechado & Cofre de Entregas (`src/components/TabProjetosFechados.tsx`, `/entrega/[dealId]`)**: checklist de entregáveis, pacote inicial `.json` para download, roadmap diário `D1..D5`, freio automático de capacidade semanal e liberação automática de código-fonte + Certificado de Cessão de Direitos somente após quitação do Saldo Pix.
9. **Central de Autonomia Granular (`src/components/TabCanaisAutonomia.tsx`)**: matriz Canal × Etapa (*Modo Rascunho*, *Aprovação 1-Clique*, *Piloto Automático*), guardrails em R\$ e **Botão de Pânico**.

## Como Executar

```bash
npm install
npm test
npm run dev
```

Para migração em produção multi-tenant Postgres/Supabase, utilize `supabase/migrations/0001_socio_multitenant.sql` e configure as variáveis opcionais de `.env.example`.
