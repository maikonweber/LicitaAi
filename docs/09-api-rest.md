# 09 — API REST

## 9.1 Convenções

- Base URL: `https://api.licitamais.ai/v1`
- **Versionamento** por URL (`/v1`).
- Autenticação: `Authorization: Bearer <access_token>` (JWT). `tenant_id` derivado do token.
- **Idempotência**: header `Idempotency-Key` em POSTs sensíveis (billing, uploads).
- Paginação **keyset** (cursor) para listas grandes: `?cursor=...&limit=20`.
- Erros padronizados (RFC 7807 Problem Details):

```json
{
  "type": "https://api.licitamais.ai/errors/validation",
  "title": "Erro de validação",
  "status": 422,
  "detail": "campo 'valorMin' deve ser numérico",
  "traceId": "0af7651916cd43dd8448eb211c80319c"
}
```

- Envelope de resposta de coleção:

```json
{
  "data": [ ],
  "meta": { "nextCursor": "eyJpZCI6...", "limit": 20, "total": 1234 }
}
```

---

## 9.2 Mapa de Endpoints

### Auth (`/auth`)
| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/register` | Cadastro + cria tenant/owner |
| POST | `/auth/login` | Login (retorna access+refresh) |
| POST | `/auth/refresh` | Rotaciona refresh token |
| POST | `/auth/logout` | Revoga refresh |
| POST | `/auth/forgot-password` | Solicita reset |
| POST | `/auth/reset-password` | Define nova senha |
| POST | `/auth/verify-email` | Verifica e-mail |
| POST | `/auth/mfa/enable` · `/auth/mfa/verify` | MFA TOTP |

### Tenant (`/tenants`)
| Método | Rota | Descrição |
|---|---|---|
| POST | `/tenants` | Criar organização |
| GET | `/tenants/me` | Dados do tenant atual |
| PATCH | `/tenants/me` | Atualizar settings |
| POST | `/tenants/me/invites` | Convidar usuário |
| GET | `/tenants/me/members` | Listar membros |
| PATCH | `/tenants/me/members/:userId` | Alterar role |
| DELETE | `/tenants/me/members/:userId` | Remover usuário |

### Licitações (`/licitacoes`)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/licitacoes` | Buscar/filtrar (full-text + filtros) |
| GET | `/licitacoes/search` | Busca semântica (Qdrant) |
| GET | `/licitacoes/:id` | Detalhe (itens, órgão, docs, resumo) |
| GET | `/licitacoes/:id/itens` | Itens |
| GET | `/licitacoes/:id/documentos` | Documentos |
| POST | `/licitacoes/:id/favorite` | Favoritar |
| DELETE | `/licitacoes/:id/favorite` | Desfavoritar |
| GET | `/favorites` | Listar favoritos |

### Filtros & Alertas (`/filters`, `/alerts`)
| Método | Rota | Descrição |
|---|---|---|
| POST/GET/PATCH/DELETE | `/filters` | CRUD de filtros salvos |
| POST/GET/PATCH/DELETE | `/alerts` | CRUD de regras de alerta |
| GET | `/alerts/:id/events` | Histórico de disparos |

### IA & RAG & Chat (`/ai`, `/documents`, `/chat`)
| Método | Rota | Descrição |
|---|---|---|
| POST | `/ai/licitacoes/:id/resumo` | Gera/recupera resumo executivo |
| POST | `/ai/licitacoes/:id/classificar` | Classificação |
| POST | `/ai/licitacoes/:id/risco` | Análise de risco |
| POST | `/documents` | Upload de PDF (multipart / presigned) |
| POST | `/documents/:id/reindex` | Reindexar |
| GET | `/documents/:id/status` | Status de indexação |
| POST | `/chat/sessions` | Criar sessão (vinculada a licitação) |
| POST | `/chat/sessions/:id/messages` | Enviar pergunta (stream SSE) |
| GET | `/chat/sessions/:id/messages` | Histórico |

### Dashboard & Billing (`/dashboard`, `/billing`)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/dashboard/kpis` | KPIs agregados (período/filtros) |
| GET | `/billing/subscription` | Assinatura atual + limites |
| POST | `/billing/subscribe` | Assinar/trocar plano |
| POST | `/billing/cancel` | Cancelar |
| GET | `/billing/invoices` | Faturas |
| POST | `/billing/webhooks/:provider` | Webhook (Stripe/MP/Asaas) |

### Health (`/health`)
`GET /health/live` · `GET /health/ready`

---

## 9.3 DTOs (exemplos)

