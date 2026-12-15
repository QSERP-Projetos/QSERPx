import type {
  AplicarRequestDto,
  AplicarResponseDto,
  DestinoAliquotaDto,
  EstornarResponseDto,
  FiltroAliquota,
  ImpostoAliquota,
  ListarLotesParams,
  LoteAliquotaDto,
  LoteDivergenciaDto,
  LoteItemDto,
  ParametrosAlteracaoDto,
  PreviaItemDto,
  PreviaResponseDto,
  ReverterEstornoResponseDto,
  TotalPorTabelaDto,
} from './aliquotasLoteApi';
import { GlobalConfig } from './globalConfig';
import { round2 } from '../features/fiscal/utils/aliquotasLote';

/*
 * Dados SIMULADOS para ver a tela antes do back-end existir.
 * Ativado com VITE_ALIQUOTAS_LOTE_MOCK=true. Nada aqui vai para o banco.
 *
 * Os destinos abaixo imitam o retorno de GET /destinos (o SELECT da API). As tabelas
 * são as do sistema; os nomes de campo são exemplo (ver docs/API_Aliquotas_Lote.md).
 */

const d = (
  idDestino: string,
  tabela: string,
  tabelaDescricao: string,
  campo: string,
  campoDescricao: string,
  camposChave: string[],
  filtrosAceitos: FiltroAliquota[],
  marcadoPorPadrao = true,
): DestinoAliquotaDto => ({ idDestino, tabela, tabelaDescricao, campo, campoDescricao, camposChave, filtrosAceitos, marcadoPorPadrao });

