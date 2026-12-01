import type {
  FiltroAliquota,
  ImpostoAliquota,
  SituacaoLote,
} from '../../../services/aliquotasLoteApi';

/** Código da transação da tela (permissão + Historico_Alteracoes.Codigo_Transacao). */
export const ALIQUOTAS_LOTE_TRANSACAO = 'FIS001';
export const ALIQUOTAS_LOTE_TITULO = 'Atualizar Alíquotas em Lote';

/** Limite de Valor_Novo no Historico_Alteracoes (o motivo vai nesse campo). */
export const MOTIVO_MAX = 50;

export type ImpostoOption = {
  value: ImpostoAliquota;
  label: string;
  /** Grupo só para organizar a lista. */
  grupo: 'Atual' | 'Reforma tributária';
};

export const IMPOSTOS: ImpostoOption[] = [
  { value: 'ICMS', label: 'ICMS', grupo: 'Atual' },
  { value: 'ICMS_INTER', label: 'ICMS interestadual', grupo: 'Atual' },
  { value: 'ICMS_ST', label: 'ICMS-ST', grupo: 'Atual' },
  { value: 'ICMS_IMPORTACAO', label: 'ICMS de importação', grupo: 'Atual' },
  { value: 'ICMS_SIMPLES', label: 'ICMS do Simples', grupo: 'Atual' },
  { value: 'FCP', label: 'FCP', grupo: 'Atual' },
  { value: 'IPI', label: 'IPI', grupo: 'Atual' },
  { value: 'PIS', label: 'PIS', grupo: 'Atual' },
  { value: 'COFINS', label: 'Cofins', grupo: 'Atual' },
  { value: 'IBS', label: 'IBS', grupo: 'Reforma tributária' },
  { value: 'CBS', label: 'CBS', grupo: 'Reforma tributária' },
  { value: 'IS', label: 'IS', grupo: 'Reforma tributária' },
];

export const IMPOSTO_LABEL: Record<ImpostoAliquota, string> = IMPOSTOS.reduce(
  (acc, item) => ({ ...acc, [item.value]: item.label }),
  {} as Record<ImpostoAliquota, string>,
);

export const FILTRO_LABEL: Record<FiltroAliquota, string> = {
  UF_ORIGEM: 'UF origem',
  UF_DESTINO: 'UF destino',
  NCM: 'NCM',
  MATERIAL: 'Material',
  CLIENTE: 'Cliente',
  FORNECEDOR: 'Fornecedor',
};

export const FILTROS_ORDEM: FiltroAliquota[] = ['UF_ORIGEM', 'UF_DESTINO', 'NCM', 'MATERIAL', 'CLIENTE', 'FORNECEDOR'];

export const SITUACAO_LOTE_LABEL: Record<SituacaoLote, string> = {
  APLICADO: 'Aplicado',
  ESTORNADO: 'Estornado',
};

export const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN',
  'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
];

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const aliquotaValida = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;

export const formatAliquota = (n: number | null | undefined) =>
  `${Number(n ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}%`;
