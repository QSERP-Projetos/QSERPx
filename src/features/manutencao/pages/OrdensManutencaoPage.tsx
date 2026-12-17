import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IoAddOutline,
  IoArrowBack,
  IoCloseCircleOutline,
  IoFilterOutline,
  IoRefreshOutline,
} from 'react-icons/io5';
import { ROUTES } from '../../../constants/routes';
import { useToast } from '../../../contexts/ToastContext';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { GlobalConfig } from '../../../services/globalConfig';
import {
  acoesUsuariosCall,
  cancelarOrdemManutApontamentoCall,
  finalizarOrdemManutApontamentoCall,
  incluirOrdemManutApontamentoCall,
  incluirOrdemManutCall,
  listAtividadesManutCall,
  listOrdemManutApontamentosCall,
  listOrdensManutCall,
  listaFuncionariosCall,
  listaMaquinasEquipamentosCall,
  obterUsuariosTransacoesSistemaAcaoCall,
} from '../../../services/apiCalls';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { ListSearchField } from '../../../components/ListSearchField';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';

type SelectOption = {
  value: string;
  label: string;
};

type FormErrors = {
  numIdent?: string;
  motivoAbertura?: string;
};

type FiltroErrors = {
  dataInicio?: string;
  dataFim?: string;
  situacao?: string;
};

type SortField = 'om' | 'maquina' | 'abertura' | 'prioridade';
type SortDirection = 'asc' | 'desc';

const PRIORIDADE_OPTIONS: SelectOption[] = [
  { value: '1', label: 'Baixa' },
  { value: '2', label: 'Média' },
  { value: '3', label: 'Alta' },
];

const SITUACAO_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todas' },
  { value: '0', label: 'Pendente' },
  { value: '1', label: 'Impresso' },
  { value: '2', label: 'Em execução' },
  { value: '6', label: 'Finalizada' },
  { value: '8', label: 'Encerrada' },
  { value: '9', label: 'Cancelada' },
];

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

const toMaquinaOptions = (rows: any[]): SelectOption[] => {
  return rows
    .map((row) => {
      const numIdent = String(row?.num_Ident ?? row?.num_ident ?? '').trim();
      const descricao = String(row?.descricao_Portug ?? row?.descricao_portug ?? '').trim();
      if (!numIdent) return null;
      return {
        value: numIdent,
        label: descricao ? `${numIdent} - ${descricao}` : numIdent,
      };
    })
    .filter((item): item is SelectOption => Boolean(item));
};

const parseDateTimeForSort = (dateValue: any, timeValue: any) => {
  const dateMatch = String(dateValue ?? '')
    .trim()
    .match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/);

  if (!dateMatch) return 0;

  const year = dateMatch[3].length === 2 ? 2000 + Number(dateMatch[3]) : Number(dateMatch[3]);
  const timeMatch = String(timeValue ?? '')
    .trim()
    .match(/^(\d{2}):(\d{2})/);

  const hour = timeMatch ? Number(timeMatch[1]) : 0;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;
  const date = new Date(year, Number(dateMatch[2]) - 1, Number(dateMatch[1]), hour, minute, 0, 0);
  return Number.isFinite(date.getTime()) ? date.getTime() : 0;
};

const obterDescricaoOrigemManut = (origem: any) => {
  const code = Number(origem);
  if (code === 1) return 'Manual/Planejada';
  if (code === 2) return 'Corretiva';
  if (code === 3) return 'Plano';
  return '-';
};

const prioridadePeso = (value: any) => {
  const normalized = String(value ?? '').trim();
  if (normalized === '1') return 1;
  if (normalized === '2') return 2;
  if (normalized === '3') return 3;
  return 99;
};

const getSituacaoOrdemCodigo = (row: any) => {
  const raw = row?.situacao_Ordem ?? row?.situacao_ordem ?? row?.situacaoOrdem ?? row?.situacao ?? row?.status ?? '';
  const normalized = String(raw ?? '').trim();

  if (/^\d+$/.test(normalized)) return normalized;

  const text = normalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (text === 'pendente') return '0';
  if (text === 'impresso') return '1';
  if (text === 'em execucao') return '2';
  if (text === 'finalizada') return '6';
  if (text === 'encerrada') return '8';
  if (text === 'cancelada') return '9';

  return '';
};

const obterDescricaoSituacaoOrdemManut = (situacaoOrdem: any) => {
  const codigo = String(situacaoOrdem ?? '').trim();

  if (codigo === '0') return 'Pendente';
  if (codigo === '1') return 'Impresso';
  if (codigo === '2') return 'Em execução';
  if (codigo === '6') return 'Finalizada';
  if (codigo === '8') return 'Encerrada';
  if (codigo === '9') return 'Cancelada';
  return '';
};

const obterCodigoSituacaoOrdemManut = (situacaoOrdem: string) => {
  const normalized = String(situacaoOrdem ?? '').trim();

  if (!normalized) return 99;
  if (/^\d+$/.test(normalized)) return Number(normalized);

  const text = normalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (text === 'pendente') return 0;
  if (text === 'impresso') return 1;
  if (text === 'em execucao') return 2;
  if (text === 'finalizada') return 6;
  if (text === 'encerrada') return 8;
  if (text === 'cancelada') return 9;
  if (text === 'todas') return 99;

  return 99;
};

