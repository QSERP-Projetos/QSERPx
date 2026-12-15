import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IoArrowRedoOutline,
  IoArrowUndoOutline,
  IoFilterOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  estornarLoteAliquotas,
  excluirLoteAliquotas,
  listarItensLoteAliquota,
  listarLotesAliquota,
  reverterEstornoLoteAliquotas,
  type LoteDivergenciaDto,
  type ImpostoAliquota,
  type LoteAliquotaDto,
  type LoteItemDto,
  type SituacaoLote,
} from '../../../services/aliquotasLoteApi';
import { toBrDateFromIso, toIsoDateFromBr } from '../../../services/faturamentoApi';
import { compareSortNumber, compareSortText, sortByComparator } from '../../../utils/tableSort';
import {
  IMPOSTOS,
  IMPOSTO_LABEL,
  MOTIVO_MAX,
  SITUACAO_LOTE_LABEL,
  formatAliquota,
} from '../utils/aliquotasLote';
import { AliquotasLoteItensModal } from './AliquotasLoteItensModal';

type SortField = 'lote' | 'data' | 'imposto' | 'usuario' | 'situacao';

type Filtros = {
  dataInicio: string;
  dataFim: string;
  imposto: ImpostoAliquota | '';
  situacao: SituacaoLote | '';
};

type ResultadoAcao = {
  tipo: 'ESTORNO' | 'REVERSAO';
  numeroLote: number;
  numeroNovoLote: number;
  qtd: number;
  divergencias: LoteDivergenciaDto[];
};

const FILTROS_VAZIOS: Filtros = { dataInicio: '', dataFim: '', imposto: '', situacao: '' };

const IMPOSTO_FILTRO_OPTIONS = [{ value: '', label: 'Todos os impostos' }, ...IMPOSTOS.map((i) => ({ value: i.value, label: i.label }))];
const SITUACAO_OPTIONS = [
  { value: '', label: 'Todas as situações' },
  { value: 'APLICADO', label: 'Aplicado' },
  { value: 'ESTORNADO', label: 'Estornado' },
];

