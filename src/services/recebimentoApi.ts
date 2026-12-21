import apiManager, { ApiCallType, type ApiCallResponse } from './apiManager';
import { GlobalConfig } from './globalConfig';
import {
  abrirBlobPdf,
  formatCurrencyBr,
  formatDecimal,
  getFirstDayMonthBr,
  getNowHm,
  getTodayBr,
  toBrDateFromIso,
  toIsoDateFromBr,
} from './faturamentoApi';

export {
  abrirBlobPdf,
  formatCurrencyBr,
  formatDecimal,
  getFirstDayMonthBr,
  getNowHm,
  getTodayBr,
  toBrDateFromIso,
  toIsoDateFromBr,
};

export type AbaRecebimento = 'digitacao' | 'pendentes' | 'confirmados' | 'todos';
export type TipoRecebimentoCode = 'M' | 'S' | 'C' | 'D';

export interface TipoDocumentoRecebimentoDto {
  codigoDocumento: string;
  descricaoDocumento: string;
}

export interface ServicoLookupDto {
  codigoServico: number;
  descrResumida: string;
  descrCompleta?: string | null;
  valorPadrao: number;
  tributacaoPis?: string | null;
  tributacaoCofins?: string | null;
}

export interface RecebimentoServicoDto {
  numItem: number;
  codigoServico: number;
  descrServico: string;
  numPedido?: number | null;
  numPedidoItem?: number | null;
  qtdNotaFiscal: number;
  unidadeMedida: string;
  valorUnitario: number;
  valorTotal: number;
  tributacaoPis?: string | null;
  valorBasePis: number;
  aliquotaPis: number;
  tributacaoCofins?: string | null;
  valorBaseCofins: number;
  aliquotaCofins: number;
  valorBaseInss: number;
  valorInss: number;
  aliquotaInss: number;
  valorInssSub: number;
  valorInssNaoRetido: number;
  valorServ15: number;
  valorServ20: number;
  valorServ25: number;
  valorInssAdic: number;
  valorInssAdicNaoRetido: number;
  codNbs?: string | null;
  cstIs?: string | null;
  classTribIs?: string | null;
  valorBaseIs: number;
  aliquotaIs: number;
  valorIs: number;
  cstIbsCbs?: string | null;
  classTribIbsCbs?: string | null;
  valorBaseIbsCbs: number;
  aliquotaIbsUf: number;
  difUf: number;
  devTribUf: number;
  reducaoAliqUf: number;
  reducaoAliqEfetivaUf: number;
  valorIbsUf: number;
  aliquotaIbsMun: number;
  difMun: number;
  devTribMun: number;
  reducaoAliqMun: number;
  reducaoAliqEfetivaMun: number;
  valorIbsMun: number;
  aliquotaCbs: number;
  difCbs: number;
  devTribCbs: number;
  reducaoCbs: number;
  reducaoCbsEfetiva: number;
  valorCbs: number;
  idents: string[];
}

export interface RecebimentoRefDto {
  chaveNFe: string;
  numRecebRef?: number | null;
  numNotaFiscalRef?: string | null;
  serNotaFiscalRef?: string | null;
}

export interface RecebimentoCteComponenteDto {
  nomeComponente: string;
  valorComponente: number;
}

export interface RecebimentoCteQuantidadeDto {
  unidadeMedida: string;
  tipoMedida: string;
  qtdCarga: number;
}

export interface RecebimentoXmlConfigDto {
  emailConfigurado: boolean;
  emailUsuario?: string | null;
  pastasConfiguradas: boolean;
  pastaProc?: string | null;
  diretorioRec?: string | null;
  mensagem: string;
}

export interface ArquivoDFePendenteDto {
  id: number;
  tipo: string;
  numero: string;
  serie: string;
  seq: string;
  cnpj: string;
  nomeArquivo: string;
  data?: string | null;
  hora?: string | null;
  temErro: boolean;
}

export interface ErroValidacaoDFeDto {
  numErro: number;
  chaveDFe: string;
  idEmitente: string;
  nomeEmitente: string;
  descricaoErro: string;
  situacaoDFe: number;
  numReceb?: number | null;
}

export interface PrevisualizarXmlItemDto {
  numItem: number;
  codigoProdutoXml: string;
  descricaoProdutoXml: string;
  ncm?: string | null;
  cfop?: string | null;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  codigoMaterialSugerido: string;
  descricaoMaterialSugerido?: string | null;
  materialEncontrado: boolean;
}

export interface PrevisualizarXmlResponse {
  sucesso: boolean;
  mensagem: string;
  tipoDocumento: string;
  tipoRecebimentoSugerido: string;
  chaveAcesso: string;
  numeroNf: string;
  serieNf: string;
  dataEmissao?: string | null;
  cnpjEmitente: string;
  nomeEmitente: string;
  valorTotalNf: number;
  jaImportada: boolean;
  numRecebExistente?: number | null;
  emitenteEncontrado: boolean;
  tipoEmitenteSugerido: string;
  codigoEmitenteSugerido?: number | null;
  emitenteNomeSugerido?: string | null;
  candidatosEmitente: EmitenteLookupDto[];
  itens: PrevisualizarXmlItemDto[];
  xmlContentNormalized: string;
}

export interface DocumentoDestinadoDto {
  numDocNFe: number;
  chaveNFe: string;
  numNotaFiscal: string;
  serNotaFiscal: string;
  cnpjEmitente: string;
  nomeEmitente: string;
  ieEmitente?: string | null;
  dataEmissao: string;
  dataAutorizacao: string;
  tipoOperacao: number;
  valorDocumento: number;
  numProtocolo: string;
  codigoSituacao: number;
  situacaoNFeDescricao: string;
  ultimaManifestacaoCodigo?: string | null;
  ultimaManifestacaoDescricao?: string | null;
  ultimaManifestacaoData?: string | null;
  jaImportada: boolean;
  numRecebImportado?: number | null;
  xmlDisponivelParaImportar: boolean;
}

export interface EventoDestinadoDto {
  numEvento: number;
  chaveNFe: string;
  numNotaFiscal: string;
  serNotaFiscal: string;
  tipoEvento: string;
  descricaoEvento: string;
  numSeqEvento: number;
  dataEvento?: string | null;
  descricaoJust?: string | null;
  codigoSituacao?: number | null;
  descrSituacao?: string | null;
  numProtocolo?: string | null;
  numReceb?: number | null;
}

export interface OcorrenciaSefazDto {
  numOcorrencia: number;
  codigoOcorrencia: number;
  dataOcorrencia: string;
  horaOcorrencia?: string | null;
  descricaoOcorrencia?: string | null;
}

export interface DocumentosDestinadosResumoDto {
  ultimoNsu: string;
  bloqueadoConsulta: boolean;
  minutosRestantesBloqueio: number;
  motivoBloqueio?: string | null;
  documentos: DocumentoDestinadoDto[];
  eventos: EventoDestinadoDto[];
  ocorrencias: OcorrenciaSefazDto[];
}

export interface RecebimentoEmpresaParamDto {
  bloqRecSemPedido: number;
  tipoContagemRecebimento: number;
  limiteVariacaoCusto: number;
  imprimeEtqPadraoEmb: number;
  motivoBloqueioRecebimento?: number | null;
  superSimples: number;
  layoutReformaTributaria: boolean;
  dataFechEstoque?: string | null;
  dataFechEmTerc?: string | null;
  aliquotaPis: number;
  aliquotaCofins: number;
  aliquotaPisImp: number;
  aliquotaCofinsImp: number;
  aliquotaSubTribPis: number;
  aliquotaSubTribCofins: number;
  aliquotaPisDif: number;
  aliquotaCofinsDif: number;
  origemTrib: number;
}