const situacaoBadgeClass = (value: any) => {
  const codigo = String(value ?? '').trim();

  if (codigo === '0') return 'warning';
  if (codigo === '1') return 'info';
  if (codigo === '2') return 'muted';
  if (codigo === '6') return 'success';
  if (codigo === '8') return 'success';
  if (codigo === '9') return 'danger';
  return 'muted';
};

const prioridadeTextoClass = (value: any) => {
  const normalized = String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (normalized === '1' || normalized === 'baixa') return 'success';
  if (normalized === '2' || normalized === 'media') return 'warning';
  if (normalized === '3' || normalized === 'alta') return 'danger';
  return 'muted';
};

export function OrdensManutencaoPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [numOrdem, setNumOrdem] = useState('');
  const [dataInicio, setDataInicio] = useState(formatToday());
  const [dataFim, setDataFim] = useState(formatToday());
  const [situacao, setSituacao] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroErrors, setFiltroErrors] = useState<FiltroErrors>({});

  const [rows, setRows] = useState<any[]>([]);

  const [maquinas, setMaquinas] = useState<SelectOption[]>([]);

  const [incluirOpen, setIncluirOpen] = useState(false);
  const [detalhesOpen, setDetalhesOpen] = useState(false);
  const [selecionado, setSelecionado] = useState<any>(null);
  const [sortField, setSortField] = useState<SortField>('om');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [filtrosOpen, setFiltrosOpen] = useState(false);
  const initialLoadRef = useRef(false);

  const [atividades, setAtividades] = useState<SelectOption[]>([]);
  const [tecnicos, setTecnicos] = useState<SelectOption[]>([]);
  const [apontamentosOM, setApontamentosOM] = useState<any[]>([]);
  const [loadingApont, setLoadingApont] = useState(false);
  const [novoApontOpen, setNovoApontOpen] = useState(false);
  const [savingApont, setSavingApont] = useState(false);
  const [confirmCancelarApont, setConfirmCancelarApont] = useState<number | null>(null);
  const [apontForm, setApontForm] = useState({
    codigoAtividade: '',
    numRegistroTecnico: '',
    modoCronometro: false,
    dataInicio: formatToday(),
    horaInicio: '',
    dataFim: formatToday(),
    horaFim: '',
    descricaoManutencao: '',
    observacoesApont: '',
    finalizarOM: false,
  });
  const [finalizandoApontRow, setFinalizandoApontRow] = useState<any | null>(null);
  const [finalizarApontForm, setFinalizarApontForm] = useState({
    descricaoManutencao: '',
    observacoesApont: '',
    finalizarOM: false,
  });

  const [form, setForm] = useState({
    numIdent: '',
    motivoAbertura: '',
    prioridade: '1',
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const rowsOrdenadas = useMemo(() => {
    const list = [...rows];
    const collator = new Intl.Collator('pt-BR');

    list.sort((a, b) => {
      const ordemA = Number(a?.num_Ordem ?? a?.num_ordem ?? 0);
      const ordemB = Number(b?.num_Ordem ?? b?.num_ordem ?? 0);
      const maquinaA = `${String(a?.num_Ident ?? a?.num_ident ?? '-')} ${String(a?.descricao_Portug ?? a?.descricao_portug ?? '-')}`;
      const maquinaB = `${String(b?.num_Ident ?? b?.num_ident ?? '-')} ${String(b?.descricao_Portug ?? b?.descricao_portug ?? '-')}`;
      const aberturaA = parseDateTimeForSort(a?.data_Abertura ?? a?.data_abertura ?? '', a?.hora_Abertura ?? a?.hora_abertura ?? '');
      const aberturaB = parseDateTimeForSort(b?.data_Abertura ?? b?.data_abertura ?? '', b?.hora_Abertura ?? b?.hora_abertura ?? '');
      const prioridadeA = prioridadePeso(a?.prioridade);
      const prioridadeB = prioridadePeso(b?.prioridade);

      let comparison = 0;
      if (sortField === 'om') comparison = ordemA - ordemB;
      if (sortField === 'maquina') comparison = collator.compare(maquinaA, maquinaB);
      if (sortField === 'abertura') comparison = aberturaA - aberturaB;
      if (sortField === 'prioridade') comparison = prioridadeA - prioridadeB;

      return sortDirection === 'asc' ? comparison : comparison * -1;
    });

    return list;
  }, [rows, sortDirection, sortField]);

  const rowsFiltradas = useMemo(() => {
    const rowsComSituacaoBusca = rowsOrdenadas.map((row) => ({
      ...row,
      situacaoDescricaoBusca: obterDescricaoSituacaoOrdemManut(getSituacaoOrdemCodigo(row)),
    }));

    return filterListByTerm(rowsComSituacaoBusca, searchTerm);
  }, [rowsOrdenadas, searchTerm]);

  const totalOrdens = useMemo(() => rowsFiltradas.length, [rowsFiltradas]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setSortField(field);
    setSortDirection('asc');
  };

  const carregarMaquinas = useCallback(async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();

    if (!baseUrl || !token) return;

    const resp = await listaMaquinasEquipamentosCall(baseUrl, token);
    setMaquinas(toMaquinaOptions(getRows(resp.jsonBody || resp.data)));
  }, []);

  const carregarOrdens = useCallback(async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();

    if (!baseUrl || !token || !codigoEmpresa) {
      showToast('Informações de sessão não encontradas.', 'error');
      return;
    }

    setLoading(true);
    try {
      const resp = await listOrdensManutCall(baseUrl, token, {
        tipo: 2,
        codigoEmpresa,
        numOrdem,
        numIdent: '',
        dataInicio,
        dataFim,
        situacaoOrdem: obterCodigoSituacaoOrdemManut(situacao),
      });

      setRows(getRows(resp.jsonBody || resp.data));
    } catch (error: any) {
      showToast(error?.message || 'Erro ao carregar ordens de manutenção.', 'error');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [dataFim, dataInicio, numOrdem, showToast, situacao]);

  const carregarApoioApontamento = useCallback(async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const usuario = GlobalConfig.getUsuario();
    if (!baseUrl || !token) return;

    try {
      const [ativResp, funcResp] = await Promise.all([
        listAtividadesManutCall(baseUrl, token, true),
        usuario ? listaFuncionariosCall(baseUrl, token, usuario) : Promise.resolve({ succeeded: false } as any),
      ]);

      const ativList = getRows(ativResp.jsonBody || ativResp.data)
        .map((a: any) => {
          const val = String(a?.codigo_Atividade ?? a?.Codigo_Atividade ?? '').trim();
          const desc = String(a?.descricao_Atividade ?? a?.Descricao_Atividade ?? '').trim();
          return val ? { value: val, label: desc ? `${val} - ${desc}` : val } : null;
        })
        .filter((x: any): x is SelectOption => Boolean(x));
      setAtividades(ativList);

      const funcPayload = (funcResp?.jsonBody as any)?.listaFuncionarios ?? (funcResp?.data as any)?.listaFuncionarios ?? funcResp?.jsonBody ?? funcResp?.data;
      const funcList = getRows(funcPayload)
        .map((f: any) => {
          const val = String(f?.num_Registro ?? f?.num_registro ?? f?.codigo_Funcionario ?? '').trim();
          const nome = String(f?.nome_Func ?? f?.nome_func ?? f?.nome ?? '').trim();
          return val ? { value: val, label: nome ? `${val} - ${nome}` : val } : null;
        })
        .filter((x: any): x is SelectOption => Boolean(x));
      setTecnicos(funcList);
    } catch {
      // Mantem tela funcional mesmo sem apoio carregado
    }
  }, []);

  const carregarApontamentosOM = useCallback(async (ordemRow: any) => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const numOrdemStr = String(ordemRow?.num_Ordem ?? ordemRow?.num_ordem ?? '').trim();
    if (!baseUrl || !token || !codigoEmpresa || !numOrdemStr) return;

    setLoadingApont(true);
    try {
      const resp = await listOrdemManutApontamentosCall(baseUrl, token, {
        codigoEmpresa,
        numOrdem: Number(numOrdemStr) || numOrdemStr,
      });
      setApontamentosOM(getRows(resp.jsonBody || resp.data));
    } catch {
      setApontamentosOM([]);
    } finally {
      setLoadingApont(false);
    }
  }, []);

  const abrirDetalhesOM = useCallback(
    (row: any) => {
      setSelecionado(row);
      setDetalhesOpen(true);
      setNovoApontOpen(false);
      setFinalizandoApontRow(null);
      setConfirmCancelarApont(null);
      void carregarApoioApontamento();
      void carregarApontamentosOM(row);
    },
    [carregarApoioApontamento, carregarApontamentosOM],
  );

  const handleSalvarApontamento = async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const usuario = GlobalConfig.getUsuario();
    const numOrdemVal = Number(selecionado?.num_Ordem ?? selecionado?.num_ordem ?? 0);

    if (!baseUrl || !token || !codigoEmpresa || !numOrdemVal) return;
    if (!apontForm.codigoAtividade) {
      showToast('Selecione a atividade de manutenção.', 'error');
      return;
    }

    setSavingApont(true);
    try {
      const resp = await incluirOrdemManutApontamentoCall(baseUrl, token, {
        codigoEmpresa,
        numOrdem: numOrdemVal,
        codigoAtividade: Number(apontForm.codigoAtividade),
        numRegistroTecnico: apontForm.numRegistroTecnico,
        dataInicio: apontForm.modoCronometro ? '' : apontForm.dataInicio,
        horaInicio: apontForm.modoCronometro ? '' : apontForm.horaInicio,
        dataFim: apontForm.modoCronometro ? '' : apontForm.dataFim,
        horaFim: apontForm.modoCronometro ? '' : apontForm.horaFim,
        descricaoManutencao: apontForm.descricaoManutencao,
        observacoesApont: apontForm.observacoesApont,
        apontadoPor: usuario || 'SISTEMA',
        cronometro: apontForm.modoCronometro,
        finalizarOM: apontForm.modoCronometro ? false : apontForm.finalizarOM,
      });

      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Falha ao gravar apontamento de manutenção.'), 'error');
        return;
      }

      showToast(
        apontForm.modoCronometro ? 'Apontamento iniciado em cronômetro!' : 'Apontamento de manutenção registrado!',
        'success',
      );
      setNovoApontOpen(false);
      await Promise.all([carregarApontamentosOM(selecionado), carregarOrdens()]);
    } catch (error: any) {
      showToast(error?.message || 'Erro ao gravar apontamento.', 'error');
    } finally {
      setSavingApont(false);
    }
  };

  const handleFinalizarApontamento = async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const usuario = GlobalConfig.getUsuario();
    const numOrdemVal = Number(selecionado?.num_Ordem ?? selecionado?.num_ordem ?? 0);
    const numApontVal = Number(finalizandoApontRow?.num_Apont ?? finalizandoApontRow?.numApont ?? 0);

    if (!baseUrl || !token || !codigoEmpresa || !numOrdemVal || !numApontVal) return;

    setSavingApont(true);
    try {
      const resp = await finalizarOrdemManutApontamentoCall(baseUrl, token, {
        codigoEmpresa,
        numOrdem: numOrdemVal,
        numApont: numApontVal,
        descricaoManutencao: finalizarApontForm.descricaoManutencao,
        observacoesApont: finalizarApontForm.observacoesApont,
        usuario: usuario || 'SISTEMA',
        finalizarOM: finalizarApontForm.finalizarOM,
      });

      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Falha ao finalizar apontamento.'), 'error');
        return;
      }

      showToast('Apontamento finalizado com sucesso!', 'success');
      setFinalizandoApontRow(null);
      await Promise.all([carregarApontamentosOM(selecionado), carregarOrdens()]);
    } catch (error: any) {
      showToast(error?.message || 'Erro ao finalizar apontamento.', 'error');
    } finally {
      setSavingApont(false);
    }
  };

  const handleCancelarApontamento = async (numApontVal: number) => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const usuario = GlobalConfig.getUsuario();
    const numOrdemVal = Number(selecionado?.num_Ordem ?? selecionado?.num_ordem ?? 0);

    if (!baseUrl || !token || !codigoEmpresa || !numOrdemVal || !numApontVal) return;

    setSavingApont(true);
    try {
      const resp = await cancelarOrdemManutApontamentoCall(baseUrl, token, {
        codigoEmpresa,
        numOrdem: numOrdemVal,
        numApont: numApontVal,
        usuario: usuario || 'SISTEMA',
      });
      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Falha ao cancelar apontamento.'), 'error');
        return;
      }

      showToast('Apontamento cancelado.', 'success');
      setConfirmCancelarApont(null);
      await Promise.all([carregarApontamentosOM(selecionado), carregarOrdens()]);
    } catch (error: any) {
      showToast(error?.message || 'Erro ao cancelar apontamento.', 'error');
    } finally {
      setSavingApont(false);
    }
  };

  const handleApplyFiltros = useCallback(() => {
    const temDataInicio = Boolean(dataInicio.trim());
    const temDataFim = Boolean(dataFim.trim());
    const temSituacao = Boolean(situacao.trim());
    const nextErrors: FiltroErrors = {};

    if (temDataInicio !== temDataFim) {
      nextErrors.dataInicio = 'Preencha Data início e Data fim juntas.';
      nextErrors.dataFim = 'Preencha Data início e Data fim juntas.';
    }

    if (temSituacao && !(temDataInicio && temDataFim)) {
      nextErrors.situacao = 'Para filtrar por Situação, informe Data início e Data fim.';
      nextErrors.dataInicio = nextErrors.dataInicio || 'Data início é obrigatória ao filtrar por Situação.';
      nextErrors.dataFim = nextErrors.dataFim || 'Data fim é obrigatória ao filtrar por Situação.';
    }

    setFiltroErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setFiltroErrors({});
    setFiltrosOpen(false);
    void carregarOrdens();
  }, [carregarOrdens, dataFim, dataInicio, situacao]);

  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    void carregarOrdens();
    void carregarMaquinas();
  }, [carregarMaquinas, carregarOrdens]);

  const abrirInclusao = async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const usuario = GlobalConfig.getUsuario();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const idSessao = GlobalConfig.getIdSessaoUsuario();

    if (!baseUrl || !token || !usuario || !codigoEmpresa) {
      showToast('Informações de sessão não encontradas.', 'error');
      return;
    }

    try {
      await acoesUsuariosCall(baseUrl, token, {
        codigoEmpresa,
        idSessao: idSessao ?? undefined,
        codigoUsuario: usuario,
      });

      const permissionResp = await obterUsuariosTransacoesSistemaAcaoCall(baseUrl, token, usuario, '25', '13');
      if (!permissionResp.succeeded) {
        showToast('Você não possui permissão para incluir manutenção.', 'error');
        return;
      }

      setForm({
        numIdent: '',
        motivoAbertura: '',
        prioridade: '1',
      });
      setFormErrors({});
      setIncluirOpen(true);
    } catch (error: any) {
      showToast(error?.message || 'Erro ao validar permissão para inclusão.', 'error');
    }
  };

  const salvarOrdem = async () => {
    const baseUrl = GlobalConfig.getBaseUrl();
    const token = GlobalConfig.getJwToken();
    const usuario = GlobalConfig.getUsuario();
    const codigoEmpresa = GlobalConfig.getCodEmpresa();
    const idSessao = GlobalConfig.getIdSessaoUsuario();

    if (!baseUrl || !token || !usuario || !codigoEmpresa) {
      showToast('Informações de sessão não encontradas.', 'error');
      return;
    }

    const nextErrors: FormErrors = {};
    if (!form.numIdent) {
      nextErrors.numIdent = 'Máquina é obrigatória.';
    }

    if (!form.motivoAbertura.trim()) {
      nextErrors.motivoAbertura = 'Motivo é obrigatório.';
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      await acoesUsuariosCall(baseUrl, token, {
        codigoEmpresa,
        idSessao: idSessao ?? undefined,
        codigoUsuario: usuario,
      });

      const resp = await incluirOrdemManutCall(baseUrl, token, {
        codigoEmpresa,
        numIdent: form.numIdent,
        abertoPor: usuario,
        motivoAbertura: form.motivoAbertura.trim(),
        prioridade: form.prioridade,
      });

      if (!resp.succeeded) {
        showToast(getApiErrorMessage(resp, 'Não foi possível incluir a ordem de manutenção.'), 'error');
        return;
      }

      showToast('Ordem de manutenção incluída com sucesso.', 'success');
      setIncluirOpen(false);
      await carregarOrdens();
    } catch (error: any) {
      showToast(error?.message || 'Erro ao incluir ordem de manutenção.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const prioridadeLabel = (value: any) => {
    const normalized = String(value ?? '').trim();
    if (normalized === '1') return 'Baixa';
    if (normalized === '2') return 'Média';
    if (normalized === '3') return 'Alta';
    return normalized || '-';
  };

  return (
    <main className="clientes-page list-layout-page ordens-manutencao-page">
      <section className="clientes-page__header">
        <div className="clientes-page__title-wrap">
          <button className="icon-button" type="button" onClick={() => navigate(ROUTES.home)} aria-label="Voltar">
            <IoArrowBack size={18} />
          </button>
          <div>
            <h1>Ordens de Manutenção</h1>
            <p>Consulta e abertura de ordens de manutenção.</p>
          </div>
        </div>
      </section>

      <section className="clientes-panel list-layout-panel ordens-manutencao-panel">
        <div className="clientes-panel__top list-layout-panel__top ordens-manutencao-panel__top">
          <div className="clientes-panel__summary">
            <strong>Total de registros</strong>
            <span>{totalOrdens} encontrados</span>
          </div>

          <div className="list-layout-controls ordens-manutencao-controls">
            <ListSearchField
              value={searchTerm}
              onChange={setSearchTerm}
              mobileLabel="Ordens de Manutenção"
              placeholder="Pesquisar na lista de OMs"
              className="ordens-manutencao-search"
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
              onClick={() => void carregarOrdens()}
              title="Atualizar"
              aria-label="Atualizar"
              disabled={loading}
            >
              <IoRefreshOutline size={16} />
            </button>
            <button
              className="icon-button module-action-button module-action-button--primary"
              type="button"
              onClick={() => void abrirInclusao()}
              title="Nova OM"
              aria-label="Nova OM"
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
          <div className="list-layout-extra-filters ordens-manutencao-extra-filters">
            <label className="ordens-manutencao-field ordens-manutencao-field--date">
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
                className={`module-field-error ordens-manutencao-field__error-slot${
                  filtroErrors.dataInicio ? '' : ' ordens-manutencao-field__error-slot--empty'
                }`}
              >
                {filtroErrors.dataInicio || ' '}
              </small>
            </label>
            <label className="ordens-manutencao-field ordens-manutencao-field--date">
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
                className={`module-field-error ordens-manutencao-field__error-slot${
                  filtroErrors.dataFim ? '' : ' ordens-manutencao-field__error-slot--empty'
                }`}
              >
                {filtroErrors.dataFim || ' '}
              </small>
            </label>

            <label className="ordens-manutencao-field ordens-manutencao-field--situacao">
              <span>Situação</span>
              <SearchableSelect
                value={situacao}
                onChange={(nextValue) => {
                  setSituacao(nextValue);
                  if (filtroErrors.situacao) {
                    setFiltroErrors((prev) => ({ ...prev, situacao: undefined }));
                  }
                }}
                options={SITUACAO_FILTER_OPTIONS}
                ariaLabel="Situação"
                searchPlaceholder="Pesquisar situação"
                className={filtroErrors.situacao ? 'is-error' : undefined}
              />
              <small
                className={`module-field-error ordens-manutencao-field__error-slot${
                  filtroErrors.situacao ? '' : ' ordens-manutencao-field__error-slot--empty'
                }`}
              >
                {filtroErrors.situacao || ' '}
              </small>
            </label>

            <div className="ordens-manutencao-filters-separator" aria-hidden="true">
              ou
            </div>

            <label className="ordens-manutencao-field ordens-manutencao-field--num ordens-manutencao-field--clearable">
              <span>Número OM</span>
              <div className="ordens-manutencao-field__input-wrap">
                <input value={numOrdem} onChange={(event) => setNumOrdem(event.target.value)} placeholder="Pesquisar número da OM" />
                {numOrdem.trim() ? (
                  <button
                    type="button"
                    className="field-clear-button"
                    aria-label="Limpar número da OM"
                    title="Limpar"
                    onClick={() => setNumOrdem('')}
                  >
                    <IoCloseCircleOutline size={16} />
                  </button>
                ) : null}
              </div>
              <small className="module-field-error ordens-manutencao-field__error-slot ordens-manutencao-field__error-slot--empty"> </small>
            </label>
          </div>
        </AdvancedFiltersPanel>

        <section className="module-table list-layout-table ordens-manutencao-table">
        {loading ? (
          <p className="module-empty">Carregando ordens...</p>
        ) : rowsFiltradas.length === 0 ? (
          <p className="module-empty">Nenhuma ordem encontrada.</p>
        ) : (
          <>
              <div className="data-cards-region">
                <DataListSortBar
                  options={[
                    { field: 'om', label: 'OM' },
                    { field: 'maquina', label: 'Máquina' },
                    { field: 'abertura', label: 'Abertura' },
                    { field: 'prioridade', label: 'Prioridade' },
                  ]}
                  active={sortField}
                  direction={sortDirection}
                  onSort={handleSort}
                />
                <DataList ariaLabel="Ordens de manutenção">
                  {rowsFiltradas.map((row, index) => (
                    <DataListItem
                      key={`${row?.num_Ordem ?? row?.num_ordem ?? index}`}
                      code={String(row?.num_Ordem ?? row?.num_ordem ?? '-')}
                      title={`${String(row?.num_Ident ?? row?.num_ident ?? '-')} - ${String(row?.descricao_Portug ?? row?.descricao_portug ?? '-')}`}
                      details={[
                        {
                          label: 'Abertura',
                          value: `${String(row?.data_Abertura ?? row?.data_abertura ?? '-')} ${String(row?.hora_Abertura ?? row?.hora_abertura ?? '')}`.trim(),
                        },
                        {
                          label: 'Origem',
                          value: String(row?.descricao_Origem ?? obterDescricaoOrigemManut(row?.origem_Ordem)),
                        },
                        {
                          label: 'Apontamentos',
                          value: row?.tem_Apont_Pendente
                            ? `${Number(row?.qtd_Apontamentos ?? 0)} (Em aberto)`
                            : String(Number(row?.qtd_Apontamentos ?? 0)),
                        },
                        {
                          label: 'Prioridade',
                          value: (
                            <span className={`ordens-manutencao-prioridade ordens-manutencao-prioridade--${prioridadeTextoClass(row?.prioridade)}`}>
                              {prioridadeLabel(row?.prioridade)}
                            </span>
                          ),
                        },
                      ]}
                      status={
                        <span className={`badge ${situacaoBadgeClass(getSituacaoOrdemCodigo(row))}`}>
                          {obterDescricaoSituacaoOrdemManut(getSituacaoOrdemCodigo(row)) || '-'}
                        </span>
                      }
                      onOpen={() => abrirDetalhesOM(row)}
                    />
                  ))}
                </DataList>
              </div>
          </>
        )}
        </section>
      </section>

      {incluirOpen && (
        <section className="modal-backdrop" role="dialog" aria-modal="true">
          <article className="modal-card modal-card--wide">
            <header className="modal-card__header">
              <h2>Nova ordem de manutenção</h2>
              <ModalHeaderActions onClose={() => {
                  if (saving) return;
                  setIncluirOpen(false);
                }} />
            </header>

            <div className="form-grid-3">
              <label className="form-grid-3__full">
                <span>Máquina</span>
                <SearchableSelect
                  value={form.numIdent}
                  onChange={(nextValue) => {
                    setForm((prev) => ({ ...prev, numIdent: nextValue }));
                    if (formErrors.numIdent) {
                      setFormErrors((prev) => ({ ...prev, numIdent: undefined }));
                    }
                  }}
                  options={[{ value: '', label: 'Selecione' }, ...maquinas]}
                  ariaLabel="Máquina"
                  searchPlaceholder="Pesquisar máquina"
                  className={formErrors.numIdent ? 'is-error' : undefined}
                />
                {formErrors.numIdent ? <small className="module-field-error">{formErrors.numIdent}</small> : null}
              </label>
              <label>
                <span>Prioridade</span>
                <SearchableSelect
                  value={form.prioridade}
                  onChange={(nextValue) => setForm((prev) => ({ ...prev, prioridade: nextValue }))}
                  options={PRIORIDADE_OPTIONS}
                  ariaLabel="Prioridade"
                  searchPlaceholder="Pesquisar prioridade"
                />
              </label>
              <label className="form-grid-3__full">
                <span>Motivo</span>
                <textarea
                  className={`ordens-manutencao-motivo${formErrors.motivoAbertura ? ' module-input-error' : ''}`}
                  rows={4}
                  value={form.motivoAbertura}
                  onChange={(event) => {
                    setForm((prev) => ({ ...prev, motivoAbertura: event.target.value }));
                    if (formErrors.motivoAbertura) {
                      setFormErrors((prev) => ({ ...prev, motivoAbertura: undefined }));
                    }
                  }}
                  placeholder="Descreva o motivo da manutenção"
                />
                {formErrors.motivoAbertura ? <small className="module-field-error">{formErrors.motivoAbertura}</small> : null}
              </label>
            </div>

            <div className="form-actions ordens-manutencao-modal-actions">
              <button
                className="secondary-button modal-card__close"
                type="button"
                onClick={() => {
                  if (saving) return;
                  setIncluirOpen(false);
                }}
                disabled={saving}
              >
                Cancelar
              </button>
              <button className="primary-button" type="button" onClick={() => void salvarOrdem()} disabled={saving}>
                {saving ? 'Salvando...' : 'Incluir OM'}
              </button>
            </div>
          </article>
        </section>
      )}

      {detalhesOpen && selecionado && (
        <section className="modal-backdrop" role="dialog" aria-modal="true">
          <article className="modal-card modal-card--wide">
            <header className="modal-card__header">
              <h2>Detalhes da OM</h2>
              <ModalHeaderActions onClose={() => {
                  setDetalhesOpen(false);
                  setSelecionado(null);
                }} />
            </header>

            <div className="form-grid-3">
              <label>
                <span>Número OM</span>
                <input value={String(selecionado?.num_Ordem ?? selecionado?.num_ordem ?? '-')} readOnly />
              </label>
              <label>
                <span>Identificação</span>
                <input value={String(selecionado?.num_Ident ?? selecionado?.num_ident ?? '-')} readOnly />
              </label>
              <label>
                <span>Descrição máquina</span>
                <input value={String(selecionado?.descricao_Portug ?? selecionado?.descricao_portug ?? '-')} readOnly />
              </label>
              <label>
                <span>Abertura</span>
                <input
                  value={`${String(selecionado?.data_Abertura ?? selecionado?.data_abertura ?? '-')}`.trim()}
                  readOnly
                />
              </label>
              <label>
                <span>Hora abertura</span>
                <input value={String(selecionado?.hora_Abertura ?? selecionado?.hora_abertura ?? '-')} readOnly />
              </label>
              <label>
                <span>Prioridade</span>
                <input value={prioridadeLabel(selecionado?.prioridade)} readOnly />
              </label>
              <label>
                <span>Situação</span>
                <input value={obterDescricaoSituacaoOrdemManut(getSituacaoOrdemCodigo(selecionado)) || '-'} readOnly />
              </label>
              <label>
                <span>Origem</span>
                <input
                  value={String(selecionado?.descricao_Origem ?? obterDescricaoOrigemManut(selecionado?.origem_Ordem))}
                  readOnly
                />
              </label>
              <label className="form-grid-3__full">
                <span>Motivo abertura</span>
                <input value={String(selecionado?.motivo_Abertura ?? selecionado?.motivo_abertura ?? '-')} readOnly />
              </label>
              <label className="form-grid-3__full">
                <span>Problema</span>
                <input
                  value={String(selecionado?.descricao_Problema ?? selecionado?.problema ?? '-')}
                  readOnly
                />
              </label>
              <label className="form-grid-3__full">
                <span>Ação</span>
                <input
                  value={String(selecionado?.descricao_Plano_Acao ?? selecionado?.acao ?? '-')}
                  readOnly
                />
              </label>
            </div>

            <div style={{ marginTop: '1rem', borderTop: '1px solid var(--border-color, #e5e7eb)', paddingTop: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
                <strong>Apontamentos de manutenção ({apontamentosOM.length})</strong>
                {getSituacaoOrdemCodigo(selecionado) !== '8' && getSituacaoOrdemCodigo(selecionado) !== '9' && (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      setFinalizandoApontRow(null);
                      setConfirmCancelarApont(null);
                      setApontForm({
                        codigoAtividade: atividades[0]?.value ?? '',
                        numRegistroTecnico: '',
                        modoCronometro: false,
                        dataInicio: formatToday(),
                        horaInicio: '',
                        dataFim: formatToday(),
                        horaFim: '',
                        descricaoManutencao: '',
                        observacoesApont: '',
                        finalizarOM: false,
                      });
                      setNovoApontOpen((prev) => !prev);
                    }}
                  >
                    {novoApontOpen ? 'Fechar formulário' : '+ Novo apontamento'}
                  </button>
                )}
              </div>

              {novoApontOpen && (
                <div className="form-grid-3" style={{ marginBottom: '0.9rem', padding: '0.75rem', borderRadius: '8px', background: 'var(--bg-subtle, rgba(148,163,184,0.08))' }}>
                  <label className="form-grid-3__full">
                    <span>Atividade *</span>
                    <SearchableSelect
                      value={apontForm.codigoAtividade}
                      onChange={(val) => setApontForm((p) => ({ ...p, codigoAtividade: val }))}
                      options={[{ value: '', label: 'Selecione' }, ...atividades]}
                      ariaLabel="Atividade de manutenção"
                      searchPlaceholder="Pesquisar atividade"
                    />
                  </label>
                  <label>
                    <span>Técnico</span>
                    <SearchableSelect
                      value={apontForm.numRegistroTecnico}
                      onChange={(val) => setApontForm((p) => ({ ...p, numRegistroTecnico: val }))}
                      options={[{ value: '', label: 'Selecione' }, ...tecnicos]}
                      ariaLabel="Técnico"
                      searchPlaceholder="Pesquisar técnico"
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '1.35rem' }}>
                    <input
                      type="checkbox"
                      checked={apontForm.modoCronometro}
                      onChange={(e) => setApontForm((p) => ({ ...p, modoCronometro: e.target.checked }))}
                    />
                    <span>Iniciar em cronômetro (em aberto)</span>
                  </label>

                  {!apontForm.modoCronometro && (
                    <>
                      <label>
                        <span>Data início</span>
                        <CustomDatePicker
                          value={apontForm.dataInicio}
                          onChange={(val) => setApontForm((p) => ({ ...p, dataInicio: val }))}
                        />
                      </label>
                      <label>
                        <span>Hora início</span>
                        <CustomTimePicker
                          value={apontForm.horaInicio}
                          onChange={(val) => setApontForm((p) => ({ ...p, horaInicio: val }))}
                        />
                      </label>
                      <label>
                        <span>Data fim</span>
                        <CustomDatePicker
                          value={apontForm.dataFim}
                          onChange={(val) => setApontForm((p) => ({ ...p, dataFim: val }))}
                        />
                      </label>
                      <label>
                        <span>Hora fim</span>
                        <CustomTimePicker
                          value={apontForm.horaFim}
                          onChange={(val) => setApontForm((p) => ({ ...p, horaFim: val }))}
                        />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '1.35rem' }}>
                        <input
                          type="checkbox"
                          checked={apontForm.finalizarOM}
                          onChange={(e) => setApontForm((p) => ({ ...p, finalizarOM: e.target.checked }))}
                        />
                        <span>Finalizar Ordem de Manutenção</span>
                      </label>
                    </>
                  )}

                  <label className="form-grid-3__full">
                    <span>Descrição do serviço / manutenção</span>
                    <input
                      value={apontForm.descricaoManutencao}
                      onChange={(e) => setApontForm((p) => ({ ...p, descricaoManutencao: e.target.value }))}
                      placeholder="Descreva o serviço executado"
                    />
                  </label>
                  <label className="form-grid-3__full">
                    <span>Observações</span>
                    <input
                      value={apontForm.observacoesApont}
                      onChange={(e) => setApontForm((p) => ({ ...p, observacoesApont: e.target.value }))}
                      placeholder="Observações adicionais"
                    />
                  </label>
                  <div className="form-grid-3__full" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setNovoApontOpen(false)}
                      disabled={savingApont}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleSalvarApontamento()}
                      disabled={savingApont}
                    >
                      {savingApont ? 'Salvando...' : apontForm.modoCronometro ? 'Iniciar apontamento' : 'Gravar apontamento'}
                    </button>
                  </div>
                </div>
              )}

              {finalizandoApontRow && (
                <div className="form-grid-3" style={{ marginBottom: '0.9rem', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color, #d1d5db)' }}>
                  <div className="form-grid-3__full">
                    <strong>Finalizar apontamento #{finalizandoApontRow?.num_Apont}</strong>
                  </div>
                  <label className="form-grid-3__full">
                    <span>Descrição do serviço executado</span>
                    <input
                      value={finalizarApontForm.descricaoManutencao}
                      onChange={(e) => setFinalizarApontForm((p) => ({ ...p, descricaoManutencao: e.target.value }))}
                    />
                  </label>
                  <label className="form-grid-3__full">
                    <span>Observações</span>
                    <input
                      value={finalizarApontForm.observacoesApont}
                      onChange={(e) => setFinalizarApontForm((p) => ({ ...p, observacoesApont: e.target.value }))}
                    />
                  </label>
                  <label className="form-grid-3__full" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <input
                      type="checkbox"
                      checked={finalizarApontForm.finalizarOM}
                      onChange={(e) => setFinalizarApontForm((p) => ({ ...p, finalizarOM: e.target.checked }))}
                    />
                    <span>Finalizar a Ordem de Manutenção ao concluir</span>
                  </label>
                  <div className="form-grid-3__full" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button type="button" className="secondary-button" onClick={() => setFinalizandoApontRow(null)} disabled={savingApont}>
                      Voltar
                    </button>
                    <button type="button" className="primary-button" onClick={() => void handleFinalizarApontamento()} disabled={savingApont}>
                      {savingApont ? 'Finalizando...' : 'Confirmar finalização'}
                    </button>
                  </div>
                </div>
              )}

              {loadingApont ? (
                <p className="module-empty">Carregando apontamentos...</p>
              ) : apontamentosOM.length === 0 ? (
                <p className="module-empty">Nenhum apontamento registrado nesta OM.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {apontamentosOM.map((ap: any) => {
                    const numAp = Number(ap?.num_Apont ?? 0);
                    const pendente = Number(ap?.situacao_Apont ?? 0) === 0;
                    return (
                      <div
                        key={`om-apont-${numAp}`}
                        style={{
                          padding: '0.6rem 0.75rem',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color, #e5e7eb)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                        }}
                      >
                        <div style={{ fontSize: '0.86rem' }}>
                          <div>
                            <strong>#{numAp}</strong> - {String(ap?.descricao_Atividade ?? `Atividade ${ap?.codigo_Atividade ?? ''}`)}
                            {' · '}
                            <span className={`badge ${pendente ? 'warning' : 'success'}`}>
                              {pendente ? 'Em andamento' : 'Concluído'}
                            </span>
                          </div>
                          <div style={{ opacity: 0.85, marginTop: '0.2rem' }}>
                            Início: {String(ap?.data_Inicio ?? '-')} {String(ap?.hora_Inicio ?? '')}
                            {!pendente && ` · Fim: ${String(ap?.data_Fim ?? '-')} ${String(ap?.hora_Fim ?? '')}`}
                            {ap?.nome_Tecnico ? ` · Técnico: ${ap.nome_Tecnico}` : ''}
                            {ap?.apontado_Por ? ` · Usuário: ${ap.apontado_Por}` : ''}
                          </div>
                          {ap?.descricao_Manutencao ? <div style={{ marginTop: '0.2rem' }}>{String(ap.descricao_Manutencao)}</div> : null}
                        </div>

                        {pendente && (
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            {confirmCancelarApont === numAp ? (
                              <button
                                type="button"
                                className="primary-button"
                                style={{ backgroundColor: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                                disabled={savingApont}
                                onClick={() => void handleCancelarApontamento(numAp)}
                              >
                                Confirmar cancelamento
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="secondary-button"
                                style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                                disabled={savingApont}
                                onClick={() => setConfirmCancelarApont(numAp)}
                              >
                                Cancelar
                              </button>
                            )}
                            <button
                              type="button"
                              className="primary-button"
                              disabled={savingApont}
                              onClick={() => {
                                setConfirmCancelarApont(null);
                                setFinalizandoApontRow(ap);
                                setFinalizarApontForm({
                                  descricaoManutencao: String(ap?.descricao_Manutencao ?? ''),
                                  observacoesApont: String(ap?.observacoes_Apont ?? ''),
                                  finalizarOM: false,
                                });
                              }}
                            >
                              Finalizar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="form-actions ordens-manutencao-detalhes-actions">
              <button
                className="secondary-button modal-card__close"
                type="button"
                onClick={() => {
                  setDetalhesOpen(false);
                  setSelecionado(null);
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
