import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IoAddOutline,
  IoArrowBack,
  IoArrowUndoOutline,
  IoBarcodeOutline,
  IoCheckboxOutline,
  IoCheckmarkDoneOutline,
  IoCloudDownloadOutline,
  IoFilterOutline,
  IoGlobeOutline,
  IoPrintOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { PrintChoiceModal } from '../../../components/PrintChoiceModal';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { imprimirAutorizacaoDireto, imprimirEtiquetasDireto } from '../../../services/impressorasApi';
import { StatusBadge } from '../../../components/StatusBadge';
import { ROUTES } from '../../../constants/routes';
import { useToast } from '../../../contexts/ToastContext';
import {
  abrirBlobPdf,
  cancelarRecebimentoConfirmado,
  cancelarRecebimentoPendente,
  excluirRecebimento,
  formatCurrencyBr,
  gerarAutorizacaoRecebimentoPdf,
  gerarEtiquetasRecebimentoPdf,
  getFirstDayMonthBr,
  getTodayBr,
  liberarDivergenciaCusto,
  listarRecebimentos,
  obterCombosRecebimento,
  toBrDateFromIso,
  toIsoDateFromBr,
  type AbaRecebimento,
  type PrevisualizarXmlResponse,
  type RecebimentoCombosDto,
  type RecebimentoResumoDto,
  type TipoRecebimentoCode,
} from '../../../services/recebimentoApi';
import {
  compareSortNumber,
  compareSortText,
  nextSortState,
  parseSortTimestamp,
  sortByComparator,
  type SortDirection,
} from '../../../utils/tableSort';
import { ConfereRecebimentoModal } from '../components/ConfereRecebimentoModal';
import { RecebimentoEditorModal } from '../components/RecebimentoEditorModal';
import { RecebimentoEtiquetasModal } from '../components/RecebimentoEtiquetasModal';
import { RecebimentoSefazModal } from '../components/RecebimentoSefazModal';
import { RecebimentoXmlModal } from '../components/RecebimentoXmlModal';

type SortField = 'numReceb' | 'nf' | 'data' | 'emitente' | 'valor' | 'situacao';

const TIPO_BADGE_MAP: Record<string, string> = {
  M: 'Material',
  S: 'Serviço',
  C: 'NF Compl.',
  D: 'Documento',
};