export interface LocalRecebimentoDto {
  codigoLocal: string;
  descricao: string;
}

export interface NaturezaCfDto {
  codigoFiscal: string;
  tributacaoIcms: number;
  tributacaoIpi: number;
  tributacaoPisCofins?: number | null;
  cfopRetorno?: number | null;
  cstIcms?: string | null;
  cstIpi?: string | null;
  cstPis?: string | null;
  cstCofins?: string | null;
  codigoEnqIpi?: string | null;
}

export interface NaturezaEntradaDto {
  codigoCfo: string;
  descricaoCfo: string;
  naturezaOperacao: string;
  geraOperFinanc: number;
  atualizaEstoque: number;
  baixaPrograma: number;
  tipoOperacao: number;
  calcDiferencaAliqIcms: number;
  icmsSobreFrete: number;
  icmsSobreIpi: number;
  ipiSobreFrete: number;
  codigosFiscais: NaturezaCfDto[];
}

export interface MotivoDevolucaoDto {
  codigoDevolucao: number;
  descricao: string;
}

export interface MotivoBloqueioDto {
  codigoMotivo: number;
  descricao: string;
}

export interface ContaFinanceiraDto {
  contaFinanceira: number;
  descricaoConta: string;
}

export interface CondicaoPagtoFornecDto {
  condicaoPagto: number;
  descricao: string;
  numParcelas: number;
  diasPrimeiraParc: number;
  diasEntreParc: number;
  tipoVencto: number;
}

export interface UnidadeMedidaDto {
  codigoUnidade: string;
  descricaoUnidade: string;
}

export interface ModeloEtiquetaDto {
  codigo: number;
  descricao: string;
}

export interface RecebimentoLoteInfoDto {
  numLote: string;
  numReceb: number;
  numItem: number;
  codigoMaterial: string;
  descricaoMaterial: string;
  numNotaFiscal?: string | null;
  serNotaFiscal?: string | null;
  emitenteNome: string;
  qtdNotaFiscal: number;
  qtdRecebida: number;
  qtdVolumes: number;
  unidadeMedida: string;
  numLoteForn?: string | null;
  dataValidade?: string | null;
  dataRecebimento: string;
  situacaoReceb: number;
}

export interface RecebimentoEtiquetasInfoDto {
  numReceb: number;
  numNotaFiscal?: string | null;
  serNotaFiscal?: string | null;
  emitenteNome: string;
  dataRecebimento: string;
  situacaoReceb: number;
  itens: RecebimentoLoteInfoDto[];
}

export interface RecebimentoCombosDto {
  parametros: RecebimentoEmpresaParamDto;
  locaisRecebimento: LocalRecebimentoDto[];
  locaisEstoque: Array<{ codigoLocal: number; descricaoLocal: string }>;
  naturezasEntrada: NaturezaEntradaDto[];
  motivosDevolucao: MotivoDevolucaoDto[];
  motivosBloqueio: MotivoBloqueioDto[];
  contasFinanceiras: ContaFinanceiraDto[];
  condicoesPagto: CondicaoPagtoFornecDto[];
  unidadesMedida: UnidadeMedidaDto[];
  tiposDocumento?: TipoDocumentoRecebimentoDto[];
  servicos?: ServicoLookupDto[];
  modeloEtiquetaRecebDefault?: number | null;
  linguagemImpressoraDefault?: number | null;
  modelosEtiqueta: ModeloEtiquetaDto[];
}

export interface EmitenteLookupDto {
  tipoEmitente: 'F' | 'C' | string;
  codigoEmitente: number;
  nomeFantasia: string;
  razaoSocial: string;
  cnpjCpf?: string | null;
  uf?: string | null;
  condicaoPagto?: number | null;
  codigoPortador?: number | null;
  contaFinanceira?: number | null;
  tipoFrete?: number | null;
  superSimples: boolean;
  ativo: boolean;
}

export interface ValidarCnpjEmitenteResponse {
  encontrou: boolean;
  multiplos: boolean;
  mensagem: string;
  candidatos: EmitenteLookupDto[];
}

export interface ValidarChaveNfeResponse {
  valida: boolean;
  dfeRejeitado: boolean;
  numeroNfExtraido?: string | null;
  serieNfExtraida?: string | null;
  cnpjEmitenteExtraido?: string | null;
  mensagem: string;
}

export interface RecebimentoResumoDto {
  codigoEmpresa: number;
  numReceb: number;
  numNotaFiscal?: string | null;
  serNotaFiscal: string;
  dataNotaFiscal: string;
  dataRecebimento: string;
  horaRecebimento?: string | null;
  tipoEmitente?: string | null;
  codigoEmitente: number;
  emitenteNome: string;
  emitenteCnpj?: string | null;
  codigoCfo?: string | null;
  naturezaDescricao?: string | null;
  tipoOperacao?: number | null;
  localReceb?: string | null;
  situacaoReceb: number;
  situacaoDescricao: string;
  tipoRecebimento?: string;
  tipoDocumento?: string | null;
  situacaoDivergCusto?: number | null;
  valorNota: number;
  totalItens: number;
  tipoTransporte?: string | null;
  tipoFrete?: number | null;
  chaveAcessoNFe?: string | null;
  codigoUsuario?: string | null;
  responsavelConfirma?: string | null;
  dataConfirma?: string | null;
  qtdItens: number;
  qtdErros: number;
  temContagemPendente: boolean;
}

export interface RecebimentoItemImpostoDto {
  cstIs?: string | null;
  classTribIs?: string | null;
  valorBaseIs: number;
  aliquotaIs: number;
  valorIs: number;
  memoriaCalculoIs?: string | null;

  cstIbsCbs?: string | null;
  classTribIbsCbs?: string | null;
  valorBaseIbsCbs: number;

  aliquotaIbsUf: number;
  difUf: number;
  devTribUf: number;
  reducaoAliqUf: number;
  reducaoAliqEfetivaUf: number;
  valorIbsUf: number;
  memoriaCalculoUf?: string | null;

  aliquotaIbsMun: number;
  difMun: number;
  devTribMun: number;
  reducaoAliqMun: number;
  reducaoAliqEfetivaMun: number;
  valorIbsMun: number;
  memoriaCalculoMun?: string | null;

  aliquotaCbs: number;
  difCbs: number;
  devTribCbs: number;
  reducaoCbs: number;
  reducaoCbsEfetiva: number;
  valorCbs: number;
  memoriaCalculoCbs?: string | null;
}

export interface ItemPedidoVinculoDto {
  numPedido: number;
  numPrograma: number;
  versaoPedido: number;
  qtdEntregue: number;
  precoNegociado: number;
  dataVigencia?: string | null;
}

export interface RecebimentoContagemDto {
  numContagem: number;
  qtdContagem: number;
  codigoUsuario: string;
}

