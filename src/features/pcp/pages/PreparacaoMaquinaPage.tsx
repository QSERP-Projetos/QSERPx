import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IoAddOutline,
  IoArrowBack,
  IoCloseCircleOutline,
  IoFilterOutline,
  IoRefreshOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import { ROUTES } from '../../../constants/routes';
import { useToast } from '../../../contexts/ToastContext';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { GlobalConfig } from '../../../services/globalConfig';
import {
  buscaOFCall,
  cancelarPreparacaoMaquinaCall,
  finalizarPreparacaoMaquinaCronometroCall,
  incluirPreparacaoMaquinaCall,
  incluirPreparacaoMaquinaCronometroCall,
  listPreparacaoMaquinaCall,
  listaFuncionariosCall,
  listaMaquinasCall,
} from '../../../services/apiCalls';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { StatusBadge } from '../../../components/StatusBadge';

const formatToday = () => {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = String(now.getFullYear());
  return `${day}/${month}/${year}`;
};

const getRows = (payload: any): any[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.content)) return payload.content;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

const parseDateTimeForSort = (dateValue: any, timeValue: any) => {
  const dateText = String(dateValue ?? '').trim();
  const fullMatch = dateText.match(/^(\d{2})\/(\d{2})\/(\d{2,4})(?:\s*-\s*(\d{2}):(\d{2})(?::\d{2})?)?$/);

  let day = 0;
  let month = 0;
  let year = 0;
  let embeddedHour = 0;
  let embeddedMinute = 0;

  if (fullMatch) {
    day = Number(fullMatch[1]);
    month = Number(fullMatch[2]);
    const rawYear = Number(fullMatch[3]);
    year = fullMatch[3].length === 2 ? 2000 + rawYear : rawYear;
    embeddedHour = fullMatch[4] ? Number(fullMatch[4]) : 0;
    embeddedMinute = fullMatch[5] ? Number(fullMatch[5]) : 0;
  } else {
    const parsed = new Date(dateText);
    if (!Number.isFinite(parsed.getTime())) return 0;

    day = parsed.getDate();
    month = parsed.getMonth() + 1;
    year = parsed.getFullYear();
    embeddedHour = parsed.getHours();
    embeddedMinute = parsed.getMinutes();
  }

  const timeMatch = String(timeValue ?? '').trim().match(/^(\d{2}):(\d{2})/);
  const hour = timeMatch ? Number(timeMatch[1]) : embeddedHour;
  const minute = timeMatch ? Number(timeMatch[2]) : embeddedMinute;

  const date = new Date(
    year,
    month - 1,
    day,
    Number.isFinite(hour) ? hour : 0,
    Number.isFinite(minute) ? minute : 0,
  );

  return Number.isFinite(date.getTime()) ? date.getTime() : 0;
};

const getFirstFilledValue = (source: any, keys: string[]) => {
  for (const key of keys) {
    const value = source?.[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return value;
  }

  return undefined;
};

type SortField = 'ordem' | 'operacao' | 'maquina' | 'situacao' | 'inicio' | 'fim' | 'usuario';
type SortDirection = 'asc' | 'desc';
type SelectOption = { value: string; label: string };
type FormErrors = {
  numOrdem?: string;
  numOperacao?: string;
  numMaquina?: string;
};

const isCronometroPreparacao = (value?: string) => {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return normalized.includes('cronometro');
};
type FiltroErrors = {
  dataInicio?: string;
  dataFim?: string;
  numMaquina?: string;
  situacaoApont?: string;
};

const SITUACAO_APONT_OPTIONS: SelectOption[] = [
  { value: '99', label: 'Todas' },
  { value: '1', label: 'Aberta' },
  { value: '2', label: 'Impressa' },
  { value: '7', label: 'Suspensa' },
  { value: '8', label: 'Encerrada' },
  { value: '9', label: 'Cancelada' },
];

const getSituacaoApontLabel = (situacaoValue: any) => {
  const code = Number(situacaoValue);
  if (code === 0) return 'Pendente';
  if (code === 1) return 'Concluída';
  if (code === 2) return 'Processando';
  if (code === 3) return 'Confirmada';
  if (code === 7) return 'Suspensa';
  if (code === 8) return 'Estornada';
  if (code === 9) return 'Cancelada';
  return '-';
};

const formatDateLabel = (value: any) => {
  const text = String(value ?? '').trim();
  if (!text) return '-';

  const shortDateMatch = text.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  if (shortDateMatch) {
    return `${shortDateMatch[1]}/${shortDateMatch[2]}/20${shortDateMatch[3]}`;
  }

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
    return text;
  }

  return text;
};

const splitDateTimeValue = (value: any) => {
  const text = String(value ?? '').trim();
  if (!text) return { date: '', time: '' };

  const match = text.match(/^(\d{2}\/\d{2}\/\d{2,4})(?:\s*-\s*(\d{2}:\d{2})(?::\d{2})?)?$/);
  if (!match) {
    return { date: formatDateLabel(text), time: '' };
  }

  return {
    date: formatDateLabel(match[1]),
    time: match[2] || '',
  };
};