export function RecebimentoPage() {
  const navigate = useNavigate();
  const { showToast, showAlert } = useToast();

  const [combos, setCombos] = useState<RecebimentoCombosDto | null>(null);
  const [combosLoading, setCombosLoading] = useState(false);
  const [rows, setRows] = useState<RecebimentoResumoDto[]>([]);
  const [loading, setLoading] = useState(false);

  const [aba, setAba] = useState<AbaRecebimento>('digitacao');
  const [tipoFiltro, setTipoFiltro] = useState<string>('TODOS');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('numReceb');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Filtros
  const [filtrosOpen, setFiltrosOpen] = useState(false);
  const [localReceb, setLocalReceb] = useState('');
  const [dataInicioBr, setDataInicioBr] = useState(getFirstDayMonthBr());
  const [dataFimBr, setDataFimBr] = useState(getTodayBr());
  const [numNotaFiltro, setNumNotaFiltro] = useState('');

  // Modais
  const [novoTipoOpen, setNovoTipoOpen] = useState(false);
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [xmlPreviewInicial, setXmlPreviewInicial] = useState<PrevisualizarXmlResponse | null>(null);
  const [sefazModalOpen, setSefazModalOpen] = useState(false);
  const [editorState, setEditorState] = useState<{ open: boolean; numReceb: number | null; tipo: TipoRecebimentoCode }>({
    open: false,
    numReceb: null,
    tipo: 'M',
  });
  const [conferenciaNr, setConferenciaNr] = useState<number | null>(null);
  const [etiquetasModal, setEtiquetasModal] = useState<{ open: boolean; numLote: string }>({ open: false, numLote: '' });
  const [printAuthNr, setPrintAuthNr] = useState<number | null>(null);
  const [printEtqTarget, setPrintEtqTarget] = useState<{ numReceb: number; modeloEtiqueta: number } | null>(null);
  const [cancelarTarget, setCancelarTarget] = useState<{
    row: RecebimentoResumoDto;
    modo: 'pendente' | 'confirmado';
    requerLoteConfirm: boolean;
    tipoConfirmacao?: string | null;
    confirmarLoteContabil?: boolean;
    confirmarCreditoParcial?: boolean;
    confirmarEstornoPedidoInsuficiente?: boolean;
    confirmarProgramaDiferente?: boolean;
    msg: string;
  } | null>(null);
  const [liberarCustoTarget, setLiberarCustoTarget] = useState<RecebimentoResumoDto | null>(null);

  const carregarCombos = useCallback(async () => {
    setCombosLoading(true);
    try {
      const res = await obterCombosRecebimento();
      setCombos(res);
      return res;
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar parâmetros do recebimento.', { variant: 'error' });
      return null;
    } finally {
      setCombosLoading(false);
    }
  }, [showAlert]);

  const carregarLista = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listarRecebimentos({
        aba,
        tipoRecebimento: tipoFiltro === 'TODOS' ? undefined : tipoFiltro,
        localReceb: localReceb || undefined,
        dataInicio: aba === 'digitacao' || aba === 'pendentes' ? undefined : toIsoDateFromBr(dataInicioBr),
        dataFim: aba === 'digitacao' || aba === 'pendentes' ? undefined : toIsoDateFromBr(dataFimBr),
        numNotaFiscal: numNotaFiltro.trim() || undefined,
      });
      setRows(res);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao listar recebimentos.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [aba, tipoFiltro, localReceb, dataInicioBr, dataFimBr, numNotaFiltro, showAlert]);

  useEffect(() => {
    void carregarCombos();
  }, [carregarCombos]);

  useEffect(() => {
    void carregarLista();
  }, [carregarLista]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(
      (r) =>
        String(r.numReceb).includes(term) ||
        (r.numNotaFiscal || '').toLowerCase().includes(term) ||
        r.emitenteNome.toLowerCase().includes(term) ||
        (r.emitenteCnpj || '').toLowerCase().includes(term) ||
        (r.codigoCfo || '').toLowerCase().includes(term) ||
        (r.chaveAcessoNFe || '').includes(term),
    );
  }, [rows, search]);

  const sortedRows = useMemo(() => {
    return sortByComparator(filteredRows, sortDirection, (a, b) => {
      switch (sortField) {
        case 'numReceb':
          return compareSortNumber(a.numReceb, b.numReceb);
        case 'nf':
          return compareSortText(a.numNotaFiscal, b.numNotaFiscal);
        case 'data':
          return compareSortNumber(parseSortTimestamp(a.dataRecebimento), parseSortTimestamp(b.dataRecebimento));
        case 'emitente':
          return compareSortText(a.emitenteNome, b.emitenteNome);
        case 'valor':
          return compareSortNumber(a.valorNota, b.valorNota);
        case 'situacao':
          return compareSortText(a.situacaoDescricao, b.situacaoDescricao);
      }
    });
  }, [filteredRows, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    const next = nextSortState(sortField, sortDirection, field);
    setSortField(next.field);
    setSortDirection(next.direction);
  };

  const garantirCombos = async () => {
    if (combos) return combos;
    return await carregarCombos();
  };

  const abrirItem = async (row: RecebimentoResumoDto) => {
    const okCombos = await garantirCombos();
    if (!okCombos) return;
    const t = (row.tipoRecebimento || 'M').toUpperCase();
    const tipoCode = (t === 'S' || t === 'C' || t === 'D' ? t : 'M') as TipoRecebimentoCode;
    if (row.situacaoReceb === 3 && tipoCode === 'M') {
      setConferenciaNr(row.numReceb);
    } else {
      setEditorState({ open: true, numReceb: row.numReceb, tipo: tipoCode });
    }
  };

  const abrirPorNumReceb = async (numReceb: number, tipo: TipoRecebimentoCode = 'M') => {
    const okCombos = await garantirCombos();
    if (!okCombos) return;
    setAba('digitacao');
    setEditorState({ open: true, numReceb, tipo });
    void carregarLista();
  };

  const handleIniciarNovoTipo = async (tipo: TipoRecebimentoCode) => {
    const okCombos = await garantirCombos();
    if (!okCombos) return;
    setNovoTipoOpen(false);
    setEditorState({ open: true, numReceb: null, tipo });
  };

  const handleAbrirEtiquetas = async (numLoteInicial = '') => {
    const okCombos = await garantirCombos();
    if (!okCombos) return;
    setEtiquetasModal({ open: true, numLote: numLoteInicial });
  };

  const handleExcluirDigitacao = async (row: RecebimentoResumoDto) => {
    try {
      await excluirRecebimento(row.numReceb);
      showToast(`Recebimento NR ${String(row.numReceb).padStart(6, '0')} excluído.`, 'success');
      void carregarLista();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao excluir recebimento.', { variant: 'error' });
    }
  };

  const handleCancelarPendente = async (row: RecebimentoResumoDto, confirmarComLote = false) => {
    try {
      const res = await cancelarRecebimentoPendente(row.numReceb, confirmarComLote);
      if (res.requerConfirmacao) {
        setCancelarTarget({
          row,
          modo: 'pendente',
          requerLoteConfirm: true,
          msg: res.mensagem,
        });
        return;
      }
      if (!res.sucesso) {
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }
      setCancelarTarget(null);
      showToast(res.mensagem, 'success');
      void carregarLista();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao cancelar recebimento pendente.', { variant: 'error' });
    }
  };

  const handleCancelarConfirmado = async (
    target: NonNullable<typeof cancelarTarget>,
    excluirEtiquetasKlippan?: boolean,
  ) => {
    try {
      const req = {
        numReceb: target.row.numReceb,
        confirmarLoteContabil:
          target.confirmarLoteContabil || target.tipoConfirmacao === 'LOTE_CONTABIL',
        confirmarCreditoParcial:
          target.confirmarCreditoParcial || target.tipoConfirmacao === 'CREDITO_PARCIAL',
        confirmarEstornoPedidoInsuficiente:
          target.confirmarEstornoPedidoInsuficiente || target.tipoConfirmacao === 'PEDIDO_INSUFICIENTE',
        confirmarProgramaDiferente:
          target.confirmarProgramaDiferente || target.tipoConfirmacao === 'PROGRAMA_DIFERENTE',
        excluirEtiquetasKlippan,
      };
      const res = await cancelarRecebimentoConfirmado(req);
      if (res.requerConfirmacao) {
        setCancelarTarget({
          row: target.row,
          modo: 'confirmado',
          requerLoteConfirm: false,
          tipoConfirmacao: res.tipoConfirmacao,
          confirmarLoteContabil: req.confirmarLoteContabil,
          confirmarCreditoParcial: req.confirmarCreditoParcial,
          confirmarEstornoPedidoInsuficiente: req.confirmarEstornoPedidoInsuficiente,
          confirmarProgramaDiferente: req.confirmarProgramaDiferente,
          msg: res.mensagem,
        });
        return;
      }
      if (!res.sucesso) {
        setCancelarTarget(null);
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }
      setCancelarTarget(null);
      showToast(res.mensagem, 'success');
      void carregarLista();
    } catch (err: any) {
      setCancelarTarget(null);
      showAlert(err?.message || 'Erro ao cancelar recebimento confirmado.', { variant: 'error' });
    }
  };

  const handleLiberarDivergenciaCusto = async (row: RecebimentoResumoDto) => {
    try {
      const res = await liberarDivergenciaCusto(row.numReceb);
      if (!res.sucesso) {
        showAlert(res.mensagem, { variant: 'error' });
        return;
      }
      setLiberarCustoTarget(null);
      showToast(res.mensagem, 'success');
      void carregarLista();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao liberar divergência de custo.', { variant: 'error' });
    }
  };

  const temFiltrosAtivos = Boolean(localReceb || numNotaFiltro.trim());

  return (
    <main className="clientes-page list-layout-page faturamento-page">
      <section className="clientes-page__header">
        <div className="clientes-page__title-wrap">
          <button
            className="icon-button"
            type="button"
            onClick={() => navigate(ROUTES.home)}
            aria-label="Voltar"
          >
            <IoArrowBack size={18} />
          </button>
          <div>
            <h1>Recebimento</h1>
            <p>Digitação fiscal, conferência física de recebimentos pendentes, devoluções, terceiros e etiquetas.</p>
          </div>
        </div>
      </section>

      <section className="clientes-panel list-layout-panel">
        <div className="clientes-panel__top list-layout-panel__top">
          <div className="clientes-panel__summary">
            <strong>Recebimentos</strong>
            <span>{`${sortedRows.length} encontrado(s)`}</span>
          </div>

          <div className="list-layout-controls clientes-panel__controls">
            <ListSearchField
              value={search}
              onChange={setSearch}
              mobileLabel="Recebimento"
              placeholder="Pesquisar NR, NF, emitente, CNPJ ou CFO"
              className="clientes-search"
            />

            <button
              type="button"
              className={`icon-button module-action-button${temFiltrosAtivos ? ' module-action-button--active' : ''}`}
              onClick={() => setFiltrosOpen(true)}
              title="Filtros avançados"
              aria-label="Filtros avançados"
            >
              <IoFilterOutline size={16} />
            </button>

            <button
              type="button"
              className="icon-button module-action-button"
              onClick={() => void carregarLista()}
              disabled={loading}
              title="Atualizar"
              aria-label="Atualizar"
            >
              <IoRefreshOutline size={16} />
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setXmlPreviewInicial(null);
                setXmlModalOpen(true);
              }}
            >
              <IoCloudDownloadOutline size={16} />
              Buscar XML
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={() => setSefazModalOpen(true)}
            >
              <IoGlobeOutline size={16} />
              Consultar SEFAZ
            </button>

            <button
              type="button"
              className="secondary-button"
              disabled={combosLoading}
              onClick={() => void handleAbrirEtiquetas()}
            >
              <IoBarcodeOutline size={16} />
              Etiquetas
            </button>

            <button
              type="button"
              className="primary-button"
              disabled={combosLoading}
              onClick={() => setNovoTipoOpen(true)}
            >
              <IoAddOutline size={16} />
              Novo recebimento
            </button>
          </div>
        </div>

        <div className="data-cards-region">
          <div className="contas-receber-tabs fat-tabs" role="tablist" aria-label="Abas do Recebimento">
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'digitacao'}
              className={`contas-receber-tab${aba === 'digitacao' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('digitacao')}
            >
              Digitação Fiscal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'pendentes'}
              className={`contas-receber-tab${aba === 'pendentes' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('pendentes')}
            >
              Recebimentos Pendentes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'confirmados'}
              className={`contas-receber-tab${aba === 'confirmados' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('confirmados')}
            >
              Confirmados
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'todos'}
              className={`contas-receber-tab${aba === 'todos' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('todos')}
            >
              Todos
            </button>
          </div>

          {aba === 'pendentes' && combos && combos.locaisRecebimento.length > 0 ? (
            <div className="form-grid-3">
              <label>
                <span>Tipo de recebimento</span>
                <SearchableSelect
                  options={[
                    { value: 'TODOS', label: 'Todos os tipos (M / S / C / D)' },
                    { value: 'M', label: 'Material (M)' },
                    { value: 'S', label: 'Serviço (S)' },
                    { value: 'C', label: 'NF Complementar (C)' },
                    { value: 'D', label: 'Outros Documentos / CT-e (D)' },
                  ]}
                  value={tipoFiltro}
                  enableSearch={false}
                  onChange={setTipoFiltro}
                />
              </label>
              <label>
                <span>Local de recebimento</span>
                <SearchableSelect
                  options={[
                    { value: '', label: 'Todos os locais' },
                    ...combos.locaisRecebimento.map((l) => ({
                      value: l.codigoLocal,
                      label: l.descricao,
                    })),
                  ]}
                  value={localReceb}
                  searchPlaceholder="Pesquisar..."
                  onChange={setLocalReceb}
                />
              </label>
            </div>
          ) : (
            <div className="form-grid-3">
              <label>
                <span>Tipo de recebimento</span>
                <SearchableSelect
                  options={[
                    { value: 'TODOS', label: 'Todos os tipos (M / S / C / D)' },
                    { value: 'M', label: 'Material (M)' },
                    { value: 'S', label: 'Serviço (S)' },
                    { value: 'C', label: 'NF Complementar (C)' },
                    { value: 'D', label: 'Outros Documentos / CT-e (D)' },
                  ]}
                  value={tipoFiltro}
                  enableSearch={false}
                  onChange={setTipoFiltro}
                />
              </label>
            </div>
          )}

          {loading ? (
            <p className="module-empty">Carregando recebimentos...</p>
          ) : sortedRows.length === 0 ? (
            <p className="module-empty">Nenhum recebimento encontrado para os filtros selecionados.</p>
          ) : (
            <>
              <DataListSortBar
                options={[
                  { field: 'numReceb', label: 'NR' },
                  { field: 'nf', label: 'NF' },
                  { field: 'data', label: 'Recebimento' },
                  { field: 'emitente', label: 'Emitente' },
                  { field: 'valor', label: 'Valor' },
                  { field: 'situacao', label: 'Situação' },
                ]}
                active={sortField}
                direction={sortDirection}
                onSort={handleSort}
              />
              <DataList ariaLabel="Lista de recebimentos">
                {sortedRows.map((row) => (
                  <DataListItem
                    key={row.numReceb}
                    code={`NR ${String(row.numReceb).padStart(6, '0')}`}
                    title={`${row.emitenteNome}${row.numNotaFiscal ? ` • NF ${row.numNotaFiscal}/${row.serNotaFiscal}` : ''}`}
                    subtitle={`CFO ${row.codigoCfo || '-'} - ${row.naturezaDescricao || '-'}${row.localReceb ? ` • Local ${row.localReceb}` : ''}`}
                    details={[
                      { label: 'Tipo', value: TIPO_BADGE_MAP[row.tipoRecebimento || 'M'] || 'Material' },
                      { label: 'Data NF', value: toBrDateFromIso(row.dataNotaFiscal) || '-' },
                      { label: 'Receb.', value: toBrDateFromIso(row.dataRecebimento) || '-' },
                      { label: 'Itens', value: String(row.qtdItens) },
                      row.qtdErros > 0 ? { label: 'Erros', value: String(row.qtdErros) } : null,
                      row.temContagemPendente ? { label: 'Contagem', value: 'Pendente' } : null,
                      row.situacaoReceb === 3 && row.situacaoDivergCusto === 1
                        ? { label: 'Diverg. Custo', value: 'Aguardando liberação' }
                        : row.situacaoReceb === 3 && row.situacaoDivergCusto === 2
                          ? { label: 'Diverg. Custo', value: 'Liberada' }
                          : null,
                    ]}
                    status={<StatusBadge label={row.situacaoDescricao} />}
                    aside={formatCurrencyBr(row.valorNota)}
                    onOpen={() => void abrirItem(row)}
                    actions={
                      <>
                        {row.situacaoReceb === 3 ? (
                          <>
                            {(row.tipoRecebimento || 'M').toUpperCase() === 'M' ? (
                              <button
                                type="button"
                                className="icon-button"
                                title="Conferir recebimento"
                                aria-label="Conferir recebimento"
                                onClick={() => setConferenciaNr(row.numReceb)}
                              >
                                <IoCheckboxOutline size={16} />
                              </button>
                            ) : null}
                            {row.situacaoDivergCusto === 1 ? (
                              <button
                                type="button"
                                className="icon-button"
                                title="Liberar divergência de custo"
                                aria-label="Liberar divergência de custo"
                                onClick={() => setLiberarCustoTarget(row)}
                              >
                                <IoCheckmarkDoneOutline size={16} />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="icon-button"
                              title="Imprimir autorização / boletim"
                              aria-label="Imprimir autorização / boletim"
                              onClick={() => setPrintAuthNr(row.numReceb)}
                            >
                              <IoPrintOutline size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              title="Retornar para Digitação Fiscal"
                              aria-label="Cancelar pendência"
                              onClick={() =>
                                setCancelarTarget({
                                  row,
                                  modo: 'pendente',
                                  requerLoteConfirm: false,
                                  msg: `Deseja retornar o recebimento NR ${String(row.numReceb).padStart(6, '0')} para a etapa de Digitação Fiscal?`,
                                })
                              }
                            >
                              <IoArrowUndoOutline size={16} />
                            </button>
                          </>
                        ) : null}

                        {row.situacaoReceb >= 3 ? (
                          <button
                            type="button"
                            className="icon-button"
                            title="Relatório de etiquetas de recebimento"
                            aria-label="Etiquetas de recebimento"
                            disabled={combosLoading}
                            onClick={() => void handleAbrirEtiquetas(String(row.numReceb).padStart(6, '0'))}
                          >
                            <IoBarcodeOutline size={16} />
                          </button>
                        ) : null}

                        {row.situacaoReceb >= 4 ? (
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            title="Cancelar recebimento confirmado"
                            aria-label="Cancelar recebimento confirmado"
                            onClick={() =>
                              setCancelarTarget({
                                row,
                                modo: 'confirmado',
                                requerLoteConfirm: false,
                                msg: `Deseja cancelar o recebimento confirmado NR ${String(row.numReceb).padStart(6, '0')} e retorná-lo para a etapa de Digitação Fiscal? Serão estornados estoque, lotes, títulos financeiros e vínculos de pedidos.`,
                              })
                            }
                          >
                            <IoArrowUndoOutline size={16} />
                          </button>
                        ) : null}

                        {row.situacaoReceb === 0 ? (
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            title="Excluir recebimento"
                            aria-label="Excluir recebimento"
                            onClick={() => void handleExcluirDigitacao(row)}
                          >
                            <IoTrashOutline size={16} />
                          </button>
                        ) : null}
                      </>
                    }
                  />
                ))}
              </DataList>
            </>
          )}
        </div>
      </section>

      <AdvancedFiltersPanel
        open={filtrosOpen}
        onClose={() => setFiltrosOpen(false)}
        onApply={() => {
          setFiltrosOpen(false);
          void carregarLista();
        }}
      >
        <div className="module-form">
          <div className="form-grid-2">
            {combos ? (
              <label>
                <span>Local de recebimento</span>
                <SearchableSelect
                  options={[
                    { value: '', label: 'Todos os locais' },
                    ...combos.locaisRecebimento.map((l) => ({
                      value: l.codigoLocal,
                      label: l.descricao,
                    })),
                  ]}
                  value={localReceb}
                  onChange={setLocalReceb}
                />
              </label>
            ) : null}

            <label>
              <span>Número da Nota Fiscal</span>
              <input
                type="text"
                placeholder="Ex: 000016015"
                value={numNotaFiltro}
                onChange={(e) => setNumNotaFiltro(e.target.value)}
              />
            </label>

            <label>
              <span>Data inicial (Confirmados/Todos)</span>
              <CustomDatePicker value={dataInicioBr} onChange={setDataInicioBr} />
            </label>
            <label>
              <span>Data final (Confirmados/Todos)</span>
              <CustomDatePicker value={dataFimBr} onChange={setDataFimBr} />
            </label>
          </div>
        </div>
      </AdvancedFiltersPanel>

      {combos ? (
        <>
          <RecebimentoEditorModal
            open={editorState.open}
            numRecebInicial={editorState.numReceb}
            tipoRecebimentoInicial={editorState.tipo}
            combos={combos}
            onSaved={() => void carregarLista()}
            onConfirmedFiscal={(nr, sugereImprimir) => {
              setAba('pendentes');
              void carregarLista();
              if (sugereImprimir) setPrintAuthNr(nr);
            }}
            onClose={() => setEditorState({ open: false, numReceb: null, tipo: 'M' })}
          />

          <ConfereRecebimentoModal
            open={Boolean(conferenciaNr)}
            numReceb={conferenciaNr || 0}
            combos={combos}
            onConfirmed={(etqInfo) => {
              void carregarLista();
              if (etqInfo) setPrintEtqTarget(etqInfo);
            }}
            onClose={() => setConferenciaNr(null)}
          />

          <RecebimentoEtiquetasModal
            open={etiquetasModal.open}
            combos={combos}
            numLoteInicial={etiquetasModal.numLote}
            onClose={() => setEtiquetasModal({ open: false, numLote: '' })}
          />

          <PrintChoiceModal
            open={Boolean(printAuthNr)}
            tituloDocumento={`Autorização de Recebimento NR ${String(printAuthNr || 0).padStart(6, '0')}`}
            categoria="A4"
            onVisualizarTela={async () => {
              if (!printAuthNr) return;
              const pdf = await gerarAutorizacaoRecebimentoPdf(printAuthNr);
              abrirBlobPdf(pdf);
            }}
            onImprimirDireto={async (idImpressora) => {
              if (!printAuthNr) return;
              await imprimirAutorizacaoDireto(printAuthNr, idImpressora);
            }}
            onClose={() => setPrintAuthNr(null)}
          />

          <PrintChoiceModal
            open={Boolean(printEtqTarget)}
            tituloDocumento={`Etiquetas de Recebimento NR ${String(printEtqTarget?.numReceb || 0).padStart(6, '0')}`}
            categoria="ETIQUETA"
            onVisualizarTela={async () => {
              if (!printEtqTarget) return;
              const pdf = await gerarEtiquetasRecebimentoPdf(
                printEtqTarget.numReceb,
                printEtqTarget.modeloEtiqueta,
                combos.linguagemImpressoraDefault ?? 2,
              );
              abrirBlobPdf(pdf);
            }}
            onImprimirDireto={async (idImpressora) => {
              if (!printEtqTarget) return;
              await imprimirEtiquetasDireto({
                numReceb: printEtqTarget.numReceb,
                modeloEtiqueta: printEtqTarget.modeloEtiqueta,
                idImpressora,
              });
            }}
            onClose={() => setPrintEtqTarget(null)}
          />
        </>
      ) : null}

      <RecebimentoXmlModal
        open={xmlModalOpen}
        previewInicial={xmlPreviewInicial}
        onImported={(nr) => void abrirPorNumReceb(nr)}
        onOpenRecebimento={(nr) => void abrirPorNumReceb(nr)}
        onClose={() => {
          setXmlModalOpen(false);
          setXmlPreviewInicial(null);
        }}
      />

      <RecebimentoSefazModal
        open={sefazModalOpen}
        onOpenRecebimento={(nr) => void abrirPorNumReceb(nr)}
        onPrepararXmlImport={(prev) => {
          setXmlPreviewInicial(prev);
          setXmlModalOpen(true);
        }}
        onClose={() => setSefazModalOpen(false)}
      />

      {novoTipoOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Selecionar tipo de recebimento">
          <article className="modal-card">
            <header className="modal-card__header">
              <div>
                <h2>Novo recebimento</h2>
                <p className="fat-modal-subtitle">Escolha o tipo de recebimento fiscal que deseja lançar.</p>
              </div>
              <ModalHeaderActions onClose={() => setNovoTipoOpen(false)} expandable={false} />
            </header>
            <div className="fat-modal-body module-form">
              <div className="rec-tipo-list">
                <button type="button" className="primary-button" onClick={() => void handleIniciarNovoTipo('M')}>
                  Recebimento de Material (M)
                </button>
                <button type="button" className="secondary-button" onClick={() => void handleIniciarNovoTipo('S')}>
                  Recebimento de Serviço (S)
                </button>
                <button type="button" className="secondary-button" onClick={() => void handleIniciarNovoTipo('C')}>
                  NF Complementar (C)
                </button>
                <button type="button" className="secondary-button" onClick={() => void handleIniciarNovoTipo('D')}>
                  Outros Documentos / CT-e (D)
                </button>
              </div>
            </div>
            <footer className="modal-card__footer">
              <button type="button" className="secondary-button modal-card__close" onClick={() => setNovoTipoOpen(false)}>
                Fechar
              </button>
            </footer>
          </article>
        </div>
      ) : null}

      {cancelarTarget ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={cancelarTarget.modo === 'confirmado' ? 'Cancelar recebimento confirmado' : 'Cancelar recebimento pendente'}
        >
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>
                {cancelarTarget.modo === 'confirmado'
                  ? 'Cancelar recebimento confirmado'
                  : 'Cancelar recebimento pendente'}
              </h2>
              <ModalHeaderActions onClose={() => setCancelarTarget(null)} expandable={false} />
            </header>
            <div className="fat-modal-body module-form">
              <p>{cancelarTarget.msg}</p>
            </div>
            <footer className="modal-card__footer">
              {cancelarTarget.modo === 'confirmado' && cancelarTarget.tipoConfirmacao === 'ETIQUETAS_KLIPPAN' ? (
                <>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => void handleCancelarConfirmado(cancelarTarget, true)}
                  >
                    Excluir etiquetas e cancelar
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void handleCancelarConfirmado(cancelarTarget, false)}
                  >
                    Manter canceladas e continuar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    if (cancelarTarget.modo === 'confirmado') {
                      void handleCancelarConfirmado(cancelarTarget);
                    } else {
                      void handleCancelarPendente(cancelarTarget.row, cancelarTarget.requerLoteConfirm);
                    }
                  }}
                >
                  Confirmar cancelamento
                </button>
              )}
              <button
                type="button"
                className="secondary-button modal-card__close"
                onClick={() => setCancelarTarget(null)}
              >
                Fechar
              </button>
            </footer>
          </article>
        </div>
      ) : null}

      {liberarCustoTarget ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Liberar divergência de custo">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Liberar divergência de custo</h2>
              <ModalHeaderActions onClose={() => setLiberarCustoTarget(null)} expandable={false} />
            </header>
            <div className="fat-modal-body module-form">
              <p>
                {`Deseja liberar a divergência de custo do recebimento NR ${String(liberarCustoTarget.numReceb).padStart(6, '0')} (${liberarCustoTarget.emitenteNome}) para permitir a confirmação da conferência?`}
              </p>
            </div>
            <footer className="modal-card__footer">
              <button
                type="button"
                className="primary-button"
                onClick={() => void handleLiberarDivergenciaCusto(liberarCustoTarget)}
              >
                Liberar divergência
              </button>
              <button
                type="button"
                className="secondary-button modal-card__close"
                onClick={() => setLiberarCustoTarget(null)}
              >
                Fechar
              </button>
            </footer>
          </article>
        </div>
      ) : null}
    </main>
  );
}
