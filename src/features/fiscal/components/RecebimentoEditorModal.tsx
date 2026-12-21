import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IoAddOutline,
  IoAttachOutline,
  IoCalculatorOutline,
  IoCartOutline,
  IoCashOutline,
  IoCheckmarkDoneOutline,
  IoCreateOutline,
  IoDocumentTextOutline,
  IoGitBranchOutline,
  IoLayersOutline,
  IoPrintOutline,
  IoRefreshOutline,
  IoSaveOutline,
  IoSearchOutline,
  IoTrashOutline,
  IoWarningOutline,
} from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DataList, DataListItem } from '../../../components/DataList';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { PrintChoiceModal } from '../../../components/PrintChoiceModal';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { imprimirAutorizacaoDireto } from '../../../services/impressorasApi';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  abrirBlobPdf,
  buscarEmitentesRecebimento,
  confirmarRecebimentoFiscal,
  excluirRecebimentoItem,
  excluirRecebimentoReferencia,
  excluirRecebimentoServico,
  excluirVencimento,
  formatCurrencyBr,
  formatDecimal,
  gerarAutorizacaoRecebimentoPdf,
  getNowHm,
  getTodayBr,
  obterRecebimentoDetalhe,
  recalcularTributosTodosItens,
  salvarRecebimentoHeader,
  salvarRecebimentoItem,
  salvarRecebimentoReferencia,
  salvarRecebimentoServico,
  salvarVencimento,
  toBrDateFromIso,
  toIsoDateFromBr,
  validarChaveNfeRecebimento,
  validarCnpjEmitente,
  type EmitenteLookupDto,
  type RecebimentoCombosDto,
  type RecebimentoDetalheDto,
  type RecebimentoItemDto,
  type RecebimentoServicoDto,
  type TipoRecebimentoCode,
} from '../../../services/recebimentoApi';
import {
  RecebimentoCertificadosModal,
  RecebimentoCnpjModal,
  RecebimentoCteTranspModal,
  RecebimentoDrModal,
  RecebimentoObsModal,
  RecebimentoRetencoesModal,
  RecebimentoServicoTribModal,
} from './RecebimentoAuxModais';
import {
  montarOpcoesCfopItem,
  RecebimentoItemModal,
  RecebimentoTributosModal,
} from './RecebimentoItemModais';
import {
  RecebimentoItemPedidosModal,
  RecebimentoOrigemModal,
  RecebimentoPedidosPendentesModal,
} from './RecebimentoOrigemModais';

type AbaEditor = 'dados' | 'itens' | 'servicos' | 'referencias' | 'vencimentos' | 'erros';

const TIPO_REC_LABELS: Record<TipoRecebimentoCode, string> = {
  M: 'Material',
  S: 'Serviço',
  C: 'NF Complementar',
  D: 'Outros Documentos / CT-e',
};

