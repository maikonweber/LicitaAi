export const RESUMO_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    objeto: { type: 'string' },
    prazos: {
      type: 'object',
      additionalProperties: false,
      properties: {
        abertura: { type: 'string' },
        entrega: { type: 'string' },
        vigencia: { type: 'string' },
      },
      required: ['abertura', 'entrega', 'vigencia'],
    },
    valor: {
      type: 'object',
      additionalProperties: false,
      properties: {
        estimado: { type: 'number' },
        moeda: { type: 'string' },
      },
      required: ['estimado', 'moeda'],
    },
    exigencias: { type: 'array', items: { type: 'string' } },
    pontosCriticos: { type: 'array', items: { type: 'string' } },
    checklist: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          item: { type: 'string' },
          obrigatorio: { type: 'boolean' },
        },
        required: ['item', 'obrigatorio'],
      },
    },
    categorias: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['Tecnologia', 'Saúde', 'Educação', 'Construção', 'Segurança', 'Serviços'],
      },
    },
    risco: { type: 'string', enum: ['BAIXO', 'MEDIO', 'ALTO'] },
    riscoJustificativa: { type: 'string' },
  },
  required: [
    'objeto',
    'prazos',
    'valor',
    'exigencias',
    'pontosCriticos',
    'checklist',
    'categorias',
    'risco',
    'riscoJustificativa',
  ],
};

export interface ResumoIaResult {
  objeto: string;
  prazos: { abertura?: string; entrega?: string; vigencia?: string };
  valor: { estimado?: number; moeda: string };
  exigencias: string[];
  pontosCriticos: string[];
  checklist: { item: string; obrigatorio: boolean }[];
  categorias: string[];
  risco: 'BAIXO' | 'MEDIO' | 'ALTO';
  riscoJustificativa: string;
}