const resolvePreparacaoListRow = (row: any) => {
  const inicioDataHora = splitDateTimeValue(
    getFirstFilledValue(row, ['dataHoraInicSetup', 'dataHora_InicSetup', 'dataHoraInicioSetup']),
  );
  const fimDataHora = splitDateTimeValue(
    getFirstFilledValue(row, ['dataHpraFimSetup', 'dataHoraFimSetup', 'dataHora_FimSetup']),
  );

  return {
    numApont: Number(getFirstFilledValue(row, ['num_Apont', 'Num_Apont', 'numApont']) ?? 0),
    ordem: String(getFirstFilledValue(row, ['num_Ordem', 'Num_Ordem']) ?? '-'),
    operacao: String(getFirstFilledValue(row, ['num_Operacao', 'Num_Operacao']) ?? '-'),
    maquina: String(getFirstFilledValue(row, ['num_Maquina', 'Num_Maquina']) ?? '-'),
    descricaoMaquina: String(getFirstFilledValue(row, ['descricao_Portug', 'Descricao_Portug']) ?? '').trim(),
    inicioData:
      inicioDataHora.date || formatDateLabel(getFirstFilledValue(row, ['data_Inicio', 'Data_Inicio', 'data_Apont', 'Data_Apont'])),
    inicioHora: inicioDataHora.time || String(getFirstFilledValue(row, ['hora_Inicio', 'Hora_Inicio']) ?? '').trim(),
    fimData: fimDataHora.date || formatDateLabel(getFirstFilledValue(row, ['data_Fim', 'Data_Fim', 'data_Apont', 'Data_Apont'])),
    fimHora: fimDataHora.time || String(getFirstFilledValue(row, ['hora_Fim', 'Hora_Fim']) ?? '').trim(),
    numRegistro: String(getFirstFilledValue(row, ['num_Registro', 'Num_Registro']) ?? '').trim(),
    usuario: String(getFirstFilledValue(row, ['nome_Func', 'nomeFunc', 'usuario', 'Usuario']) ?? '-'),
    situacaoCodigo: Number(getFirstFilledValue(row, ['situacao_Apont', 'Situacao_Apont']) ?? 0),
    origemCodigo: Number(getFirstFilledValue(row, ['origem_Apont', 'Origem_Apont']) ?? 6),
  };
};

const toMaquinaOptions = (payload: any): SelectOption[] => {
  const rows = getRows(payload);

  return rows
    .map((row) => {
      const value = String(row?.num_Ident ?? row?.num_ident ?? row?.num_Maquina ?? row?.num_maquina ?? '').trim();
      const descricao = String(row?.desc_Maquinas ?? row?.desc_maquinas ?? row?.descricao ?? row?.descricao_Maquina ?? '').trim();

      if (!value) return null;
      return {
        value,
        // Desc_Maquinas já vem da API como "código - descrição"; evita repetir o código.
        label: !descricao ? value : descricao.startsWith(value) ? descricao : `${value} - ${descricao}`,
      };
    })
    .filter((item): item is SelectOption => Boolean(item));
};

const toFuncionarioOptions = (payload: any): SelectOption[] => {
  const rows = getRows(payload);

  return rows
    .map((row) => {
      const value = String(
        row?.num_Registro ?? row?.num_registro ?? row?.codigo_Funcionario ?? row?.codigo_funcionario ?? row?.codigo ?? '',
      ).trim();
      const label = String(
        row?.nome_Func ?? row?.nome_func ?? row?.nome_Funcionario ?? row?.nome_funcionario ?? row?.nome ?? '',
      ).trim();

      if (!value) return null;
      return { value, label: label || value };
    })
    .filter((item): item is SelectOption => Boolean(item));
};