```typescript
// interface/dtos/buscar-licitacoes.dto.ts
export class BuscarLicitacoesDto {
  @IsOptional() @IsString() q?: string;            // termo full-text
  @IsOptional() @IsArray() @IsString({ each: true }) uf?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) cnae?: string[];
  @IsOptional() @IsNumber() valorMin?: number;
  @IsOptional() @IsNumber() valorMax?: number;
  @IsOptional() @IsString() categoria?: string;
  @IsOptional() @IsDateString() publicadaApos?: string;
  @IsOptional() @IsString() cursor?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100) limit = 20;
}
```

```typescript
// interface/dtos/licitacao.response.ts
export class LicitacaoResponse {
  @ApiProperty() id: string;
  @ApiProperty() objeto: string;
  @ApiProperty() modalidade: string;
  @ApiProperty() valorEstimado: number;
  @ApiProperty() uf: string;
  @ApiProperty() municipio: string;
  @ApiProperty() dataPublicacao: string;
  @ApiProperty() dataAbertura?: string;
  @ApiProperty({ type: () => ResumoResumido }) resumo?: ResumoResumido;
  @ApiProperty({ enum: ['BAIXO','MEDIO','ALTO'] }) risco?: string;
}
```

```typescript
// interface/dtos/criar-alerta.dto.ts
export class CriarAlertaDto {
  @IsString() name: string;
  @ValidateNested() @Type(() => CriteriaDto) criteria: CriteriaDto;
  @IsArray() @IsIn(['EMAIL','WHATSAPP','TELEGRAM','PUSH'], { each: true })
  channels: string[];
  @IsIn(['REALTIME','DIGEST']) mode: 'REALTIME' | 'DIGEST' = 'REALTIME';
}
```

---

## 9.4 Casos de Uso ↔ Endpoints (rastreabilidade)

| Endpoint | Caso de uso (Application) | Evento emitido |
|---|---|---|
| `POST /licitacoes/:id/favorite` | `FavoritarLicitacaoCommand` | — |
| `GET /licitacoes` | `BuscarLicitacoesQuery` | — |
| `POST /ai/licitacoes/:id/resumo` | `GerarResumoCommand` | `ResumoGerado` |
| `POST /documents` | `IngestarDocumentoCommand` | (após pipeline) `DocumentoIndexado` |
| `POST /chat/sessions/:id/messages` | `ResponderPerguntaQuery` | — |
| `POST /alerts` | `CriarAlertaCommand` | — |
| `POST /billing/subscribe` | `AssinarPlanoCommand` | `PagamentoAprovado` (via webhook) |
| `POST /tenants` | `CriarTenantCommand` | `TenantCriado` |

---

## 9.5 Exemplo de Controller (Swagger)

```typescript
@ApiTags('Licitações')
@ApiBearerAuth()
@Controller({ path: 'licitacoes', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard, QuotaGuard)
export class LicitacoesController {
  constructor(private readonly queryBus: QueryBus, private readonly commandBus: CommandBus) {}

  @Get()
  @Roles('USER','ANALYST','MANAGER','ADMIN')
  @ApiOperation({ summary: 'Buscar licitações com filtros' })
  @ApiOkResponse({ type: PaginatedLicitacaoResponse })
  async buscar(@CurrentTenant() tenantId: string, @Query() dto: BuscarLicitacoesDto) {
    return this.queryBus.execute(new BuscarLicitacoesQuery(tenantId, dto));
  }

  @Post(':id/favorite')
  @Roles('ANALYST','MANAGER','ADMIN')
  @ApiOperation({ summary: 'Favoritar licitação' })
  async favoritar(@CurrentTenant() tenantId, @CurrentUser() userId, @Param('id') id: string) {
    return this.commandBus.execute(new FavoritarLicitacaoCommand(tenantId, userId, id));
  }
}
```

---

## 9.6 Swagger / OpenAPI
- Gerado por `@nestjs/swagger` em `/docs` (Swagger UI) e `/docs-json` (OpenAPI 3.1).
- Decorators `@ApiProperty`, `@ApiOperation`, `@ApiResponse` em todos os DTOs/controllers.
- Schemas de erro (Problem Details) e exemplos por endpoint.
- Geração de SDK client (TS) a partir do OpenAPI para o frontend (`libs/contracts`).

---

## 9.7 Rate Limiting & Quotas
- Throttler global (ex.: 100 req/min por IP) + limites por tenant/plano.
- Endpoints de IA/chat verificam quota de tokens (`QuotaGuard`) antes de processar.
- Headers de resposta: `X-RateLimit-Remaining`, `X-Quota-Tokens-Remaining`.