export interface RecebimentoItemDto {
  codigoEmpresa: number;
  numReceb: number;
  numItem: number;
  codigoMaterial: string;
  descricaoMaterial: string;
  descricaoComplem?: string | null;
  unidadeMedida: string;
  qtdNotaFiscal: number;
  qtdRecebida: number;
  qtdVolumes: number;
  valorUnitario: number;
  valorTotalItem: number;
  codigoFiscal?: string | null;
  classificacaoFiscal?: string | null;
  origemMercadoria?: string | null;
  tributacaoIcms?: string | null;
  codigoCsosn?: string | null;
  tributacaoIpi?: string | null;
  tributacaoPis?: string | null;
  tributacaoCofins?: string | null;
  codigoEnqIpi?: string | null;
  codigoCest?: string | null;
  valorBaseIcms: number;
  aliquotaIcms: number;
  valorIcms: number;
  valorBaseIcmsSt: number;
  aliquotaIcmsSt: number;
  valorIcmsStRetido: number;
  valorBaseIpi: number;
  aliquotaIpi: number;
  valorIpi: number;
  valorBasePis: number;
  aliquotaPis: number;
  valorPis: number;
  valorBasePisSt: number;
  aliquotaPisSt: number;
  valorPisSt: number;
  valorBaseCofins: number;
  aliquotaCofins: number;
  valorCofins: number;
  valorBaseCofinsSt: number;
  aliquotaCofinsSt: number;
  valorCofinsSt: number;
  valorFrete: number;
  valorSeguro: number;
  valorOutrasDesp: number;
  valorDesconto: number;
  controlaEstoque?: number | null;
  numLoteForn?: string | null;
  dataValidade?: string | null;
  observacao?: string | null;
  percDivergenciaCusto?: number | null;
  custoDivergente?: number | null;
  possuiPlanoInspecao: boolean;
  qtdCertificados: number;
  qtdPedidosVinculados: number;
  impostoRtc?: RecebimentoItemImpostoDto | null;
  pedidos: ItemPedidoVinculoDto[];
  contagens: RecebimentoContagemDto[];
}

export interface RecebimentoVencDto {
  codigoEmpresa: number;
  numReceb: number;
  numItem: number;
  dataVencimento: string;
  valorParcela: number;
}

export interface RecebimentoDrContaDto {
  codigoEmpresa: number;
  numReceb: number;
  contaFinanceira: number;
  descricaoConta: string;
  valorLanc: number;
}

export interface RecebimentoErroDto {
  numItem: number;
  codigoErro: number;
  descricaoErro: string;
}

export interface RecebimentoDetalheDto {
  codigoEmpresa: number;
  numReceb: number;
  numNotaFiscal?: string | null;
  serNotaFiscal: string;
  tipoEmitente?: string | null;
  codigoEmitente: number;
  emitenteNome: string;
  emitenteCnpj?: string | null;
  emitenteUf?: string | null;
  tipoDestinatario?: string | null;
  codigoDestinatario?: number | null;
  autorEncomendaNome?: string | null;
  dataNotaFiscal: string;
  dataRecebimento: string;
  horaRecebimento?: string | null;
  codigoCfo?: string | null;
  naturezaDescricao?: string | null;
  tipoOperacao?: number | null;
  atualizaEstoque?: number | null;
  geraOperFinanc?: number | null;
  baixaPrograma?: number | null;
  localReceb?: string | null;
  tipoTransporte?: string | null;
  tipoFrete?: number | null;
  tipoDocumento?: string | null;
  chaveAcessoNFe?: string | null;
  chaveAcessoRef?: string | null;
  situacaoReceb: number;
  situacaoDescricao: string;
  tipoRecebimento: string;
  situacaoDivergCusto?: number | null;
  responsavelDivergCusto?: string | null;
  responsavelConfirmaRecebimento?: string | null;
  dataConfirmaRecebimento?: string | null;
  codigoUsuario?: string | null;
  instrFinanceiro?: string | null;
  numLoteContabil?: number | null;
  numRecebAutorEnc?: number | null;
  observacao?: string | null;
  observacaoFinanceiro?: string | null;

  totalItens: number;
  baseCalcIcms: number;
  valorIcms: number;
  baseCalcIcmsSubst: number;
  valorIcmsSubst: number;
  baseCalcIpi: number;
  valorIpi: number;
  valorFrete: number;
  valorSeguro: number;
  valorDesconto: number;
  valorDescontoFatur: number;
  valorOutrasDesp: number;
  valorNota: number;
  aliquotaIcms?: number;
  valorPis?: number;
  valorCofins?: number;
  descontoIncondicional?: number;
  descontoCondicional?: number;
  numNFSe?: string | null;
  chaveAcessoNFSe?: string | null;
  tribIssqn?: number | null;
  retIssqn?: number | null;
  codigoTribNac?: string | null;
  tipoRetTribNfs?: number | null;
  tipoCte?: number | null;
  produtoPredominanteCarga?: string | null;
  valorCarga?: number;
  valorCargaAverbado?: number;
  valorBaseIbsCbs: number;
  valorTotalIbs: number;
  valorTotalCbs: number;
  valorBaseIs: number;
  valorIs: number;

  baseCalcIrrf: number;
  aliquotaIr: number;
  valorIrrf: number;
  baseCalcIss: number;
  aliquotaIss: number;
  valorIss: number;
  baseCalcCsll: number;
  aliquotaCsll: number;
  valorCsll: number;
  valorInss: number;
  baseCalcPisRetido: number;
  aliquotaPisRetido: number;
  valorPisRetido: number;
  baseCalcCofinsRetido: number;
  aliquotaCofinsRetido: number;
  valorCofinsRetido: number;
  totalRetencoes: number;
  valorTotalPagar: number;

  itens: RecebimentoItemDto[];
  servicos?: RecebimentoServicoDto[];
  referencias?: RecebimentoRefDto[];
  componentesCte?: RecebimentoCteComponenteDto[];
  quantidadesCte?: RecebimentoCteQuantidadeDto[];
  vencimentos: RecebimentoVencDto[];
  contasFinanceiras: RecebimentoDrContaDto[];
  erros: RecebimentoErroDto[];
}

export interface PedidoCompraPendenteDto {
  numPedido: number;
  numPrograma: number;
  codigoMaterial: string;
  descricaoMaterial: string;
  dataEntrega: string;
  dataPedido: string;
  codigoLocal?: string | null;
  unidMedida: string;
  qtdPedida: number;
  qtdAdicional: number;
  qtdRecebida: number;
  saldoDisponivel: number;
  precoVigente: number;
  moedaPedido: string;
  condicaoPagto?: number | null;
  situacaoPedido: number;
  tipoPedido: number;
}

export interface OrigemNfTerceiroDisponivelDto {
  codigoMaterial: string;
  numNotaFiscal: string;
  serNotaFiscal: string;
  dataEmissao?: string | null;
  qtdEnviada: number;
  qtdJaDevolvida: number;
  saldoDisponivel: number;
  unidMedida: string;
}

export interface ItemTerceiroVinculoDto {
  codigoMaterial: string;
  numNotaFiscal: string;
  serNotaFiscal: string;
  qtdDevolvida: number;
  unidMedida: string;
}

export interface RetornoBeneficiamentoPrepDto {
  numItem: number;
  codigoMaterialRetorno: string;
  codigoMaterialSaida: string;
  qtdNotaFiscal: number;
  qtdRecebida: number;
  componentesConjunto: Array<{
    codigoMaterial: string;
    descricaoMaterial: string;
    qtdNecessaria: number;
    unidMedida: string;
  }>;
  vinculos: ItemTerceiroVinculoDto[];
  notasDisponiveis: OrigemNfTerceiroDisponivelDto[];
}

export interface ItemComplemDto {
  numNfOrigem: string;
  numRecebOrigem: number;
  numItemOrigem: number;
  qtdFaturada: number;
  precoNegociado: number;
  dataVigencia?: string | null;
}

export interface OrigemNfComplemDisponivelDto {
  numRecebOrigem: number;
  numItemOrigem: number;
  numNfOrigem: string;
  serNfOrigem: string;
  dataNotaFiscal: string;
  qtdNotaFiscal: number;
  valorUnitario: number;
}