export function RecebimentoEditorModal({
  open,
  numRecebInicial,
  tipoRecebimentoInicial = 'M',
  combos,
  onSaved,
  onConfirmedFiscal,
  onClose,
}: {
  open: boolean;
  numRecebInicial?: number | null;
  tipoRecebimentoInicial?: TipoRecebimentoCode;
  combos: RecebimentoCombosDto;
  onSaved: () => void;
  onConfirmedFiscal: (numReceb: number, sugereImprimir?: boolean) => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const obrig = useRequiredFields();

  const [aba, setAba] = useState<AbaEditor>('dados');
  const [tipoRec, setTipoRec] = useState<TipoRecebimentoCode>(tipoRecebimentoInicial);
  const [numReceb, setNumReceb] = useState<number | null>(null);
  const [detalhe, setDetalhe] = useState<RecebimentoDetalheDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printChoiceOpen, setPrintChoiceOpen] = useState(false);

  // Busca de Emitentes & CNPJ
  const [emitentesLista, setEmitentesLista] = useState<EmitenteLookupDto[]>([]);
  const [cnpjBusca, setCnpjBusca] = useState('');
  const [cnpjCandidatos, setCnpjCandidatos] = useState<EmitenteLookupDto[]>([]);
  const [cnpjModalOpen, setCnpjModalOpen] = useState(false);
  const [confirmDupNf, setConfirmDupNf] = useState<string | null>(null);

  // Form do cabeçalho
  const [hdr, setHdr] = useState({
    numNotaFiscal: '',
    serNotaFiscal: '1',
    tipoEmitente: 'F',
    codigoEmitente: 0,
    emitenteNome: '',
    tipoDestinatario: 'C',
    codigoDestinatario: 0,
    dataNotaFiscalBr: getTodayBr(),
    dataRecebimentoBr: getTodayBr(),
    horaRecebimento: getNowHm(),
    codigoCfo: '',
    localReceb: '',
    tipoTransporte: 'R',
    tipoFrete: 1,
    tipoDocumento: '55',
    chaveAcessoNFe: '',
    chaveAcessoRef: '',
    instrFinanceiro: '',
    baseCalcIcms: 0,
    aliquotaIcms: 0,
    valorIcms: 0,
    baseCalcIcmsSubst: 0,
    valorIcmsSubst: 0,
    baseCalcIpi: 0,
    valorIpi: 0,
    valorFrete: 0,
    valorSeguro: 0,
    valorDesconto: 0,
    valorDescontoFatur: 0,
    valorOutrasDesp: 0,
    valorNota: 0,
    valorBaseIs: 0,
    valorIs: 0,
    valorBaseIbsCbs: 0,
    valorTotalIbs: 0,
    valorTotalCbs: 0,
    baseCalcIrrf: 0,
    aliquotaIr: 0,
    valorIrrf: 0,
    baseCalcIss: 0,
    aliquotaIss: 0,
    valorIss: 0,
    baseCalcCsll: 0,
    aliquotaCsll: 0,
    valorCsll: 0,
    valorInss: 0,
    baseCalcPisRetido: 0,
    aliquotaPisRetido: 0,
    valorPisRetido: 0,
    baseCalcCofinsRetido: 0,
    aliquotaCofinsRetido: 0,
    valorCofinsRetido: 0,
    numNFSe: '',
    chaveAcessoNFSe: '',
    codigoTribNac: '',
    tipoCte: 0,
    produtoPredominanteCarga: '',
    valorCarga: 0,
    valorCargaAverbado: 0,
  });

  // Lançamento inline de Serviço (S) e NF Referenciada (D)
  const [novoServCod, setNovoServCod] = useState<number>(0);
  const [novoServQtd, setNovoServQtd] = useState<number>(1);
  const [novoServVal, setNovoServVal] = useState<number>(0);
  const [novoServInss, setNovoServInss] = useState<number>(0);
  const [novoServIdents, setNovoServIdents] = useState<string>('');
  const [novaChaveRef, setNovaChaveRef] = useState<string>('');

  // Popups internos
  const [itemEditModal, setItemEditModal] = useState<{ open: boolean; item: RecebimentoItemDto | null }>({ open: false, item: null });
  const [tributosItem, setTributosItem] = useState<RecebimentoItemDto | null>(null);
  const [servicoTribTarget, setServicoTribTarget] = useState<RecebimentoServicoDto | null>(null);
  const [cteTranspModal, setCteTranspModal] = useState<{ open: boolean; tab: 'componentes' | 'quantidades' }>({
    open: false,
    tab: 'componentes',
  });
  const [pedidosPendOpen, setPedidosPendOpen] = useState(false);
  const [itemPedidosTarget, setItemPedidosTarget] = useState<RecebimentoItemDto | null>(null);
  const [origemTarget, setOrigemTarget] = useState<RecebimentoItemDto | null>(null);
  const [certTarget, setCertTarget] = useState<RecebimentoItemDto | null>(null);
  const [retencoesOpen, setRetencoesOpen] = useState(false);
  const [drOpen, setDrOpen] = useState(false);
  const [obsTarget, setObsTarget] = useState<{ open: boolean; numItem: number | null; obs: string; obsFin: string }>({
    open: false,
    numItem: null,
    obs: '',
    obsFin: '',
  });

  // Vencimentos inline add
  const [novoVencDataBr, setNovoVencDataBr] = useState(getTodayBr());
  const [novoVencValor, setNovoVencValor] = useState<number>(0);
  const [confirmDataVencDup, setConfirmDataVencDup] = useState<string | null>(null);
  const emitenteSearchTimerRef = useRef<number | null>(null);

  const mergeEmitentes = (atuais: EmitenteLookupDto[], extras: EmitenteLookupDto[]) => {
    const map = new Map<string, EmitenteLookupDto>();
    for (const item of atuais) map.set(`${item.tipoEmitente}:${item.codigoEmitente}`, item);
    for (const item of extras) {
      if (item.codigoEmitente > 0) {
        map.set(`${item.tipoEmitente}:${item.codigoEmitente}`, item);
      }
    }
    return Array.from(map.values());
  };

  const handleSearchEmitente = (query: string) => {
    if (emitenteSearchTimerRef.current) {
      window.clearTimeout(emitenteSearchTimerRef.current);
    }
    emitenteSearchTimerRef.current = window.setTimeout(() => {
      void buscarEmitentesRecebimento(undefined, query.trim() || undefined)
        .then((res) => {
          setEmitentesLista((prev) => mergeEmitentes(res, prev.filter((p) =>
            p.codigoEmitente === hdr.codigoEmitente || p.codigoEmitente === hdr.codigoDestinatario,
          )));
        })
        .catch(() => {});
    }, 250);
  };

  // Confirmação fiscal em 2 passos
  const [confirmFiscalDlg, setConfirmFiscalDlg] = useState<{
    mensagem: string;
    avisos: string[];
    erros: string[];
    gravarErros: boolean;
    atualizarPisCofins: boolean;
  } | null>(null);
  const [confirmCfoRecalcDlg, setConfirmCfoRecalcDlg] = useState<{
    codigoCfo: string;
    codigoFiscal: string;
  } | null>(null);

  const carregarDetalhe = async (nr: number) => {
    setLoading(true);
    try {
      const det = await obterRecebimentoDetalhe(nr);
      setDetalhe(det);
      setNumReceb(det.numReceb);
      if (det.codigoEmitente > 0) {
        setEmitentesLista((prev) =>
          mergeEmitentes(prev, [
            {
              tipoEmitente: det.tipoEmitente || 'F',
              codigoEmitente: det.codigoEmitente,
              nomeFantasia: det.emitenteNome || `#${det.codigoEmitente}`,
              razaoSocial: det.emitenteNome || `#${det.codigoEmitente}`,
              cnpjCpf: det.emitenteCnpj || null,
              superSimples: false,
              ativo: true,
            },
          ]),
        );
      }
      const t = (det.tipoRecebimento || 'M').toUpperCase();
      setTipoRec((t === 'S' || t === 'C' || t === 'D' ? t : 'M') as TipoRecebimentoCode);
      setCnpjBusca(det.emitenteCnpj || '');
      setHdr({
        numNotaFiscal: formatNumNf9(det.numNotaFiscal || ''),
        serNotaFiscal: det.serNotaFiscal || '1',
        tipoEmitente: det.tipoEmitente || 'F',
        codigoEmitente: det.codigoEmitente,
        emitenteNome: det.emitenteNome,
        tipoDestinatario: det.tipoDestinatario || 'C',
        codigoDestinatario: det.codigoDestinatario || 0,
        dataNotaFiscalBr: toBrDateFromIso(det.dataNotaFiscal) || getTodayBr(),
        dataRecebimentoBr: toBrDateFromIso(det.dataRecebimento) || getTodayBr(),
        horaRecebimento: det.horaRecebimento || getNowHm(),
        codigoCfo: det.codigoCfo || '',
        localReceb: det.localReceb || combos.locaisRecebimento[0]?.codigoLocal || '',
        tipoTransporte: det.tipoTransporte || 'R',
        tipoFrete: det.tipoFrete ?? 1,
        tipoDocumento: det.tipoDocumento || '55',
        chaveAcessoNFe: det.chaveAcessoNFe || '',
        chaveAcessoRef: det.chaveAcessoRef || '',
        instrFinanceiro: det.instrFinanceiro || '',
        baseCalcIcms: det.baseCalcIcms,
        aliquotaIcms: det.aliquotaIcms ?? 0,
        valorIcms: det.valorIcms,
        baseCalcIcmsSubst: det.baseCalcIcmsSubst,
        valorIcmsSubst: det.valorIcmsSubst,
        baseCalcIpi: det.baseCalcIpi,
        valorIpi: det.valorIpi,
        valorFrete: det.valorFrete,
        valorSeguro: det.valorSeguro,
        valorDesconto: det.valorDesconto,
        valorDescontoFatur: det.valorDescontoFatur,
        valorOutrasDesp: det.valorOutrasDesp,
        valorNota: det.valorNota,
        valorBaseIs: det.valorBaseIs ?? 0,
        valorIs: det.valorIs ?? 0,
        valorBaseIbsCbs: det.valorBaseIbsCbs ?? 0,
        valorTotalIbs: det.valorTotalIbs ?? 0,
        valorTotalCbs: det.valorTotalCbs ?? 0,
        baseCalcIrrf: det.baseCalcIrrf ?? 0,
        aliquotaIr: det.aliquotaIr ?? 0,
        valorIrrf: det.valorIrrf ?? 0,
        baseCalcIss: det.baseCalcIss ?? 0,
        aliquotaIss: det.aliquotaIss ?? 0,
        valorIss: det.valorIss ?? 0,
        baseCalcCsll: det.baseCalcCsll ?? 0,
        aliquotaCsll: det.aliquotaCsll ?? 0,
        valorCsll: det.valorCsll ?? 0,
        valorInss: det.valorInss ?? 0,
        baseCalcPisRetido: det.baseCalcPisRetido ?? 0,
        aliquotaPisRetido: det.aliquotaPisRetido ?? 0,
        valorPisRetido: det.valorPisRetido ?? 0,
        baseCalcCofinsRetido: det.baseCalcCofinsRetido ?? 0,
        aliquotaCofinsRetido: det.aliquotaCofinsRetido ?? 0,
        valorCofinsRetido: det.valorCofinsRetido ?? 0,
        numNFSe: det.numNFSe || '',
        chaveAcessoNFSe: det.chaveAcessoNFSe || '',
        codigoTribNac: det.codigoTribNac || '',
        tipoCte: det.tipoCte ?? 0,
        produtoPredominanteCarga: det.produtoPredominanteCarga || '',
        valorCarga: det.valorCarga ?? 0,
        valorCargaAverbado: det.valorCargaAverbado ?? 0,
      });
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar recebimento.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    obrig.reset();
    setAba('dados');
    setConfirmDupNf(null);
    setConfirmFiscalDlg(null);
    setConfirmCfoRecalcDlg(null);
    setConfirmDataVencDup(null);

    void buscarEmitentesRecebimento().then(setEmitentesLista).catch(() => {});

    if (numRecebInicial && numRecebInicial > 0) {
      void carregarDetalhe(numRecebInicial);
    } else {
      setTipoRec(tipoRecebimentoInicial);
      setNumReceb(null);
      setDetalhe(null);
      setCnpjBusca('');
      setHdr({
        numNotaFiscal: '',
        serNotaFiscal: '1',
        tipoEmitente: 'F',
        codigoEmitente: 0,
        emitenteNome: '',
        tipoDestinatario: 'C',
        codigoDestinatario: 0,
        dataNotaFiscalBr: getTodayBr(),
        dataRecebimentoBr: getTodayBr(),
        horaRecebimento: getNowHm(),
        codigoCfo: tipoRecebimentoInicial === 'S' ? '' : (combos.naturezasEntrada[0]?.codigoCfo || ''),
        localReceb: combos.locaisRecebimento[0]?.codigoLocal || '',
        tipoTransporte: 'R',
        tipoFrete: tipoRecebimentoInicial === 'D' ? 3 : 1,
        tipoDocumento: tipoRecebimentoInicial === 'S' ? '01' : tipoRecebimentoInicial === 'D' ? '57' : '55',
        chaveAcessoNFe: '',
        chaveAcessoRef: '',
        instrFinanceiro: '',
        baseCalcIcms: 0,
        aliquotaIcms: 0,
        valorIcms: 0,
        baseCalcIcmsSubst: 0,
        valorIcmsSubst: 0,
        baseCalcIpi: 0,
        valorIpi: 0,
        valorFrete: 0,
        valorSeguro: 0,
        valorDesconto: 0,
        valorDescontoFatur: 0,
        valorOutrasDesp: 0,
        valorNota: 0,
        valorBaseIs: 0,
        valorIs: 0,
        valorBaseIbsCbs: 0,
        valorTotalIbs: 0,
        valorTotalCbs: 0,
        baseCalcIrrf: 0,
        aliquotaIr: 0,
        valorIrrf: 0,
        baseCalcIss: 0,
        aliquotaIss: 0,
        valorIss: 0,
        baseCalcCsll: 0,
        aliquotaCsll: 0,
        valorCsll: 0,
        valorInss: 0,
        baseCalcPisRetido: 0,
        aliquotaPisRetido: 0,
        valorPisRetido: 0,
        baseCalcCofinsRetido: 0,
        aliquotaCofinsRetido: 0,
        valorCofinsRetido: 0,
        numNFSe: '',
        chaveAcessoNFSe: '',
        codigoTribNac: '',
        tipoCte: 0,
        produtoPredominanteCarga: '',
        valorCarga: 0,
        valorCargaAverbado: 0,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, numRecebInicial, tipoRecebimentoInicial]);

  useEffect(() => {
    return () => {
      if (emitenteSearchTimerRef.current) {
        window.clearTimeout(emitenteSearchTimerRef.current);
      }
    };
  }, []);

  const readOnly = Boolean(detalhe && detalhe.situacaoReceb !== 0);

  const naturezaAtual = useMemo(
    () => combos.naturezasEntrada.find((n) => n.codigoCfo.trim() === hdr.codigoCfo.trim()),
    [combos.naturezasEntrada, hdr.codigoCfo],
  );

  const naturezasOpcoes = useMemo(() => {
    const base = combos.naturezasEntrada.map((n) => ({
      value: n.codigoCfo,
      label: `${n.codigoCfo} - ${n.descricaoCfo}`,
    }));
    const cfoTrim = hdr.codigoCfo.trim();
    if (cfoTrim && !base.some((o) => o.value === cfoTrim)) {
      base.unshift({
        value: cfoTrim,
        label: `${cfoTrim}${detalhe?.naturezaDescricao ? ` - ${detalhe.naturezaDescricao}` : ''}`,
      });
    }
    return base;
  }, [combos.naturezasEntrada, hdr.codigoCfo, detalhe?.naturezaDescricao]);

  if (!open) return null;

  const aplicarEmitente = (em: EmitenteLookupDto) => {
    setEmitentesLista((prev) => mergeEmitentes(prev, [em]));
    setHdr((prev) => ({
      ...prev,
      tipoEmitente: em.tipoEmitente,
      codigoEmitente: em.codigoEmitente,
      emitenteNome: em.nomeFantasia,
      tipoFrete: em.tipoFrete ?? prev.tipoFrete,
    }));
    setCnpjBusca(em.cnpjCpf || '');
  };

  const handleValidarCnpj = async () => {
    if (!cnpjBusca.trim()) return;
    try {
      const res = await validarCnpjEmitente(cnpjBusca);
      if (!res.encontrou) {
        showAlert(res.mensagem, { variant: 'warning' });
        return;
      }
      if (res.multiplos) {
        setCnpjCandidatos(res.candidatos);
        setCnpjModalOpen(true);
      } else if (res.candidatos[0]) {
        aplicarEmitente(res.candidatos[0]);
        showToast(res.mensagem, 'success');
      }
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao consultar CNPJ.', { variant: 'error' });
    }
  };

  const handleValidarChaveNfe = async () => {
    const clean = hdr.chaveAcessoNFe.replace(/\D+/g, '');
    if (!clean) return;
    try {
      const res = await validarChaveNfeRecebimento(clean, numReceb);
      if (!res.valida) {
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }
      setHdr((prev) => ({
        ...prev,
        chaveAcessoNFe: clean,
        numNotaFiscal: prev.numNotaFiscal ? formatNumNf9(prev.numNotaFiscal) : formatNumNf9(res.numeroNfExtraido || ''),
        serNotaFiscal: prev.serNotaFiscal === '1' && res.serieNfExtraida ? res.serieNfExtraida : prev.serNotaFiscal,
      }));
      if (res.cnpjEmitenteExtraido && !hdr.codigoEmitente) {
        setCnpjBusca(res.cnpjEmitenteExtraido);
        const cnpjRes = await validarCnpjEmitente(res.cnpjEmitenteExtraido);
        if (cnpjRes.encontrou && !cnpjRes.multiplos && cnpjRes.candidatos[0]) {
          aplicarEmitente(cnpjRes.candidatos[0]);
        }
      }
      showToast('Chave NF-e validada e dados extraídos.', 'success');
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao validar chave NF-e.', { variant: 'error' });
    }
  };

  const formatNumNf9 = (val: string) => {
    const clean = val.trim();
    if (!clean) return '';
    return /^\d+$/.test(clean) ? clean.slice(-9).padStart(9, '0') : clean.slice(0, 9);
  };

  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

  const handleAtualizarBaseRetencoes = () => {
    const somaServicos = (detalhe?.servicos || []).reduce((acc, s) => acc + (s.valorTotal || 0), 0);
    const base = round2(somaServicos > 0 ? somaServicos : hdr.valorNota);
    setHdr((p) => ({
      ...p,
      baseCalcIrrf: base,
      baseCalcIss: base,
      baseCalcCsll: base,
      baseCalcPisRetido: base,
      baseCalcCofinsRetido: base,
    }));
    showToast('Bases dos impostos atualizadas.', 'success');
  };

  const handleAtualizarValoresRetencoes = () => {
    setHdr((p) => ({
      ...p,
      valorIrrf: round2((p.baseCalcIrrf * p.aliquotaIr) / 100),
      valorIss: round2((p.baseCalcIss * p.aliquotaIss) / 100),
      valorCsll: round2((p.baseCalcCsll * p.aliquotaCsll) / 100),
      valorPisRetido: round2((p.baseCalcPisRetido * p.aliquotaPisRetido) / 100),
      valorCofinsRetido: round2((p.baseCalcCofinsRetido * p.aliquotaCofinsRetido) / 100),
    }));
    showToast('Valores das retenções recalculados.', 'success');
  };

  const handleSalvarHeader = async (confirmarDuplicidadeNf = false): Promise<number | null> => {
    const dataNfIso = toIsoDateFromBr(hdr.dataNotaFiscalBr);
    const dataRecIso = toIsoDateFromBr(hdr.dataRecebimentoBr);
    const nfFormatada = formatNumNf9(hdr.numNotaFiscal);

    if (nfFormatada !== hdr.numNotaFiscal) {
      setHdr((p) => ({ ...p, numNotaFiscal: nfFormatada }));
    }

    const camposObrigatorios: Array<string | number> = [
      hdr.codigoEmitente > 0 ? hdr.codigoEmitente : '',
      nfFormatada,
      dataNfIso || '',
      dataRecIso || '',
    ];
    if (tipoRec !== 'S') {
      camposObrigatorios.push(hdr.codigoCfo);
    }

    if (!obrig.validate(camposObrigatorios)) {
      showAlert(REQUIRED_FIELDS_MESSAGE, { variant: 'warning' });
      return null;
    }

    setSaving(true);
    try {
      const res = await salvarRecebimentoHeader({
        numReceb,
        tipoRecebimento: tipoRec,
        numNotaFiscal: nfFormatada,
        serNotaFiscal: hdr.serNotaFiscal || '1',
        tipoEmitente: hdr.tipoEmitente,
        codigoEmitente: hdr.codigoEmitente,
        tipoDestinatario: hdr.codigoDestinatario > 0 ? hdr.tipoDestinatario : null,
        codigoDestinatario: hdr.codigoDestinatario > 0 ? hdr.codigoDestinatario : null,
        dataNotaFiscal: dataNfIso!,
        dataRecebimento: dataRecIso!,
        horaRecebimento: hdr.horaRecebimento || null,
        codigoCfo: tipoRec === 'S' ? null : (hdr.codigoCfo || null),
        localReceb: hdr.localReceb || null,
        tipoTransporte: hdr.tipoTransporte || null,
        tipoFrete: hdr.tipoFrete,
        tipoDocumento: hdr.tipoDocumento || '55',
        chaveAcessoNFe: hdr.chaveAcessoNFe || null,
        chaveAcessoRef: hdr.chaveAcessoRef || null,
        instrFinanceiro: hdr.instrFinanceiro || null,
        baseCalcIcms: hdr.baseCalcIcms,
        aliquotaIcms: hdr.aliquotaIcms,
        valorIcms: hdr.valorIcms,
        baseCalcIcmsSubst: hdr.baseCalcIcmsSubst,
        valorIcmsSubst: hdr.valorIcmsSubst,
        baseCalcIpi: hdr.baseCalcIpi,
        valorIpi: hdr.valorIpi,
        valorFrete: hdr.valorFrete,
        valorSeguro: hdr.valorSeguro,
        valorDesconto: hdr.valorDesconto,
        valorDescontoFatur: hdr.valorDescontoFatur,
        valorOutrasDesp: hdr.valorOutrasDesp,
        valorNota: hdr.valorNota,
        valorBaseIs: hdr.valorBaseIs,
        valorIs: hdr.valorIs,
        valorBaseIbsCbs: hdr.valorBaseIbsCbs,
        valorTotalIbs: hdr.valorTotalIbs,
        valorTotalCbs: hdr.valorTotalCbs,
        baseCalcIrrf: hdr.baseCalcIrrf,
        aliquotaIr: hdr.aliquotaIr,
        valorIrrf: hdr.valorIrrf,
        baseCalcIss: hdr.baseCalcIss,
        aliquotaIss: hdr.aliquotaIss,
        valorIss: hdr.valorIss,
        baseCalcCsll: hdr.baseCalcCsll,
        aliquotaCsll: hdr.aliquotaCsll,
        valorCsll: hdr.valorCsll,
        valorInss: hdr.valorInss,
        baseCalcPisRetido: hdr.baseCalcPisRetido,
        aliquotaPisRetido: hdr.aliquotaPisRetido,
        valorPisRetido: hdr.valorPisRetido,
        baseCalcCofinsRetido: hdr.baseCalcCofinsRetido,
        aliquotaCofinsRetido: hdr.aliquotaCofinsRetido,
        valorCofinsRetido: hdr.valorCofinsRetido,
        numNFSe: hdr.numNFSe || null,
        chaveAcessoNFSe: hdr.chaveAcessoNFSe || null,
        codigoTribNac: hdr.codigoTribNac || null,
        tipoCte: tipoRec === 'D' ? hdr.tipoCte : null,
        produtoPredominanteCarga: hdr.produtoPredominanteCarga || null,
        valorCarga: hdr.valorCarga,
        valorCargaAverbado: hdr.valorCargaAverbado,
        confirmarDuplicidadeNf,
      });

      if (res.requerConfirmacao) {
        setConfirmDupNf(res.mensagem);
        return null;
      }

      setConfirmDupNf(null);
      showToast(res.mensagem, 'success');
      await carregarDetalhe(res.numReceb);
      onSaved();
      return res.numReceb;
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar recebimento.', { variant: 'error' });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmarFiscal = async (aceitarAvisos = false) => {
    const nrSalvo = await handleSalvarHeader(true);
    if (!nrSalvo) return;

    setSaving(true);
    try {
      const res = await confirmarRecebimentoFiscal({
        numReceb: nrSalvo,
        aceitarAvisos,
        gravarErrosParaAcerto: confirmFiscalDlg?.gravarErros ?? false,
        atualizarPisCofinsPorNatureza: confirmFiscalDlg?.atualizarPisCofins ?? false,
      });

      if (res.requerConfirmacao) {
        setConfirmFiscalDlg({
          mensagem: res.mensagem,
          avisos: res.avisosConfirmacao || [],
          erros: res.errosDetectados || [],
          gravarErros: true,
          atualizarPisCofins: false,
        });
        return;
      }

      if (!res.sucesso) {
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }

      showToast(res.mensagem, 'success');
      onConfirmedFiscal(nrSalvo, res.sugereImprimirAutorizacao);
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao confirmar recebimento fiscal.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const executarRecalculoPorCfo = async (codigoCfo: string, codigoFiscal?: string) => {
    if (!numReceb) return;
    setSaving(true);
    try {
      const msg = await recalcularTributosTodosItens(numReceb, { codigoCfo, codigoFiscal });
      const det = await obterRecebimentoDetalhe(numReceb);
      setDetalhe(det);
      showToast(msg, 'success');
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao recalcular tributação pela natureza.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAlterarCfo = async (val: string) => {
    const natNova = combos.naturezasEntrada.find((n) => n.codigoCfo.trim() === val.trim());
    setHdr((p) => ({
      ...p,
      codigoCfo: val,
      ...(natNova && natNova.tipoOperacao !== 9 ? { codigoDestinatario: 0 } : {}),
    }));
    setConfirmCfoRecalcDlg(null);
    if (readOnly || !numReceb || !val.trim() || (detalhe?.itens.length ?? 0) === 0) return;

    const cfsNaoRetorno = (natNova?.codigosFiscais || []).filter((c) => (c.cfopRetorno ?? 0) === 0);
    if (cfsNaoRetorno.length === 1 && cfsNaoRetorno[0].codigoFiscal) {
      setConfirmCfoRecalcDlg({
        codigoCfo: val,
        codigoFiscal: cfsNaoRetorno[0].codigoFiscal,
      });
      return;
    }

    await executarRecalculoPorCfo(val);
  };

  const handleRecalcularTributos = async () => {
    if (!numReceb) return;
    setSaving(true);
    try {
      const msg = await recalcularTributosTodosItens(numReceb, {
        codigoCfo: hdr.codigoCfo.trim() || undefined,
      });
      showToast(msg, 'success');
      await carregarDetalhe(numReceb);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao recalcular tributação.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleExcluirItem = async (numItem: number) => {
    if (!numReceb) return;
    try {
      await excluirRecebimentoItem(numReceb, numItem);
      showToast('Item removido.', 'success');
      await carregarDetalhe(numReceb);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao excluir item.', { variant: 'error' });
    }
  };

  const handleAlterarCfopItemInline = async (it: RecebimentoItemDto, novoCfop: string) => {
    if (!numReceb || !novoCfop || novoCfop === it.codigoFiscal) return;
    setSaving(true);
    try {
      const res = await salvarRecebimentoItem({
        numReceb,
        numItem: it.numItem,
        codigoMaterial: it.codigoMaterial,
        descricaoComplem: it.descricaoComplem || null,
        unidadeMedida: it.unidadeMedida || 'UN',
        qtdNotaFiscal: it.qtdNotaFiscal,
        qtdRecebida: it.qtdRecebida > 0 ? it.qtdRecebida : it.qtdNotaFiscal,
        qtdVolumes: it.qtdVolumes > 0 ? it.qtdVolumes : 1,
        valorUnitario: it.valorUnitario,
        codigoFiscal: novoCfop,
        classificacaoFiscal: it.classificacaoFiscal || null,
        aliquotaIcms: it.aliquotaIcms,
        aliquotaIpi: it.aliquotaIpi,
        valorIpi: it.valorIpi,
        valorFrete: it.valorFrete,
        valorSeguro: it.valorSeguro,
        valorOutrasDesp: it.valorOutrasDesp,
        valorDesconto: it.valorDesconto,
        numLoteForn: it.numLoteForn || null,
        dataValidade: it.dataValidade || null,
        recalcularTributacao: false,
      });
      showToast(res.mensagem || `CFOP do item ${String(it.numItem).padStart(2, '0')} alterada para ${novoCfop}.`, 'success');
      await carregarDetalhe(numReceb);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao alterar CFOP do item.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAdicionarVencimento = async (confirmarDataDuplicada = false) => {
    if (!numReceb) return;
    const dataIso = toIsoDateFromBr(novoVencDataBr);
    if (!dataIso) {
      showAlert('Informe uma data de vencimento válida.', { variant: 'warning' });
      return;
    }
    try {
      const res = await salvarVencimento({
        numReceb,
        dataVencimento: dataIso,
        valorParcela: novoVencValor,
        confirmarDataDuplicada,
      });
      if (res.requerConfirmacao) {
        setConfirmDataVencDup(res.mensagem);
        return;
      }
      setConfirmDataVencDup(null);
      showToast(res.mensagem, 'success');
      await carregarDetalhe(numReceb);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao incluir vencimento.', { variant: 'error' });
    }
  };

  const handleAdicionarServico = async () => {
    if (!numReceb || novoServCod <= 0 || novoServQtd <= 0) {
      showAlert('Selecione o serviço e informe a quantidade.', { variant: 'warning' });
      return;
    }
    try {
      const servMeta = combos.servicos?.find((s) => s.codigoServico === novoServCod);
      const idents = novoServIdents
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const res = await salvarRecebimentoServico({
        numReceb,
        codigoServico: novoServCod,
        qtdNotaFiscal: novoServQtd,
        unidadeMedida: 'UN',
        valorUnitario: novoServVal,
        tributacaoPis: servMeta?.tributacaoPis || null,
        tributacaoCofins: servMeta?.tributacaoCofins || null,
        valorBaseInss: novoServInss > 0 ? novoServQtd * novoServVal : 0,
        valorInss: novoServInss,
        idents,
      });
      if (!res.sucesso) {
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }
      showToast(res.mensagem, 'success');
      setNovoServCod(0);
      setNovoServQtd(1);
      setNovoServVal(0);
      setNovoServInss(0);
      setNovoServIdents('');
      await carregarDetalhe(numReceb);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao adicionar serviço.', { variant: 'error' });
    }
  };

  const handleAdicionarReferencia = async () => {
    if (!numReceb) return;
    try {
      const res = await salvarRecebimentoReferencia(numReceb, novaChaveRef);
      if (!res.sucesso) {
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }
      showToast(res.mensagem, 'success');
      setNovaChaveRef('');
      await carregarDetalhe(numReceb);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao vincular chave referenciada.', { variant: 'error' });
    }
  };

  const somaParcelas = (detalhe?.vencimentos || []).reduce((acc, v) => acc + v.valorParcela, 0);
  const tipoOper = naturezaAtual?.tipoOperacao ?? detalhe?.tipoOperacao ?? 1;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Editor de recebimento">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>
              {numReceb
                ? `Recebimento (${TIPO_REC_LABELS[tipoRec]}) NR ${String(numReceb).padStart(6, '0')}`
                : `Novo recebimento (${TIPO_REC_LABELS[tipoRec]})`}
            </h2>
            <p className="fat-hint-text">
              {detalhe ? (
                <>
                  NF {detalhe.numNotaFiscal}/{detalhe.serNotaFiscal} • <StatusBadge label={detalhe.situacaoDescricao} />
                </>
              ) : (
                'Preencha os dados fiscais e salve para habilitar itens, vencimentos e popups.'
              )}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving}>
            {numReceb ? (
              <button
                type="button"
                className="icon-button modal-card__header-button"
                title="Imprimir autorização de recebimento"
                aria-label="Imprimir autorização de recebimento"
                onClick={() => setPrintChoiceOpen(true)}
              >
                <IoPrintOutline size={17} />
              </button>
            ) : null}
          </ModalHeaderActions>
        </header>

        <div className="contas-receber-tabs fat-modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'dados'}
            className={`contas-receber-tab${aba === 'dados' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setAba('dados')}
          >
            Dados da Nota & Totais
          </button>
          {tipoRec === 'M' ? (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'itens'}
              className={`contas-receber-tab${aba === 'itens' ? ' contas-receber-tab--active' : ''}`}
              disabled={!numReceb}
              onClick={() => setAba('itens')}
            >
              {`Itens (${detalhe?.itens.length ?? 0})`}
            </button>
          ) : null}
          {tipoRec === 'S' || tipoRec === 'D' ? (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'servicos'}
              className={`contas-receber-tab${aba === 'servicos' ? ' contas-receber-tab--active' : ''}`}
              disabled={!numReceb}
              onClick={() => setAba('servicos')}
            >
              {`Serviços (${detalhe?.servicos?.length ?? 0})`}
            </button>
          ) : null}
          {tipoRec === 'D' ? (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'referencias'}
              className={`contas-receber-tab${aba === 'referencias' ? ' contas-receber-tab--active' : ''}`}
              disabled={!numReceb}
              onClick={() => setAba('referencias')}
            >
              {`NF Referenciadas (${detalhe?.referencias?.length ?? 0})`}
            </button>
          ) : null}
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'vencimentos'}
            className={`contas-receber-tab${aba === 'vencimentos' ? ' contas-receber-tab--active' : ''}`}
            disabled={!numReceb}
            onClick={() => setAba('vencimentos')}
          >
            Vencimentos, Retenções & DR
          </button>
          {(detalhe?.erros.length ?? 0) > 0 ? (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'erros'}
              className={`contas-receber-tab${aba === 'erros' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('erros')}
            >
              Divergências ({detalhe?.erros.length})
            </button>
          ) : null}
        </div>

        <div className="fat-modal-body module-form">
          {loading ? (
            <p className="module-empty">Carregando dados do recebimento...</p>
          ) : (
            <>
              {confirmDupNf ? (
                <div className="module-alert module-alert--warning">
                  <p>{confirmDupNf}</p>
                  <div className="modal-card__header-actions">
                    <button type="button" className="primary-button" onClick={() => void handleSalvarHeader(true)}>
                      Prosseguir mesmo assim
                    </button>
                    <button type="button" className="secondary-button" onClick={() => setConfirmDupNf(null)}>
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : null}

              {confirmCfoRecalcDlg ? (
                <div className="module-alert module-alert--warning">
                  <p>
                    <IoWarningOutline size={16} />{' '}
                    <strong>
                      Deseja atualizar a CFOP dos itens para {confirmCfoRecalcDlg.codigoFiscal}?
                    </strong>
                  </p>
                  <div className="modal-card__header-actions">
                    <button
                      type="button"
                      className="primary-button"
                      disabled={saving}
                      onClick={() => {
                        const dlg = confirmCfoRecalcDlg;
                        setConfirmCfoRecalcDlg(null);
                        void executarRecalculoPorCfo(dlg.codigoCfo, dlg.codigoFiscal);
                      }}
                    >
                      Sim, atualizar CFOP e tributos
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={saving}
                      onClick={() => {
                        const dlg = confirmCfoRecalcDlg;
                        setConfirmCfoRecalcDlg(null);
                        void executarRecalculoPorCfo(dlg.codigoCfo);
                      }}
                    >
                      Não, manter CFOP dos itens
                    </button>
                  </div>
                </div>
              ) : null}

              {confirmFiscalDlg ? (
                <div className="module-alert module-alert--warning">
                  <p>
                    <IoWarningOutline size={16} /> <strong>{confirmFiscalDlg.mensagem}</strong>
                  </p>
                  {confirmFiscalDlg.avisos.map((a, idx) => (
                    <div key={idx} className="fat-hint-text">
                      • {a}
                    </div>
                  ))}
                  {confirmFiscalDlg.erros.map((e, idx) => (
                    <div key={idx} className="fat-hint-text">
                      ! {e}
                    </div>
                  ))}
                  <div className="form-grid-2">
                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={confirmFiscalDlg.gravarErros}
                        onChange={(e) =>
                          setConfirmFiscalDlg((p) => (p ? { ...p, gravarErros: e.target.checked } : p))
                        }
                      />
                      Gravar divergências para acerto futuro
                    </label>
                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={confirmFiscalDlg.atualizarPisCofins}
                        onChange={(e) =>
                          setConfirmFiscalDlg((p) => (p ? { ...p, atualizarPisCofins: e.target.checked } : p))
                        }
                      />
                      Aplicar CST PIS/COFINS da Natureza nos itens
                    </label>
                  </div>
                  <div className="modal-card__header-actions">
                    <button type="button" className="primary-button" onClick={() => void handleConfirmarFiscal(true)}>
                      Confirmar recebimento fiscal
                    </button>
                    <button type="button" className="secondary-button" onClick={() => setConfirmFiscalDlg(null)}>
                      Revisar nota
                    </button>
                  </div>
                </div>
              ) : null}

              {aba === 'dados' ? (() => {
                const cnpjField = (
                  <div className="fat-field">
                    <span>CNPJ / CPF do Emitente</span>
                    <div className="clientes-cep-input">
                      <input
                        type="text"
                        value={cnpjBusca}
                        disabled={readOnly || saving}
                        placeholder="Digite e pesquise o CNPJ..."
                        onChange={(e) => setCnpjBusca(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleValidarCnpj();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="icon-button clientes-cep-search"
                        aria-label="Validar CNPJ"
                        title="Buscar emitente por CNPJ/CPF"
                        disabled={readOnly || saving}
                        onClick={() => void handleValidarCnpj()}
                      >
                        <IoSearchOutline size={16} />
                      </button>
                    </div>
                  </div>
                );

                const emitenteField = (
                  <label>
                    <span>Emitente ({hdr.tipoEmitente === 'C' ? 'Cliente' : 'Fornecedor'}) *</span>
                    <SearchableSelect
                      className={obrig.wrapperClass(hdr.codigoEmitente > 0 ? hdr.codigoEmitente : '')}
                      options={emitentesLista.map((em) => ({
                        value: `${em.tipoEmitente}:${em.codigoEmitente}`,
                        label: em.nomeFantasia,
                      }))}
                      value={hdr.codigoEmitente > 0 ? `${hdr.tipoEmitente}:${hdr.codigoEmitente}` : ''}
                      disabled={readOnly || saving}
                      searchPlaceholder="Pesquisar por código, nome ou CNPJ..."
                      onSearchInputChange={handleSearchEmitente}
                      onChange={(val) => {
                        const found = emitentesLista.find(
                          (e) => `${e.tipoEmitente}:${e.codigoEmitente}` === val,
                        );
                        if (found) aplicarEmitente(found);
                      }}
                    />
                    {obrig.error(hdr.codigoEmitente > 0 ? hdr.codigoEmitente : '')}
                  </label>
                );

                const cfoField = (
                  <label>
                    <span>Natureza de Operação (CFO) *</span>
                    <SearchableSelect
                      className={obrig.wrapperClass(hdr.codigoCfo)}
                      options={naturezasOpcoes}
                      value={hdr.codigoCfo.trim()}
                      disabled={readOnly || saving}
                      searchPlaceholder="Pesquisar CFOP..."
                      onChange={(val) => void handleAlterarCfo(val)}
                    />
                    {obrig.error(hdr.codigoCfo)}
                  </label>
                );

                const numSerieField = (labelText: string) => (
                  <div className="fat-field">
                    <span>{labelText}</span>
                    <div className="form-grid-2">
                      <input
                        type="text"
                        maxLength={9}
                        value={hdr.numNotaFiscal}
                        disabled={readOnly || saving}
                        className={obrig.inputClass(hdr.numNotaFiscal)}
                        onChange={(e) => setHdr((p) => ({ ...p, numNotaFiscal: e.target.value }))}
                        onBlur={(e) => {
                          const fmt = formatNumNf9(e.target.value);
                          if (fmt !== hdr.numNotaFiscal) {
                            setHdr((p) => ({ ...p, numNotaFiscal: fmt }));
                          }
                        }}
                      />
                      <input
                        type="text"
                        maxLength={5}
                        value={hdr.serNotaFiscal}
                        disabled={readOnly || saving}
                        onChange={(e) => setHdr((p) => ({ ...p, serNotaFiscal: e.target.value }))}
                      />
                    </div>
                    {obrig.error(hdr.numNotaFiscal)}
                  </div>
                );

                const dataEmissaoField = (labelText: string) => (
                  <label>
                    <span>{labelText}</span>
                    <CustomDatePicker
                      className={obrig.wrapperClass(toIsoDateFromBr(hdr.dataNotaFiscalBr) || '')}
                      value={hdr.dataNotaFiscalBr}
                      disabled={readOnly || saving}
                      onChange={(val) => setHdr((p) => ({ ...p, dataNotaFiscalBr: val }))}
                    />
                    {obrig.error(toIsoDateFromBr(hdr.dataNotaFiscalBr) || '')}
                  </label>
                );

                const dataHoraRecField = (
                  <div className="fat-field">
                    <span>Data / Hora Recebimento *</span>
                    <div className="form-grid-2">
                      <CustomDatePicker
                        className={obrig.wrapperClass(toIsoDateFromBr(hdr.dataRecebimentoBr) || '')}
                        value={hdr.dataRecebimentoBr}
                        disabled={readOnly || saving}
                        onChange={(val) => setHdr((p) => ({ ...p, dataRecebimentoBr: val }))}
                      />
                      <CustomTimePicker
                        value={hdr.horaRecebimento}
                        disabled={readOnly || saving}
                        onChange={(val) => setHdr((p) => ({ ...p, horaRecebimento: val }))}
                      />
                    </div>
                  </div>
                );

                const ibsCbsIsSection = (
                  <div className="rec-section-box">
                    <div className="rec-section-box__head">
                      <h4 className="rec-section-box__title">IBS / CBS / IS</h4>
                    </div>
                    <div className="form-grid-5">
                      <label>
                        <span>Base IS</span>
                        <input type="number" step="0.01" value={hdr.valorBaseIs} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorBaseIs: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Valor IS</span>
                        <input type="number" step="0.01" value={hdr.valorIs} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIs: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Base IBS/CBS</span>
                        <input type="number" step="0.01" value={hdr.valorBaseIbsCbs} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorBaseIbsCbs: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Valor IBS</span>
                        <input type="number" step="0.01" value={hdr.valorTotalIbs} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorTotalIbs: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Valor CBS</span>
                        <input type="number" step="0.01" value={hdr.valorTotalCbs} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorTotalCbs: Number(e.target.value) || 0 }))} />
                      </label>
                    </div>
                  </div>
                );

                const totalPagarLive = round2(
                  Math.max(
                    0,
                    hdr.valorNota -
                      hdr.valorDescontoFatur -
                      (tipoRec === 'S' || tipoRec === 'D'
                        ? hdr.valorIrrf +
                          hdr.valorIss +
                          hdr.valorCsll +
                          hdr.valorInss +
                          hdr.valorPisRetido +
                          hdr.valorCofinsRetido
                        : 0),
                  ),
                );

                const retencoesBox = (
                  <div className="rec-section-box">
                    <div className="rec-section-box__head">
                      <h4 className="rec-section-box__title">Retenções na Fonte</h4>
                      {!readOnly && (
                        <div className="rec-actions-row">
                          <button type="button" className="secondary-button" disabled={saving} onClick={handleAtualizarBaseRetencoes}>
                            Atualizar base dos impostos
                          </button>
                          <button type="button" className="secondary-button" disabled={saving} onClick={handleAtualizarValoresRetencoes}>
                            Atualizar valores
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="rec-retencoes-grid">
                      <div className="rec-retencoes-row rec-retencoes-row--head">
                        <span>Imposto</span>
                        <span>Base de Cálculo</span>
                        <span>Alíquota (%)</span>
                        <span>Valor Retido</span>
                      </div>
                      {(
                        [
                          { label: 'IRRF', b: 'baseCalcIrrf', a: 'aliquotaIr', v: 'valorIrrf' },
                          { label: 'ISS', b: 'baseCalcIss', a: 'aliquotaIss', v: 'valorIss' },
                          { label: 'CSLL', b: 'baseCalcCsll', a: 'aliquotaCsll', v: 'valorCsll' },
                          { label: 'PIS', b: 'baseCalcPisRetido', a: 'aliquotaPisRetido', v: 'valorPisRetido' },
                          { label: 'COFINS', b: 'baseCalcCofinsRetido', a: 'aliquotaCofinsRetido', v: 'valorCofinsRetido' },
                        ] as const
                      ).map((r) => (
                        <div key={r.label} className="rec-retencoes-row">
                          <span className="rec-retencoes-label">{r.label}</span>
                          <input
                            type="number"
                            step="0.01"
                            value={hdr[r.b]}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, [r.b]: Number(e.target.value) || 0 }))}
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={hdr[r.a]}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, [r.a]: Number(e.target.value) || 0 }))}
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={hdr[r.v]}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, [r.v]: Number(e.target.value) || 0 }))}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );

                if (tipoRec === 'S') {
                  return (
                    <>
                      <div className="form-grid-3">
                        {cnpjField}
                        {emitenteField}
                        {numSerieField('Num DPS / Série *')}
                        {dataEmissaoField('Emissão *')}
                        {dataHoraRecField}
                        <div className="fat-field">
                          <span>Num NFS-e / Cód. Trib. Nac.</span>
                          <div className="form-grid-2">
                            <input
                              type="text"
                              maxLength={9}
                              placeholder="Nº NFS-e"
                              value={hdr.numNFSe}
                              disabled={readOnly || saving}
                              onChange={(e) => setHdr((p) => ({ ...p, numNFSe: e.target.value }))}
                            />
                            <input
                              type="text"
                              maxLength={6}
                              placeholder="Cód. Trib. Nac."
                              value={hdr.codigoTribNac}
                              disabled={readOnly || saving}
                              onChange={(e) => setHdr((p) => ({ ...p, codigoTribNac: e.target.value }))}
                            />
                          </div>
                        </div>
                        <label>
                          <span>Chave NFSe</span>
                          <input
                            type="text"
                            maxLength={50}
                            value={hdr.chaveAcessoNFSe}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoNFSe: e.target.value }))}
                          />
                        </label>
                        <label>
                          <span>Chave DPS</span>
                          <input
                            type="text"
                            maxLength={50}
                            value={hdr.chaveAcessoNFe}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoNFe: e.target.value }))}
                          />
                        </label>
                        <label>
                          <span>Instrução Financeira</span>
                          <input
                            type="text"
                            maxLength={50}
                            placeholder="Ex: Boleto bancário, pagamento em conta..."
                            value={hdr.instrFinanceiro}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, instrFinanceiro: e.target.value }))}
                          />
                        </label>
                      </div>

                      {retencoesBox}

                      <div className="form-grid-4">
                        <label>
                          <span>INSS Retido</span>
                          <input type="number" step="0.01" value={hdr.valorInss} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorInss: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Desconto</span>
                          <input type="number" step="0.01" value={hdr.valorDesconto} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorDesconto: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Total da Nota *</span>
                          <input type="number" step="0.01" value={hdr.valorNota} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorNota: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Total Líquido a Pagar</span>
                          <input type="text" readOnly value={formatCurrencyBr(totalPagarLive)} />
                        </label>
                      </div>

                      {ibsCbsIsSection}
                    </>
                  );
                }

                if (tipoRec === 'D') {
                  return (
                    <>
                      <div className="form-grid-3">
                        <label>
                          <span>Tipo de Documento *</span>
                          <SearchableSelect
                            options={(combos.tiposDocumento || []).map((t) => ({
                              value: t.codigoDocumento,
                              label: t.descricaoDocumento,
                            }))}
                            value={hdr.tipoDocumento}
                            disabled={readOnly || saving}
                            searchPlaceholder="Pesquisar documento..."
                            onChange={(val) => setHdr((p) => ({ ...p, tipoDocumento: val || '57' }))}
                          />
                        </label>
                        {cfoField}
                        {cnpjField}
                        {emitenteField}
                        {numSerieField('Número / Série *')}
                        {dataEmissaoField('Emissão *')}
                        {dataHoraRecField}
                        <div className="fat-field">
                          <span>Produto Predominante / Valor Carga</span>
                          <div className="form-grid-2">
                            <input
                              type="text"
                              placeholder="Produto predominante"
                              value={hdr.produtoPredominanteCarga}
                              disabled={readOnly || saving}
                              onChange={(e) => setHdr((p) => ({ ...p, produtoPredominanteCarga: e.target.value }))}
                            />
                            <input
                              type="number"
                              step="0.01"
                              placeholder="Valor carga"
                              value={hdr.valorCarga}
                              disabled={readOnly || saving}
                              onChange={(e) => setHdr((p) => ({ ...p, valorCarga: Number(e.target.value) || 0 }))}
                            />
                          </div>
                        </div>
                        <label>
                          <span>Instrução Financeira</span>
                          <input
                            type="text"
                            maxLength={50}
                            placeholder="Ex: Boleto bancário, pagamento em conta..."
                            value={hdr.instrFinanceiro}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, instrFinanceiro: e.target.value }))}
                          />
                        </label>
                      </div>

                      <div className="rec-section-box">
                        <div className="rec-section-box__head">
                          <h4 className="rec-section-box__title">Dados do Conhecimento (CT-e)</h4>
                          <div className="rec-actions-row">
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={!numReceb}
                              onClick={() => setAba('referencias')}
                            >
                              NF-es referenciadas ({detalhe?.referencias?.length ?? 0})
                            </button>
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={!numReceb}
                              onClick={() => setCteTranspModal({ open: true, tab: 'componentes' })}
                            >
                              Componentes do Transporte ({detalhe?.componentesCte?.length ?? 0})
                            </button>
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={!numReceb}
                              onClick={() => setCteTranspModal({ open: true, tab: 'quantidades' })}
                            >
                              Quantidades da Carga ({detalhe?.quantidadesCte?.length ?? 0})
                            </button>
                          </div>
                        </div>

                        <div className="form-grid-2">
                          <label>
                            <span>Tipo CT-e</span>
                            <SearchableSelect
                              options={[
                                { value: '0', label: '0 - Normal' },
                                { value: '1', label: '1 - Complemento de Valores' },
                                { value: '2', label: '2 - Anulação de Valores' },
                                { value: '3', label: '3 - Substituto' },
                              ]}
                              value={String(hdr.tipoCte ?? 0)}
                              enableSearch={false}
                              disabled={readOnly || saving}
                              onChange={(val) => setHdr((p) => ({ ...p, tipoCte: Number(val) || 0 }))}
                            />
                          </label>
                          <label>
                            <span>Frete por Conta</span>
                            <SearchableSelect
                              options={[
                                { value: '0', label: '0 - Terceiro' },
                                { value: '1', label: '1 - Emitente' },
                                { value: '2', label: '2 - Destinatário' },
                                { value: '3', label: '3 - Sem cobrança' },
                              ]}
                              value={String(hdr.tipoFrete ?? 3)}
                              enableSearch={false}
                              disabled={readOnly || saving}
                              onChange={(val) => setHdr((p) => ({ ...p, tipoFrete: Number(val) }))}
                            />
                          </label>
                        </div>

                        <div className="form-grid-2">
                          <div className="fat-field">
                            <span>Chave CT-e (44 dígitos)</span>
                            <div className="clientes-cep-input">
                              <input
                                type="text"
                                maxLength={44}
                                value={hdr.chaveAcessoNFe}
                                disabled={readOnly || saving}
                                onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoNFe: e.target.value }))}
                              />
                              <button
                                type="button"
                                className="icon-button clientes-cep-search"
                                aria-label="Validar Chave CT-e"
                                title="Validar chave e preencher campos"
                                disabled={readOnly || saving}
                                onClick={() => void handleValidarChaveNfe()}
                              >
                                <IoCheckmarkDoneOutline size={16} />
                              </button>
                            </div>
                          </div>
                          <label>
                            <span>Chave Referenciada</span>
                            <input
                              type="text"
                              maxLength={44}
                              value={hdr.chaveAcessoRef}
                              disabled={readOnly || saving || hdr.tipoCte === 0}
                              placeholder={hdr.tipoCte === 0 ? 'Disponível para CT-e Complemento / Anulação / Substituto' : ''}
                              onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoRef: e.target.value }))}
                            />
                          </label>
                        </div>
                      </div>

                      {retencoesBox}

                      <div className="form-grid-4">
                        <label>
                          <span>Alíquota ICMS (%)</span>
                          <input
                            type="number"
                            step="0.01"
                            value={hdr.aliquotaIcms}
                            disabled={readOnly || saving}
                            onChange={(e) => {
                              const aliq = Number(e.target.value) || 0;
                              setHdr((p) => ({
                                ...p,
                                aliquotaIcms: aliq,
                                valorIcms: round2((p.baseCalcIcms * aliq) / 100),
                              }));
                            }}
                          />
                        </label>
                        <label>
                          <span>Base Cálc. ICMS</span>
                          <input
                            type="number"
                            step="0.01"
                            value={hdr.baseCalcIcms}
                            disabled={readOnly || saving}
                            onChange={(e) => {
                              const base = Number(e.target.value) || 0;
                              setHdr((p) => ({
                                ...p,
                                baseCalcIcms: base,
                                valorIcms: p.aliquotaIcms > 0 ? round2((base * p.aliquotaIcms) / 100) : p.valorIcms,
                              }));
                            }}
                          />
                        </label>
                        <label>
                          <span>Valor ICMS</span>
                          <input type="number" step="0.01" value={hdr.valorIcms} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIcms: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Valor INSS</span>
                          <input type="number" step="0.01" value={hdr.valorInss} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorInss: Number(e.target.value) || 0 }))} />
                        </label>

                        <label>
                          <span>Outras Despesas</span>
                          <input type="number" step="0.01" value={hdr.valorOutrasDesp} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorOutrasDesp: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Desconto</span>
                          <input type="number" step="0.01" value={hdr.valorDesconto} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorDesconto: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Total do Documento *</span>
                          <input type="number" step="0.01" value={hdr.valorNota} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorNota: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Total a Pagar</span>
                          <input type="text" readOnly value={formatCurrencyBr(totalPagarLive)} />
                        </label>
                      </div>

                      {ibsCbsIsSection}
                    </>
                  );
                }

                if (tipoRec === 'C') {
                  return (
                    <>
                      <div className="form-grid-3">
                        {cnpjField}
                        {emitenteField}
                        <div className="fat-field">
                          <span>Chave de Acesso NF-e (44 dígitos)</span>
                          <div className="clientes-cep-input">
                            <input
                              type="text"
                              maxLength={44}
                              value={hdr.chaveAcessoNFe}
                              disabled={readOnly || saving}
                              onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoNFe: e.target.value }))}
                            />
                            <button
                              type="button"
                              className="icon-button clientes-cep-search"
                              aria-label="Validar Chave NF-e"
                              title="Validar chave NF-e e preencher campos"
                              disabled={readOnly || saving}
                              onClick={() => void handleValidarChaveNfe()}
                            >
                              <IoCheckmarkDoneOutline size={16} />
                            </button>
                          </div>
                        </div>

                        {numSerieField('Nº Nota Fiscal / Série *')}
                        {dataEmissaoField('Data Nota Fiscal *')}
                        {dataHoraRecField}

                        {cfoField}
                        <label className="form-grid-3__span2">
                          <span>Chave NF-e Referenciada</span>
                          <input
                            type="text"
                            maxLength={44}
                            value={hdr.chaveAcessoRef}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoRef: e.target.value }))}
                          />
                        </label>
                      </div>

                      <div className="form-grid-4">
                        <label>
                          <span>Base Cálc. ICMS</span>
                          <input type="number" step="0.01" value={hdr.baseCalcIcms} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, baseCalcIcms: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Valor ICMS</span>
                          <input type="number" step="0.01" value={hdr.valorIcms} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIcms: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Base Cálc. IPI</span>
                          <input type="number" step="0.01" value={hdr.baseCalcIpi} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, baseCalcIpi: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Valor IPI</span>
                          <input type="number" step="0.01" value={hdr.valorIpi} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIpi: Number(e.target.value) || 0 }))} />
                        </label>

                        <label>
                          <span>Base Cálc. ICMS ST</span>
                          <input type="number" step="0.01" value={hdr.baseCalcIcmsSubst} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, baseCalcIcmsSubst: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Valor ICMS ST</span>
                          <input type="number" step="0.01" value={hdr.valorIcmsSubst} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIcmsSubst: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Outras Despesas</span>
                          <input type="number" step="0.01" value={hdr.valorOutrasDesp} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorOutrasDesp: Number(e.target.value) || 0 }))} />
                        </label>
                        <label>
                          <span>Total da Nota *</span>
                          <input type="number" step="0.01" value={hdr.valorNota} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorNota: Number(e.target.value) || 0 }))} />
                        </label>
                      </div>

                      {ibsCbsIsSection}
                    </>
                  );
                }

                // Padrão M (Material)
                return (
                  <>
                    <div className="form-grid-3">
                      {cnpjField}
                      {emitenteField}

                      <div className="fat-field">
                        <span>Chave de Acesso NF-e (44 dígitos)</span>
                        <div className="clientes-cep-input">
                          <input
                            type="text"
                            maxLength={44}
                            value={hdr.chaveAcessoNFe}
                            disabled={readOnly || saving}
                            onChange={(e) => setHdr((p) => ({ ...p, chaveAcessoNFe: e.target.value }))}
                          />
                          <button
                            type="button"
                            className="icon-button clientes-cep-search"
                            aria-label="Validar Chave NF-e"
                            title="Validar chave NF-e e preencher campos"
                            disabled={readOnly || saving}
                            onClick={() => void handleValidarChaveNfe()}
                          >
                            <IoCheckmarkDoneOutline size={16} />
                          </button>
                        </div>
                      </div>

                      {numSerieField('Nº Nota Fiscal / Série *')}
                      {dataEmissaoField('Data Nota Fiscal *')}
                      {dataHoraRecField}
                      {cfoField}

                      <label>
                        <span>Local de Recebimento</span>
                        <SearchableSelect
                          options={combos.locaisRecebimento.map((l) => ({
                            value: l.codigoLocal,
                            label: l.descricao,
                          }))}
                          value={hdr.localReceb}
                          disabled={readOnly || saving}
                          searchPlaceholder="Pesquisar local..."
                          onChange={(val) => setHdr((p) => ({ ...p, localReceb: val }))}
                        />
                      </label>

                      <div className="fat-field">
                        <span>Tipo Transporte / Frete</span>
                        <div className="form-grid-2">
                          <SearchableSelect
                            options={[
                              { value: 'R', label: 'Rodoviário' },
                              { value: 'A', label: 'Aéreo' },
                              { value: 'M', label: 'Marítimo' },
                              { value: 'F', label: 'Ferroviário' },
                            ]}
                            value={hdr.tipoTransporte}
                            disabled={readOnly || saving}
                            onChange={(val) => setHdr((p) => ({ ...p, tipoTransporte: val }))}
                          />
                          <SearchableSelect
                            options={[
                              { value: '1', label: 'CIF (Emitente)' },
                              { value: '2', label: 'FOB (Destinatário)' },
                              { value: '9', label: 'Sem frete' },
                            ]}
                            value={String(hdr.tipoFrete)}
                            disabled={readOnly || saving}
                            onChange={(val) => setHdr((p) => ({ ...p, tipoFrete: Number(val) || 1 }))}
                          />
                        </div>
                      </div>

                      {tipoOper === 9 ? (
                        <label>
                          <span>Cliente Autor da Encomenda *</span>
                          <SearchableSelect
                            options={emitentesLista
                              .filter((e) => e.tipoEmitente === 'C')
                              .map((c) => ({
                                value: String(c.codigoEmitente),
                                label: c.nomeFantasia,
                              }))}
                            value={hdr.codigoDestinatario ? String(hdr.codigoDestinatario) : ''}
                            disabled={readOnly || saving}
                            searchPlaceholder="Pesquisar cliente..."
                            onSearchInputChange={handleSearchEmitente}
                            onChange={(val) => setHdr((p) => ({ ...p, codigoDestinatario: Number(val) || 0 }))}
                          />
                        </label>
                      ) : null}

                      <label className={tipoOper !== 9 ? 'form-grid-3__full' : undefined}>
                        <span>Instrução Financeira</span>
                        <input
                          type="text"
                          maxLength={50}
                          placeholder="Ex: Boleto bancário, pagamento em conta..."
                          value={hdr.instrFinanceiro}
                          disabled={readOnly || saving}
                          onChange={(e) => setHdr((p) => ({ ...p, instrFinanceiro: e.target.value }))}
                        />
                      </label>
                    </div>

                    <div className="form-grid-4">
                      <label>
                        <span>Base Cálc. ICMS</span>
                        <input type="number" step="0.01" value={hdr.baseCalcIcms} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, baseCalcIcms: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Valor ICMS</span>
                        <input type="number" step="0.01" value={hdr.valorIcms} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIcms: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Base Cálc. ICMS ST</span>
                        <input type="number" step="0.01" value={hdr.baseCalcIcmsSubst} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, baseCalcIcmsSubst: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Valor ICMS ST</span>
                        <input type="number" step="0.01" value={hdr.valorIcmsSubst} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIcmsSubst: Number(e.target.value) || 0 }))} />
                      </label>

                      <label>
                        <span>Base Cálc. IPI</span>
                        <input type="number" step="0.01" value={hdr.baseCalcIpi} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, baseCalcIpi: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Valor IPI</span>
                        <input type="number" step="0.01" value={hdr.valorIpi} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorIpi: Number(e.target.value) || 0 }))} />
                      </label>
                      <div className="fat-field">
                        <span>Frete / Seguro</span>
                        <div className="form-grid-2">
                          <input type="number" step="0.01" title="Frete" value={hdr.valorFrete} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorFrete: Number(e.target.value) || 0 }))} />
                          <input type="number" step="0.01" title="Seguro" value={hdr.valorSeguro} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorSeguro: Number(e.target.value) || 0 }))} />
                        </div>
                      </div>
                      <div className="fat-field">
                        <span>Outras Desp. / Desconto</span>
                        <div className="form-grid-2">
                          <input type="number" step="0.01" title="Outras Despesas" value={hdr.valorOutrasDesp} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorOutrasDesp: Number(e.target.value) || 0 }))} />
                          <input type="number" step="0.01" title="Desconto" value={hdr.valorDesconto} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorDesconto: Number(e.target.value) || 0 }))} />
                        </div>
                      </div>

                      <label>
                        <span>Total dos Itens</span>
                        <input type="text" readOnly value={formatCurrencyBr(detalhe?.totalItens ?? 0)} />
                      </label>
                      <label>
                        <span>Valor Total da Nota *</span>
                        <input type="number" step="0.01" value={hdr.valorNota} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorNota: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Desconto Faturamento</span>
                        <input type="number" step="0.01" value={hdr.valorDescontoFatur} disabled={readOnly || saving} onChange={(e) => setHdr((p) => ({ ...p, valorDescontoFatur: Number(e.target.value) || 0 }))} />
                      </label>
                      <label>
                        <span>Total a Pagar</span>
                        <input type="text" readOnly value={formatCurrencyBr(detalhe?.valorTotalPagar ?? hdr.valorNota)} />
                      </label>
                    </div>

                    {ibsCbsIsSection}
                  </>
                );
              })() : null}

              {aba === 'itens' && detalhe ? (
                <>
                  {!readOnly ? (
                    <div className="rec-actions-row">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => setItemEditModal({ open: true, item: null })}
                      >
                        <IoAddOutline size={16} />
                        Novo item
                      </button>
                      {hdr.tipoEmitente === 'F' && hdr.codigoEmitente > 0 ? (
                        <button type="button" className="secondary-button" onClick={() => setPedidosPendOpen(true)}>
                          <IoCartOutline size={16} />
                          Importar de pedidos
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={saving || detalhe.itens.length === 0}
                        onClick={() => void handleRecalcularTributos()}
                      >
                        <IoRefreshOutline size={16} />
                        Recalcular tributos
                      </button>
                    </div>
                  ) : null}

                  {detalhe.itens.length === 0 ? (
                    <p className="module-empty">Nenhum item lançado neste recebimento.</p>
                  ) : (
                    <DataList ariaLabel="Itens do recebimento" className="rec-itens-list">
                      {detalhe.itens.map((it) => (
                        <DataListItem
                          key={it.numItem}
                          code={`#${String(it.numItem).padStart(2, '0')}`}
                          title={`${it.codigoMaterial} - ${it.descricaoMaterial}`}
                          subtitle={`CFOP ${it.codigoFiscal || '-'} • NCM ${it.classificacaoFiscal || '-'} • ICMS ${it.tributacaoIcms || '-'} (${formatDecimal(it.aliquotaIcms, 2)}%)`}
                          details={[
                            { label: 'Qtd NF', value: `${formatDecimal(it.qtdNotaFiscal, 3)} ${it.unidadeMedida}` },
                            { label: 'Unitário', value: formatCurrencyBr(it.valorUnitario) },
                            { label: 'IPI', value: formatCurrencyBr(it.valorIpi) },
                            it.qtdPedidosVinculados > 0 ? { label: 'Pedidos', value: `${it.qtdPedidosVinculados}` } : null,
                            it.qtdCertificados > 0 ? { label: 'Certificados', value: `${it.qtdCertificados}` } : null,
                          ]}
                          aside={formatCurrencyBr(it.valorTotalItem)}
                          onOpen={() => setItemEditModal({ open: true, item: it })}
                          actions={
                            <>
                              {!readOnly && (naturezaAtual?.codigosFiscais?.length ?? 0) > 0 ? (
                                <SearchableSelect
                                  className="rec-item-cfop-select"
                                  options={montarOpcoesCfopItem(naturezaAtual, it.codigoFiscal)}
                                  value={it.codigoFiscal || ''}
                                  displayValue={it.codigoFiscal || 'CFOP'}
                                  minDropdownWidth={240}
                                  ariaLabel={`CFOP do item ${String(it.numItem).padStart(2, '0')}`}
                                  searchPlaceholder="CFOP..."
                                  disabled={saving}
                                  onChange={(val) => void handleAlterarCfopItemInline(it, val)}
                                />
                              ) : null}
                              {!readOnly ? (
                                <button
                                  type="button"
                                  className="icon-button"
                                  title="Editar item"
                                  aria-label="Editar item"
                                  onClick={() => setItemEditModal({ open: true, item: it })}
                                >
                                  <IoCreateOutline size={16} />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="icon-button"
                                title="Tributação completa (ICMS / IPI / PIS / COFINS / IBS / CBS / IS)"
                                aria-label="Tributação do item"
                                onClick={() => setTributosItem(it)}
                              >
                                <IoCalculatorOutline size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-button"
                                title="Pedidos vinculados ao item"
                                aria-label="Pedidos do item"
                                onClick={() => setItemPedidosTarget(it)}
                              >
                                <IoCartOutline size={16} />
                              </button>
                              {tipoOper === 3 || tipoOper === 4 || tipoOper === 5 || tipoOper === 6 || tipoOper === 7 || tipoOper === 8 || tipoOper === 12 ? (
                                <button
                                  type="button"
                                  className="icon-button"
                                  title="NF Origem (Beneficiamento / Conjunto / Complemento / Devolução)"
                                  aria-label="NF Origem"
                                  onClick={() => setOrigemTarget(it)}
                                >
                                  <IoGitBranchOutline size={16} />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="icon-button"
                                title="Observação do item"
                                aria-label="Observação do item"
                                onClick={() =>
                                  setObsTarget({ open: true, numItem: it.numItem, obs: it.observacao || '', obsFin: '' })
                                }
                              >
                                <IoDocumentTextOutline size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-button"
                                title="Certificados de qualidade"
                                aria-label="Certificados de qualidade"
                                onClick={() => setCertTarget(it)}
                              >
                                <IoAttachOutline size={16} />
                              </button>
                              {!readOnly ? (
                                <button
                                  type="button"
                                  className="icon-button icon-button--danger"
                                  title="Excluir item"
                                  aria-label="Excluir item"
                                  onClick={() => void handleExcluirItem(it.numItem)}
                                >
                                  <IoTrashOutline size={16} />
                                </button>
                              ) : null}
                            </>
                          }
                        />
                      ))}
                    </DataList>
                  )}
                </>
              ) : null}

              {aba === 'servicos' && detalhe ? (
                <>
                  {!readOnly ? (
                    <div className="form-grid-2">
                      <label>
                        <span>Serviço *</span>
                        <SearchableSelect
                          options={(combos.servicos || []).map((s) => ({
                            value: String(s.codigoServico),
                            label: `${s.codigoServico} - ${s.descrResumida}`,
                          }))}
                          value={novoServCod > 0 ? String(novoServCod) : ''}
                          onChange={(v) => {
                            const cod = Number(v) || 0;
                            setNovoServCod(cod);
                            const found = combos.servicos?.find((s) => s.codigoServico === cod);
                            if (found && found.valorPadrao > 0) setNovoServVal(found.valorPadrao);
                          }}
                        />
                      </label>
                      <div className="fat-field">
                        <span>Qtd / Valor Unitário</span>
                        <div className="form-grid-2">
                          <input type="number" step="0.001" value={novoServQtd} onChange={(e) => setNovoServQtd(Number(e.target.value) || 0)} />
                          <input type="number" step="0.01" value={novoServVal} onChange={(e) => setNovoServVal(Number(e.target.value) || 0)} />
                        </div>
                      </div>
                      <div className="fat-field">
                        <span>INSS / Identificação (vírgula)</span>
                        <div className="form-grid-2">
                          <input type="number" step="0.01" placeholder="INSS" value={novoServInss} onChange={(e) => setNovoServInss(Number(e.target.value) || 0)} />
                          <input type="text" placeholder="Ident. 1, Ident. 2" value={novoServIdents} onChange={(e) => setNovoServIdents(e.target.value)} />
                        </div>
                      </div>
                      <div className="fat-field">
                        <span>Ação</span>
                        <button type="button" className="primary-button" onClick={() => void handleAdicionarServico()}>
                          <IoAddOutline size={16} />
                          Incluir serviço
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {(detalhe.servicos || []).length === 0 ? (
                    <p className="module-empty">Nenhum item de serviço lançado neste recebimento.</p>
                  ) : (
                    <DataList ariaLabel="Serviços do recebimento">
                      {detalhe.servicos!.map((sv) => (
                        <DataListItem
                          key={sv.numItem}
                          code={`#${String(sv.numItem).padStart(2, '0')}`}
                          title={`${sv.codigoServico} - ${sv.descrServico}`}
                          subtitle={sv.idents.length > 0 ? `Idents: ${sv.idents.join(', ')}` : 'Sem identificação vinculada'}
                          details={[
                            { label: 'Qtd', value: `${formatDecimal(sv.qtdNotaFiscal, 3)} ${sv.unidadeMedida}` },
                            { label: 'Unitário', value: formatCurrencyBr(sv.valorUnitario) },
                            sv.valorInss > 0 ? { label: 'INSS', value: formatCurrencyBr(sv.valorInss) } : null,
                          ]}
                          aside={formatCurrencyBr(sv.valorTotal)}
                          actions={
                            <>
                              <button
                                type="button"
                                className="icon-button"
                                title="Tributação do serviço (PIS, COFINS, INSS, NBS & IBS/CBS)"
                                aria-label="Tributação do serviço"
                                onClick={() => setServicoTribTarget(sv)}
                              >
                                <IoCalculatorOutline size={16} />
                              </button>
                              {!readOnly ? (
                                <button
                                  type="button"
                                  className="icon-button icon-button--danger"
                                  title="Excluir serviço"
                                  aria-label="Excluir serviço"
                                  onClick={() =>
                                    void excluirRecebimentoServico(detalhe.numReceb, sv.numItem).then(() =>
                                      carregarDetalhe(detalhe.numReceb),
                                    )
                                  }
                                >
                                  <IoTrashOutline size={16} />
                                </button>
                              ) : null}
                            </>
                          }
                        />
                      ))}
                    </DataList>
                  )}
                </>
              ) : null}

              {aba === 'referencias' && detalhe ? (
                <>
                  {!readOnly ? (
                    <div className="form-grid-2">
                      <div className="fat-field form-grid-2__full">
                        <span>Vincular chave NF-e referenciada (44 dígitos)</span>
                        <div className="clientes-cep-input">
                          <input
                            type="text"
                            maxLength={44}
                            placeholder="Informe os 44 dígitos da chave NF-e referenciada..."
                            value={novaChaveRef}
                            onChange={(e) => setNovaChaveRef(e.target.value)}
                          />
                          <button type="button" className="primary-button" onClick={() => void handleAdicionarReferencia()}>
                            <IoAddOutline size={16} />
                            Vincular chave
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {(detalhe.referencias || []).length === 0 ? (
                    <p className="module-empty">Nenhuma NF-e referenciada neste documento.</p>
                  ) : (
                    <DataList ariaLabel="Notas fiscais referenciadas">
                      {detalhe.referencias!.map((rf) => (
                        <DataListItem
                          key={rf.chaveNFe}
                          code={rf.numRecebRef ? `NR ${String(rf.numRecebRef).padStart(6, '0')}` : rf.numNotaFiscalRef ? `NF ${rf.numNotaFiscalRef}/${rf.serNotaFiscalRef}` : 'Ref.'}
                          title={rf.chaveNFe}
                          actions={
                            !readOnly ? (
                              <button
                                type="button"
                                className="icon-button icon-button--danger"
                                title="Remover referência"
                                aria-label="Remover referência"
                                onClick={() =>
                                  void excluirRecebimentoReferencia(detalhe.numReceb, rf.chaveNFe).then(() =>
                                    carregarDetalhe(detalhe.numReceb),
                                  )
                                }
                              >
                                <IoTrashOutline size={16} />
                              </button>
                            ) : undefined
                          }
                        />
                      ))}
                    </DataList>
                  )}
                </>
              ) : null}

              {aba === 'vencimentos' && detalhe ? (
                <>
                  <div className="modal-card__header-actions">
                    <button type="button" className="secondary-button" onClick={() => setRetencoesOpen(true)}>
                      <IoCashOutline size={16} />
                      Retenções ({formatCurrencyBr(detalhe.totalRetencoes)})
                    </button>
                    <button type="button" className="secondary-button" onClick={() => setDrOpen(true)}>
                      <IoLayersOutline size={16} />
                      Demonstrativo de Resultado ({detalhe.contasFinanceiras.length})
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() =>
                        setObsTarget({
                          open: true,
                          numItem: null,
                          obs: detalhe.observacao || '',
                          obsFin: detalhe.observacaoFinanceiro || '',
                        })
                      }
                    >
                      <IoCreateOutline size={16} />
                      Observações do Recebimento
                    </button>
                  </div>

                  <p className="fat-hint-text">
                    Total a Pagar: <strong>{formatCurrencyBr(detalhe.valorTotalPagar)}</strong> • Soma das parcelas:{' '}
                    <strong>{formatCurrencyBr(somaParcelas)}</strong>
                  </p>

                  {!readOnly ? (
                    <div className="form-grid-2">
                      <label>
                        <span>Nova parcela - Vencimento</span>
                        <CustomDatePicker value={novoVencDataBr} onChange={setNovoVencDataBr} />
                      </label>

                      <div className="fat-field">
                        <span>Nova parcela - Valor</span>
                        <div className="clientes-cep-input">
                          <input
                            type="number"
                            step="0.01"
                            value={novoVencValor}
                            onChange={(e) => setNovoVencValor(Number(e.target.value) || 0)}
                          />
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => void handleAdicionarVencimento(false)}
                          >
                            Incluir
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {confirmDataVencDup ? (
                    <div className="module-alert module-alert--warning">
                      <p>{confirmDataVencDup}</p>
                      <div className="modal-card__header-actions">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => void handleAdicionarVencimento(true)}
                        >
                          Incluir mesmo assim
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setConfirmDataVencDup(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {detalhe.vencimentos.length === 0 ? (
                    <p className="module-empty">Nenhuma parcela informada.</p>
                  ) : (
                    <DataList ariaLabel="Vencimentos do recebimento">
                      {detalhe.vencimentos.map((v) => (
                        <DataListItem
                          key={v.numItem}
                          code={`Parc. ${String(v.numItem).padStart(2, '0')}`}
                          title={toBrDateFromIso(v.dataVencimento) || '-'}
                          aside={formatCurrencyBr(v.valorParcela)}
                          actions={
                            !readOnly ? (
                              <button
                                type="button"
                                className="icon-button icon-button--danger"
                                aria-label="Excluir parcela"
                                onClick={() =>
                                  void excluirVencimento(detalhe.numReceb, v.numItem).then(() =>
                                    carregarDetalhe(detalhe.numReceb),
                                  )
                                }
                              >
                                <IoTrashOutline size={16} />
                              </button>
                            ) : undefined
                          }
                        />
                      ))}
                    </DataList>
                  )}
                </>
              ) : null}

              {aba === 'erros' && detalhe ? (
                <DataList ariaLabel="Divergências registradas">
                  {detalhe.erros.map((err, i) => (
                    <DataListItem
                      key={`${err.numItem}-${err.codigoErro}-${i}`}
                      code={err.numItem > 0 ? `Item ${String(err.numItem).padStart(2, '0')}` : 'Geral'}
                      title={err.descricaoErro}
                      status={<StatusBadge label={`Cód. ${err.codigoErro}`} tone="warning" />}
                    />
                  ))}
                </DataList>
              ) : null}
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <>
              <button type="button" className="primary-button" disabled={saving || loading} onClick={() => void handleConfirmarFiscal(false)}>
                <IoCheckmarkDoneOutline size={16} />
                Confirmar fiscal
              </button>
              <button type="button" className="secondary-button" disabled={saving || loading} onClick={() => void handleSalvarHeader(false)}>
                <IoSaveOutline size={16} />
                {saving ? 'Salvando...' : 'Salvar rascunho'}
              </button>
            </>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>

      <RecebimentoCnpjModal
        open={cnpjModalOpen}
        candidatos={cnpjCandidatos}
        onSelect={(em) => {
          aplicarEmitente(em);
          setCnpjModalOpen(false);
        }}
        onClose={() => setCnpjModalOpen(false)}
      />

      {numReceb ? (
        <>
          <RecebimentoItemModal
            open={itemEditModal.open}
            numReceb={numReceb}
            naturezaAtual={naturezaAtual}
            combos={combos}
            itemEditar={itemEditModal.item}
            readOnly={readOnly}
            onSaved={() => void carregarDetalhe(numReceb)}
            onClose={() => setItemEditModal({ open: false, item: null })}
          />

          {tributosItem ? (
            <RecebimentoTributosModal
              open={Boolean(tributosItem)}
              numReceb={numReceb}
              item={tributosItem}
              naturezaAtual={naturezaAtual}
              layoutReforma={combos.parametros.layoutReformaTributaria}
              readOnly={readOnly}
              onSaved={() => void carregarDetalhe(numReceb)}
              onClose={() => setTributosItem(null)}
            />
          ) : null}

          <RecebimentoPedidosPendentesModal
            open={pedidosPendOpen}
            numReceb={numReceb}
            codigoFornecedor={hdr.codigoEmitente}
            localReceb={hdr.localReceb}
            onImported={() => void carregarDetalhe(numReceb)}
            onClose={() => setPedidosPendOpen(false)}
          />

          {itemPedidosTarget ? (
            <RecebimentoItemPedidosModal
              open={Boolean(itemPedidosTarget)}
              numReceb={numReceb}
              item={itemPedidosTarget}
              readOnly={readOnly}
              onSaved={() => void carregarDetalhe(numReceb)}
              onClose={() => setItemPedidosTarget(null)}
            />
          ) : null}

          {origemTarget ? (
            <RecebimentoOrigemModal
              open={Boolean(origemTarget)}
              numReceb={numReceb}
              tipoOperacao={tipoOper}
              item={origemTarget}
              motivosDevolucao={combos.motivosDevolucao}
              readOnly={readOnly}
              onSaved={() => void carregarDetalhe(numReceb)}
              onClose={() => setOrigemTarget(null)}
            />
          ) : null}

          {certTarget ? (
            <RecebimentoCertificadosModal
              open={Boolean(certTarget)}
              numReceb={numReceb}
              numItem={certTarget.numItem}
              codigoMaterial={certTarget.codigoMaterial}
              possuiPlanoInspecao={certTarget.possuiPlanoInspecao}
              onChanged={() => void carregarDetalhe(numReceb)}
              onClose={() => setCertTarget(null)}
            />
          ) : null}

          {detalhe ? (
            <>
              <RecebimentoRetencoesModal
                open={retencoesOpen}
                detalhe={detalhe}
                readOnly={readOnly}
                onSaved={() => void carregarDetalhe(numReceb)}
                onClose={() => setRetencoesOpen(false)}
              />

              <RecebimentoDrModal
                open={drOpen}
                numReceb={numReceb}
                valorNota={detalhe.valorTotalPagar || detalhe.valorNota}
                contasDisponiveis={combos.contasFinanceiras}
                contasAtuais={detalhe.contasFinanceiras}
                readOnly={readOnly}
                onSaved={() => void carregarDetalhe(numReceb)}
                onClose={() => setDrOpen(false)}
              />
            </>
          ) : null}

          <RecebimentoObsModal
            open={obsTarget.open}
            numReceb={numReceb}
            numItem={obsTarget.numItem}
            observacaoInicial={obsTarget.obs}
            observacaoFinanceiroInicial={obsTarget.obsFin}
            readOnly={readOnly}
            onSaved={() => void carregarDetalhe(numReceb)}
            onClose={() => setObsTarget({ open: false, numItem: null, obs: '', obsFin: '' })}
          />

          <RecebimentoServicoTribModal
            open={Boolean(servicoTribTarget)}
            numReceb={numReceb}
            servico={servicoTribTarget}
            readOnly={readOnly}
            onSaved={() => void carregarDetalhe(numReceb)}
            onClose={() => setServicoTribTarget(null)}
          />

          <RecebimentoCteTranspModal
            open={cteTranspModal.open}
            numReceb={numReceb}
            initialTab={cteTranspModal.tab}
            componentes={detalhe?.componentesCte || []}
            quantidades={detalhe?.quantidadesCte || []}
            readOnly={readOnly}
            onSaved={() => void carregarDetalhe(numReceb)}
            onClose={() => setCteTranspModal((prev) => ({ ...prev, open: false }))}
          />

          <PrintChoiceModal
            open={printChoiceOpen}
            tituloDocumento={`Autorização de Recebimento NR ${String(numReceb).padStart(6, '0')}`}
            categoria="A4"
            onVisualizarTela={async () => {
              const pdf = await gerarAutorizacaoRecebimentoPdf(numReceb);
              abrirBlobPdf(pdf);
            }}
            onImprimirDireto={async (idImpressora) => {
              await imprimirAutorizacaoDireto(numReceb, idImpressora);
            }}
            onClose={() => setPrintChoiceOpen(false)}
          />
        </>
      ) : null}
    </div>
  );
}
