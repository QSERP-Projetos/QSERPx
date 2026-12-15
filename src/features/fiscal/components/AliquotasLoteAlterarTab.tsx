import { useEffect, useMemo, useRef, useState } from 'react';
import { IoCheckmarkDoneOutline, IoCloseOutline, IoEyeOutline, IoRefreshOutline, IoWarningOutline } from 'react-icons/io5';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { DecimalInput } from '../../../components/DecimalInput';
import { ListSearchField } from '../../../components/ListSearchField';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  aplicarAliquotas,
  cancelarPreviaAliquota,
  montarPreviaAliquota,
  obterDestinosAliquota,
  type AplicarResponseDto,
  type DestinoAliquotaDto,
  type FiltroAliquota,
  type FiltrosAliquotaDto,
  type ImpostoAliquota,
  type ParametrosAlteracaoDto,
  type PreviaItemDto,
  type PreviaResponseDto,
} from '../../../services/aliquotasLoteApi';
import {
  FILTRO_LABEL,
  FILTROS_ORDEM,
  IMPOSTOS,
  IMPOSTO_LABEL,
  MOTIVO_MAX,
  UFS,
  aliquotaValida,
  formatAliquota,
} from '../utils/aliquotasLote';
import { compareSortNumber, compareSortText, sortByComparator } from '../../../utils/tableSort';

type PreviaSortField = 'tabela' | 'registro' | 'atual' | 'novo';

const PAGE_SIZE = 200;

const FILTRO_CAMPO: Record<FiltroAliquota, keyof FiltrosAliquotaDto> = {
  UF_ORIGEM: 'ufOrigem',
  UF_DESTINO: 'ufDestino',
  NCM: 'ncm',
  MATERIAL: 'codigoMaterial',
  CLIENTE: 'codigoCliente',
  FORNECEDOR: 'codigoFornecedor',
};

const FILTRO_PLACEHOLDER: Partial<Record<FiltroAliquota, string>> = {
  NCM: 'Ex: 7318 ou 73181500',
  MATERIAL: 'Ex: 000123',
  CLIENTE: 'Ex: 00125',
  FORNECEDOR: 'Ex: 00310',
};

const UF_OPTIONS = [{ value: '', label: 'Todas' }, ...UFS.map((uf) => ({ value: uf, label: uf }))];
const IMPOSTO_OPTIONS = IMPOSTOS.map((i) => ({ value: i.value, label: i.label }));

const itemForaDaFaixa = (item: PreviaItemDto) => !aliquotaValida(item.valorNovo);