export interface ItemDevDto {
  numNfOrigem: string;
  serNfOrigem: string;
  dataNfOrigem?: string | null;
  qtdDevolvida: number;
  codigoDevolucao?: number | null;
  numDocInsp: string;
  referenciaTerc?: number | null;
}

export interface OrigemNfDevolucaoDisponivelDto {
  numNfOrigem: string;
  serNfOrigem: string;
  dataNfOrigem?: string | null;
  qtdFaturada: number;
  saldoDevolver: number;
}

export interface CertificadoArquivoDto {
  codigoArquivo: number;
  nomeArquivo: string;
  dataArquivoInspecao?: string | null;
  codigoUsuario?: string | null;
  situacaoArquivoInspecao?: number | null;
}

export interface ConfirmarFiscalResponse {
  sucesso: boolean;
  requerConfirmacao: boolean;
  mensagem: string;
  novaSituacao: number;
  avisosConfirmacao: string[];
  errosDetectados: string[];
  sugereImprimirAutorizacao: boolean;
  usaBoletim: boolean;
}

export interface CancelarPendenteResponse {
  sucesso: boolean;
  requerConfirmacao: boolean;
  mensagem: string;
}

export interface ConferenciaItemDto {
  numItem: number;
  codigoMaterial: string;
  descricaoMaterial: string;
  unidadeMedida: string;
  unidMedEstq?: string | null;
  qtdNotaFiscal: number;
  qtdRecebida: number;
  qtdVolumes: number;
  codigoLocalPadrao?: number | null;
  numLoteForn?: string | null;
  dataValidade?: string | null;
  custoUnitarioEstimado: number;
  custoMedioAtual: number;
  percVariacaoCusto: number;
  contagens: RecebimentoContagemDto[];
  contagemBatida: boolean;
}

export interface ConferenciaDetalheDto {
  recebimento: RecebimentoDetalheDto;
  modeloEtiquetaSugerido?: number | null;
  usaContagemCega: boolean;
  tipoContagemRecebimento: number;
  contagemFinalizada: boolean;
  itens: ConferenciaItemDto[];
}

export interface ConfirmarConferenciaResponse {
  sucesso: boolean;
  requerConfirmacao: boolean;
  requerMotivoBloqueio: boolean;
  bloqueadoDivergenciaCusto?: boolean;
  mensagem: string;
  novaSituacao: number;
  avisosConfirmacao: string[];
  divergenciasCusto: Array<{
    numItem: number;
    codigoMaterial: string;
    custoAnterior: number;
    novoCusto: number;
    percVariacao: number;
  }>;
  laudosGerados: number[];
  imprimirEtiquetasDisponivel: boolean;
}

const getCtx = () => {
  const baseUrl = GlobalConfig.getBaseUrl().replace(/\/+$/, '');
  const token = GlobalConfig.getJwToken();
  const codigoEmpresa = GlobalConfig.getCodEmpresa() ?? 1;
  const usuario = GlobalConfig.getUsuario() || 'QSERPX';
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  return { baseUrl, headers, codigoEmpresa, usuario };
};

const extractError = (resp: ApiCallResponse<unknown>, fallback: string): string => {
  const jb = resp.jsonBody as Record<string, unknown> | undefined;
  const candidates = [jb?.mensagem, jb?.Mensagem, jb?.message, jb?.Message, jb?.detail];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  if (typeof resp.bodyText === 'string' && resp.bodyText.trim()) {
    try {
      const parsed = JSON.parse(resp.bodyText);
      const msg = parsed?.mensagem ?? parsed?.Mensagem ?? parsed?.message ?? parsed?.detail;
      if (typeof msg === 'string' && msg.trim()) return msg.trim();
    } catch {
      return resp.bodyText.trim();
    }
  }
  return fallback;
};

export async function obterCombosRecebimento(): Promise<RecebimentoCombosDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<RecebimentoCombosDto>(
    `${baseUrl}/api/v1/recebimento/combos`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar parâmetros de recebimento.'));
  return resp.data;
}

export async function buscarEmitentesRecebimento(tipoEmitente?: string, busca?: string): Promise<EmitenteLookupDto[]> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<EmitenteLookupDto[]>(
    `${baseUrl}/api/v1/recebimento/emitentes`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa, ...(tipoEmitente ? { tipoEmitente } : {}), ...(busca ? { busca } : {}) },
  );
  if (!resp.succeeded || !Array.isArray(resp.data)) throw new Error(extractError(resp, 'Erro ao buscar emitentes.'));
  return resp.data;
}

export async function validarCnpjEmitente(cnpjCpf: string): Promise<ValidarCnpjEmitenteResponse> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<ValidarCnpjEmitenteResponse>(
    `${baseUrl}/api/v1/recebimento/validar-cnpj`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, cnpjCpf },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao validar CNPJ/CPF.'));
  return resp.data;
}

export async function validarChaveNfeRecebimento(chaveAcessoNFe: string, numRecebAtual?: number | null): Promise<ValidarChaveNfeResponse> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<ValidarChaveNfeResponse>(
    `${baseUrl}/api/v1/recebimento/validar-chave-nfe`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, chaveAcessoNFe, ...(numRecebAtual ? { numRecebAtual } : {}) },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao validar chave NF-e.'));
  return resp.data;
}

export async function listarRecebimentos(params: {
  aba: AbaRecebimento;
  tipoRecebimento?: string;
  localReceb?: string;
  dataInicio?: string;
  dataFim?: string;
  numNotaFiscal?: string;
  busca?: string;
}): Promise<RecebimentoResumoDto[]> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const q: Record<string, string | number> = { codigoEmpresa, aba: params.aba };
  if (params.tipoRecebimento) q.tipoRecebimento = params.tipoRecebimento;
  if (params.localReceb) q.localReceb = params.localReceb;
  if (params.dataInicio) q.dataInicio = params.dataInicio;
  if (params.dataFim) q.dataFim = params.dataFim;
  if (params.numNotaFiscal) q.numNotaFiscal = params.numNotaFiscal;
  if (params.busca) q.busca = params.busca;

  const resp = await apiManager.makeApiCall<RecebimentoResumoDto[]>(
    `${baseUrl}/api/v1/recebimento`,
    ApiCallType.GET,
    headers,
    q,
  );
  if (!resp.succeeded || !Array.isArray(resp.data)) throw new Error(extractError(resp, 'Erro ao listar recebimentos.'));
  return resp.data;
}

export async function obterRecebimentoDetalhe(numReceb: number): Promise<RecebimentoDetalheDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<RecebimentoDetalheDto>(
    `${baseUrl}/api/v1/recebimento/${codigoEmpresa}/${numReceb}`,
    ApiCallType.GET,
    headers,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar detalhes do recebimento.'));
  return resp.data;
}