export function AliquotasLoteEstornarTab() {
  const { showToast } = useToast();
  const obrig = useRequiredFields();

  const [lotes, setLotes] = useState<LoteAliquotaDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('lote');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS);
  const [draft, setDraft] = useState<Filtros>(FILTROS_VAZIOS);
  const [filtrosOpen, setFiltrosOpen] = useState(false);

  // Ver itens
  const [itensLote, setItensLote] = useState<LoteAliquotaDto | null>(null);
  const [itens, setItens] = useState<LoteItemDto[]>([]);
  const [loadingItens, setLoadingItens] = useState(false);

  // Estorno
  const [estornoLote, setEstornoLote] = useState<LoteAliquotaDto | null>(null);
  const [motivoEstorno, setMotivoEstorno] = useState('');
  const [estornando, setEstornando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoAcao | null>(null);
  const [divergenciasOpen, setDivergenciasOpen] = useState(false);

  // Reverter estorno / excluir
  const [reverterLote, setReverterLote] = useState<LoteAliquotaDto | null>(null);
  const [excluirLote, setExcluirLote] = useState<LoteAliquotaDto | null>(null);
  const [processando, setProcessando] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const lista = await listarLotesAliquota({
        dataInicio: toIsoDateFromBr(filtros.dataInicio),
        dataFim: toIsoDateFromBr(filtros.dataFim),
        imposto: filtros.imposto,
        situacao: filtros.situacao,
      });
      setLotes(lista);
    } catch (err) {
      setLotes([]);
      showToast(err instanceof Error ? err.message : 'Erro ao carregar lotes.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filtros, showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const temFiltros = Boolean(filtros.dataInicio || filtros.dataFim || filtros.imposto || filtros.situacao);

  const abrirFiltros = () => {
    setDraft(filtros);
    setFiltrosOpen(true);
  };

  const aplicarFiltros = () => {
    const ini = toIsoDateFromBr(draft.dataInicio);
    const fim = toIsoDateFromBr(draft.dataFim);
    if (draft.dataInicio && !ini) {
      showToast('Informe a Data início no formato DD/MM/AAAA.', 'error');
      return;
    }
    if (draft.dataFim && !fim) {
      showToast('Informe a Data fim no formato DD/MM/AAAA.', 'error');
      return;
    }
    if (ini && fim && ini > fim) {
      showToast('Data início deve ser menor ou igual à Data fim.', 'error');
      return;
    }
    setFiltros(draft);
    setFiltrosOpen(false);
  };

  const filtrados = useMemo(() => {
    const termo = search.trim().toLowerCase();
    const base = termo
      ? lotes.filter((l) =>
          [String(l.numeroLote), l.codigoUsuario, l.motivo, IMPOSTO_LABEL[l.imposto] ?? l.imposto]
            .join(' ')
            .toLowerCase()
            .includes(termo),
        )
      : lotes;

    return sortByComparator(base, sortDirection, (a, b) => {
      switch (sortField) {
        case 'data':
          return compareSortText(`${a.data} ${a.hora}`, `${b.data} ${b.hora}`);
        case 'imposto':
          return compareSortText(IMPOSTO_LABEL[a.imposto], IMPOSTO_LABEL[b.imposto]);
        case 'usuario':
          return compareSortText(a.codigoUsuario, b.codigoUsuario);
        case 'situacao':
          return compareSortText(a.situacao, b.situacao);
        case 'lote':
        default:
          return compareSortNumber(a.numeroLote, b.numeroLote);
      }
    });
  }, [lotes, search, sortDirection, sortField]);

  const handleSort = (field: SortField) => {
    if (field === sortField) setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDirection(field === 'lote' || field === 'data' ? 'desc' : 'asc');
    }
  };

  const verItens = async (lote: LoteAliquotaDto) => {
    setItensLote(lote);
    setItens([]);
    setLoadingItens(true);
    try {
      setItens(await listarItensLoteAliquota(lote.numeroLote));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar itens do lote.', 'error');
    } finally {
      setLoadingItens(false);
    }
  };

  const abrirEstorno = (lote: LoteAliquotaDto) => {
    if (lote.situacao === 'ESTORNADO') {
      showToast('Este lote já foi estornado.', 'info');
      return;
    }
    setMotivoEstorno('');
    obrig.reset();
    setEstornoLote(lote);
  };

  const confirmarEstorno = async () => {
    if (!estornoLote) return;
    if (!obrig.validate([motivoEstorno])) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    setEstornando(true);
    try {
      const resp = await estornarLoteAliquotas(estornoLote.numeroLote, motivoEstorno.trim());
      setResultado({
        tipo: 'ESTORNO',
        numeroLote: estornoLote.numeroLote,
        numeroNovoLote: resp.numeroLoteEstorno,
        qtd: resp.qtdEstornados,
        divergencias: resp.divergencias,
      });
      setEstornoLote(null);
      showToast(`Lote ${estornoLote.numeroLote} estornado com sucesso.`, 'success');
      await carregar();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao estornar o lote.', 'error');
    } finally {
      setEstornando(false);
    }
  };

  const confirmarReversao = async () => {
    if (!reverterLote) return;
    setProcessando(true);
    try {
      const resp = await reverterEstornoLoteAliquotas(reverterLote.numeroLote);
      setResultado({
        tipo: 'REVERSAO',
        numeroLote: reverterLote.numeroLote,
        numeroNovoLote: resp.numeroLoteReversao,
        qtd: resp.qtdRevertidos,
        divergencias: resp.divergencias,
      });
      setReverterLote(null);
      showToast(`Estorno do lote ${reverterLote.numeroLote} revertido com sucesso.`, 'success');
      await carregar();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao reverter o estorno.', 'error');
    } finally {
      setProcessando(false);
    }
  };

  const confirmarExclusao = async () => {
    if (!excluirLote) return;
    setProcessando(true);
    try {
      await excluirLoteAliquotas(excluirLote.numeroLote);
      showToast(`Lote ${excluirLote.numeroLote} excluído com sucesso.`, 'success');
      setExcluirLote(null);
      await carregar();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir o lote.', 'error');
    } finally {
      setProcessando(false);
    }
  };

  return (
    <div className="aliq-lote-estornar">
      <div className="clientes-panel__top list-layout-panel__top">
        <div className="clientes-panel__summary">
          <strong>Lotes aplicados</strong>
          <span>{`${filtrados.length} encontrados`}</span>
        </div>
        <div className="list-layout-controls clientes-panel__controls">
          <ListSearchField
            value={search}
            onChange={setSearch}
            mobileLabel="Lotes"
            placeholder="Pesquisar lote, usuário ou motivo"
            className="clientes-search"
          />
          <button
            type="button"
            className={`icon-button module-action-button${temFiltros ? ' module-action-button--active' : ''}`}
            onClick={abrirFiltros}
            title="Filtros avançados"
            aria-label="Filtros avançados"
          >
            <IoFilterOutline size={16} />
          </button>
          <button
            type="button"
            className="icon-button module-action-button"
            onClick={() => void carregar()}
            disabled={loading}
            title="Atualizar"
            aria-label="Atualizar"
          >
            <IoRefreshOutline size={16} />
          </button>
        </div>
      </div>

      {loading ? (
        <p className="module-empty">Carregando lotes...</p>
      ) : filtrados.length === 0 ? (
        <p className="module-empty">Nenhum lote encontrado.</p>
      ) : (
        <div className="data-cards-region">
          <DataListSortBar
            options={[
              { field: 'lote', label: 'Lote' },
              { field: 'data', label: 'Data' },
              { field: 'imposto', label: 'Imposto' },
              { field: 'usuario', label: 'Usuário' },
              { field: 'situacao', label: 'Situação' },
            ]}
            active={sortField}
            direction={sortDirection}
            onSort={handleSort}
          />
          <DataList ariaLabel="Lotes de alíquotas">
            {filtrados.map((lote) => {
              const estornado = lote.situacao === 'ESTORNADO';
              return (
                <DataListItem
                  key={lote.numeroLote}
                  code={`Lote ${lote.numeroLote}`}
                  title={`${IMPOSTO_LABEL[lote.imposto] ?? lote.imposto} • nova alíquota ${formatAliquota(lote.valor)}`}
                  subtitle={<span data-no-translate>{lote.motivo}</span>}
                  details={[
                    { label: 'Data', value: `${toBrDateFromIso(lote.data)} ${lote.hora}` },
                    { label: 'Usuário', value: <span data-no-translate>{lote.codigoUsuario}</span> },
                    { label: 'Registros', value: String(lote.qtdRegistros) },
                    estornado && lote.numeroLoteEstorno ? { label: 'Estorno', value: `Lote ${lote.numeroLoteEstorno}` } : null,
                    estornado && lote.motivoEstorno
                      ? { label: 'Motivo do estorno', value: <span data-no-translate>{lote.motivoEstorno}</span> }
                      : null,
                  ]}
                  status={<StatusBadge tone={estornado ? 'danger' : 'success'}>{SITUACAO_LOTE_LABEL[lote.situacao]}</StatusBadge>}
                  onOpen={() => void verItens(lote)}
                  actions={
                    <>
                      {estornado ? (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => setReverterLote(lote)}
                            title="Reverter estorno"
                            aria-label="Reverter estorno"
                          >
                            <IoArrowRedoOutline size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            onClick={() => setExcluirLote(lote)}
                            title="Excluir"
                            aria-label="Excluir"
                          >
                            <IoTrashOutline size={16} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="icon-button icon-button--danger"
                          onClick={() => abrirEstorno(lote)}
                          title="Estornar"
                          aria-label="Estornar"
                        >
                          <IoArrowUndoOutline size={16} />
                        </button>
                      )}
                    </>
                  }
                />
              );
            })}
          </DataList>
        </div>
      )}

      <AdvancedFiltersPanel open={filtrosOpen} onClose={() => setFiltrosOpen(false)} onApply={aplicarFiltros}>
        <div className="form-grid-2">
          <label>
            <span>Data início</span>
            <CustomDatePicker value={draft.dataInicio} onChange={(v) => setDraft((p) => ({ ...p, dataInicio: v }))} />
          </label>
          <label>
            <span>Data fim</span>
            <CustomDatePicker value={draft.dataFim} onChange={(v) => setDraft((p) => ({ ...p, dataFim: v }))} />
          </label>
          <label>
            <span>Imposto</span>
            <SearchableSelect
              options={IMPOSTO_FILTRO_OPTIONS}
              value={draft.imposto}
              onChange={(v) => setDraft((p) => ({ ...p, imposto: v as ImpostoAliquota | '' }))}
              searchPlaceholder="Pesquisar..."
              ariaLabel="Imposto"
            />
          </label>
          <label>
            <span>Situação</span>
            <SearchableSelect
              options={SITUACAO_OPTIONS}
              value={draft.situacao}
              onChange={(v) => setDraft((p) => ({ ...p, situacao: v as SituacaoLote | '' }))}
              enableSearch={false}
              ariaLabel="Situação"
            />
          </label>
        </div>
        <div className="aliq-lote-filter-clear">
          <button type="button" className="secondary-button" onClick={() => setDraft(FILTROS_VAZIOS)}>
            Limpar filtros
          </button>
        </div>
      </AdvancedFiltersPanel>

      {itensLote ? (
        <AliquotasLoteItensModal
          title={`Itens do lote ${itensLote.numeroLote}`}
          descricao={`${IMPOSTO_LABEL[itensLote.imposto] ?? itensLote.imposto} • nova alíquota ${formatAliquota(itensLote.valor)}`}
          itens={itens}
          loading={loadingItens}
          onClose={() => setItensLote(null)}
        />
      ) : null}

      {estornoLote ? (
        <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Estornar lote">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Estornar lote</h2>
              <ModalHeaderActions onClose={() => setEstornoLote(null)} disabled={estornando} expandable={false} />
            </header>
            <form
              className="module-form aliq-lote-estorno-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void confirmarEstorno();
              }}
            >
              <p>{`Deseja estornar o lote ${estornoLote.numeroLote} (${estornoLote.qtdRegistros} registros)?`}</p>
              <p className="aliq-lote-hint">
                Só voltam ao valor antigo os registros cuja alíquota atual ainda for a do lote. Os que foram alterados depois aparecem como divergências e ficam como estão.
              </p>
              <div className="form-grid-2">
              <label className="aliq-lote-full">
                <span>Motivo do estorno *</span>
                <input
                  type="text"
                  className={obrig.inputClass(motivoEstorno)}
                  value={motivoEstorno}
                  maxLength={MOTIVO_MAX}
                  onChange={(e) => setMotivoEstorno(e.target.value)}
                  placeholder="Ex: Alíquota aplicada no estado errado"
                  autoFocus
                />
                {obrig.error(motivoEstorno) ?? <small className="aliq-lote-hint">{`${motivoEstorno.length}/${MOTIVO_MAX} caracteres`}</small>}
              </label>
              </div>
              <footer className="modal-card__footer">
                <button type="submit" className="primary-button primary-button--warning" disabled={estornando}>
                  {estornando ? 'Estornando...' : 'Sim, estornar'}
                </button>
                <button type="button" className="secondary-button modal-card__close" onClick={() => setEstornoLote(null)} disabled={estornando}>
                  Cancelar
                </button>
              </footer>
            </form>
          </article>
        </section>
      ) : null}

      {reverterLote ? (
        <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Reverter estorno">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Reverter estorno</h2>
              <ModalHeaderActions onClose={() => setReverterLote(null)} disabled={processando} expandable={false} />
            </header>
            <p>{`Deseja reverter o estorno do lote ${reverterLote.numeroLote}?`}</p>
            <p className="aliq-lote-hint">
              A alíquota do lote volta a ser aplicada nos registros que ainda estão com o valor antigo. Os que foram alterados depois aparecem como divergências e ficam como estão.
            </p>
            <footer className="modal-card__footer">
              <button type="button" className="primary-button primary-button--warning" onClick={() => void confirmarReversao()} disabled={processando}>
                {processando ? 'Revertendo...' : 'Sim, reverter'}
              </button>
              <button type="button" className="secondary-button modal-card__close" onClick={() => setReverterLote(null)} disabled={processando}>
                Cancelar
              </button>
            </footer>
          </article>
        </section>
      ) : null}

      {excluirLote ? (
        <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Excluir lote">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Excluir lote</h2>
              <ModalHeaderActions onClose={() => setExcluirLote(null)} disabled={processando} expandable={false} />
            </header>
            <p>{`Deseja excluir definitivamente o lote ${excluirLote.numeroLote}?`}</p>
            <p className="aliq-lote-hint">O histórico do lote e do estorno será apagado e não poderá ser recuperado. As alíquotas dos cadastros não mudam.</p>
            <footer className="modal-card__footer">
              <button type="button" className="primary-button primary-button--danger" onClick={() => void confirmarExclusao()} disabled={processando}>
                {processando ? 'Excluindo...' : 'Sim, excluir'}
              </button>
              <button type="button" className="secondary-button modal-card__close" onClick={() => setExcluirLote(null)} disabled={processando}>
                Cancelar
              </button>
            </footer>
          </article>
        </section>
      ) : null}

      {resultado && !divergenciasOpen ? (
        <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label={resultado.tipo === 'ESTORNO' ? 'Lote estornado' : 'Estorno revertido'}>
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>{resultado.tipo === 'ESTORNO' ? 'Lote estornado' : 'Estorno revertido'}</h2>
              <ModalHeaderActions onClose={() => setResultado(null)} expandable={false} />
            </header>
            <p className="aliq-lote-lote-numero">
              {resultado.tipo === 'ESTORNO'
                ? `Lote de estorno nº ${resultado.numeroNovoLote}`
                : `Lote de reversão nº ${resultado.numeroNovoLote}`}
            </p>
            <p>
              {resultado.tipo === 'ESTORNO'
                ? `${resultado.qtd} registros voltaram ao valor antigo.`
                : `${resultado.qtd} registros voltaram à alíquota do lote ${resultado.numeroLote}.`}
            </p>
            {resultado.divergencias.length > 0 ? (
              <p className="aliq-lote-alert">
                {resultado.divergencias.length === 1
                  ? `1 registro foi alterado depois do lote ${resultado.numeroLote} e ficou como está.`
                  : `${resultado.divergencias.length} registros foram alterados depois do lote ${resultado.numeroLote} e ficaram como estão.`}
              </p>
            ) : null}
            <footer className="modal-card__footer">
              {resultado.divergencias.length > 0 ? (
                <button type="button" className="primary-button" onClick={() => setDivergenciasOpen(true)}>
                  Ver divergências
                </button>
              ) : (
                <button type="button" className="primary-button" onClick={() => setResultado(null)}>
                  OK
                </button>
              )}
              <button type="button" className="secondary-button modal-card__close" onClick={() => setResultado(null)}>
                Fechar
              </button>
            </footer>
          </article>
        </section>
      ) : null}

      {resultado && divergenciasOpen ? (
        <AliquotasLoteItensModal
          title={
            resultado.tipo === 'ESTORNO'
              ? `Divergências do estorno do lote ${resultado.numeroLote}`
              : `Divergências da reversão do lote ${resultado.numeroLote}`
          }
          descricao={
            resultado.tipo === 'ESTORNO'
              ? 'Registros que não voltaram porque a alíquota atual já não é a gravada pelo lote.'
              : 'Registros que não receberam de novo a alíquota do lote porque o valor atual já não é o antigo.'
          }
          itens={resultado.divergencias}
          onClose={() => {
            setDivergenciasOpen(false);
            setResultado(null);
          }}
        />
      ) : null}
    </div>
  );
}