export function AliquotasLoteAlterarTab() {
  const { showToast } = useToast();
  const obrig = useRequiredFields();

  // Parâmetros
  const [imposto, setImposto] = useState<ImpostoAliquota | ''>('');
  const [valor, setValor] = useState<number | null>(null);
  const [usarSomenteAtual, setUsarSomenteAtual] = useState(false);
  const [somenteAtual, setSomenteAtual] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const [filtros, setFiltros] = useState<FiltrosAliquotaDto>({});

  // Destinos (tabelas atingidas)
  const [destinos, setDestinos] = useState<DestinoAliquotaDto[]>([]);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [loadingDestinos, setLoadingDestinos] = useState(false);

  // Prévia
  const [previa, setPrevia] = useState<PreviaResponseDto | null>(null);
  const [previaKey, setPreviaKey] = useState('');
  const [excluidos, setExcluidos] = useState<Set<number>>(new Set());
  const [gerandoPrevia, setGerandoPrevia] = useState(false);
  const [previaSearch, setPreviaSearch] = useState('');
  const [limite, setLimite] = useState(PAGE_SIZE);
  const [sortField, setSortField] = useState<PreviaSortField>('tabela');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Aplicação
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [resultado, setResultado] = useState<AplicarResponseDto | null>(null);
  const [cancelandoPrevia, setCancelandoPrevia] = useState(false);

  // A prévia fica salva no servidor: ao sair da tela sem aplicar, descarta.
  const previaIdRef = useRef<string | null>(null);
  useEffect(() => {
    previaIdRef.current = previa?.idPrevia || null;
  }, [previa]);
  useEffect(
    () => () => {
      const id = previaIdRef.current;
      if (id) void cancelarPreviaAliquota(id).catch(() => undefined);
    },
    [],
  );

  // Carrega as tabelas do imposto escolhido (ObterDestinosAliquota)
  useEffect(() => {
    if (!imposto) {
      setDestinos([]);
      setMarcados(new Set());
      return;
    }
    let cancelado = false;
    setLoadingDestinos(true);
    obterDestinosAliquota(imposto)
      .then((lista) => {
        if (cancelado) return;
        setDestinos(lista);
        setMarcados(new Set(lista.filter((x) => x.marcadoPorPadrao).map((x) => x.idDestino)));
      })
      .catch((err: unknown) => {
        if (cancelado) return;
        setDestinos([]);
        setMarcados(new Set());
        showToast(err instanceof Error ? err.message : 'Erro ao carregar tabelas do imposto.', 'error');
      })
      .finally(() => {
        if (!cancelado) setLoadingDestinos(false);
      });
    return () => {
      cancelado = true;
    };
  }, [imposto, showToast]);

  // Filtros disponíveis = os aceitos pelas tabelas marcadas
  const filtrosDisponiveis = useMemo(() => {
    const aceitos = new Set<FiltroAliquota>();
    destinos.filter((x) => marcados.has(x.idDestino)).forEach((x) => x.filtrosAceitos.forEach((f) => aceitos.add(f)));
    return FILTROS_ORDEM.filter((f) => aceitos.has(f));
  }, [destinos, marcados]);

  // Só manda filtros que as tabelas marcadas aceitam
  const filtrosEfetivos = useMemo(() => {
    const out: FiltrosAliquotaDto = {};
    filtrosDisponiveis.forEach((f) => {
      const campo = FILTRO_CAMPO[f];
      const v = String(filtros[campo] ?? '').trim();
      if (v) out[campo] = v;
    });
    return out;
  }, [filtros, filtrosDisponiveis]);

  const parametros: ParametrosAlteracaoDto | null = imposto
    ? {
        imposto,
        valor: Number(valor ?? 0),
        somenteAliquotaAtual: usarSomenteAtual ? Number(somenteAtual ?? 0) : null,
        destinos: Array.from(marcados).sort(),
        filtros: filtrosEfetivos,
        motivo: motivo.trim(),
      }
    : null;

  // A prévia só vale para os parâmetros com que foi gerada (motivo não conta)
  const chaveAtual = parametros ? JSON.stringify({ ...parametros, motivo: undefined }) : '';
  const previaDesatualizada = Boolean(previa) && previaKey !== chaveAtual;

  // ICMS: Estados e Tributação do Material – UF devem andar juntos
  const avisoIcms = useMemo(() => {
    if (imposto !== 'ICMS') return '';
    const est = destinos.find((x) => x.tabela === 'Estados');
    const mtuf = destinos.find((x) => x.tabela === 'Materiais_Tributacao_UF');
    if (!est || !mtuf) return '';
    if (marcados.has(est.idDestino) !== marcados.has(mtuf.idDestino)) {
      return 'O cálculo do ICMS lê primeiro a alíquota do material por UF. Altere Estados e Tributação do Material – UF juntos para não ficarem diferentes.';
    }
    return '';
  }, [destinos, imposto, marcados]);

  const toggleDestino = (id: string) => {
    setMarcados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setFiltro = (campo: keyof FiltrosAliquotaDto, v: string) => setFiltros((prev) => ({ ...prev, [campo]: v }));

  const validar = (): string | null => {
    if (!obrig.validate([imposto, motivo, valor])) return REQUIRED_FIELDS_MESSAGE;
    if (marcados.size === 0) return 'Marque ao menos uma tabela a alterar.';
    if (!aliquotaValida(Number(valor))) return 'Informe uma alíquota entre 0 e 100.';
    if (usarSomenteAtual && !aliquotaValida(Number(somenteAtual))) return 'Informe a alíquota atual entre 0 e 100.';
    if (motivo.trim().length > MOTIVO_MAX) return `O motivo deve ter no máximo ${MOTIVO_MAX} caracteres.`;
    return null;
  };

  const gerarPrevia = async () => {
    if (loadingDestinos) return;
    const erro = validar();
    if (erro || !parametros) {
      if (erro) showToast(erro, 'error');
      return;
    }
    setGerandoPrevia(true);
    try {
      const resp = await montarPreviaAliquota(parametros);
      setPrevia(resp);
      setPreviaKey(chaveAtual);
      // Linhas fora de 0 a 100 já vêm desmarcadas
      setExcluidos(new Set(resp.itens.filter(itemForaDaFaixa).map((it) => it.idItem)));
      setLimite(PAGE_SIZE);
      setPreviaSearch('');
      if (resp.itens.length === 0) showToast('Nenhum registro encontrado com esses filtros.', 'info');
      resp.avisos.forEach((aviso) => showToast(aviso, 'info'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao montar a prévia.', 'error');
    } finally {
      setGerandoPrevia(false);
    }
  };

  const descartarPrevia = async (avisar: boolean) => {
    const id = previa?.idPrevia;
    setPrevia(null);
    setPreviaKey('');
    setExcluidos(new Set());
    if (!id) return;
    setCancelandoPrevia(true);
    try {
      await cancelarPreviaAliquota(id);
      if (avisar) showToast('Prévia cancelada.', 'info');
    } catch (err) {
      if (avisar) showToast(err instanceof Error ? err.message : 'Erro ao cancelar a prévia.', 'error');
    } finally {
      setCancelandoPrevia(false);
    }
  };

  const limpar = () => {
    void descartarPrevia(false);
    setImposto('');
    setValor(null);
    setUsarSomenteAtual(false);
    setSomenteAtual(null);
    setMotivo('');
    setFiltros({});
    obrig.reset();
  };

  // ----- Lista da prévia -----
  const itensFiltrados = useMemo(() => {
    if (!previa) return [];
    const termo = previaSearch.trim().toLowerCase();
    const base = termo
      ? previa.itens.filter((it) =>
          [it.tabelaDescricao, it.registroDescricao, it.campoDescricao, it.ncm ?? '', ...Object.values(it.chave)]
            .join(' ')
            .toLowerCase()
            .includes(termo),
        )
      : previa.itens;

    return sortByComparator(base, sortDirection, (a, b) => {
      switch (sortField) {
        case 'registro':
          return compareSortText(a.registroDescricao, b.registroDescricao);
        case 'atual':
          return compareSortNumber(a.valorAtual, b.valorAtual);
        case 'novo':
          return compareSortNumber(a.valorNovo, b.valorNovo);
        case 'tabela':
        default:
          return (
            compareSortText(a.tabelaDescricao, b.tabelaDescricao) ||
            compareSortText(a.registroDescricao, b.registroDescricao)
          );
      }
    });
  }, [previa, previaSearch, sortDirection, sortField]);

  const handleSort = (field: PreviaSortField) => {
    if (field === sortField) setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const selecionaveis = itensFiltrados.filter((it) => !itemForaDaFaixa(it));
  const todosMarcados = selecionaveis.length > 0 && selecionaveis.every((it) => !excluidos.has(it.idItem));
  const algunsMarcados = !todosMarcados && selecionaveis.some((it) => !excluidos.has(it.idItem));

  const toggleTodos = () => {
    setExcluidos((prev) => {
      const next = new Set(prev);
      selecionaveis.forEach((it) => {
        if (todosMarcados) next.add(it.idItem);
        else next.delete(it.idItem);
      });
      return next;
    });
  };

  const toggleItem = (id: number) => {
    setExcluidos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Total por tabela considerando o que ficou marcado (usado na confirmação)
  const totaisSelecionados = useMemo(() => {
    if (!previa) return [];
    return previa.totaisPorTabela.map((t) => ({
      ...t,
      selecionados: previa.itens.filter((it) => it.idDestino === t.idDestino && !excluidos.has(it.idItem)).length,
    }));
  }, [excluidos, previa]);

  const totalSelecionado = totaisSelecionados.reduce((acc, t) => acc + t.selecionados, 0);
  const qtdDifereEstado = previa?.itens.filter((it) => it.difereDoEstado).length ?? 0;

  const abrirConfirmacao = () => {
    if (!previa || previaDesatualizada) {
      showToast('Os parâmetros mudaram. Gere a prévia novamente.', 'info');
      return;
    }
    const erro = validar();
    if (erro) {
      showToast(erro, 'error');
      return;
    }
    if (totalSelecionado === 0) {
      showToast('Selecione ao menos um registro da prévia.', 'info');
      return;
    }
    setConfirmOpen(true);
  };

  const aplicar = async () => {
    if (!previa || !parametros) return;
    setAplicando(true);
    try {
      const resp = await aplicarAliquotas({
        idPrevia: previa.idPrevia,
        itensExcluidos: Array.from(excluidos),
        motivo: parametros.motivo,
      });
      setConfirmOpen(false);
      setResultado(resp);
      setPrevia(null);
      setPreviaKey('');
      setExcluidos(new Set());
      showToast(`Lote ${resp.numeroLote} aplicado com sucesso.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao aplicar as alíquotas.', 'error');
    } finally {
      setAplicando(false);
    }
  };

  const fecharResultado = () => {
    setResultado(null);
    setMotivo('');
    obrig.reset();
  };

  return (
    <div className="aliq-lote-alterar">
      <form
        className="module-form aliq-lote-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void gerarPrevia();
        }}
      >
        {/* 1. Imposto, alíquota nova e motivo */}
        <div className="form-grid-3">
          <label>
            <span>Imposto *</span>
            <SearchableSelect
              className={obrig.wrapperClass(imposto)}
              options={IMPOSTO_OPTIONS}
              value={imposto}
              onChange={(v) => setImposto(v as ImpostoAliquota)}
              placeholder="Selecione o imposto"
              searchPlaceholder="Pesquisar..."
              ariaLabel="Imposto"
            />
            {obrig.error(imposto) ?? <small className="aliq-lote-hint">Selecionar o imposto para substituição</small>}
          </label>

          <label>
            <span>Nova alíquota (%) *</span>
            <DecimalInput
              className={obrig.inputClass(valor)}
              value={valor}
              onChange={setValor}
              decimals={4}
              minDecimals={2}
              min={0}
              placeholder="Ex: 12,00 (0 para zerar)"
              ariaLabel="Nova alíquota"
            />
            {obrig.error(valor) ?? <small className="aliq-lote-hint">Substitui a alíquota atual. Para zerar, informe 0.</small>}
          </label>

          <label>
            <span>Motivo *</span>
            <input
              type="text"
              className={obrig.inputClass(motivo)}
              value={motivo}
              maxLength={MOTIVO_MAX}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Redução ICMS 10% – LC 214/2025"
            />
            {obrig.error(motivo) ?? <small className="aliq-lote-hint">{`${motivo.length}/${MOTIVO_MAX} caracteres`}</small>}
          </label>

          <label className="checkbox-field">
            <span>Só onde a alíquota atual for</span>
            <input
              type="checkbox"
              checked={usarSomenteAtual}
              onChange={(e) => setUsarSomenteAtual(e.target.checked)}
              aria-label="Só onde a alíquota atual for"
            />
          </label>

          <label>
            <span>Alíquota atual (%)</span>
            <DecimalInput
              value={somenteAtual}
              onChange={setSomenteAtual}
              decimals={4}
              minDecimals={2}
              min={0}
              disabled={!usarSomenteAtual}
              placeholder="Ex: 18,00"
              ariaLabel="Alíquota atual"
            />
          </label>

        </div>

        {/* 2. Tabelas atingidas */}
        <h3 className="aliq-lote-section-title">Tabelas a alterar</h3>
        {!imposto ? (
          <p className="module-empty">Selecione o imposto para ver as tabelas.</p>
        ) : loadingDestinos ? (
          <p className="module-empty">Carregando tabelas...</p>
        ) : destinos.length === 0 ? (
          <p className="module-empty">Nenhuma tabela cadastrada para este imposto.</p>
        ) : (
          <div className="aliq-lote-destinos" role="group" aria-label="Tabelas a alterar">
            {destinos.map((dest) => (
              <label key={dest.idDestino} className="aliq-lote-destino">
                <input type="checkbox" checked={marcados.has(dest.idDestino)} onChange={() => toggleDestino(dest.idDestino)} />
                <span className="aliq-lote-destino__text">
                  <strong>{dest.tabelaDescricao}</strong>
                  <small>{dest.campoDescricao}</small>
                  <small className="aliq-lote-destino__tech" data-no-translate>{`${dest.tabela}.${dest.campo}`}</small>
                </span>
              </label>
            ))}
          </div>
        )}
        {avisoIcms ? (
          <p className="aliq-lote-alert">
            <IoWarningOutline size={16} />
            {avisoIcms}
          </p>
        ) : null}

        {/* 3. Filtros aceitos pelas tabelas marcadas */}
        {filtrosDisponiveis.length > 0 ? (
          <>
            <h3 className="aliq-lote-section-title">Filtros</h3>
            <div className="form-grid-3">
              {filtrosDisponiveis.map((f) => {
                const campo = FILTRO_CAMPO[f];
                const valorFiltro = String(filtros[campo] ?? '');
                return (
                  <label key={f}>
                    <span>{FILTRO_LABEL[f]}</span>
                    {f === 'UF_ORIGEM' || f === 'UF_DESTINO' ? (
                      <SearchableSelect
                        options={UF_OPTIONS}
                        value={valorFiltro}
                        onChange={(v) => setFiltro(campo, v)}
                        searchPlaceholder="Pesquisar..."
                        ariaLabel={FILTRO_LABEL[f]}
                      />
                    ) : (
                      <input
                        type="text"
                        value={valorFiltro}
                        onChange={(e) => setFiltro(campo, e.target.value)}
                        placeholder={FILTRO_PLACEHOLDER[f] ?? 'Digite o código'}
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </>
        ) : null}

        <footer className="aliq-lote-form__actions">
          <button type="submit" className="primary-button" disabled={gerandoPrevia || aplicando || loadingDestinos}>
            <IoEyeOutline size={16} />
            {gerandoPrevia ? 'Gerando...' : 'Prévia'}
          </button>
          <button type="button" className="secondary-button" onClick={limpar} disabled={gerandoPrevia || aplicando}>
            Limpar
          </button>
        </footer>
      </form>

      {/* 4. Prévia */}
      {previa ? (
        <section className="aliq-lote-previa" aria-label="Prévia">
          <div className="aliq-lote-previa__top">
            <div className="clientes-panel__summary">
              <strong>Prévia</strong>
              <span>{`${totalSelecionado} de ${previa.totalRegistros} registros selecionados`}</span>
            </div>
            <div className="list-layout-controls clientes-panel__controls">
              <ListSearchField
                value={previaSearch}
                onChange={(v) => {
                  setPreviaSearch(v);
                  setLimite(PAGE_SIZE);
                }}
                mobileLabel="Prévia"
                placeholder="Pesquisar tabela, registro ou NCM"
                className="clientes-search"
              />
              <button
                type="button"
                className="icon-button module-action-button"
                onClick={() => void gerarPrevia()}
                disabled={gerandoPrevia}
                title="Gerar prévia novamente"
                aria-label="Gerar prévia novamente"
              >
                <IoRefreshOutline size={16} />
              </button>
              <button
                type="button"
                className="icon-button module-action-button icon-button--danger"
                onClick={() => void descartarPrevia(true)}
                disabled={aplicando || cancelandoPrevia}
                title="Cancelar prévia"
                aria-label="Cancelar prévia"
              >
                <IoCloseOutline size={16} />
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={abrirConfirmacao}
                disabled={aplicando || cancelandoPrevia || previaDesatualizada || totalSelecionado === 0}
              >
                <IoCheckmarkDoneOutline size={16} />
                Aplicar
              </button>
            </div>
          </div>

          {previaDesatualizada ? (
            <p className="aliq-lote-alert">
              <IoWarningOutline size={16} />
              Os parâmetros mudaram depois da prévia. Gere a prévia novamente para aplicar.
            </p>
          ) : null}
          {qtdDifereEstado > 0 ? (
            <p className="aliq-lote-alert aliq-lote-alert--info">
              <IoWarningOutline size={16} />
              {`${qtdDifereEstado} materiais têm alíquota por UF diferente da alíquota do estado.`}
            </p>
          ) : null}

          {itensFiltrados.length === 0 ? (
            <p className="module-empty">Nenhum registro encontrado.</p>
          ) : (
            <div className="data-cards-region">
              <DataListSortBar
                options={[
                  { field: 'tabela', label: 'Tabela' },
                  { field: 'registro', label: 'Registro' },
                  { field: 'atual', label: 'Atual' },
                  { field: 'novo', label: 'Nova' },
                ]}
                active={sortField}
                direction={sortDirection}
                onSort={handleSort}
              >
                <label className="aliq-lote-select-all">
                  <span>Selecionar todas</span>
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    ref={(el) => {
                      if (el) el.indeterminate = algunsMarcados;
                    }}
                    onChange={toggleTodos}
                    aria-label="Selecionar todas"
                  />
                </label>
              </DataListSortBar>

              <div className="aliq-lote-previa__scroll">
              <DataList ariaLabel="Registros da prévia">
                {itensFiltrados.slice(0, limite).map((it) => {
                  const fora = itemForaDaFaixa(it);
                  const marcado = !excluidos.has(it.idItem);
                  return (
                    <DataListItem
                      key={it.idItem}
                      selected={marcado && !fora}
                      leading={
                        <input
                          type="checkbox"
                          checked={marcado && !fora}
                          disabled={fora}
                          onChange={() => toggleItem(it.idItem)}
                          aria-label="Selecionar registro"
                        />
                      }
                      code={it.tabelaDescricao}
                      title={<span data-no-translate>{it.registroDescricao}</span>}
                      subtitle={it.campoDescricao}
                      details={[
                        it.ncm ? { label: 'NCM', value: <span data-no-translate>{it.ncm}</span> } : null,
                        it.aliquotaEstado != null ? { label: 'Alíquota do estado', value: formatAliquota(it.aliquotaEstado) } : null,
                      ]}
                      status={
                        fora ? (
                          <StatusBadge tone="danger">Fora de 0 a 100</StatusBadge>
                        ) : it.difereDoEstado ? (
                          <StatusBadge tone="warning">Difere do estado</StatusBadge>
                        ) : undefined
                      }
                      aside={
                        <span className="aliq-lote-change" data-no-translate>
                          <span className="aliq-lote-change__atual" title="Alíquota atual">{formatAliquota(it.valorAtual)}</span>
                          <span className="aliq-lote-change__seta" aria-hidden="true">→</span>
                          <span className="aliq-lote-change__nova" title="Alíquota nova">{formatAliquota(it.valorNovo)}</span>
                        </span>
                      }
                    />
                  );
                })}
              </DataList>

              {itensFiltrados.length > limite ? (
                <div className="aliq-lote-more">
                  <button type="button" className="secondary-button" onClick={() => setLimite((n) => n + PAGE_SIZE)}>
                    {`Mostrar mais (${itensFiltrados.length - limite} restantes)`}
                  </button>
                </div>
              ) : null}
              </div>
            </div>
          )}

        </section>
      ) : null}

      {/* Confirmação */}
      {confirmOpen && previa && imposto ? (
        <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirmar aplicação">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Confirmar aplicação</h2>
              <ModalHeaderActions onClose={() => setConfirmOpen(false)} disabled={aplicando} expandable={false} />
            </header>
            <p>{`Deseja alterar ${totalSelecionado} registros de ${IMPOSTO_LABEL[imposto]} para ${formatAliquota(Number(valor ?? 0))}?`}</p>
            <ul className="aliq-lote-confirm-list">
              {totaisSelecionados
                .filter((t) => t.selecionados > 0)
                .map((t) => (
                  <li key={t.idDestino}>{`${t.tabelaDescricao} • ${t.campoDescricao}: ${t.selecionados}`}</li>
                ))}
            </ul>
            <p className="aliq-lote-hint">A gravação é feita de uma vez (tudo ou nada) e poderá ser desfeita na guia Estornar.</p>
            <footer className="modal-card__footer">
              <button type="button" className="primary-button primary-button--warning" onClick={() => void aplicar()} disabled={aplicando}>
                {aplicando ? 'Aplicando...' : 'Sim, aplicar'}
              </button>
              <button type="button" className="secondary-button modal-card__close" onClick={() => setConfirmOpen(false)} disabled={aplicando}>
                Cancelar
              </button>
            </footer>
          </article>
        </section>
      ) : null}

      {/* Resultado */}
      {resultado ? (
        <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Alíquotas aplicadas">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Alíquotas aplicadas</h2>
              <ModalHeaderActions onClose={fecharResultado} expandable={false} />
            </header>
            <p className="aliq-lote-lote-numero">{`Lote nº ${resultado.numeroLote}`}</p>
            <p>{`${resultado.qtdRegistros} registros alterados.`}</p>
            <footer className="modal-card__footer">
              <button type="button" className="primary-button" onClick={fecharResultado}>
                OK
              </button>
              <button type="button" className="secondary-button modal-card__close" onClick={fecharResultado}>
                Fechar
              </button>
            </footer>
          </article>
        </section>
      ) : null}
    </div>
  );
}