export async function salvarRecebimentoHeader(payload: {
  numReceb?: number | null;
  tipoRecebimento?: TipoRecebimentoCode | string;
  numNotaFiscal: string;
  serNotaFiscal: string;
  tipoEmitente: string;
  codigoEmitente: number;
  tipoDestinatario?: string | null;
  codigoDestinatario?: number | null;
  dataNotaFiscal: string;
  dataRecebimento: string;
  horaRecebimento?: string | null;
  codigoCfo?: string | null;
  localReceb?: string | null;
  tipoTransporte?: string | null;
  tipoFrete?: number | null;
  tipoDocumento?: string | null;
  chaveAcessoNFe?: string | null;
  chaveAcessoRef?: string | null;
  instrFinanceiro?: string | null;
  baseCalcIcms: number;
  aliquotaIcms?: number;
  valorIcms: number;
  baseCalcIcmsSubst: number;
  valorIcmsSubst: number;
  baseCalcIpi: number;
  valorIpi: number;
  valorPis?: number;
  valorCofins?: number;
  valorFrete: number;
  valorSeguro: number;
  valorDesconto: number;
  valorDescontoFatur: number;
  descontoIncondicional?: number;
  descontoCondicional?: number;
  valorOutrasDesp: number;
  valorNota: number;
  valorBaseIs?: number;
  valorIs?: number;
  valorBaseIbsCbs?: number;
  valorTotalIbs?: number;
  valorTotalCbs?: number;
  baseCalcIrrf?: number;
  aliquotaIr?: number;
  valorIrrf?: number;
  baseCalcIss?: number;
  aliquotaIss?: number;
  valorIss?: number;
  baseCalcCsll?: number;
  aliquotaCsll?: number;
  valorCsll?: number;
  valorInss?: number;
  baseCalcPisRetido?: number;
  aliquotaPisRetido?: number;
  valorPisRetido?: number;
  baseCalcCofinsRetido?: number;
  aliquotaCofinsRetido?: number;
  valorCofinsRetido?: number;
  numNFSe?: string | null;
  chaveAcessoNFSe?: string | null;
  codigoTribNac?: string | null;
  tipoCte?: number | null;
  produtoPredominanteCarga?: string | null;
  valorCarga?: number;
  valorCargaAverbado?: number;
  confirmarDuplicidadeNf?: boolean;
}): Promise<{ sucesso: boolean; mensagem: string; numReceb: number; requerConfirmacao: boolean }> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; numReceb: number; requerConfirmacao: boolean }>(
    `${baseUrl}/api/v1/recebimento/header`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar cabeçalho.'));
  return resp.data;
}

export async function excluirRecebimento(numReceb: number): Promise<void> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/${codigoEmpresa}/${numReceb}`,
    ApiCallType.DELETE,
    headers,
    { usuario },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao excluir recebimento.'));
}

export async function salvarRecebimentoItem(payload: {
  numReceb: number;
  numItem?: number | null;
  codigoMaterial: string;
  descricaoComplem?: string | null;
  unidadeMedida: string;
  qtdNotaFiscal: number;
  qtdRecebida?: number | null;
  qtdVolumes?: number | null;
  valorUnitario: number;
  codigoFiscal?: string | null;
  classificacaoFiscal?: string | null;
  origemMercadoria?: string | null;
  tributacaoIcms?: string | null;
  codigoCsosn?: string | null;
  tributacaoIpi?: string | null;
  tributacaoPis?: string | null;
  tributacaoCofins?: string | null;
  aliquotaIcms?: number | null;
  aliquotaIpi?: number | null;
  valorIpi?: number | null;
  valorFrete?: number | null;
  valorSeguro?: number | null;
  valorOutrasDesp?: number | null;
  valorDesconto?: number | null;
  controlaEstoque?: number | null;
  numLoteForn?: string | null;
  dataValidade?: string | null;
  recalcularTributacao?: boolean;
  confirmarDuplicidadeMaterial?: boolean;
  confirmarDiferencaIpi?: boolean;
}): Promise<{ sucesso: boolean; mensagem: string; requerConfirmacao: boolean; numItem: number }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; requerConfirmacao: boolean; numItem: number }>(
    `${baseUrl}/api/v1/recebimento/itens`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar item.'));
  return resp.data;
}

export async function excluirRecebimentoItem(numReceb: number, numItem: number): Promise<void> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/itens/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.DELETE,
    headers,
    { usuario },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao excluir item.'));
}

export async function salvarItemTributacao(payload: {
  numReceb: number;
  numItem: number;
  codigoFiscal?: string | null;
  classificacaoFiscal?: string | null;
  origemMercadoria?: string | null;
  tributacaoIcms?: string | null;
  codigoCsosn?: string | null;
  tributacaoIpi?: string | null;
  tributacaoPis?: string | null;
  tributacaoCofins?: string | null;
  codigoEnqIpi?: string | null;
  codigoCest?: string | null;
  valorBaseIcms: number;
  aliquotaIcms: number;
  valorIcms: number;
  valorBaseIcmsSt: number;
  aliquotaIcmsSt: number;
  valorIcmsStRetido: number;
  valorBaseIpi: number;
  aliquotaIpi: number;
  valorIpi: number;
  valorBasePis: number;
  aliquotaPis: number;
  valorPis: number;
  valorBasePisSt: number;
  aliquotaPisSt: number;
  valorPisSt: number;
  valorBaseCofins: number;
  aliquotaCofins: number;
  valorCofins: number;
  valorBaseCofinsSt: number;
  aliquotaCofinsSt: number;
  valorCofinsSt: number;
  impostoRtc?: RecebimentoItemImpostoDto | null;
  ignorarAvisos?: boolean;
}): Promise<{ sucesso: boolean; mensagem: string; requerConfirmacao: boolean }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; requerConfirmacao: boolean }>(
    `${baseUrl}/api/v1/recebimento/itens/tributacao`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar tributação do item.'));
  return resp.data;
}

export async function recalcularTributosTodosItens(
  numReceb: number,
  opts?: { codigoCfo?: string; codigoFiscal?: string },
): Promise<string> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const queryParams: Record<string, string> = {};
  if (opts?.codigoCfo) queryParams.codigoCfo = opts.codigoCfo;
  if (opts?.codigoFiscal) queryParams.codigoFiscal = opts.codigoFiscal;
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/itens/recalcular-tributos/${codigoEmpresa}/${numReceb}`,
    ApiCallType.POST,
    headers,
    queryParams,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao recalcular tributação.'));
  return resp.data.mensagem;
}

export async function salvarVencimento(payload: {
  numReceb: number;
  numItem?: number | null;
  dataVencimento: string;
  valorParcela: number;
  confirmarDataDuplicada?: boolean;
}): Promise<{ sucesso: boolean; mensagem: string; requerConfirmacao: boolean }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; requerConfirmacao: boolean }>(
    `${baseUrl}/api/v1/recebimento/vencimentos`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar vencimento.'));
  return resp.data;
}

export async function excluirVencimento(numReceb: number, numItem: number): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/vencimentos/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.DELETE,
    headers,
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao excluir vencimento.'));
}

export async function gerarVencimentosCondicao(numReceb: number, condicaoPagto: number): Promise<string> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/vencimentos/gerar-condicao`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, condicaoPagto },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao gerar vencimentos.'));
  return resp.data.mensagem;
}

export async function salvarObservacoesRecebimento(payload: {
  numReceb: number;
  numItem?: number | null;
  observacao?: string | null;
  observacaoFinanceiro?: string | null;
}): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/observacoes`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar observações.'));
}

export async function salvarRetencoesRecebimento(payload: {
  numReceb: number;
  baseCalcIrrf: number;
  aliquotaIr: number;
  valorIrrf: number;
  baseCalcIss: number;
  aliquotaIss: number;
  valorIss: number;
  baseCalcCsll: number;
  aliquotaCsll: number;
  valorCsll: number;
  valorInss: number;
  baseCalcPisRetido: number;
  aliquotaPisRetido: number;
  valorPisRetido: number;
  baseCalcCofinsRetido: number;
  aliquotaCofinsRetido: number;
  valorCofinsRetido: number;
  confirmarDivergencias?: boolean;
}): Promise<{ sucesso: boolean; requerConfirmacao: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; requerConfirmacao: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/retencoes`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar retenções.'));
  return resp.data;
}

export async function salvarDrContasRecebimento(numReceb: number, contas: Array<{ contaFinanceira: number; valorLanc: number }>): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/dr`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, contas },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar contas DR.'));
}

