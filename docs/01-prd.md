# 01 — PRD (Product Requirements Document)

## 1.1 Visão Geral do Produto

**LicitaMais AI** é uma plataforma SaaS B2B multi-tenant que transforma o caótico universo das licitações públicas brasileiras em **oportunidades acionáveis**. Conectada à API oficial do **PNCP (Portal Nacional de Contratações Públicas)**, a plataforma monitora editais em tempo quase real, gera **resumos executivos por IA**, dispara **alertas personalizados** e permite **conversar com os editais** via RAG (Retrieval-Augmented Generation) sobre os PDFs.

Em uma frase: *"O copiloto de inteligência comercial para empresas que vendem para o governo."*

### Proposta de valor

- **Encontrar** as licitações certas (filtros + match por segmento/CNAE).
- **Entender** rapidamente (resumo executivo, checklist de habilitação, riscos).
- **Agir** no tempo (alertas multicanal antes do prazo).
- **Decidir** com dados (análise de risco e oportunidade por IA).

---

## 1.2 Problema que Resolve

A Lei 14.133/2021 centralizou as contratações públicas no PNCP, mas o acesso à informação continua difícil para as empresas:

| Dor | Impacto |
|---|---|
| **Volume**: milhares de editais publicados por dia em centenas de órgãos | Empresas perdem oportunidades por não monitorar tudo |
| **Dispersão**: dados em formatos heterogêneos, PDFs longos e densos | Horas de leitura manual por edital |
| **Prazo curto**: janelas de proposta apertadas | Decisões atrasadas = oportunidades perdidas |
| **Complexidade jurídica**: exigências de habilitação, garantias, visitas técnicas | Erros de habilitação desclassificam propostas |
| **Falta de inteligência**: difícil saber o que "vale a pena" | Esforço comercial mal direcionado |

A LicitaMais AI elimina o trabalho manual de **garimpar, ler e interpretar** editais.

---

## 1.3 Público-Alvo

- **PMEs** que fornecem produtos/serviços ao setor público (TI, saúde, construção, segurança, serviços, educação).
- **Departamentos comerciais / pré-vendas** que dependem de licitações.
- **Consultorias e assessorias** especializadas em licitações (revenda/white-label — Enterprise).
- **Grandes fornecedores** com times de captação que precisam escalar a cobertura.

Segmentação por porte: do MEI/autônomo (plano FREE/STARTER) ao grupo empresarial com múltiplas filiais (BUSINESS/ENTERPRISE).

---

## 1.4 Personas

### Persona 1 — Marina, Analista de Licitações (usuária diária)
- **Cargo**: Analista de Captação numa empresa de TI de médio porte.
- **Objetivo**: garantir que nenhuma licitação relevante passe despercebida e preparar a documentação a tempo.
- **Dores**: lê dezenas de PDFs por dia; medo de errar habilitação; controla prazos em planilha.
- **Como a LicitaMais ajuda**: alertas por CNAE/palavra-chave, resumo executivo, checklist de habilitação automático, chat com o edital.

### Persona 2 — Rafael, Gestor Comercial (decisor)
- **Cargo**: Gerente Comercial / Sócio.
- **Objetivo**: priorizar onde investir esforço de proposta; medir ROI da operação de licitações.
- **Dores**: falta de visão consolidada (pipeline, valores, taxa de sucesso).
- **Como ajuda**: dashboard de KPIs, análise de risco/oportunidade, relatórios.

### Persona 3 — Helena, Administradora do Tenant (compradora do SaaS)
- **Cargo**: Gerente de Operações / Owner da conta.
- **Objetivo**: configurar a organização, convidar o time, controlar plano e custos.
- **Dores**: governança de acessos, controle de gastos com IA, billing.
- **Como ajuda**: gestão de usuários (RBAC), planos/billing, limites por plano, auditoria.

### Persona 4 — Carlos, Super Admin (operador da plataforma)
- **Cargo**: Operações da LicitaMais AI (interno).
- **Objetivo**: saúde da plataforma, onboarding de tenants, suporte, observabilidade.
- **Como ajuda**: painel global, métricas de uso/custos de IA, health checks.

---

## 1.5 Objetivos de Negócio

| Objetivo | Indicador-alvo (12 meses) |
|---|---|
| Validar product-market fit | 100 tenants pagantes |
| Receita recorrente | R$ 150k MRR |
| Eficiência de IA | Custo de IA < 15% da receita |
| Retenção | NRR ≥ 110%, churn mensal < 4% |
| Ativação | ≥ 60% dos signups criam ≥ 1 alerta na 1ª semana |

---

## 1.6 Métricas de Sucesso (North Star + KPIs)

**North Star Metric**: *Número de oportunidades qualificadas entregues por semana* (licitações que o usuário marca como relevante / favorita após alerta).

| Categoria | Métrica |
|---|---|
| Aquisição | Signups, CAC, conversão trial→pago |
| Ativação | Time-to-first-alert, % com filtro configurado |
| Engajamento | DAU/MAU, consultas IA/usuário, PDFs indexados |
| Retenção | Churn, NRR, cohort retention |
| Receita | MRR, ARPA, LTV, LTV/CAC |
| Produto | Precisão do match (feedback), latência de busca/IA |
| Custo | Custo IA por tenant, custo PNCP sync, infra/tenant |

---

## 1.7 Roadmap

### 🟢 MVP (0–3 meses) — "Monitorar e Entender"
- Autenticação completa (login, refresh, cadastro, recuperação, verificação de e-mail).
- Multi-tenant básico (org, convites, RBAC).
- Wrapper PNCP (licitações, itens, órgãos, documentos) com retry/cache.
- Scheduler (sync de licitações 5min, documentos 30min).
- Módulo Licitações: consulta, pesquisa, filtros, favoritos, histórico.
- Alertas por palavra-chave/CNAE/UF/valor via **e-mail**.
- IA: resumo executivo + classificação + análise de risco.
- RAG: upload + indexação + busca semântica + perguntas sobre documentos.
- Dashboard com KPIs essenciais.
- Billing: planos FREE/STARTER/PRO via **Stripe** (assinatura + trial).
- Observabilidade base (health checks, métricas, logs estruturados).

### 🔵 V2 (3–6 meses) — "Agir e Escalar"
- Alertas multicanal: **WhatsApp, Telegram, Push**.
- Chat IA conversacional com memória por documento e por licitação.
- Hybrid Search (denso + esparso/BM25) no Qdrant.
- Billing **Mercado Pago + Asaas**; upgrade/downgrade/cancelamento self-service.
- Sync de Contratos (1h), PCA (24h), Atas.
- MFA, refresh token rotation, auditoria avançada.
- Relatórios exportáveis (PDF/CSV) e analytics de pipeline.
- Recomendação de licitações por similaridade de perfil.

### 🟣 Enterprise (6–12 meses) — "Plataforma"
- White-label / multi-marca para consultorias.
- SSO (SAML/OIDC), SCIM provisioning.
- API pública + webhooks para clientes.
- Workspaces/filiais, RBAC granular por recurso.
- SLA, dedicated infra (namespaces K8s isolados), data residency.
- BI embarcado, fine-tuning de prompts por tenant, modelos premium.
- Workflow de proposta (kanban de oportunidades, tarefas, anexos).

---

## 1.8 Fora de Escopo (MVP)
- Submissão automática de propostas em portais (apenas leitura/monitoramento).
- Assinatura digital de documentos.
- Integração com ERPs de terceiros (planejado para Enterprise via API pública).
