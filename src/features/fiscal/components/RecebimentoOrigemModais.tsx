import { useEffect, useState } from 'react';
import { IoAddOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { DataList, DataListItem } from '../../../components/DataList';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import {
  formatCurrencyBr,
  formatDecimal,
  importarPedidosParaItens,
  listarPedidosPendentes,
  prepararComplementoItem,
  prepararDevolucaoItem,
  prepararRetornoBeneficiamento,
  salvarComplementoItem,
  salvarDevolucaoItem,
  salvarPedidosItem,
  salvarRetornoTerceiros,
  toBrDateFromIso,
  type ItemComplemDto,
  type ItemDevDto,
  type ItemPedidoVinculoDto,
  type ItemTerceiroVinculoDto,
  type MotivoDevolucaoDto,
  type OrigemNfComplemDisponivelDto,
  type OrigemNfDevolucaoDisponivelDto,
  type PedidoCompraPendenteDto,
  type RecebimentoItemDto,
  type RetornoBeneficiamentoPrepDto,
} from '../../../services/recebimentoApi';

/* ============================================================================
 * 1. Pedidos de Compra Pendentes (para importar itens no Recebimento)
 * ========================================================================== */
export function RecebimentoPedidosPendentesModal({
  open,
  numReceb,
  codigoFornecedor,
  localReceb,
  onImported,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  codigoFornecedor: number;
  localReceb?: string;
  onImported: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [busca, setBusca] = useState('');
  const [pedidos, setPedidos] = useState<PedidoCompraPendenteDto[]>([]);
  const [selecionados, setSelecionados] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  const keyOf = (p: PedidoCompraPendenteDto) => `${p.numPedido}|${p.numPrograma}|${p.codigoMaterial}|${p.dataEntrega}`;

  const carregar = async () => {
    setLoading(true);
    try {
      const res = await listarPedidosPendentes(codigoFornecedor, localReceb, busca);
      setPedidos(res);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao buscar pedidos pendentes.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && codigoFornecedor > 0) {
      setSelecionados({});
      void carregar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, codigoFornecedor, localReceb]);

  if (!open) return null;

  const toggle = (p: PedidoCompraPendenteDto) => {
    const k = keyOf(p);
    setSelecionados((prev) => {
      const next = { ...prev };
      if (k in next) delete next[k];
      else next[k] = p.saldoDisponivel;
      return next;
    });
  };

  const handleImport = async () => {
    const lista = pedidos
      .filter((p) => keyOf(p) in selecionados)
      .map((p) => ({
        numPedido: p.numPedido,
        numPrograma: p.numPrograma,
        codigoMaterial: p.codigoMaterial,
        dataEntrega: p.dataEntrega,
        qtdEntregar: selecionados[keyOf(p)] || p.saldoDisponivel,
      }));
    if (lista.length === 0) {
      showAlert('Selecione ao menos um item de pedido para importar.', { variant: 'warning' });
      return;
    }

    setImporting(true);
    try {
      const msg = await importarPedidosParaItens(numReceb, lista);
      showToast(msg, 'success');
      onImported();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao importar itens do pedido.', { variant: 'error' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Importar pedidos de compra">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Pedidos de compra em aberto</h2>
            <p className="fat-hint-text">Selecione os itens de pedido que serão incluídos neste recebimento.</p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={importing} />
        </header>

        <div className="fat-modal-body module-form">
          <div className="fat-field">
            <span>Pesquisar pedido / material</span>
            <div className="clientes-cep-input">
              <input
                type="search"
                placeholder="Digite o número do pedido, código ou material..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void carregar();
                  }
                }}
              />
              <button
                type="button"
                className="icon-button clientes-cep-search"
                aria-label="Pesquisar pedidos"
                title="Pesquisar pedidos"
                onClick={() => void carregar()}
              >
                <IoSearchOutline size={16} />
              </button>
            </div>
          </div>

          {loading ? (
            <p className="module-empty">Carregando pedidos em aberto...</p>
          ) : pedidos.length === 0 ? (
            <p className="module-empty">Nenhum pedido de compra em aberto encontrado para este fornecedor.</p>
          ) : (
            <DataList ariaLabel="Pedidos de compra pendentes">
              {pedidos.map((p) => {
                const k = keyOf(p);
                const checked = k in selecionados;
                return (
                  <DataListItem
                    key={k}
                    selected={checked}
                    leading={
                      <input
                        type="checkbox"
                        checked={checked}
                        aria-label={`Selecionar pedido ${p.numPedido}`}
                        onChange={() => toggle(p)}
                      />
                    }
                    code={`Ped. ${p.numPedido}`}
                    title={`${p.codigoMaterial} - ${p.descricaoMaterial}`}
                    subtitle={`Entrega: ${toBrDateFromIso(p.dataEntrega)} • Prog. ${p.numPrograma}`}
                    details={[
                      { label: 'Saldo', value: `${formatDecimal(p.saldoDisponivel, 3)} ${p.unidMedida}` },
                      { label: 'Preço', value: `${p.moedaPedido} ${formatDecimal(p.precoVigente, 4)}` },
                    ]}
                    aside={
                      checked ? (
                        <input
                          type="number"
                          step="0.001"
                          className="fat-cell-input"
                          aria-label="Quantidade a entregar"
                          value={selecionados[k]}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setSelecionados((prev) => ({
                              ...prev,
                              [k]: Number(e.target.value) || 0,
                            }))
                          }
                        />
                      ) : undefined
                    }
                    onOpen={() => toggle(p)}
                  />
                );
              })}
            </DataList>
          )}
        </div>

        <footer className="modal-card__footer">
          <button
            type="button"
            className="primary-button"
            disabled={importing || Object.keys(selecionados).length === 0}
            onClick={() => void handleImport()}
          >
            {importing ? 'Importando...' : `Importar selecionados (${Object.keys(selecionados).length})`}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={importing}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 2. Recebimento - Itens Pedidos (vínculo manual pedido x item)
 * ========================================================================== */
export function RecebimentoItemPedidosModal({
  open,
  numReceb,
  item,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  item: RecebimentoItemDto;
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [linhas, setLinhas] = useState<ItemPedidoVinculoDto[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setLinhas(item.pedidos ? item.pedidos.map((p) => ({ ...p })) : []);
    }
  }, [open, item]);

  if (!open) return null;

  const addLinha = () => {
    setLinhas((prev) => [
      ...prev,
      {
        numPedido: 0,
        numPrograma: 1,
        versaoPedido: 0,
        qtdEntregue: item.qtdNotaFiscal,
        precoNegociado: item.valorUnitario,
      },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await salvarPedidosItem(numReceb, item.numItem, linhas);
      showToast('Pedidos vinculados ao item salvos.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar vínculos de pedido.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pedidos vinculados ao item">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Pedidos vinculados ao item {String(item.numItem).padStart(2, '0')}</h2>
            <p className="fat-hint-text">
              {item.codigoMaterial} - {item.descricaoMaterial} • Qtd NF: {formatDecimal(item.qtdNotaFiscal, 3)}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="fat-modal-body module-form">
          {!readOnly ? (
            <div>
              <button type="button" className="secondary-button" onClick={addLinha} disabled={saving}>
                <IoAddOutline size={16} />
                Adicionar vínculo de pedido
              </button>
            </div>
          ) : null}

          {linhas.length === 0 ? (
            <p className="module-empty">Nenhum pedido vinculado manualmente (será baixado automaticamente por saldo se houver).</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Programa</th>
                    <th>Qtd entregue</th>
                    <th>Preço negociado</th>
                    {!readOnly ? <th>Ações</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((l, idx) => (
                    <tr key={`${idx}-${l.numPedido}`}>
                      <td>
                        <input
                          type="number"
                          value={l.numPedido}
                          disabled={readOnly || saving}
                          onChange={(e) =>
                            setLinhas((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, numPedido: Number(e.target.value) || 0 } : x)),
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={l.numPrograma}
                          disabled={readOnly || saving}
                          onChange={(e) =>
                            setLinhas((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, numPrograma: Number(e.target.value) || 1 } : x)),
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.001"
                          value={l.qtdEntregue}
                          disabled={readOnly || saving}
                          onChange={(e) =>
                            setLinhas((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, qtdEntregue: Number(e.target.value) || 0 } : x)),
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.0001"
                          value={l.precoNegociado}
                          disabled={readOnly || saving}
                          onChange={(e) =>
                            setLinhas((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, precoNegociado: Number(e.target.value) || 0 } : x)),
                            )
                          }
                        />
                      </td>
                      {!readOnly ? (
                        <td>
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            title="Remover vínculo"
                            aria-label="Remover vínculo"
                            onClick={() => setLinhas((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <IoTrashOutline size={16} />
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar vínculos'}
            </button>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 3. NF Origem (Beneficiamento / Conjunto / Complemento / Devolução)
 * ========================================================================== */
export function RecebimentoOrigemModal({
  open,
  numReceb,
  tipoOperacao,
  item,
  motivosDevolucao,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  tipoOperacao: number;
  item: RecebimentoItemDto;
  motivosDevolucao: MotivoDevolucaoDto[];
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Modo Beneficiamento / Retorno Conjunto (3, 4, 8, 12)
  const [prepRetorno, setPrepRetorno] = useState<RetornoBeneficiamentoPrepDto | null>(null);
  const [compSelecionado, setCompSelecionado] = useState('');
  const [vinculosRetorno, setVinculosRetorno] = useState<ItemTerceiroVinculoDto[]>([]);

  // Modo Complemento (5, 7)
  const [complems, setComplems] = useState<ItemComplemDto[]>([]);
  const [complemDisponiveis, setComplemDisponiveis] = useState<OrigemNfComplemDisponivelDto[]>([]);

  // Modo Devolução (6)
  const [devs, setDevs] = useState<ItemDevDto[]>([]);
  const [devDisponiveis, setDevDisponiveis] = useState<OrigemNfDevolucaoDisponivelDto[]>([]);
  const [codDevolucao, setCodDevolucao] = useState<number>(0);
  const [substituirTributos, setSubstituirTributos] = useState(false);

  const modo: 'retorno' | 'complemento' | 'devolucao' =
    tipoOperacao === 6 ? 'devolucao' : tipoOperacao === 5 || tipoOperacao === 7 ? 'complemento' : 'retorno';

  const carregar = async (componente?: string) => {
    setLoading(true);
    try {
      if (modo === 'retorno') {
        const res = await prepararRetornoBeneficiamento(numReceb, item.numItem, componente);
        setPrepRetorno(res);
        setCompSelecionado(res.codigoMaterialSaida);
        setVinculosRetorno(res.vinculos);
      } else if (modo === 'complemento') {
        const res = await prepararComplementoItem(numReceb, item.numItem);
        setComplems(res.salvos);
        setComplemDisponiveis(res.disponiveis);
      } else {
        const res = await prepararDevolucaoItem(numReceb, item.numItem);
        setDevs(res.salvos);
        setDevDisponiveis(res.disponiveis);
        setCodDevolucao(res.salvos[0]?.codigoDevolucao || motivosDevolucao[0]?.codigoDevolucao || 0);
      }
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar notas de origem.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, numReceb, item.numItem, tipoOperacao]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      if (modo === 'retorno') {
        await salvarRetornoTerceiros(numReceb, item.numItem, vinculosRetorno);
      } else if (modo === 'complemento') {
        await salvarComplementoItem(numReceb, item.numItem, complems);
      } else {
        await salvarDevolucaoItem({
          numReceb,
          numItem: item.numItem,
          codigoDevolucao: codDevolucao,
          devolucoes: devs,
          substituirTributacoesOrigem: substituirTributos,
        });
      }
      showToast('Notas fiscais de origem salvas com sucesso.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar notas fiscais de origem.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const titulo =
    modo === 'devolucao'
      ? 'Devolução - Notas fiscais de origem'
      : modo === 'complemento'
        ? 'Complemento - Notas fiscais de origem'
        : tipoOperacao === 8
          ? 'Retorno de conjunto - Componentes e NFs de envio'
          : 'Retorno de beneficiamento - NFs em terceiro';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={titulo}>
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>{titulo}</h2>
            <p className="fat-hint-text">
              Item {String(item.numItem).padStart(2, '0')} • {item.codigoMaterial} ({formatDecimal(item.qtdNotaFiscal, 3)} {item.unidadeMedida})
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="fat-modal-body module-form">
          {loading ? (
            <p className="module-empty">Carregando documentos de origem...</p>
          ) : modo === 'retorno' && prepRetorno ? (
            <>
              {tipoOperacao === 8 && prepRetorno.componentesConjunto.length > 0 ? (
                <div className="form-grid-2">
                  <label className="form-grid-2__full">
                    <span>Componente do conjunto</span>
                    <SearchableSelect
                      options={prepRetorno.componentesConjunto.map((c) => ({
                        value: c.codigoMaterial,
                        label: `${c.codigoMaterial} - ${c.descricaoMaterial} (Nec: ${formatDecimal(c.qtdNecessaria, 3)} ${c.unidMedida})`,
                      }))}
                      value={compSelecionado}
                      onChange={(val) => void carregar(val)}
                    />
                  </label>
                </div>
              ) : null}

              <p className="fat-hint-text">Notas fiscais enviadas para terceiros disponíveis ({prepRetorno.codigoMaterialSaida}):</p>
              {prepRetorno.notasDisponiveis.length === 0 ? (
                <p className="module-empty">Nenhuma NF de remessa em terceiro com saldo disponível encontrada.</p>
              ) : (
                <DataList ariaLabel="Notas em terceiro disponíveis">
                  {prepRetorno.notasDisponiveis.map((nf) => (
                    <DataListItem
                      key={`${nf.numNotaFiscal}-${nf.serNotaFiscal}`}
                      code={`${nf.numNotaFiscal}/${nf.serNotaFiscal}`}
                      title={`Material ${nf.codigoMaterial}`}
                      details={[
                        { label: 'Emissão', value: toBrDateFromIso(nf.dataEmissao) || '-' },
                        { label: 'Saldo', value: `${formatDecimal(nf.saldoDisponivel, 3)} ${nf.unidMedida}` },
                      ]}
                      actions={
                        !readOnly ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => {
                              if (
                                vinculosRetorno.some(
                                  (v) => v.numNotaFiscal === nf.numNotaFiscal && v.serNotaFiscal === nf.serNotaFiscal,
                                )
                              ) {
                                return;
                              }
                              setVinculosRetorno((prev) => [
                                ...prev,
                                {
                                  codigoMaterial: nf.codigoMaterial,
                                  numNotaFiscal: nf.numNotaFiscal,
                                  serNotaFiscal: nf.serNotaFiscal,
                                  qtdDevolvida: Math.min(nf.saldoDisponivel, item.qtdNotaFiscal),
                                  unidMedida: nf.unidMedida,
                                },
                              ]);
                            }}
                          >
                            Vincular
                          </button>
                        ) : undefined
                      }
                    />
                  ))}
                </DataList>
              )}

              {vinculosRetorno.length > 0 ? (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>NF / Série</th>
                        <th>Material</th>
                        <th>Qtd retornada</th>
                        <th>UN</th>
                        {!readOnly ? <th>Ações</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {vinculosRetorno.map((v, idx) => (
                        <tr key={`${v.numNotaFiscal}-${v.serNotaFiscal}-${idx}`}>
                          <td>{`${v.numNotaFiscal}/${v.serNotaFiscal}`}</td>
                          <td>{v.codigoMaterial}</td>
                          <td>
                            <input
                              type="number"
                              step="0.001"
                              value={v.qtdDevolvida}
                              disabled={readOnly || saving}
                              onChange={(e) =>
                                setVinculosRetorno((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, qtdDevolvida: Number(e.target.value) || 0 } : x)),
                                )
                              }
                            />
                          </td>
                          <td>{v.unidMedida}</td>
                          {!readOnly ? (
                            <td>
                              <button
                                type="button"
                                className="icon-button icon-button--danger"
                                onClick={() => setVinculosRetorno((prev) => prev.filter((_, i) => i !== idx))}
                              >
                                <IoTrashOutline size={16} />
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          ) : modo === 'complemento' ? (
            <>
              <p className="fat-hint-text">Notas de recebimento anteriores deste emitente:</p>
              {complemDisponiveis.length === 0 ? (
                <p className="module-empty">Nenhuma nota de origem disponível encontrada para complemento.</p>
              ) : (
                <DataList ariaLabel="Notas disponíveis para complemento">
                  {complemDisponiveis.map((c) => (
                    <DataListItem
                      key={`${c.numRecebOrigem}-${c.numItemOrigem}`}
                      code={`NF ${c.numNfOrigem}/${c.serNfOrigem}`}
                      title={`NR ${c.numRecebOrigem} • Item ${c.numItemOrigem}`}
                      details={[
                        { label: 'Emissão', value: toBrDateFromIso(c.dataNotaFiscal) },
                        { label: 'Qtd', value: formatDecimal(c.qtdNotaFiscal, 3) },
                        { label: 'Unitário', value: formatCurrencyBr(c.valorUnitario) },
                      ]}
                      actions={
                        !readOnly ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() =>
                              setComplems((prev) => [
                                ...prev,
                                {
                                  numNfOrigem: c.numNfOrigem,
                                  numRecebOrigem: c.numRecebOrigem,
                                  numItemOrigem: c.numItemOrigem,
                                  qtdFaturada: Math.min(c.qtdNotaFiscal, item.qtdNotaFiscal),
                                  precoNegociado: c.valorUnitario,
                                },
                              ])
                            }
                          >
                            Vincular
                          </button>
                        ) : undefined
                      }
                    />
                  ))}
                </DataList>
              )}

              {complems.length > 0 ? (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>NF Origem</th>
                        <th>NR Origem</th>
                        <th>Item</th>
                        <th>Qtd faturada</th>
                        <th>Preço negociado</th>
                        {!readOnly ? <th>Ações</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {complems.map((c, idx) => (
                        <tr key={`${c.numNfOrigem}-${c.numItemOrigem}-${idx}`}>
                          <td>{c.numNfOrigem}</td>
                          <td>{c.numRecebOrigem}</td>
                          <td>{c.numItemOrigem}</td>
                          <td>
                            <input
                              type="number"
                              step="0.001"
                              value={c.qtdFaturada}
                              disabled={readOnly || saving}
                              onChange={(e) =>
                                setComplems((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, qtdFaturada: Number(e.target.value) || 0 } : x)),
                                )
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.0001"
                              value={c.precoNegociado}
                              disabled={readOnly || saving}
                              onChange={(e) =>
                                setComplems((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, precoNegociado: Number(e.target.value) || 0 } : x)),
                                )
                              }
                            />
                          </td>
                          {!readOnly ? (
                            <td>
                              <button
                                type="button"
                                className="icon-button icon-button--danger"
                                onClick={() => setComplems((prev) => prev.filter((_, i) => i !== idx))}
                              >
                                <IoTrashOutline size={16} />
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="form-grid-2">
                <label>
                  <span>Motivo da devolução *</span>
                  <SearchableSelect
                    options={motivosDevolucao.map((m) => ({
                      value: String(m.codigoDevolucao),
                      label: `${m.codigoDevolucao} - ${m.descricao}`,
                    }))}
                    value={codDevolucao ? String(codDevolucao) : ''}
                    disabled={readOnly || saving}
                    onChange={(val) => setCodDevolucao(Number(val) || 0)}
                  />
                </label>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={substituirTributos}
                    disabled={readOnly || saving}
                    onChange={(e) => setSubstituirTributos(e.target.checked)}
                  />
                  Substituir tributações do item pelas NFs de origem ao salvar
                </label>
              </div>

              {devDisponiveis.length === 0 ? (
                <p className="module-empty">Nenhuma nota fiscal de saída encontrada para devolução deste item.</p>
              ) : (
                <DataList ariaLabel="Notas fiscais de saída para devolução">
                  {devDisponiveis.map((d) => (
                    <DataListItem
                      key={`${d.numNfOrigem}-${d.serNfOrigem}`}
                      code={`${d.numNfOrigem}/${d.serNfOrigem}`}
                      title={`Emissão ${toBrDateFromIso(d.dataNfOrigem) || '-'}`}
                      details={[{ label: 'Qtd faturada', value: formatDecimal(d.qtdFaturada, 3) }]}
                      actions={
                        !readOnly ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() =>
                              setDevs((prev) => [
                                ...prev,
                                {
                                  numNfOrigem: d.numNfOrigem,
                                  serNfOrigem: d.serNfOrigem,
                                  dataNfOrigem: d.dataNfOrigem,
                                  qtdDevolvida: Math.min(d.saldoDevolver, item.qtdNotaFiscal),
                                  codigoDevolucao: codDevolucao,
                                  numDocInsp: '',
                                },
                              ])
                            }
                          >
                            Vincular
                          </button>
                        ) : undefined
                      }
                    />
                  ))}
                </DataList>
              )}

              {devs.length > 0 ? (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>NF Origem</th>
                        <th>Série</th>
                        <th>Qtd devolvida</th>
                        <th>Doc. Inspeção</th>
                        {!readOnly ? <th>Ações</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {devs.map((d, idx) => (
                        <tr key={`${d.numNfOrigem}-${d.serNfOrigem}-${idx}`}>
                          <td>{d.numNfOrigem}</td>
                          <td>{d.serNfOrigem}</td>
                          <td>
                            <input
                              type="number"
                              step="0.001"
                              value={d.qtdDevolvida}
                              disabled={readOnly || saving}
                              onChange={(e) =>
                                setDevs((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, qtdDevolvida: Number(e.target.value) || 0 } : x)),
                                )
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              maxLength={15}
                              value={d.numDocInsp}
                              disabled={readOnly || saving}
                              onChange={(e) =>
                                setDevs((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, numDocInsp: e.target.value } : x)),
                                )
                              }
                            />
                          </td>
                          {!readOnly ? (
                            <td>
                              <button
                                type="button"
                                className="icon-button icon-button--danger"
                                onClick={() => setDevs((prev) => prev.filter((_, i) => i !== idx))}
                              >
                                <IoTrashOutline size={16} />
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar vínculos'}
            </button>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}