export async function listarPedidosPendentes(codigoFornecedor: number, localReceb?: string, busca?: string): Promise<PedidoCompraPendenteDto[]> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<PedidoCompraPendenteDto[]>(
    `${baseUrl}/api/v1/recebimento/pedidos-pendentes`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa, codigoFornecedor, ...(localReceb ? { localReceb } : {}), ...(busca ? { busca } : {}) },
  );
  if (!resp.succeeded || !Array.isArray(resp.data)) throw new Error(extractError(resp, 'Erro ao listar pedidos pendentes.'));
  return resp.data;
}

export async function importarPedidosParaItens(
  numReceb: number,
  selecionados: Array<{ numPedido: number; numPrograma: number; codigoMaterial: string; dataEntrega: string; qtdEntregar?: number }>,
): Promise<string> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/pedidos-pendentes/importar`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, selecionados },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao importar itens do pedido.'));
  return resp.data.mensagem;
}

export async function salvarPedidosItem(numReceb: number, numItem: number, pedidos: ItemPedidoVinculoDto[]): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/itens/pedidos`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, numItem, pedidos },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar pedidos do item.'));
}

export async function prepararRetornoBeneficiamento(numReceb: number, numItem: number, codigoComponente?: string): Promise<RetornoBeneficiamentoPrepDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<RetornoBeneficiamentoPrepDto>(
    `${baseUrl}/api/v1/recebimento/itens/retorno-terceiros/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.GET,
    headers,
    codigoComponente ? { codigoComponente } : {},
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar notas de retorno.'));
  return resp.data;
}

export async function salvarRetornoTerceiros(numReceb: number, numItem: number, vinculos: ItemTerceiroVinculoDto[]): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/itens/retorno-terceiros`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, numItem, vinculos },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar retorno de terceiros.'));
}

export async function prepararComplementoItem(numReceb: number, numItem: number): Promise<{ salvos: ItemComplemDto[]; disponiveis: OrigemNfComplemDisponivelDto[] }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ salvos: ItemComplemDto[]; disponiveis: OrigemNfComplemDisponivelDto[] }>(
    `${baseUrl}/api/v1/recebimento/itens/complemento/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.GET,
    headers,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar notas de complemento.'));
  return resp.data;
}

export async function salvarComplementoItem(numReceb: number, numItem: number, complementos: ItemComplemDto[]): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/itens/complemento`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, numItem, complementos },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar complementos.'));
}

export async function prepararDevolucaoItem(numReceb: number, numItem: number): Promise<{ salvos: ItemDevDto[]; disponiveis: OrigemNfDevolucaoDisponivelDto[] }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ salvos: ItemDevDto[]; disponiveis: OrigemNfDevolucaoDisponivelDto[] }>(
    `${baseUrl}/api/v1/recebimento/itens/devolucao/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.GET,
    headers,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar notas para devolução.'));
  return resp.data;
}

export async function salvarDevolucaoItem(payload: {
  numReceb: number;
  numItem: number;
  codigoDevolucao: number;
  devolucoes: ItemDevDto[];
  substituirTributacoesOrigem: boolean;
}): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/itens/devolucao`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar devoluções.'));
}

export async function listarCertificadosItem(numReceb: number, numItem: number): Promise<CertificadoArquivoDto[]> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<CertificadoArquivoDto[]>(
    `${baseUrl}/api/v1/recebimento/itens/certificados/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.GET,
    headers,
  );
  if (!resp.succeeded || !Array.isArray(resp.data)) throw new Error(extractError(resp, 'Erro ao listar certificados.'));
  return resp.data;
}

export async function uploadCertificadoItem(numReceb: number, numItem: number, nomeArquivo: string, base64Conteudo: string): Promise<CertificadoArquivoDto> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; arquivo: CertificadoArquivoDto }>(
    `${baseUrl}/api/v1/recebimento/itens/certificados`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, numItem, nomeArquivo, base64Conteudo, usuario },
  );
  if (!resp.succeeded || !resp.data?.arquivo) throw new Error(extractError(resp, 'Erro ao anexar certificado.'));
  return resp.data.arquivo;
}

export async function downloadCertificado(codigoArquivo: number): Promise<Blob> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<Blob>(
    `${baseUrl}/api/v1/recebimento/certificados/download/${codigoEmpresa}/${codigoArquivo}`,
    ApiCallType.GET,
    headers,
    {},
    undefined,
    { responseType: 'blob', timeoutMs: 45000 },
  );
  if (!resp.succeeded || !(resp.data instanceof Blob) || resp.data.size === 0) {
    throw new Error(extractError(resp, 'Não foi possível baixar o certificado.'));
  }
  return resp.data;
}

export async function excluirCertificadoItem(numReceb: number, numItem: number, codigoArquivo: number): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/itens/certificados/${codigoEmpresa}/${numReceb}/${numItem}/${codigoArquivo}`,
    ApiCallType.DELETE,
    headers,
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao excluir certificado.'));
}

export async function confirmarRecebimentoFiscal(payload: {
  numReceb: number;
  aceitarAvisos?: boolean;
  gravarErrosParaAcerto?: boolean;
  atualizarPisCofinsPorNatureza?: boolean;
}): Promise<ConfirmarFiscalResponse> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<ConfirmarFiscalResponse>(
    `${baseUrl}/api/v1/recebimento/confirmar-fiscal`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao confirmar recebimento fiscal.'));
  return resp.data;
}

export async function cancelarRecebimentoPendente(numReceb: number, confirmarMesmoComLoteContabil = false): Promise<CancelarPendenteResponse> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<CancelarPendenteResponse>(
    `${baseUrl}/api/v1/recebimento/cancelar-pendente`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, usuario, confirmarMesmoComLoteContabil },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao cancelar pendência.'));
  return resp.data;
}

export type TipoConfirmacaoCancelamento =
  | 'LOTE_CONTABIL'
  | 'CREDITO_PARCIAL'
  | 'PEDIDO_INSUFICIENTE'
  | 'PROGRAMA_DIFERENTE'
  | 'ETIQUETAS_KLIPPAN';

export interface CancelarConfirmadoRequest {
  numReceb: number;
  confirmarLoteContabil?: boolean;
  confirmarCreditoParcial?: boolean;
  confirmarEstornoPedidoInsuficiente?: boolean;
  confirmarProgramaDiferente?: boolean;
  excluirEtiquetasKlippan?: boolean;
}

export interface CancelarConfirmadoResponse {
  sucesso: boolean;
  requerConfirmacao: boolean;
  tipoConfirmacao?: TipoConfirmacaoCancelamento | string | null;
  mensagem: string;
}

export async function cancelarRecebimentoConfirmado(req: CancelarConfirmadoRequest): Promise<CancelarConfirmadoResponse> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<CancelarConfirmadoResponse>(
    `${baseUrl}/api/v1/recebimento/cancelar-confirmado`,
    ApiCallType.POST,
    headers,
    {},
    {
      codigoEmpresa,
      numReceb: req.numReceb,
      usuario,
      confirmarLoteContabil: Boolean(req.confirmarLoteContabil),
      confirmarCreditoParcial: Boolean(req.confirmarCreditoParcial),
      confirmarEstornoPedidoInsuficiente: Boolean(req.confirmarEstornoPedidoInsuficiente),
      confirmarProgramaDiferente: Boolean(req.confirmarProgramaDiferente),
      excluirEtiquetasKlippan: req.excluirEtiquetasKlippan ?? null,
    },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao cancelar recebimento confirmado.'));
  return resp.data;
}