export function PreparacaoMaquinaPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState<any[]>([]);
  const [maquinas, setMaquinas] = useState<SelectOption[]>([]);
  const [funcionarios, setFuncionarios] = useState<SelectOption[]>([]);

  const [numOrdem, setNumOrdem] = useState('');
  const [numMaquina, setNumMaquina] = useState('');
  const [situacaoApont, setSituacaoApont] = useState('99');
  const [dataInicio, setDataInicio] = useState(formatToday());
  const [dataFim, setDataFim] = useState(formatToday());
  const [filtroErrors, setFiltroErrors] = useState<FiltroErrors>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [filtrosOpen, setFiltrosOpen] = useState(false);
  const [sortField, setSortField] = useState<SortField>('ordem');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const initialLoadRef = useRef(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [finalizarOpen, setFinalizarOpen] = useState(false);
  const [finalizarRow, setFinalizarRow] = useState<any | null>(null);
  const [finalizarNumRegistro, setFinalizarNumRegistro] = useState('');
  const [finalizando, setFinalizando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);
  const [detalheOpen, setDetalheOpen] = useState(false);
  const [detalheRow, setDetalheRow] = useState<any | null>(null);

  const preparacaoCronometro = isCronometroPreparacao(GlobalConfig.getTipoPreparacaoMaquina());
  const [form, setForm] = useState({
    numOrdem: '',
    numMaquina: '',
    numOperacao: '',
    numRegistro: '',
    dataInicio: formatToday(),
    horaInicio: '',
    dataFim: formatToday(),
    horaFim: '',
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [codigoProduto, setCodigoProduto] = useState('');
  const [descricaoPortugues, setDescricaoPortugues] = useState('');

  const maquinaOptions = useMemo<SelectOption[]>(() => [{ value: '', label: 'Selecione' }, ...maquinas], [maquinas]);
  const situacaoApontOptions = useMemo<SelectOption[]>(() => SITUACAO_APONT_OPTIONS, []);
  const funcionarioOptions = useMemo<SelectOption[]>(() => [{ value: '', label: 'Selecione' }, ...funcionarios], [funcionarios]);

  const rowsOrdenadas = useMemo(() => {
    const list = [...rows];
    const collator = new Intl.Collator('pt-BR');

    list.sort((a, b) => {
      const rowA = resolvePreparacaoListRow(a);
      const rowB = resolvePreparacaoListRow(b);

      const ordemA = Number(rowA.ordem || 0);
      const ordemB = Number(rowB.ordem || 0);
      const operacaoA = Number(rowA.operacao || 0);
      const operacaoB = Number(rowB.operacao || 0);
      const maquinaA = rowA.maquina;
      const maquinaB = rowB.maquina;
      const situacaoA = rowA.situacaoCodigo;
      const situacaoB = rowB.situacaoCodigo;
      const inicioA = parseDateTimeForSort(rowA.inicioData, rowA.inicioHora);
      const inicioB = parseDateTimeForSort(rowB.inicioData, rowB.inicioHora);
      const fimA = parseDateTimeForSort(rowA.fimData, rowA.fimHora);
      const fimB = parseDateTimeForSort(rowB.fimData, rowB.fimHora);
      const usuarioA = rowA.usuario;
      const usuarioB = rowB.usuario;

      let comparison = 0;
      if (sortField === 'ordem') comparison = ordemA - ordemB;
      if (sortField === 'operacao') comparison = operacaoA - operacaoB;
      if (sortField === 'maquina') comparison = collator.compare(maquinaA, maquinaB);
      if (sortField === 'situacao') comparison = situacaoA - situacaoB;
      if (sortField === 'inicio') comparison = inicioA - inicioB;
      if (sortField === 'fim') comparison = fimA - fimB;
      if (sortField === 'usuario') comparison = collator.compare(usuarioA, usuarioB);

      return sortDirection === 'asc' ? comparison : comparison * -1;
    });

    return list;
  }, [rows, sortDirection, sortField]);

  const rowsFiltradas = useMemo(() => filterListByTerm(rowsOrdenadas, searchTerm), [rowsOrdenadas, searchTerm]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setSortField(field);
    setSortDirection('asc');
  };

  const carregar = useCallback(async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();

    if (!baseUrl || !token || !codigoEmpresa) {
      showToast('Sessão inválida para consultar preparação de máquina.', 'error');
      return;
    }

    setLoading(true);
    try {
      const [prepResp, maqResp] = await Promise.all([
        listPreparacaoMaquinaCall(baseUrl, token, {
          codigoEmpresa,
          numOrdem,
          dataInicio: dataInicio.trim(),
          dataFim: dataFim.trim(),
          numMaquina,
          situacaoOF: Number(situacaoApont || '99') || 99,
          usuario: GlobalConfig.getUsuario(),
        }),
        listaMaquinasCall(baseUrl, token),
      ]);

      if (!prepResp.succeeded) {
        setRows([]);
        showToast(getApiErrorMessage(prepResp, 'Erro ao carregar preparação de máquina.'), 'error');
      } else {
        setRows(getRows(prepResp.jsonBody || prepResp.data));
      }

      if (maqResp.succeeded) {
        setMaquinas(toMaquinaOptions(maqResp.jsonBody || maqResp.data));
      }
    } catch (error: any) {
      showToast(error?.message || 'Erro ao carregar preparação de máquina.', 'error');
    } finally {
      setLoading(false);
    }
  }, [dataFim, dataInicio, numMaquina, numOrdem, showToast, situacaoApont]);

  const handleApplyFiltros = useCallback(() => {
    const temDataInicio = Boolean(dataInicio.trim());
    const temDataFim = Boolean(dataFim.trim());
    const temMaquina = Boolean(numMaquina.trim());
    const temSituacao = situacaoApont.trim() !== '' && situacaoApont !== '99';
    const nextErrors: FiltroErrors = {};

    if (temDataInicio !== temDataFim) {
      nextErrors.dataInicio = 'Preencha Data início e Data fim juntas.';
      nextErrors.dataFim = 'Preencha Data início e Data fim juntas.';
    }

    if ((temMaquina || temSituacao) && !(temDataInicio && temDataFim)) {
      if (temMaquina) {
        nextErrors.numMaquina = 'Para filtrar por Máquina, informe Data início e Data fim.';
      }
      if (temSituacao) {
        nextErrors.situacaoApont = 'Para filtrar por Situação, informe Data início e Data fim.';
      }
      nextErrors.dataInicio = nextErrors.dataInicio || 'Data início é obrigatória para este filtro.';
      nextErrors.dataFim = nextErrors.dataFim || 'Data fim é obrigatória para este filtro.';
    }

    setFiltroErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setFiltroErrors({});
    setFiltrosOpen(false);
    void carregar();
  }, [carregar, dataFim, dataInicio, numMaquina, situacaoApont]);

  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    void carregar();
  }, [carregar]);

  const carregarFuncionariosModal = useCallback(async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const usuario = GlobalConfig.getUsuario();

    if (!baseUrl || !token || !usuario) return;

    try {
      const funcResp = await listaFuncionariosCall(baseUrl, token, usuario);
      const funcionariosPayload =
        (funcResp.jsonBody as any)?.listaFuncionarios ??
        (funcResp.data as any)?.listaFuncionarios ??
        funcResp.jsonBody ??
        funcResp.data;

      setFuncionarios(toFuncionarioOptions(funcionariosPayload));
    } catch {
      setFuncionarios([]);
    }
  }, []);

  useEffect(() => {
    if (!modalOpen && !finalizarOpen) return;
    void carregarFuncionariosModal();
  }, [carregarFuncionariosModal, finalizarOpen, modalOpen]);

  const handleBlurOF = useCallback(async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const ordem = form.numOrdem.trim();

    if (!baseUrl || !token || !codigoEmpresa || !ordem) return;

    try {
      const resp = await buscaOFCall(baseUrl, token, codigoEmpresa, ordem);

      if (!resp.succeeded) {
        setCodigoProduto('');
        setDescricaoPortugues('');
        showToast(getApiErrorMessage(resp, 'OF inválida.'), 'error');
        return;
      }

      const list = getRows(resp.jsonBody || resp.data);
      const data = list[0] ?? resp.jsonBody ?? resp.data;

      const produto = String(
        getFirstFilledValue(data, ['codigoProduto', 'codigo_produto', 'codigo_Produto', 'codigo_Prod']) ?? '',
      ).trim();
      const descricao = String(
        getFirstFilledValue(data, [
          'descricaoPortug',
          'descricao_portug',
          'descricao_Portug',
          'descricao_Produto',
          'descricao_produto',
          'descricao_Item',
        ]) ?? '',
      ).trim();

      setCodigoProduto(produto);
      setDescricaoPortugues(descricao);
    } catch (error: any) {
      showToast(error?.message || 'Erro ao validar OF.', 'error');
    }
  }, [form.numOrdem, showToast]);

  const handleSalvar = async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();

    if (!baseUrl || !token || !codigoEmpresa) {
      showToast('Sessão inválida para inclusão de preparação.', 'error');
      return;
    }

    const nextErrors: FormErrors = {};
    if (!form.numOrdem.trim()) {
      nextErrors.numOrdem = 'Número da OF é obrigatório.';
    }
    if (!form.numOperacao.trim()) {
      nextErrors.numOperacao = 'Operação é obrigatória.';
    }
    if (preparacaoCronometro && !form.numMaquina.trim()) {
      nextErrors.numMaquina = 'Máquina é obrigatória no modo cronômetro.';
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      const payload = {
        codigoEmpresa,
        numOrdem: form.numOrdem,
        numOperacao: Number(form.numOperacao) || 0,
        dataInicSetup: preparacaoCronometro ? '' : form.dataInicio,
        horaInicSetup: preparacaoCronometro ? '' : form.horaInicio,
        dataFimSetup: preparacaoCronometro ? '' : form.dataFim,
        horaFimSetup: preparacaoCronometro ? '' : form.horaFim,
        numRegistro: form.numRegistro,
        numMaquina: form.numMaquina,
        usuario: GlobalConfig.getUsuario(),
      };
      const resp = preparacaoCronometro
        ? await incluirPreparacaoMaquinaCronometroCall(baseUrl, token, payload)
        : await incluirPreparacaoMaquinaCall(baseUrl, token, payload);

      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Falha ao incluir preparação de máquina.'), 'error');
        return;
      }

      showToast(
        preparacaoCronometro
          ? 'Preparação de máquina iniciada em modo cronômetro com sucesso.'
          : 'Preparação de máquina incluída com sucesso.',
        'success',
      );
      setModalOpen(false);
      void carregar();
    } catch (error: any) {
      showToast(error?.message || 'Erro ao incluir preparação de máquina.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const abrirFinalizarCronometro = (row: any) => {
    const atual = resolvePreparacaoListRow(row);
    setFinalizarRow(row);
    setFinalizarNumRegistro(atual.numRegistro || '');
    setConfirmarCancelamento(false);
    setFinalizarOpen(true);
  };

  const abrirConsulta = (row: any) => {
    setDetalheRow(row);
    setConfirmarCancelamento(false);
    setDetalheOpen(true);
  };

  const handleFinalizarCronometro = async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();

    if (!baseUrl || !token || !codigoEmpresa || !finalizarRow) {
      showToast('Sessão inválida para finalizar preparação.', 'error');
      return;
    }

    const atual = resolvePreparacaoListRow(finalizarRow);
    setFinalizando(true);
    try {
      const resp = await finalizarPreparacaoMaquinaCronometroCall(baseUrl, token, {
        codigoEmpresa,
        numOrdem: atual.ordem !== '-' ? atual.ordem : '',
        numOperacao: Number(atual.operacao) || 0,
        numApont: atual.numApont,
        numRegistro: finalizarNumRegistro,
        numMaquina: atual.maquina !== '-' ? atual.maquina : '',
        usuario: GlobalConfig.getUsuario(),
      });

      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Falha ao finalizar preparação de máquina.'), 'error');
        return;
      }

      showToast('Preparação de máquina finalizada com sucesso.', 'success');
      setFinalizarOpen(false);
      setFinalizarRow(null);
      void carregar();
    } catch (error: any) {
      showToast(error?.message || 'Erro ao finalizar preparação de máquina.', 'error');
    } finally {
      setFinalizando(false);
    }
  };

  const podeCancelarPreparacao = (row: any) => {
    const atual = resolvePreparacaoListRow(row);
    return atual.numApont > 0 && (atual.situacaoCodigo === 0 || atual.situacaoCodigo === 2 || atual.situacaoCodigo === 3);
  };

  const handleCancelarPreparacao = async (row: any, origem: 'finalizar' | 'detalhe') => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();

    if (!baseUrl || !token || !codigoEmpresa || !row) {
      showToast('Sessão inválida para cancelar preparação.', 'error');
      return;
    }

    const atual = resolvePreparacaoListRow(row);
    setCancelando(true);
    try {
      const resp = await cancelarPreparacaoMaquinaCall(baseUrl, token, {
        codigoEmpresa,
        numApont: atual.numApont,
        numOrdem: Number(atual.ordem) || undefined,
        numOperacao: Number(atual.operacao) || undefined,
        usuario: GlobalConfig.getUsuario(),
      });

      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Falha ao cancelar preparação de máquina.'), 'error');
        return;
      }

      showToast('Preparação de máquina cancelada com sucesso.', 'success');
      setConfirmarCancelamento(false);
      if (origem === 'finalizar') {
        setFinalizarOpen(false);
        setFinalizarRow(null);
      } else {
        setDetalheOpen(false);
        setDetalheRow(null);
      }
      void carregar();
    } catch (error: any) {
      showToast(error?.message || 'Erro ao cancelar preparação de máquina.', 'error');
    } finally {
      setCancelando(false);
    }
  };

  const finalizarAtual = finalizarRow ? resolvePreparacaoListRow(finalizarRow) : null;
  const detalheAtual = detalheRow ? resolvePreparacaoListRow(detalheRow) : null;

  return (
    <main className="clientes-page list-layout-page">
      <section className="clientes-page__header">
        <div className="clientes-page__title-wrap">
          <button className="icon-button" type="button" onClick={() => navigate(ROUTES.home)} aria-label="Voltar">
            <IoArrowBack size={18} />
          </button>
          <div>
            <h1>Preparação de Máquina</h1>
            <p>Consulta e inclusão de preparação de máquinas.</p>
          </div>
        </div>
      </section>

      <section className="clientes-panel list-layout-panel">
        <div className="clientes-panel__top list-layout-panel__top">
          <div className="clientes-panel__summary">
            <strong>Total de registros</strong>
            <span>{rowsFiltradas.length} encontrados</span>
          </div>

          <div className="list-layout-controls">
            <ListSearchField
              value={searchTerm}
              onChange={setSearchTerm}
              mobileLabel="Preparação de Máquina"
              placeholder="Pesquisar na lista de preparações"
              className="preparacao-maquina-search"
            />

            <button
              className={`icon-button module-action-button${filtrosOpen ? ' module-action-button--primary' : ''}`}
              type="button"
              onClick={() => {
                setFiltroErrors({});
                setFiltrosOpen(true);
              }}
              title={filtrosOpen ? 'Ocultar filtros avançados' : 'Mostrar filtros avançados'}
              aria-label={filtrosOpen ? 'Ocultar filtros avançados' : 'Mostrar filtros avançados'}
            >
              <IoFilterOutline size={16} />
            </button>
            <button
              className="icon-button module-action-button"
              type="button"
              onClick={() => void carregar()}
              title="Atualizar"
              aria-label="Atualizar"
              disabled={loading}
            >
              <IoRefreshOutline size={16} />
            </button>
            <button
              className="icon-button module-action-button module-action-button--primary"
              type="button"
              onClick={() => {
                setForm({
                  numOrdem: '',
                  numMaquina: '',
                  numOperacao: '',
                  numRegistro: '',
                  dataInicio: formatToday(),
                  horaInicio: '',
                  dataFim: formatToday(),
                  horaFim: '',
                });
                setFormErrors({});
                setCodigoProduto('');
                setDescricaoPortugues('');
                setModalOpen(true);
              }}
              title="Incluir"
              aria-label="Incluir"
              disabled={loading}
            >
              <IoAddOutline size={16} />
            </button>
          </div>
        </div>

        <AdvancedFiltersPanel
          open={filtrosOpen}
          onClose={() => {
            setFiltroErrors({});
            setFiltrosOpen(false);
          }}
          onApply={handleApplyFiltros}
          applyDisabled={loading}
        >
          <div className="list-layout-extra-filters preparacao-maquina-extra-filters">
            <label className="list-layout-field list-layout-field--date">
              <span>Data início</span>
              <CustomDatePicker
                className={filtroErrors.dataInicio ? 'pcp-date-error' : undefined}
                value={dataInicio}
                onChange={(nextDate) => {
                  setDataInicio(nextDate);
                  if (filtroErrors.dataInicio) {
                    setFiltroErrors((prev) => ({ ...prev, dataInicio: undefined }));
                  }
                }}
              />
              <small
                className={`module-field-error preparacao-maquina-field__error-slot${
                  filtroErrors.dataInicio ? '' : ' preparacao-maquina-field__error-slot--empty'
                }`}
              >
                {filtroErrors.dataInicio || ' '}
              </small>
            </label>
            <label className="list-layout-field list-layout-field--date">
              <span>Data fim</span>
              <CustomDatePicker
                className={filtroErrors.dataFim ? 'pcp-date-error' : undefined}
                value={dataFim}
                onChange={(nextDate) => {
                  setDataFim(nextDate);
                  if (filtroErrors.dataFim) {
                    setFiltroErrors((prev) => ({ ...prev, dataFim: undefined }));
                  }
                }}
              />
              <small
                className={`module-field-error preparacao-maquina-field__error-slot${
                  filtroErrors.dataFim ? '' : ' preparacao-maquina-field__error-slot--empty'
                }`}
              >
                {filtroErrors.dataFim || ' '}
              </small>
            </label>

            <label className="list-layout-field list-layout-field--md">
              <span>Máquina</span>
              <SearchableSelect
                value={numMaquina}
                onChange={(nextValue) => {
                  setNumMaquina(nextValue);
                  if (filtroErrors.numMaquina) {
                    setFiltroErrors((prev) => ({ ...prev, numMaquina: undefined }));
                  }
                }}
                options={maquinaOptions}
                ariaLabel="Máquina"
                searchPlaceholder="Pesquisar máquina"
                className={filtroErrors.numMaquina ? 'is-error' : undefined}
              />
              <small
                className={`module-field-error preparacao-maquina-field__error-slot${
                  filtroErrors.numMaquina ? '' : ' preparacao-maquina-field__error-slot--empty'
                }`}
              >
                {filtroErrors.numMaquina || ' '}
              </small>
            </label>

            <label className="list-layout-field list-layout-field--md">
              <span>Situação</span>
              <SearchableSelect
                value={situacaoApont}
                onChange={(nextValue) => {
                  setSituacaoApont(nextValue || '99');
                  if (filtroErrors.situacaoApont) {
                    setFiltroErrors((prev) => ({ ...prev, situacaoApont: undefined }));
                  }
                }}
                options={situacaoApontOptions}
                ariaLabel="Situação do apontamento"
                searchPlaceholder="Pesquisar situação"
                className={filtroErrors.situacaoApont ? 'is-error' : undefined}
              />
              <small
                className={`module-field-error preparacao-maquina-field__error-slot${
                  filtroErrors.situacaoApont ? '' : ' preparacao-maquina-field__error-slot--empty'
                }`}
              >
                {filtroErrors.situacaoApont || ' '}
              </small>
            </label>

            <div className="preparacao-maquina-filters-separator" aria-hidden="true">
              ou
            </div>

            <label className="list-layout-field list-layout-field--md list-layout-field--clearable">
              <span>Número ordem</span>
              <div className="preparacao-maquina-field__input-wrap">
                <input value={numOrdem} onChange={(event) => setNumOrdem(event.target.value)} placeholder="Pesquisar número da ordem" />
                {numOrdem.trim() ? (
                  <button
                    type="button"
                    className="field-clear-button"
                    aria-label="Limpar número da ordem"
                    title="Limpar"
                    onClick={() => setNumOrdem('')}
                  >
                    <IoCloseCircleOutline size={16} />
                  </button>
                ) : null}
              </div>
              <small className="module-field-error preparacao-maquina-field__error-slot preparacao-maquina-field__error-slot--empty"> </small>
            </label>
          </div>
        </AdvancedFiltersPanel>

        <section className="module-table list-layout-table">
        {loading ? (
          <p className="module-empty">Carregando preparações...</p>
        ) : rowsFiltradas.length === 0 ? (
          <p className="module-empty">Nenhuma preparação encontrada.</p>
        ) : (
          <>
              <div className="data-cards-region">
                <DataListSortBar
                  options={[
                    { field: 'ordem', label: 'Ordem' },
                    { field: 'operacao', label: 'Operação' },
                    { field: 'maquina', label: 'Máquina' },
                    { field: 'situacao', label: 'Situação' },
                    { field: 'inicio', label: 'Início' },
                    { field: 'fim', label: 'Fim' },
                    { field: 'usuario', label: 'Usuário' },
                  ]}
                  active={sortField}
                  direction={sortDirection}
                  onSort={handleSort}
                />
                <DataList ariaLabel="Preparações de máquina">
                  {rowsFiltradas.map((row, index) => {
                    const current = resolvePreparacaoListRow(row);
                    const isCronometro = current.origemCodigo === 7;
                    const cronometroPendente =
                      isCronometro &&
                      (current.situacaoCodigo === 0 || current.situacaoCodigo === 2 || current.situacaoCodigo === 3);
                    const cronometroStatus = !isCronometro
                      ? null
                      : cronometroPendente
                        ? 'pendente'
                        : current.situacaoCodigo === 9
                          ? 'cancelado'
                          : 'concluido';
                    const situacao = getSituacaoApontLabel(current.situacaoCodigo);

                    return (
                      <DataListItem
                        key={`prep-${current.numApont || index}`}
                        code={current.ordem}
                        title={current.maquina}
                        subtitle={current.operacao ? `Operação ${current.operacao}` : undefined}
                        details={[
                          { label: 'Início', value: `${current.inicioData} ${current.inicioHora}`.trim() || '-' },
                          { label: 'Fim', value: `${current.fimData} ${current.fimHora}`.trim() || '-' },
                          { label: 'Usuário', value: current.usuario || '-' },
                        ]}
                        status={
                          cronometroStatus ? (
                            <StatusBadge
                              tone={
                                cronometroStatus === 'pendente'
                                  ? 'warning'
                                  : cronometroStatus === 'cancelado'
                                    ? 'neutral'
                                    : 'success'
                              }
                              title={
                                cronometroStatus === 'pendente'
                                  ? 'Preparação cronômetro pendente de finalização'
                                  : cronometroStatus === 'cancelado'
                                    ? 'Preparação cronômetro cancelada'
                                    : 'Preparação cronômetro concluída'
                              }
                            >
                              <IoTimeOutline size={13} aria-hidden="true" />
                              {cronometroStatus === 'pendente'
                                ? 'Pendente'
                                : cronometroStatus === 'cancelado'
                                  ? 'Cancelada'
                                  : 'Concluído'}
                            </StatusBadge>
                          ) : situacao ? (
                            <StatusBadge label={situacao} />
                          ) : null
                        }
                        onOpen={() => (cronometroPendente ? abrirFinalizarCronometro(row) : abrirConsulta(row))}
                      />
                    );
                  })}
                </DataList>
              </div>
          </>
        )}
        </section>
      </section>

      {modalOpen && (
        <section className="modal-backdrop" role="dialog" aria-modal="true">
          <article className="modal-card modal-card--wide preparacao-maquina-modal">
            <header className="modal-card__header">
              <h2>Nova preparação de máquina ({preparacaoCronometro ? 'Cronômetro' : 'Normal'})</h2>
              <ModalHeaderActions onClose={() => {
                  if (saving) return;
                  setModalOpen(false);
                }} />
            </header>

            <div className="form-grid-3">
              <div className="form-grid-3__full preparacao-maquina-modal__of-row">
                <label className="preparacao-maquina-modal__of-field">
                  <span>Número da OF</span>
                  <div className="pcp-modal-field pcp-modal-field--clearable">
                    <input
                      className={formErrors.numOrdem ? 'module-input-error' : ''}
                      value={form.numOrdem}
                      onChange={(event) => {
                        setForm((prev) => ({ ...prev, numOrdem: event.target.value }));
                        if (formErrors.numOrdem) setFormErrors((prev) => ({ ...prev, numOrdem: undefined }));
                        setCodigoProduto('');
                        setDescricaoPortugues('');
                      }}
                      onBlur={() => {
                        void handleBlurOF();
                      }}
                      aria-label="Número da OF"
                    />
                    {form.numOrdem.trim() ? (
                      <button
                        type="button"
                        className="field-clear-button"
                        aria-label="Limpar número da ordem"
                        title="Limpar"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, numOrdem: '' }));
                          setCodigoProduto('');
                          setDescricaoPortugues('');
                        }}
                      >
                        <IoCloseCircleOutline size={16} />
                      </button>
                    ) : null}
                  </div>
                  {formErrors.numOrdem ? <small className="module-field-error">{formErrors.numOrdem}</small> : null}
                </label>

                <label>
                  <span>Operação *</span>
                  <div className="pcp-modal-field pcp-modal-field--clearable">
                    <input
                      className={formErrors.numOperacao ? 'module-input-error' : ''}
                      value={form.numOperacao}
                      onChange={(event) => {
                        setForm((prev) => ({ ...prev, numOperacao: event.target.value }));
                        if (formErrors.numOperacao) setFormErrors((prev) => ({ ...prev, numOperacao: undefined }));
                      }}
                    />
                    {form.numOperacao.trim() ? (
                      <button
                        type="button"
                        className="field-clear-button"
                        aria-label="Limpar operação"
                        title="Limpar"
                        onClick={() => setForm((prev) => ({ ...prev, numOperacao: '' }))}
                      >
                        <IoCloseCircleOutline size={16} />
                      </button>
                    ) : null}
                  </div>
                  {formErrors.numOperacao ? <small className="module-field-error">{formErrors.numOperacao}</small> : null}
                </label>
              </div>

              <div className="form-grid-3__full apontamento-producao-modal__read-only">
                <span>Código Produto</span>
                <strong>{codigoProduto || '-'}</strong>
              </div>

              <div className="form-grid-3__full apontamento-producao-modal__read-only">
                <span>Descrição em Português</span>
                <strong>{descricaoPortugues || '-'}</strong>
              </div>

              <div className="form-grid-3__full preparacao-maquina-modal__maquina-func-row">
                <label>
                  <span>Máquina{preparacaoCronometro ? ' *' : ''}</span>
                  <SearchableSelect
                    value={form.numMaquina}
                    onChange={(nextValue) => {
                      setForm((prev) => ({ ...prev, numMaquina: nextValue }));
                      if (formErrors.numMaquina) setFormErrors((prev) => ({ ...prev, numMaquina: undefined }));
                    }}
                    options={maquinaOptions}
                    ariaLabel="Máquina"
                    searchPlaceholder="Pesquisar máquina"
                    className={formErrors.numMaquina ? 'is-error' : undefined}
                  />
                  {formErrors.numMaquina ? <small className="module-field-error">{formErrors.numMaquina}</small> : null}
                </label>

                <label>
                  <span>Funcionário</span>
                  <SearchableSelect
                    value={form.numRegistro}
                    onChange={(nextValue) => setForm((prev) => ({ ...prev, numRegistro: nextValue }))}
                    options={funcionarioOptions}
                    ariaLabel="Funcionário"
                    searchPlaceholder="Pesquisar funcionário"
                  />
                </label>
              </div>

              {!preparacaoCronometro ? (
                <>
                  <label>
                    <span>Data início</span>
                    <CustomDatePicker
                      value={form.dataInicio}
                      onChange={(nextDate) => setForm((prev) => ({ ...prev, dataInicio: nextDate }))}
                    />
                  </label>
                  <label>
                    <span>Hora início</span>
                    <CustomTimePicker value={form.horaInicio} onChange={(nextValue) => setForm((prev) => ({ ...prev, horaInicio: nextValue }))} />
                  </label>
                  <label>
                    <span>Data fim</span>
                    <CustomDatePicker
                      value={form.dataFim}
                      onChange={(nextDate) => setForm((prev) => ({ ...prev, dataFim: nextDate }))}
                    />
                  </label>
                  <label>
                    <span>Hora fim</span>
                    <CustomTimePicker value={form.horaFim} onChange={(nextValue) => setForm((prev) => ({ ...prev, horaFim: nextValue }))} />
                  </label>
                </>
              ) : (
                <div className="form-grid-3__full">
                  <p className="module-empty">
                    Modo cronômetro: a data e hora de início serão registradas automaticamente no momento da confirmação. Para finalizar, clique na preparação pendente na listagem.
                  </p>
                </div>
              )}
            </div>

            <div className="form-actions">
              <button className="secondary-button modal-card__close" type="button" onClick={() => setModalOpen(false)}>
                Cancelar
              </button>
              <button className="primary-button" type="button" onClick={() => void handleSalvar()} disabled={saving}>
                {saving ? 'Salvando...' : preparacaoCronometro ? 'Iniciar preparação' : 'Incluir preparação'}
              </button>
            </div>
          </article>
        </section>
      )}

      {finalizarOpen && finalizarRow && finalizarAtual && (
        <section className="modal-backdrop" role="dialog" aria-modal="true">
          <article className="modal-card preparacao-maquina-modal">
            <header className="modal-card__header">
              <h2>Finalizar Preparação Cronômetro</h2>
              <ModalHeaderActions
                onClose={() => {
                  if (finalizando || cancelando) return;
                  setConfirmarCancelamento(false);
                  setFinalizarOpen(false);
                  setFinalizarRow(null);
                }}
                expandable={false}
              />
            </header>

            <div className="form-grid-3">
              <div className="apontamento-producao-modal__read-only">
                <span>OF</span>
                <strong>{finalizarAtual.ordem}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Operação</span>
                <strong>{finalizarAtual.operacao}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Máquina</span>
                <strong>{finalizarAtual.maquina}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Data início</span>
                <strong>{finalizarAtual.inicioData || '-'}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Hora início</span>
                <strong>{finalizarAtual.inicioHora || '-'}</strong>
              </div>
              <label className="form-grid-3__full">
                <span>Funcionário</span>
                <SearchableSelect
                  value={finalizarNumRegistro}
                  onChange={setFinalizarNumRegistro}
                  options={funcionarioOptions}
                  ariaLabel="Funcionário"
                  searchPlaceholder="Pesquisar funcionário"
                />
              </label>
            </div>

            <div className="form-actions">
              <button
                className="secondary-button modal-card__close"
                type="button"
                disabled={finalizando || cancelando}
                onClick={() => {
                  setConfirmarCancelamento(false);
                  setFinalizarOpen(false);
                  setFinalizarRow(null);
                }}
              >
                Voltar
              </button>
              {podeCancelarPreparacao(finalizarRow) && !confirmarCancelamento && (
                <button
                  className="secondary-button"
                  type="button"
                  style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                  disabled={finalizando || cancelando}
                  onClick={() => setConfirmarCancelamento(true)}
                >
                  Cancelar preparação
                </button>
              )}
              {podeCancelarPreparacao(finalizarRow) && confirmarCancelamento && (
                <button
                  className="primary-button"
                  type="button"
                  style={{ backgroundColor: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                  disabled={finalizando || cancelando}
                  onClick={() => void handleCancelarPreparacao(finalizarRow, 'finalizar')}
                >
                  {cancelando ? 'Cancelando...' : 'Confirmar cancelamento'}
                </button>
              )}
              <button
                className="primary-button"
                type="button"
                onClick={() => void handleFinalizarCronometro()}
                disabled={finalizando || cancelando}
              >
                {finalizando ? 'Finalizando...' : 'Finalizar'}
              </button>
            </div>
          </article>
        </section>
      )}

      {detalheOpen && detalheRow && detalheAtual && (
        <section className="modal-backdrop" role="dialog" aria-modal="true">
          <article className="modal-card preparacao-maquina-modal">
            <header className="modal-card__header">
              <h2>Consulta de Preparação de Máquina</h2>
              <ModalHeaderActions
                onClose={() => {
                  setConfirmarCancelamento(false);
                  setDetalheOpen(false);
                  setDetalheRow(null);
                }}
                expandable={false}
              />
            </header>

            <div className="form-grid-3">
              <div className="apontamento-producao-modal__read-only">
                <span>OF</span>
                <strong>{detalheAtual.ordem}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Operação</span>
                <strong>{detalheAtual.operacao}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Máquina</span>
                <strong>{detalheAtual.maquina}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Data início</span>
                <strong>{detalheAtual.inicioData || '-'}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Hora início</span>
                <strong>{detalheAtual.inicioHora || '-'}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Data fim</span>
                <strong>{detalheAtual.fimData || '-'}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Hora fim</span>
                <strong>{detalheAtual.fimHora || '-'}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Usuário</span>
                <strong>{detalheAtual.usuario || '-'}</strong>
              </div>
              <div className="apontamento-producao-modal__read-only">
                <span>Situação</span>
                <strong>{getSituacaoApontLabel(detalheAtual.situacaoCodigo)}</strong>
              </div>
            </div>

            <div className="form-actions">
              {podeCancelarPreparacao(detalheRow) && !confirmarCancelamento && (
                <button
                  className="secondary-button"
                  type="button"
                  style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                  disabled={cancelando}
                  onClick={() => setConfirmarCancelamento(true)}
                >
                  Cancelar preparação
                </button>
              )}
              {podeCancelarPreparacao(detalheRow) && confirmarCancelamento && (
                <button
                  className="primary-button"
                  type="button"
                  style={{ backgroundColor: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                  disabled={cancelando}
                  onClick={() => void handleCancelarPreparacao(detalheRow, 'detalhe')}
                >
                  {cancelando ? 'Cancelando...' : 'Confirmar cancelamento'}
                </button>
              )}
              <button
                className="secondary-button modal-card__close"
                type="button"
                disabled={cancelando}
                onClick={() => {
                  setConfirmarCancelamento(false);
                  setDetalheOpen(false);
                  setDetalheRow(null);
                }}
              >
                Fechar
              </button>
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