// Exemplo do que o SELECT da API devolve para cada imposto (tabelas do sistema;
// nomes de campo são EXEMPLO — a API devolve os reais).
const DESTINOS: Record<ImpostoAliquota, DestinoAliquotaDto[]> = {
  ICMS: [
    d('EST.aliquota_icms', 'Estados', 'Estados', 'aliquota_icms', 'Alíquota ICMS interna', ['codigo_estado'], ['UF_ORIGEM']),
    d('MT.aliquota_icms', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_icms', 'Alíquota ICMS', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('MTUF.aliquota_icms', 'Materiais_Tributacao_UF', 'Tributação do Material – UF', 'aliquota_icms', 'Alíquota ICMS', ['codigo_material', 'codigo_estado'], ['UF_DESTINO', 'NCM', 'MATERIAL']),
    d('NO.aliquota_icms_frete', 'Natureza_Operacao', 'Natureza de Operação', 'aliquota_icms_frete', 'ICMS sobre frete', ['codigo_natureza'], [], false),
    d('CLI.perc_concessao_icms', 'Clientes', 'Clientes', 'perc_concessao_icms', 'Concessão de ICMS', ['codigo_cliente'], ['UF_DESTINO', 'CLIENTE'], false),
    d('MF.aliquota_icms', 'Materiais_Fornec', 'Materiais do Fornecedor', 'aliquota_icms', 'Alíquota ICMS do fornecedor', ['codigo_fornecedor', 'codigo_material'], ['FORNECEDOR', 'MATERIAL'], false),
    d('CB.aliquota_icms', 'Tributacao_Cbenef', 'Tributação cBenef', 'aliquota_icms', 'Alíquota ICMS (cBenef)', ['codigo_estado', 'codigo_cbenef'], ['UF_ORIGEM'], false),
  ],
  ICMS_INTER: [
    d('EST.aliquota_icms_inter', 'Estados', 'Estados', 'aliquota_icms_inter', 'Alíquota ICMS interestadual', ['codigo_estado'], ['UF_ORIGEM']),
    d('MTUF.aliquota_icms_inter', 'Materiais_Tributacao_UF', 'Tributação do Material – UF', 'aliquota_icms_inter', 'Alíquota ICMS interestadual', ['codigo_material', 'codigo_estado'], ['UF_DESTINO', 'NCM', 'MATERIAL']),
  ],
  ICMS_ST: [
    d('EST.aliquota_icms_st', 'Estados', 'Estados', 'aliquota_icms_st', 'Alíquota ICMS-ST (convênio)', ['codigo_estado'], ['UF_ORIGEM']),
    d('MTUF.perc_reducao_icms_st', 'Materiais_Tributacao_UF', 'Tributação do Material – UF', 'perc_reducao_icms_st', '% redução ICMS-ST', ['codigo_material', 'codigo_estado'], ['UF_DESTINO', 'NCM', 'MATERIAL']),
    d('CLI.aliquota_icms_st', 'Clientes', 'Clientes', 'aliquota_icms_st', 'ICMS-ST do cliente', ['codigo_cliente'], ['UF_DESTINO', 'CLIENTE'], false),
  ],
  ICMS_IMPORTACAO: [
    d('ETI.aliquota_icms_importacao', 'Estados_Trib_Inter', 'Estados – Tributação interestadual', 'aliquota_icms_importacao', 'Alíquota ICMS de importação', ['codigo_estado_origem', 'codigo_estado_destino'], ['UF_ORIGEM', 'UF_DESTINO']),
  ],
  ICMS_SIMPLES: [
    d('ESN.aliquota_icms', 'Empresas_Simples', 'Empresas – Simples', 'aliquota_icms', 'Alíquota ICMS do Simples', ['codigo_empresa', 'faixa'], []),
    d('EMP.perc_credito_icms_simples', 'Empresas', 'Empresas', 'perc_credito_icms_simples', 'Crédito de ICMS do Simples', ['codigo_empresa'], []),
    d('CLI.aliquota_simples', 'Clientes', 'Clientes', 'aliquota_simples', 'Alíquota Simples do cliente', ['codigo_cliente'], ['UF_DESTINO', 'CLIENTE'], false),
    d('FOR.aliquota_simples', 'Fornecedores', 'Fornecedores', 'aliquota_simples', 'Alíquota Simples do fornecedor', ['codigo_fornecedor'], ['UF_ORIGEM', 'FORNECEDOR'], false),
  ],
  FCP: [
    d('EST.perc_fcp', 'Estados', 'Estados', 'perc_fcp', '% FCP', ['codigo_estado'], ['UF_ORIGEM']),
    d('MTUF.perc_adic_icms_fcp', 'Materiais_Tributacao_UF', 'Tributação do Material – UF', 'perc_adic_icms_fcp', '% FCP', ['codigo_material', 'codigo_estado'], ['UF_DESTINO', 'NCM', 'MATERIAL']),
  ],
  IPI: [
    d('MT.aliquota_ipi', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_ipi', 'Alíquota IPI', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('CF.aliquota_ipi', 'Classificacao_Fiscal', 'Classificação Fiscal (NCM)', 'aliquota_ipi', 'Alíquota IPI', ['codigo_cf'], ['NCM']),
    d('NO.aliquota_ipi', 'Natureza_Operacao', 'Natureza de Operação', 'aliquota_ipi', 'Alíquota IPI', ['codigo_natureza'], [], false),
    d('CLP.aliquota_ipi', 'Clientes_Produtos', 'Clientes – Produtos', 'aliquota_ipi', 'Alíquota IPI do cliente', ['codigo_cliente', 'codigo_material'], ['CLIENTE', 'MATERIAL'], false),
    d('MF.aliquota_ipi', 'Materiais_Fornec', 'Materiais do Fornecedor', 'aliquota_ipi', 'Alíquota IPI do fornecedor', ['codigo_fornecedor', 'codigo_material'], ['FORNECEDOR', 'MATERIAL'], false),
  ],
  PIS: [
    d('EMP.aliquota_pis', 'Empresas', 'Empresas', 'aliquota_pis', 'Alíquota PIS', ['codigo_empresa'], []),
    d('EMP.aliquota_pis_diferenciada', 'Empresas', 'Empresas', 'aliquota_pis_diferenciada', 'Alíquota PIS diferenciada', ['codigo_empresa'], [], false),
    d('EMP.aliquota_pis_importacao', 'Empresas', 'Empresas', 'aliquota_pis_importacao', 'Alíquota PIS importação', ['codigo_empresa'], [], false),
    d('EMP.aliquota_pis_st', 'Empresas', 'Empresas', 'aliquota_pis_st', 'Alíquota PIS ST', ['codigo_empresa'], [], false),
    d('EMP.perc_pis_retencao', 'Empresas', 'Empresas', 'perc_pis_retencao', '% PIS retenção', ['codigo_empresa'], [], false),
    d('EMP.perc_pis_abatimento', 'Empresas', 'Empresas', 'perc_pis_abatimento', '% PIS abatimento', ['codigo_empresa'], [], false),
    d('MT.aliquota_pis', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_pis', 'Alíquota PIS', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('SRV.aliquota_pis', 'Servicos', 'Serviços', 'aliquota_pis', 'Alíquota PIS', ['codigo_servico'], []),
    d('CF.perc_pis_retencao', 'Classificacao_Fiscal', 'Classificação Fiscal (NCM)', 'perc_pis_retencao', '% PIS retenção', ['codigo_cf'], ['NCM'], false),
    d('CLI.aliquota_pis_st', 'Clientes', 'Clientes', 'aliquota_pis_st', 'PIS ST do cliente', ['codigo_cliente'], ['UF_DESTINO', 'CLIENTE'], false),
  ],
  COFINS: [
    d('EMP.aliquota_cofins', 'Empresas', 'Empresas', 'aliquota_cofins', 'Alíquota Cofins', ['codigo_empresa'], []),
    d('EMP.aliquota_cofins_diferenciada', 'Empresas', 'Empresas', 'aliquota_cofins_diferenciada', 'Alíquota Cofins diferenciada', ['codigo_empresa'], [], false),
    d('EMP.aliquota_cofins_importacao', 'Empresas', 'Empresas', 'aliquota_cofins_importacao', 'Alíquota Cofins importação', ['codigo_empresa'], [], false),
    d('EMP.aliquota_cofins_st', 'Empresas', 'Empresas', 'aliquota_cofins_st', 'Alíquota Cofins ST', ['codigo_empresa'], [], false),
    d('EMP.perc_cofins_retencao', 'Empresas', 'Empresas', 'perc_cofins_retencao', '% Cofins retenção', ['codigo_empresa'], [], false),
    d('EMP.perc_cofins_abatimento', 'Empresas', 'Empresas', 'perc_cofins_abatimento', '% Cofins abatimento', ['codigo_empresa'], [], false),
    d('MT.aliquota_cofins', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_cofins', 'Alíquota Cofins', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('SRV.aliquota_cofins', 'Servicos', 'Serviços', 'aliquota_cofins', 'Alíquota Cofins', ['codigo_servico'], []),
    d('CF.perc_cofins_retencao', 'Classificacao_Fiscal', 'Classificação Fiscal (NCM)', 'perc_cofins_retencao', '% Cofins retenção', ['codigo_cf'], ['NCM'], false),
    d('CLI.aliquota_cofins_st', 'Clientes', 'Clientes', 'aliquota_cofins_st', 'Cofins ST do cliente', ['codigo_cliente'], ['UF_DESTINO', 'CLIENTE'], false),
  ],
  IBS: [
    d('EMP.aliquota_ibs', 'Empresas', 'Empresas', 'aliquota_ibs', 'Alíquota IBS', ['codigo_empresa'], []),
    d('MT.aliquota_ibs', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_ibs', 'Alíquota IBS', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('SRV.aliquota_ibs', 'Servicos', 'Serviços', 'aliquota_ibs', 'Alíquota IBS', ['codigo_servico'], []),
    d('NOCF.aliquota_ibs', 'Natureza_Operacao_CF', 'Natureza de Operação – CF', 'aliquota_ibs', 'Alíquota IBS', ['codigo_natureza', 'codigo_cf'], ['NCM'], false),
  ],
  CBS: [
    d('EMP.aliquota_cbs', 'Empresas', 'Empresas', 'aliquota_cbs', 'Alíquota CBS', ['codigo_empresa'], []),
    d('MT.aliquota_cbs', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_cbs', 'Alíquota CBS', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('SRV.aliquota_cbs', 'Servicos', 'Serviços', 'aliquota_cbs', 'Alíquota CBS', ['codigo_servico'], []),
    d('NOCF.aliquota_cbs', 'Natureza_Operacao_CF', 'Natureza de Operação – CF', 'aliquota_cbs', 'Alíquota CBS', ['codigo_natureza', 'codigo_cf'], ['NCM'], false),
  ],
  IS: [
    d('EMP.aliquota_is', 'Empresas', 'Empresas', 'aliquota_is', 'Alíquota IS', ['codigo_empresa'], []),
    d('MT.aliquota_is', 'Materiais_Tributacao', 'Tributação do Material', 'aliquota_is', 'Alíquota IS', ['codigo_material'], ['NCM', 'MATERIAL']),
    d('SRV.aliquota_is', 'Servicos', 'Serviços', 'aliquota_is', 'Alíquota IS', ['codigo_servico'], []),
    d('NOCF.aliquota_is', 'Natureza_Operacao_CF', 'Natureza de Operação – CF', 'aliquota_is', 'Alíquota IS', ['codigo_natureza', 'codigo_cf'], ['NCM'], false),
  ],
};

const UFS_MOCK = ['SP', 'PR', 'SC', 'RS', 'MG', 'RJ', 'BA', 'GO'];
const ALIQ_ESTADO: Record<string, number> = { SP: 18, PR: 19.5, SC: 17, RS: 17, MG: 18, RJ: 20, BA: 20.5, GO: 19 };
const MATERIAIS = [
  { codigo: '000123', descricao: 'PARAFUSO SEXTAVADO 3/8', ncm: '73181500' },
  { codigo: '000245', descricao: 'PORCA AUTOTRAVANTE M10', ncm: '73181600' },
  { codigo: '001010', descricao: 'CHAPA ACO 1020 3MM', ncm: '72085200' },
  { codigo: '002300', descricao: 'TINTA EPOXI CINZA 18L', ncm: '32089010' },
  { codigo: '003450', descricao: 'ROLAMENTO 6205 ZZ', ncm: '84821010' },
  { codigo: '004120', descricao: 'MOTOR ELETRICO 5CV', ncm: '85015210' },
];

let previaSeq = 1;  // ids negativos, em texto, como no servidor
let loteSeq = 130;
let ultimaPrevia: { id: string; itens: PreviaItemDto[]; params: ParametrosAlteracaoDto } | null = null;

type LoteMock = LoteAliquotaDto & { itens: LoteItemDto[]; estornoDe?: number };

const hoje = () => new Date().toISOString().slice(0, 10);
const agora = () => new Date().toTimeString().slice(0, 5);
const wait = <T,>(value: T, ms = 350) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

const lotes: LoteMock[] = [
  {
    numeroLote: 123,
    data: '2026-11-10',
    hora: '09:42',
    codigoUsuario: 'FISCAL',
    imposto: 'ICMS',
    valor: 18,
    motivo: 'Teste redução ICMS 10%',
    qtdRegistros: 3,
    situacao: 'APLICADO',
    itens: [
      { tabela: 'Estados', tabelaDescricao: 'Estados', campo: 'aliquota_icms', campoDescricao: 'Alíquota ICMS interna', chave: { codigo_estado: 'SP' }, registroDescricao: 'SP', valorAntigo: 20, valorNovo: 18, valorAtual: 18 },
      { tabela: 'Materiais_Tributacao_UF', tabelaDescricao: 'Tributação do Material – UF', campo: 'aliquota_icms', campoDescricao: 'Alíquota ICMS', chave: { codigo_material: '000123', codigo_estado: 'SP' }, registroDescricao: 'SP • 000123 – PARAFUSO SEXTAVADO 3/8', valorAntigo: 20, valorNovo: 18, valorAtual: 18 },
      { tabela: 'Materiais_Tributacao_UF', tabelaDescricao: 'Tributação do Material – UF', campo: 'aliquota_icms', campoDescricao: 'Alíquota ICMS', chave: { codigo_material: '000245', codigo_estado: 'SP' }, registroDescricao: 'SP • 000245 – PORCA AUTOTRAVANTE M10', valorAntigo: 20, valorNovo: 18, valorAtual: 12 },
    ],
  },
  {
    numeroLote: 118,
    data: '2026-10-02',
    hora: '16:05',
    codigoUsuario: 'ADMIN',
    imposto: 'IPI',
    valor: 0,
    motivo: 'Simulação IPI zero 2027',
    qtdRegistros: 1,
    situacao: 'ESTORNADO',
    numeroLoteEstorno: 119,
    motivoEstorno: 'Simulação desfeita',
    itens: [
      { tabela: 'Materiais_Tributacao', tabelaDescricao: 'Tributação do Material', campo: 'aliquota_ipi', campoDescricao: 'Alíquota IPI', chave: { codigo_material: '004120' }, registroDescricao: '004120 – MOTOR ELETRICO 5CV', valorAntigo: 5, valorNovo: 0, valorAtual: 5 },
    ],
  },
];

const valorBase = (destino: DestinoAliquotaDto, uf: string, idx: number) => {
  const c = destino.campo;
  if (c === 'aliquota_icms' && (destino.tabela === 'Estados' || destino.tabela === 'Materiais_Tributacao_UF')) {
    return idx % 4 === 3 ? 12 : ALIQ_ESTADO[uf] ?? 18;
  }
  if (c === 'aliquota_icms_inter') return uf === 'SP' ? 7 : 12;
  if (c === 'aliquota_icms_importacao') return 4;
  if (c.includes('fcp')) return idx % 2 ? 2 : 0;
  if (c.includes('reducao')) return 10 + idx;
  if (c.includes('simples')) return [1.25, 2.56, 3.95][idx % 3];
  if (c.includes('icms')) return [18, 12, 7, 4][idx % 4];
  if (c === 'aliquota_ipi') return [0, 5, 6.5, 10, 3.25, 15][idx % 6];
  if (c.startsWith('aliquota_pis')) return 1.65;
  if (c.startsWith('aliquota_cofins')) return 7.6;
  if (c.includes('retencao') || c.includes('abatimento')) return c.includes('pis') ? 0.65 : 3;
  if (c === 'aliquota_cbs') return 0.9;
  if (c === 'aliquota_ibs') return 0.1;
  if (c === 'aliquota_is') return [0, 1, 0.5][idx % 3];
  return [0.9, 0.1, 1, 0.05][idx % 4];
};

const gerarRegistros = (destino: DestinoAliquotaDto, filtros: ParametrosAlteracaoDto['filtros']) => {
  const regs: Array<{ chave: Record<string, string>; descricao: string; ncm?: string; uf: string; idx: number }> = [];
  const ufFiltro = filtros.ufDestino || filtros.ufOrigem;
  const ufs = ufFiltro ? [ufFiltro] : UFS_MOCK;
  const mats = MATERIAIS.filter(
    (m) => (!filtros.codigoMaterial || m.codigo === filtros.codigoMaterial) && (!filtros.ncm || m.ncm.startsWith(filtros.ncm)),
  );

  if (destino.tabela === 'Estados') {
    ufs.forEach((uf, idx) => regs.push({ chave: { [destino.camposChave[0]]: uf }, descricao: uf, uf, idx }));
  } else if (destino.tabela === 'Materiais_Tributacao_UF') {
    ufs.forEach((uf) =>
      mats.forEach((m, idx) =>
        regs.push({ chave: { codigo_material: m.codigo, codigo_estado: uf }, descricao: `${uf} • ${m.codigo} – ${m.descricao}`, ncm: m.ncm, uf, idx }),
      ),
    );
  } else if (destino.tabela === 'Materiais_Tributacao') {
    mats.forEach((m, idx) => regs.push({ chave: { codigo_material: m.codigo }, descricao: `${m.codigo} – ${m.descricao}`, ncm: m.ncm, uf: '', idx }));
  } else if (destino.tabela === 'Classificacao_Fiscal') {
    Array.from(new Set(mats.map((m) => m.ncm))).forEach((ncm, idx) => regs.push({ chave: { codigo_cf: ncm }, descricao: ncm, ncm, uf: '', idx }));
  } else if (destino.tabela === 'Empresas' || destino.tabela === 'Empresas_Simples') {
    regs.push({ chave: { codigo_empresa: String(GlobalConfig.getCodEmpresa() ?? 1) }, descricao: 'Empresa atual', uf: '', idx: 0 });
  } else {
    ['0001', '0002', '0003'].forEach((cod, idx) =>
      regs.push({ chave: { [destino.camposChave[0]]: cod }, descricao: `${cod} – ${destino.tabelaDescricao} ${idx + 1}`, uf: '', idx }),
    );
  }
  return regs;
};

const totais = (itens: PreviaItemDto[], destinos: DestinoAliquotaDto[]): TotalPorTabelaDto[] =>
  destinos
    .map((dest) => ({
      idDestino: dest.idDestino,
      tabelaDescricao: dest.tabelaDescricao,
      campoDescricao: dest.campoDescricao,
      quantidade: itens.filter((it) => it.idDestino === dest.idDestino).length,
    }))
    .filter((t) => t.quantidade > 0);

export const aliquotasLoteMock = {
  obterDestinos: (imposto: ImpostoAliquota) => wait(DESTINOS[imposto] ?? []),

  montarPrevia: (params: ParametrosAlteracaoDto): Promise<PreviaResponseDto> => {
    const destinos = (DESTINOS[params.imposto] ?? []).filter((dest) => params.destinos.includes(dest.idDestino));
    const itens: PreviaItemDto[] = [];
    let idItem = 1;

    destinos.forEach((dest) => {
      gerarRegistros(dest, params.filtros).forEach((reg) => {
        const valorAtual = valorBase(dest, reg.uf, reg.idx);
        if (params.somenteAliquotaAtual != null && valorAtual !== params.somenteAliquotaAtual) return;
        const valorNovo = round2(params.valor);
        if (valorNovo === valorAtual) return;
        const aliquotaEstado = dest.tabela === 'Materiais_Tributacao_UF' && dest.campo === 'aliquota_icms' ? ALIQ_ESTADO[reg.uf] ?? null : null;
        itens.push({
          idItem: idItem++,
          idDestino: dest.idDestino,
          tabela: dest.tabela,
          tabelaDescricao: dest.tabelaDescricao,
          campo: dest.campo,
          campoDescricao: dest.campoDescricao,
          chave: reg.chave,
          registroDescricao: reg.descricao,
          ncm: reg.ncm ?? null,
          valorAtual,
          valorNovo,
          aliquotaEstado,
          difereDoEstado: aliquotaEstado != null && aliquotaEstado !== valorAtual,
        });
      });
    });

    const id = String(-previaSeq++);
    ultimaPrevia = { id, itens, params };
    const avisos = itens.some((it) => it.valorNovo < 0 || it.valorNovo > 100)
      ? ['Há registros com alíquota nova fora de 0 a 100. Eles não serão gravados.']
      : [];

    return wait({ idPrevia: id, totalRegistros: itens.length, totaisPorTabela: totais(itens, destinos), itens, avisos }, 600);
  },

  aplicar: (body: AplicarRequestDto): Promise<AplicarResponseDto> => {
    if (!ultimaPrevia || ultimaPrevia.id !== body.idPrevia) {
      return Promise.reject(new Error('Prévia expirada. Gere a prévia novamente.'));
    }
    const params = ultimaPrevia.params;
    const excluidos = new Set(body.itensExcluidos);
    const itens = ultimaPrevia.itens.filter((it) => !excluidos.has(it.idItem) && it.valorNovo >= 0 && it.valorNovo <= 100);
    const numeroLote = ++loteSeq;
    lotes.unshift({
      numeroLote,
      data: hoje(),
      hora: agora(),
      codigoUsuario: GlobalConfig.getUsuario() || 'USUARIO',
      imposto: params.imposto,
      valor: params.valor,
      motivo: body.motivo || params.motivo,
      qtdRegistros: itens.length,
      situacao: 'APLICADO',
      itens: itens.map((it) => ({
        tabela: it.tabela,
        tabelaDescricao: it.tabelaDescricao,
        campo: it.campo,
        campoDescricao: it.campoDescricao,
        chave: it.chave,
        registroDescricao: it.registroDescricao,
        valorAntigo: it.valorAtual,
        valorNovo: it.valorNovo,
        valorAtual: it.valorNovo,
      })),
    });
    const destinos = (DESTINOS[params.imposto] ?? []).filter((dest) => params.destinos.includes(dest.idDestino));
    ultimaPrevia = null;
    return wait({ numeroLote, qtdRegistros: itens.length, totaisPorTabela: totais(itens as PreviaItemDto[], destinos) }, 700);
  },

  cancelarPrevia: (idPrevia: string): Promise<{ qtdExcluidos: number }> => {
    const qtd = ultimaPrevia && ultimaPrevia.id === idPrevia ? ultimaPrevia.itens.length : 0;
    if (qtd) ultimaPrevia = null;
    return wait({ qtdExcluidos: qtd }, 200);
  },

  listarLotes: (params: ListarLotesParams): Promise<LoteAliquotaDto[]> =>
    wait(
      lotes
        .filter((l) => !l.estornoDe)
        .filter((l) => !params.dataInicio || l.data >= params.dataInicio)
        .filter((l) => !params.dataFim || l.data <= params.dataFim)
        .filter((l) => !params.imposto || l.imposto === params.imposto)
        .filter((l) => !params.situacao || l.situacao === params.situacao)
        .map((l): LoteAliquotaDto => ({
          numeroLote: l.numeroLote,
          data: l.data,
          hora: l.hora,
          codigoUsuario: l.codigoUsuario,
          imposto: l.imposto,
          valor: l.valor,
          motivo: l.motivo,
          qtdRegistros: l.qtdRegistros,
          situacao: l.situacao,
          numeroLoteEstorno: l.numeroLoteEstorno ?? null,
          motivoEstorno: l.motivoEstorno ?? null,
        })),
    ),

  listarItens: (numeroLote: number): Promise<LoteItemDto[]> =>
    wait(lotes.find((l) => l.numeroLote === numeroLote)?.itens ?? []),

  estornar: (numeroLote: number, motivo: string): Promise<EstornarResponseDto> => {
    const lote = lotes.find((l) => l.numeroLote === numeroLote);
    if (!lote) return Promise.reject(new Error('Lote não encontrado.'));
    if (lote.situacao === 'ESTORNADO') return Promise.reject(new Error('Lote já estornado.'));

    const divergencias = lote.itens.filter((it) => it.valorAtual !== it.valorNovo) as Array<LoteItemDto & { valorAtual: number }>;
    const estornaveis = lote.itens.filter((it) => it.valorAtual === it.valorNovo);
    estornaveis.forEach((it) => {
      it.valorAtual = it.valorAntigo;
    });

    const numeroLoteEstorno = ++loteSeq;
    lote.situacao = 'ESTORNADO';
    lote.numeroLoteEstorno = numeroLoteEstorno;
    lote.motivoEstorno = motivo;

    return wait({ numeroLoteEstorno, qtdEstornados: estornaveis.length, divergencias }, 700);
  },

  reverterEstorno: (numeroLote: number): Promise<ReverterEstornoResponseDto> => {
    const lote = lotes.find((l) => l.numeroLote === numeroLote);
    if (!lote) return Promise.reject(new Error('Lote não encontrado.'));
    if (lote.situacao !== 'ESTORNADO') return Promise.reject(new Error('Só é possível reverter lote estornado.'));

    // Volta a aplicar o valor do lote onde o valor atual ainda é o antigo
    const divergencias = lote.itens.filter((it) => it.valorAtual !== it.valorAntigo) as LoteDivergenciaDto[];
    const revertiveis = lote.itens.filter((it) => it.valorAtual === it.valorAntigo);
    revertiveis.forEach((it) => {
      it.valorAtual = it.valorNovo;
    });

    const numeroLoteReversao = ++loteSeq;
    lote.situacao = 'APLICADO';
    lote.numeroLoteEstorno = null;
    lote.motivoEstorno = null;

    return wait({ numeroLoteReversao, qtdRevertidos: revertiveis.length, divergencias }, 700);
  },

  excluirLote: (numeroLote: number): Promise<{ qtdExcluidos: number }> => {
    const idx = lotes.findIndex((l) => l.numeroLote === numeroLote);
    if (idx < 0) return Promise.reject(new Error('Lote não encontrado.'));
    if (lotes[idx].situacao !== 'ESTORNADO') {
      return Promise.reject(new Error('Lote aplicado não pode ser excluído. Estorne o lote primeiro.'));
    }
    const qtd = lotes[idx].itens.length;
    lotes.splice(idx, 1);
    return wait({ qtdExcluidos: qtd }, 400);
  },
};