export async function obterConferenciaRecebimento(numReceb: number): Promise<ConferenciaDetalheDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<ConferenciaDetalheDto>(
    `${baseUrl}/api/v1/recebimento/conferencia/${codigoEmpresa}/${numReceb}`,
    ApiCallType.GET,
    headers,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar conferência.'));
  return resp.data;
}

export async function salvarConferenciaItens(
  numReceb: number,
  itens: Array<{ numItem: number; qtdRecebida: number; qtdVolumes: number; numLoteForn?: string | null; dataValidade?: string | null }>,
): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/conferencia/itens`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, itens },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao salvar quantidades conferidas.'));
}

export async function registrarContagensRecebimento(
  numReceb: number,
  itens: Array<{ numItem: number; qtdContada: number }>,
): Promise<{ sucesso: boolean; contagemFinalizada: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; contagemFinalizada: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/conferencia/contagens`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, usuario, itens },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao registrar contagens.'));
  return resp.data;
}

export async function confirmarConferenciaRecebimento(payload: {
  numReceb: number;
  modeloEtiquetaReceb?: number | null;
  codigoMotivoBloqueio?: number | null;
  imprimirEtiquetas?: boolean;
  aceitarSemEtiqueta?: boolean;
  aceitarDivergenciaCusto?: boolean;
  aceitarAvisos?: boolean;
  itensAtualizados?: Array<{ numItem: number; qtdRecebida: number; qtdVolumes: number; numLoteForn?: string | null; dataValidade?: string | null }>;
}): Promise<ConfirmarConferenciaResponse> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<ConfirmarConferenciaResponse>(
    `${baseUrl}/api/v1/recebimento/conferencia/confirmar`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao confirmar conferência.'));
  return resp.data;
}

export async function liberarDivergenciaCusto(numReceb: number): Promise<{ sucesso: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/conferencia/liberar-divergencia-custo`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, usuario },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao liberar divergência de custo.'));
  return resp.data;
}

const extractBlobError = async (resp: ApiCallResponse<unknown>, fallback: string): Promise<string> => {
  const direct = extractError(resp, '');
  if (direct) return direct;
  if (resp.data instanceof Blob) {
    try {
      const txt = (await resp.data.text()).trim();
      if (txt) {
        try {
          const parsed = JSON.parse(txt);
          const msg = parsed?.mensagem ?? parsed?.Mensagem ?? parsed?.message ?? parsed?.detail;
          if (typeof msg === 'string' && msg.trim()) return msg.trim();
        } catch {
          return txt;
        }
      }
    } catch {
      // ignore blob read error
    }
  }
  return fallback;
};

export async function gerarAutorizacaoRecebimentoPdf(numReceb: number): Promise<Blob> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<Blob>(
    `${baseUrl}/api/v1/recebimento/autorizacao-pdf/${codigoEmpresa}/${numReceb}`,
    ApiCallType.GET,
    headers,
    { usuario },
    undefined,
    { responseType: 'blob', timeoutMs: 45000 },
  );
  if (!resp.succeeded || !(resp.data instanceof Blob) || resp.data.size === 0) {
    throw new Error(await extractBlobError(resp, 'Não foi possível gerar o PDF da autorização.'));
  }
  return resp.data;
}

export async function gerarEtiquetasRecebimentoPdf(
  numReceb: number,
  modeloEtiqueta?: number | null,
  linguagemImpressora?: number | null,
): Promise<Blob> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const q: Record<string, string | number> = {};
  if (modeloEtiqueta) q.modeloEtiqueta = modeloEtiqueta;
  if (linguagemImpressora) q.linguagemImpressora = linguagemImpressora;
  const resp = await apiManager.makeApiCall<Blob>(
    `${baseUrl}/api/v1/recebimento/etiquetas-pdf/${codigoEmpresa}/${numReceb}`,
    ApiCallType.GET,
    headers,
    q,
    undefined,
    { responseType: 'blob', timeoutMs: 45000 },
  );
  if (!resp.succeeded || !(resp.data instanceof Blob) || resp.data.size === 0) {
    throw new Error(await extractBlobError(resp, 'Não foi possível gerar o PDF de etiquetas.'));
  }
  return resp.data;
}

export async function obterInfoRecebimentoEtiquetas(numReceb: number): Promise<RecebimentoEtiquetasInfoDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<RecebimentoEtiquetasInfoDto>(
    `${baseUrl}/api/v1/recebimento/etiquetas/receb-info`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa, numReceb },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Recebimento não encontrado ou ainda não confirmado.'));
  }
  return resp.data;
}

export async function obterInfoLoteEtiqueta(numLote: string): Promise<RecebimentoLoteInfoDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<RecebimentoLoteInfoDto>(
    `${baseUrl}/api/v1/recebimento/etiquetas/lote-info`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa, numLote },
  );
  if (!resp.succeeded || !resp.data) {
    throw new Error(extractError(resp, 'Lote não encontrado ou não confirmado.'));
  }
  return resp.data;
}

export async function gerarEtiquetasLotePdf(payload: {
  numLote: string;
  qtdPorEmbalagem: number;
  qtdEtiquetas: number;
  modeloEtiqueta: number;
  linguagemImpressora?: number | null;
}): Promise<Blob> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<Blob>(
    `${baseUrl}/api/v1/recebimento/etiquetas/imprimir`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa },
    { responseType: 'blob', timeoutMs: 45000 },
  );
  if (!resp.succeeded || !(resp.data instanceof Blob) || resp.data.size === 0) {
    throw new Error(await extractBlobError(resp, 'Não foi possível gerar o PDF de etiquetas.'));
  }
  return resp.data;
}


// Serviços (Tipo S) & Referências (Tipo D)
export async function salvarRecebimentoServico(payload: {
  numReceb: number;
  numItem?: number | null;
  codigoServico: number;
  qtdNotaFiscal: number;
  unidadeMedida: string;
  valorUnitario: number;
  tributacaoPis?: string | null;
  valorBasePis?: number;
  aliquotaPis?: number;
  tributacaoCofins?: string | null;
  valorBaseCofins?: number;
  aliquotaCofins?: number;
  valorBaseInss?: number;
  valorInss?: number;
  aliquotaInss?: number;
  valorInssSub?: number;
  valorInssNaoRetido?: number;
  valorServ15?: number;
  valorServ20?: number;
  valorServ25?: number;
  valorInssAdic?: number;
  valorInssAdicNaoRetido?: number;
  codNbs?: string | null;
  cstIs?: string | null;
  classTribIs?: string | null;
  valorBaseIs?: number;
  aliquotaIs?: number;
  valorIs?: number;
  cstIbsCbs?: string | null;
  classTribIbsCbs?: string | null;
  valorBaseIbsCbs?: number;
  aliquotaIbsUf?: number;
  difUf?: number;
  devTribUf?: number;
  reducaoAliqUf?: number;
  reducaoAliqEfetivaUf?: number;
  valorIbsUf?: number;
  aliquotaIbsMun?: number;
  difMun?: number;
  devTribMun?: number;
  reducaoAliqMun?: number;
  reducaoAliqEfetivaMun?: number;
  valorIbsMun?: number;
  aliquotaCbs?: number;
  difCbs?: number;
  devTribCbs?: number;
  reducaoCbs?: number;
  reducaoCbsEfetiva?: number;
  valorCbs?: number;
  idents?: string[];
}): Promise<{ sucesso: boolean; mensagem: string; numItem: number }> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; numItem: number }>(
    `${baseUrl}/api/v1/recebimento/servicos`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar item de serviço.'));
  return resp.data;
}

export async function excluirRecebimentoServico(numReceb: number, numItem: number): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/servicos/${codigoEmpresa}/${numReceb}/${numItem}`,
    ApiCallType.DELETE,
    headers,
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao excluir item de serviço.'));
}

export async function salvarRecebimentoReferencia(numReceb: number, chaveNFe: string): Promise<{ sucesso: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/referencias`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, chaveNFe },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao adicionar chave referenciada.'));
  return resp.data;
}

export async function excluirRecebimentoReferencia(numReceb: number, chaveNFe: string): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/referencias/${codigoEmpresa}/${numReceb}/${encodeURIComponent(chaveNFe)}`,
    ApiCallType.DELETE,
    headers,
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao remover chave referenciada.'));
}

export async function salvarCteComponente(
  numReceb: number,
  nomeComponente: string,
  valorComponente: number,
): Promise<{ sucesso: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/cte-componentes`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, nomeComponente, valorComponente },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar componente do transporte.'));
  return resp.data;
}

export async function excluirCteComponente(numReceb: number, nomeComponente: string): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/cte-componentes/${codigoEmpresa}/${numReceb}`,
    ApiCallType.DELETE,
    headers,
    { nomeComponente },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao remover componente do transporte.'));
}

export async function salvarCteQuantidade(
  numReceb: number,
  unidadeMedida: string,
  tipoMedida: string,
  qtdCarga: number,
): Promise<{ sucesso: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/cte-quantidades`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, numReceb, unidadeMedida, tipoMedida, qtdCarga },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao salvar quantidade da carga.'));
  return resp.data;
}

export async function excluirCteQuantidade(numReceb: number, unidadeMedida: string, tipoMedida: string): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/cte-quantidades/${codigoEmpresa}/${numReceb}`,
    ApiCallType.DELETE,
    headers,
    { unidadeMedida, tipoMedida },
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao remover quantidade da carga.'));
}

// Buscar XML / Fila DF-e / Upload XML
export async function obterXmlConfigRecebimento(): Promise<RecebimentoXmlConfigDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<RecebimentoXmlConfigDto>(
    `${baseUrl}/api/v1/recebimento/xml/config`,
    ApiCallType.GET,
    headers,
    { codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao consultar configuração de XML.'));
  return resp.data;
}

export async function buscarXmlEmailPasta(): Promise<{ sucesso: boolean; mensagem: string }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string }>(
    `${baseUrl}/api/v1/recebimento/xml/buscar-email`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao buscar XMLs do e-mail/pasta.'));
  return resp.data;
}

export async function listarArquivosDFePendentes(params?: {
  tipo?: string;
  numNota?: string;
  cnpj?: string;
}): Promise<{ pendentes: ArquivoDFePendenteDto[]; errosValidacao: ErroValidacaoDFeDto[] }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const q: Record<string, string | number> = { codigoEmpresa };
  if (params?.tipo) q.tipo = params.tipo;
  if (params?.numNota) q.numNota = params.numNota;
  if (params?.cnpj) q.cnpj = params.cnpj;
  const resp = await apiManager.makeApiCall<{ pendentes: ArquivoDFePendenteDto[]; errosValidacao: ErroValidacaoDFeDto[] }>(
    `${baseUrl}/api/v1/recebimento/xml/pendentes`,
    ApiCallType.GET,
    headers,
    q,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao listar XMLs pendentes.'));
  return resp.data;
}

export async function excluirArquivoDFePendente(id: number): Promise<void> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall(
    `${baseUrl}/api/v1/recebimento/xml/pendentes/${codigoEmpresa}/${id}`,
    ApiCallType.DELETE,
    headers,
  );
  if (!resp.succeeded) throw new Error(extractError(resp, 'Erro ao excluir XML pendente.'));
}

export async function previsualizarXmlRecebimento(payload: {
  xmlContent?: string;
  arquivoDFeId?: number;
}): Promise<PrevisualizarXmlResponse> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<PrevisualizarXmlResponse>(
    `${baseUrl}/api/v1/recebimento/xml/previsualizar`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, ...payload },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao pré-visualizar XML.'));
  return resp.data;
}

export async function importarXmlRecebimento(payload: {
  xmlContent: string;
  arquivoDFeId?: number | null;
  tipoEmitente: string;
  codigoEmitente: number;
  materiaisRecebimento?: string[];
}): Promise<{ sucesso: boolean; mensagem: string; numReceb: number; tipoDocumento: string }> {
  const { baseUrl, headers, codigoEmpresa, usuario } = getCtx();
  const resp = await apiManager.makeApiCall<{ sucesso: boolean; mensagem: string; numReceb: number; tipoDocumento: string }>(
    `${baseUrl}/api/v1/recebimento/xml/importar`,
    ApiCallType.POST,
    headers,
    {},
    { ...payload, codigoEmpresa, usuario },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao importar XML.'));
  return resp.data;
}

// Consultar SEFAZ / Documentos Destinados / Manifestação
export async function obterDocumentosDestinados(params?: {
  apenasPendentes?: boolean;
  ocultarEntradas?: boolean;
  numNota?: string;
  cnpj?: string;
  tipoEvento?: string;
}): Promise<DocumentosDestinadosResumoDto> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const q: Record<string, string | number | boolean> = { codigoEmpresa };
  if (params?.apenasPendentes) q.apenasPendentes = true;
  if (params?.ocultarEntradas) q.ocultarEntradas = true;
  if (params?.numNota) q.numNota = params.numNota;
  if (params?.cnpj) q.cnpj = params.cnpj;
  if (params?.tipoEvento) q.tipoEvento = params.tipoEvento;
  const resp = await apiManager.makeApiCall<DocumentosDestinadosResumoDto>(
    `${baseUrl}/api/v1/recebimento/sefaz/destinados`,
    ApiCallType.GET,
    headers,
    q,
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao carregar documentos destinados.'));
  return resp.data;
}

export async function consultarSefazDestinados(): Promise<{
  sucesso: boolean;
  mensagem: string;
  ultimoNsu: string;
  maxNsu: string;
  documentosNovos: number;
}> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{
    sucesso: boolean;
    mensagem: string;
    ultimoNsu: string;
    maxNsu: string;
    documentosNovos: number;
  }>(
    `${baseUrl}/api/v1/recebimento/sefaz/consultar`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao consultar SEFAZ.'));
  return resp.data;
}

export async function manifestarDestinatarioSefaz(payload: {
  chaveNFe: string;
  tpEvento: string;
  justificativa?: string | null;
}): Promise<{ sucesso: boolean; mensagem: string; codigoStatus?: string | null; protocolo?: string | null }> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<{
    sucesso: boolean;
    mensagem: string;
    codigoStatus?: string | null;
    protocolo?: string | null;
  }>(
    `${baseUrl}/api/v1/recebimento/sefaz/manifestar`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, ...payload },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao enviar manifestação do destinatário.'));
  return resp.data;
}

export async function prepararImportacaoChaveDestinada(chaveNFe: string): Promise<PrevisualizarXmlResponse> {
  const { baseUrl, headers, codigoEmpresa } = getCtx();
  const resp = await apiManager.makeApiCall<PrevisualizarXmlResponse>(
    `${baseUrl}/api/v1/recebimento/sefaz/preparar-importacao`,
    ApiCallType.POST,
    headers,
    {},
    { codigoEmpresa, chaveNFe },
  );
  if (!resp.succeeded || !resp.data) throw new Error(extractError(resp, 'Erro ao localizar XML da chave destinada.'));
  return resp.data;
}
