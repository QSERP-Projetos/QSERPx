import { useCallback, useEffect, useId, useState } from 'react';
import {
  IoAddOutline,
  IoCheckmarkCircleOutline,
  IoSaveOutline,
  IoSearchOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DecimalInput } from '../../../components/DecimalInput';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  buscarMateriaisImportacao,
  formatCurrencyBr,
  obterDetalheImportada,
  salvarImportada,
  toBrDateFromIso,
  toIsoDateFromBr,
  type FaturamentoCombosDto,
  type ImpNotaFiscalDetalheDto,
  type ImpNotaFiscalDiAdicDto,
  type ImpNotaFiscalDiDto,
  type ImpNotaFiscalItemDto,
  type MaterialBuscaOptionDto,
} from '../../../services/faturamentoApi';

interface Props {
  open: boolean;
  codigoImportacao: number | null;
  somenteLeitura: boolean;
  combos: FaturamentoCombosDto | null;
  onClose: () => void;
  onSalvo: () => void;
  onSolicitarEmissao?: (codigoImportacao: number) => void;
}

const VIA_TRANSPORTE_OPTS = [
  { value: '1', label: '1 - Marítima' },
  { value: '2', label: '2 - Fluvial' },
  { value: '3', label: '3 - Lacustre' },
  { value: '4', label: '4 - Aérea' },
  { value: '5', label: '5 - Postal' },
  { value: '6', label: '6 - Ferroviária' },
  { value: '7', label: '7 - Rodoviária' },
  { value: '8', label: '8 - Conduto / Rede' },
  { value: '9', label: '9 - Meios Próprios' },
  { value: '10', label: '10 - Entrada / Saída Ficta' },
  { value: '11', label: '11 - Courier' },
  { value: '12', label: '12 - Em Mãos' },
];

const TIPO_INTERMEDIO_OPTS = [
  { value: '1', label: '1 - Importação por conta própria' },
  { value: '2', label: '2 - Importação por conta e ordem' },
  { value: '3', label: '3 - Importação por encomenda' },
];

export function FaturamentoImportadaDetalheModal({
  open,
  codigoImportacao,
  somenteLeitura,
  combos,
  onClose,
  onSalvo,
  onSolicitarEmissao,
}: Props) {
  const { showToast } = useToast();
  const titleId = useId();
  const formId = useId();

  const [loading, setLoading] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [det, setDet] = useState<ImpNotaFiscalDetalheDto | null>(null);
  const [aba, setAba] = useState<'geral' | 'itens' | 'di'>('geral');

  // Campos editáveis (Q4 Altera Nota Fiscal Importada)
  const [destKey, setDestKey] = useState('');
  const [observacaoImp, setObservacaoImp] = useState('');
  const [itens, setItens] = useState<ImpNotaFiscalItemDto[]>([]);
  const [dis, setDis] = useState<ImpNotaFiscalDiDto[]>([]);
  const [itemEditIdx, setItemEditIdx] = useState(0);

  // Busca de material no QSERP
  const [buscaMaterial, setBuscaMaterial] = useState('');
  const [materiaisEncontrados, setMateriaisEncontrados] = useState<MaterialBuscaOptionDto[]>([]);
  const [buscandoMat, setBuscandoMat] = useState(false);

  const carregar = useCallback(async () => {
    if (!codigoImportacao) return;
    setLoading(true);
    try {
      const d = await obterDetalheImportada(codigoImportacao);
      setDet(d);
      setDestKey(
        d.tipoDestinatario && d.codigoDestinatario ? `${d.tipoDestinatario}:${d.codigoDestinatario}` : '',
      );
      setObservacaoImp(d.observacaoImp ?? '');
      setItens(d.itens);
      setDis(d.declaracoesImportacao);
      setItemEditIdx(0);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar nota fiscal importada.', 'error');
    } finally {
      setLoading(false);
    }
  }, [codigoImportacao, showToast]);

  useEffect(() => {
    if (!open || !codigoImportacao) return;
    setAba('geral');
    setBuscaMaterial('');
    setMateriaisEncontrados([]);
    void carregar();
  }, [open, codigoImportacao, carregar]);

  if (!open || !codigoImportacao) return null;

  const isReadOnly = somenteLeitura || !det?.pendente;
  const itemAtual = itens[itemEditIdx] ?? null;

  const updateItem = (idx: number, patch: Partial<ImpNotaFiscalItemDto>) => {
    setItens((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const pesquisarMateriais = async () => {
    setBuscandoMat(true);
    try {
      const res = await buscarMateriaisImportacao(buscaMaterial);
      setMateriaisEncontrados(res);
      if (res.length === 0) showToast('Nenhum material encontrado para o termo informado.', 'info');
    } finally {
      setBuscandoMat(false);
    }
  };

  const vincularMaterialAoItem = (mat: MaterialBuscaOptionDto) => {
    if (!itemAtual) return;
    updateItem(itemEditIdx, {
      codigoMaterial: mat.codigoMaterial,
      descricaoMaterial: mat.descricao,
      unidadeMedida: mat.unidMedVenda || itemAtual.unidadeMedida || itemAtual.unidadeMedidaImp || 'UN',
      classificacaoFiscal: itemAtual.classificacaoFiscal || mat.classificacaoFiscal || '',
    });
    setMateriaisEncontrados([]);
    setBuscaMaterial('');
  };

  const diDoItem = itemAtual
    ? dis.filter((d) => d.numItem === itemAtual.numItem)
    : [];

  const adicionarDiItem = () => {
    if (!itemAtual) return;
    const novaDi: ImpNotaFiscalDiDto = {
      numItem: itemAtual.numItem,
      numeroDi: '',
      dataRegistroDi: new Date().toISOString().slice(0, 10),
      codigoLocalDesemb: null,
      nomeLocalDesemb: '',
      ufDesemb: '',
      dataDesemb: new Date().toISOString().slice(0, 10),
      codigoExportador: '',
      viaTransporte: 1,
      valorAfrmm: 0,
      tipoIntermediario: 1,
      codigoCliente: null,
      adicoes: [
        {
          numAdicao: 1,
          numSeqAdicao: 1,
          codigoFabricante: '',
          valorDesconto: 0,
          numeroDrawback: '',
        },
      ],
    };
    setDis((prev) => [...prev, novaDi]);
  };

  const updateDi = (target: ImpNotaFiscalDiDto, patch: Partial<ImpNotaFiscalDiDto>) => {
    setDis((prev) => prev.map((d) => (d === target ? { ...d, ...patch } : d)));
  };

  const removerDi = (target: ImpNotaFiscalDiDto) => {
    setDis((prev) => prev.filter((d) => d !== target));
  };

  const adicionarAdicao = (target: ImpNotaFiscalDiDto) => {
    const proxSeq =
      target.adicoes.length > 0 ? Math.max(...target.adicoes.map((a) => a.numSeqAdicao)) + 1 : 1;
    const nova: ImpNotaFiscalDiAdicDto = {
      numAdicao: 1,
      numSeqAdicao: proxSeq,
      codigoFabricante: '',
      valorDesconto: 0,
      numeroDrawback: '',
    };
    updateDi(target, { adicoes: [...target.adicoes, nova] });
  };

  const salvarAlteracoes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!det || isReadOnly) return;

    const [tipoDest, codStr] = destKey ? destKey.split(':') : [null, null];
    const codDest = codStr ? Number(codStr) : null;

    setSalvando(true);
    try {
      const msg = await salvarImportada({
        codigoImportacao: det.codigoImportacao,
        tipoDestinatario: tipoDest || null,
        codigoDestinatario: codDest && codDest > 0 ? codDest : null,
        observacaoImp: observacaoImp || null,
        itens,
        declaracoesImportacao: dis,
      });
      showToast(msg, 'success');
      onSalvo();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar alterações da nota importada.', 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 id={titleId}>{`Nota Fiscal Importada #${codigoImportacao}`}</h2>
            {det && <StatusBadge label={det.pendente ? 'Pendente' : `Emitida (${det.numNotaFiscal}/${det.serNotaFiscal})`} />}
          </div>
          <ModalHeaderActions onClose={onClose} disabled={salvando} />
        </header>

        {loading ? (
          <div className="module-form">
            <p className="module-empty">Carregando dados da importação...</p>
          </div>
        ) : !det ? (
          <div className="module-form">
            <p className="module-empty">Importação não encontrada.</p>
          </div>
        ) : (
          <>
            <div className="contas-receber-tabs fat-modal-tabs" role="tablist" aria-label="Abas da Nota Importada">
              <button
                type="button"
                role="tab"
                aria-selected={aba === 'geral'}
                className={`contas-receber-tab${aba === 'geral' ? ' contas-receber-tab--active' : ''}`}
                onClick={() => setAba('geral')}
              >
                Dados Gerais e Totais
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={aba === 'itens'}
                className={`contas-receber-tab${aba === 'itens' ? ' contas-receber-tab--active' : ''}`}
                onClick={() => setAba('itens')}
              >
                {`Itens (${itens.length})`}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={aba === 'di'}
                className={`contas-receber-tab${aba === 'di' ? ' contas-receber-tab--active' : ''}`}
                onClick={() => setAba('di')}
              >
                {`DI / Adições (${dis.length})`}
              </button>
            </div>

            <form id={formId} className="module-form fat-modal-body" onSubmit={salvarAlteracoes} noValidate>
              {aba === 'geral' && (
                <div className="form-grid-3">
                  <label>
                    <span>Arquivo Importado</span>
                    <input type="text" value={det.nomeArquivo} readOnly data-no-translate="" />
                  </label>
                  <label>
                    <span>Data Importação</span>
                    <input type="text" value={toBrDateFromIso(det.dataImportacao)} readOnly />
                  </label>
                  <label>
                    <span>NF / Série (TXT)</span>
                    <input
                      type="text"
                      value={`${det.numNotaFiscal || 'Pendente'}${det.serNotaFiscal ? `/${det.serNotaFiscal}` : ''}`}
                      readOnly
                    />
                  </label>

                  <label className="form-grid-3__span2">
                    <span>Destinatário (Arquivo TXT)</span>
                    <input type="text" value={det.nomeDestinatario || '-'} readOnly data-no-translate="" />
                  </label>
                  <label>
                    <span>CNPJ Destinatário</span>
                    <input type="text" value={det.cnpjDestinatario || '-'} readOnly />
                  </label>

                  <label className="form-grid-3__full">
                    <span>Destinatário Cadastrado (Cliente / Fornecedor)</span>
                    <SearchableSelect
                      value={destKey}
                      onChange={setDestKey}
                      options={[
                        { value: '', label: 'Não vinculado' },
                        ...(combos?.destinatarios ?? []),
                      ]}
                      disabled={isReadOnly}
                      searchPlaceholder="Pesquisar cliente ou fornecedor..."
                    />
                  </label>

                  <label>
                    <span>Transportadora</span>
                    <input type="text" value={det.nomeTransportadora || '-'} readOnly data-no-translate="" />
                  </label>
                  <label>
                    <span>Volumes / Espécie</span>
                    <input
                      type="text"
                      value={`${det.qtdVolumes ?? 0} ${det.especieVolumes || ''}`.trim()}
                      readOnly
                    />
                  </label>
                  <label>
                    <span>Peso Bruto / Líquido</span>
                    <input
                      type="text"
                      value={`${(det.pesoBruto ?? 0).toFixed(3)} / ${(det.pesoLiquido ?? 0).toFixed(3)} kg`}
                      readOnly
                    />
                  </label>

                  <div className="form-grid-3__full fat-subcard">
                    <div className="form-grid-3">
                      <div>
                        <span className="fat-hint-text">Total Itens</span>
                        <div><strong>{formatCurrencyBr(det.valorTotalItens)}</strong></div>
                      </div>
                      <div>
                        <span className="fat-hint-text">Base / Valor ICMS</span>
                        <div><strong>{`${formatCurrencyBr(det.baseTotalIcms)} / ${formatCurrencyBr(det.valorTotalIcms)}`}</strong></div>
                      </div>
                      <div>
                        <span className="fat-hint-text">Valor IPI / II</span>
                        <div><strong>{`${formatCurrencyBr(det.valorTotalIpi)} / ${formatCurrencyBr(det.valorTotalIi)}`}</strong></div>
                      </div>
                      <div>
                        <span className="fat-hint-text">Frete / Seguro / Outras</span>
                        <div><strong>{`${formatCurrencyBr(det.valorTotalFrete)} / ${formatCurrencyBr(det.valorTotalSeguro)} / ${formatCurrencyBr(det.valorTotalOutras)}`}</strong></div>
                      </div>
                      <div>
                        <span className="fat-hint-text">PIS / COFINS</span>
                        <div><strong>{`${formatCurrencyBr(det.valorTotalPis)} / ${formatCurrencyBr(det.valorTotalCofins)}`}</strong></div>
                      </div>
                      <div>
                        <span className="fat-hint-text">Valor Total NF</span>
                        <div><strong>{formatCurrencyBr(det.valorTotalNf)}</strong></div>
                      </div>
                    </div>
                  </div>

                  <label className="form-grid-3__full">
                    <span>Observação da Importação</span>
                    <textarea
                      rows={4}
                      value={observacaoImp}
                      readOnly={isReadOnly}
                      onChange={(e) => setObservacaoImp(e.target.value)}
                    />
                  </label>
                </div>
              )}

              {aba === 'itens' && (
                <div className="module-form">
                  <div className="fat-fila-toolbar">
                    {itens.map((it, idx) => (
                      <button
                        key={it.numItem}
                        type="button"
                        className={`contas-receber-tab${itemEditIdx === idx ? ' contas-receber-tab--active' : ''}`}
                        onClick={() => setItemEditIdx(idx)}
                      >
                        {`Item ${it.numItem}: ${it.codigoMaterial || it.codigoProdutoImp || '-'}`}
                      </button>
                    ))}
                  </div>

                  {itemAtual && (
                    <div className="fat-subcard">
                      <div className="form-grid-3">
                        <label>
                          <span>Produto TXT (cProd)</span>
                          <input type="text" value={itemAtual.codigoProdutoImp} readOnly data-no-translate="" />
                        </label>
                        <label className="form-grid-3__span2">
                          <span>Descrição TXT (xProd)</span>
                          <input type="text" value={itemAtual.descricaoProduto || '-'} readOnly data-no-translate="" />
                        </label>
                        <label>
                          <span>Qtd / Unid (TXT)</span>
                          <input
                            type="text"
                            value={`${itemAtual.quantidadeImp} ${itemAtual.unidadeMedidaImp || ''}`.trim()}
                            readOnly
                          />
                        </label>
                        <label>
                          <span>Unitário TXT</span>
                          <input type="text" value={formatCurrencyBr(itemAtual.valorUnitarioImp)} readOnly />
                        </label>
                        <label>
                          <span>Total Item</span>
                          <input type="text" value={formatCurrencyBr(itemAtual.valorTotalItem)} readOnly />
                        </label>

                        {!isReadOnly && (
                          <div className="form-grid-3__full">
                            <span>Vincular Material Cadastrado (QSERP)</span>
                            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                              <input
                                type="text"
                                placeholder="Buscar por código ou descrição do material..."
                                value={buscaMaterial}
                                onChange={(e) => setBuscaMaterial(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void pesquisarMateriais();
                                  }
                                }}
                              />
                              <button
                                type="button"
                                className="secondary-button"
                                disabled={buscandoMat}
                                onClick={() => void pesquisarMateriais()}
                              >
                                <IoSearchOutline size={16} />
                                {buscandoMat ? 'Buscando...' : 'Buscar'}
                              </button>
                            </div>
                            {materiaisEncontrados.length > 0 && (
                              <div style={{ marginTop: 8, maxHeight: 160, overflowY: 'auto', border: '1px solid var(--color-border-soft)', borderRadius: 8 }}>
                                {materiaisEncontrados.map((m) => (
                                  <button
                                    key={m.codigoMaterial}
                                    type="button"
                                    className="secondary-button"
                                    style={{ width: '100%', justifyContent: 'space-between', border: 'none', borderBottom: '1px solid var(--color-border-soft)', borderRadius: 0 }}
                                    onClick={() => vincularMaterialAoItem(m)}
                                  >
                                    <span data-no-translate="">{`${m.codigoMaterial} - ${m.descricao}`}</span>
                                    <span>{m.unidMedVenda || '-'}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <label>
                          <span>Código Material</span>
                          <input
                            type="text"
                            value={itemAtual.codigoMaterial || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { codigoMaterial: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>Unidade Medida</span>
                          <input
                            type="text"
                            maxLength={3}
                            value={itemAtual.unidadeMedida || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { unidadeMedida: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>Qtd Material</span>
                          <DecimalInput
                            decimals={4}
                            value={itemAtual.qtdMaterial}
                            disabled={isReadOnly}
                            onChange={(val) => updateItem(itemEditIdx, { qtdMaterial: val })}
                          />
                        </label>

                        <label>
                          <span>CFOP</span>
                          <input
                            type="text"
                            maxLength={4}
                            value={itemAtual.codigoFiscal || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { codigoFiscal: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>NCM</span>
                          <input
                            type="text"
                            maxLength={10}
                            value={itemAtual.classificacaoFiscal || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { classificacaoFiscal: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>Origem</span>
                          <input
                            type="text"
                            maxLength={1}
                            value={itemAtual.origemMercadoria || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { origemMercadoria: e.target.value })}
                          />
                        </label>

                        <label>
                          <span>CST ICMS</span>
                          <input
                            type="text"
                            maxLength={2}
                            value={itemAtual.tributacaoIcms || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { tributacaoIcms: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>CST IPI</span>
                          <input
                            type="text"
                            maxLength={2}
                            value={itemAtual.tributacaoIpi || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { tributacaoIpi: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>Enq. IPI</span>
                          <input
                            type="text"
                            maxLength={3}
                            value={itemAtual.codigoEnqIpi || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { codigoEnqIpi: e.target.value })}
                          />
                        </label>

                        <label>
                          <span>CST PIS</span>
                          <input
                            type="text"
                            maxLength={2}
                            value={itemAtual.tributacaoPis || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { tributacaoPis: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>CST COFINS</span>
                          <input
                            type="text"
                            maxLength={2}
                            value={itemAtual.tributacaoCofins || ''}
                            readOnly={isReadOnly}
                            onChange={(e) => updateItem(itemEditIdx, { tributacaoCofins: e.target.value })}
                          />
                        </label>
                        <label>
                          <span>II / Desp. Aduaneiras</span>
                          <input
                            type="text"
                            value={`${formatCurrencyBr(itemAtual.valorIi)} / ${formatCurrencyBr(itemAtual.valorDespAdu)}`}
                            readOnly
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {aba === 'di' && (
                <div className="module-form">
                  <div className="fat-fila-toolbar" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {itens.map((it, idx) => (
                        <button
                          key={it.numItem}
                          type="button"
                          className={`contas-receber-tab${itemEditIdx === idx ? ' contas-receber-tab--active' : ''}`}
                          onClick={() => setItemEditIdx(idx)}
                        >
                          {`Item ${it.numItem}`}
                        </button>
                      ))}
                    </div>
                    {!isReadOnly && itemAtual && (
                      <button type="button" className="secondary-button" onClick={adicionarDiItem}>
                        <IoAddOutline size={16} />
                        {`Adicionar DI (Item ${itemAtual.numItem})`}
                      </button>
                    )}
                  </div>

                  {diDoItem.length === 0 ? (
                    <p className="module-empty">Nenhuma Declaração de Importação vinculada a este item.</p>
                  ) : (
                    diDoItem.map((di, dIdx) => (
                      <div key={dIdx} className="fat-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="fat-fila-toolbar" style={{ justifyContent: 'space-between' }}>
                          <strong>{`DI #${dIdx + 1} - Item ${di.numItem}`}</strong>
                          {!isReadOnly && (
                            <button type="button" className="secondary-button" onClick={() => removerDi(di)}>
                              <IoTrashOutline size={15} />
                              Remover DI
                            </button>
                          )}
                        </div>
                        <div className="form-grid-3">
                          <label>
                            <span>Número DI *</span>
                            <input
                              type="text"
                              maxLength={20}
                              value={di.numeroDi}
                              readOnly={isReadOnly}
                              onChange={(e) => updateDi(di, { numeroDi: e.target.value })}
                            />
                          </label>
                          <label>
                            <span>Data Registro DI</span>
                            <CustomDatePicker
                              value={toBrDateFromIso(di.dataRegistroDi)}
                              disabled={isReadOnly}
                              onChange={(br) => updateDi(di, { dataRegistroDi: toIsoDateFromBr(br) ?? null })}
                            />
                          </label>
                          <label>
                            <span>Data Desembaraço</span>
                            <CustomDatePicker
                              value={toBrDateFromIso(di.dataDesemb)}
                              disabled={isReadOnly}
                              onChange={(br) => updateDi(di, { dataDesemb: toIsoDateFromBr(br) ?? null })}
                            />
                          </label>
                          <label className="form-grid-3__span2">
                            <span>Local de Desembaraço *</span>
                            <SearchableSelect
                              value={di.codigoLocalDesemb ? String(di.codigoLocalDesemb) : ''}
                              disabled={isReadOnly}
                              onChange={(v) => updateDi(di, { codigoLocalDesemb: v ? Number(v) : null })}
                              options={[
                                { value: '', label: 'Selecione o local de desembaraço' },
                                ...(combos?.locaisEmbarque ?? []),
                              ]}
                              searchPlaceholder="Pesquisar local..."
                            />
                          </label>
                          <label>
                            <span>Código Exportador</span>
                            <input
                              type="text"
                              maxLength={60}
                              value={di.codigoExportador || ''}
                              readOnly={isReadOnly}
                              onChange={(e) => updateDi(di, { codigoExportador: e.target.value })}
                            />
                          </label>
                          <label>
                            <span>Via Transporte</span>
                            <SearchableSelect
                              value={String(di.viaTransporte ?? 1)}
                              disabled={isReadOnly}
                              onChange={(v) => updateDi(di, { viaTransporte: Number(v) || 1 })}
                              options={VIA_TRANSPORTE_OPTS}
                              searchPlaceholder="Pesquisar..."
                            />
                          </label>
                          <label>
                            <span>Valor AFRMM</span>
                            <DecimalInput
                              decimals={2}
                              value={di.valorAfrmm ?? 0}
                              disabled={isReadOnly}
                              onChange={(val) => updateDi(di, { valorAfrmm: val })}
                            />
                          </label>
                          <label>
                            <span>Tipo Intermediário</span>
                            <SearchableSelect
                              value={String(di.tipoIntermediario ?? 1)}
                              disabled={isReadOnly}
                              onChange={(v) => updateDi(di, { tipoIntermediario: Number(v) || 1 })}
                              options={TIPO_INTERMEDIO_OPTS}
                              searchPlaceholder="Pesquisar..."
                            />
                          </label>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="fat-hint-text">{`Adições da DI (${di.adicoes.length})`}</span>
                          {!isReadOnly && (
                            <button type="button" className="secondary-button" onClick={() => adicionarAdicao(di)}>
                              <IoAddOutline size={14} />
                              Adicionar Adição
                            </button>
                          )}
                        </div>
                        {di.adicoes.map((ad, aIdx) => (
                          <div key={aIdx} className="form-grid-3">
                            <label>
                              <span>Nº Adição</span>
                              <input
                                type="number"
                                value={ad.numAdicao}
                                readOnly={isReadOnly}
                                onChange={(e) => {
                                  const numAdicao = Number(e.target.value) || 1;
                                  updateDi(di, {
                                    adicoes: di.adicoes.map((x, xi) => (xi === aIdx ? { ...x, numAdicao } : x)),
                                  });
                                }}
                              />
                            </label>
                            <label>
                              <span>Seq. Adição</span>
                              <input
                                type="number"
                                value={ad.numSeqAdicao}
                                readOnly={isReadOnly}
                                onChange={(e) => {
                                  const numSeqAdicao = Number(e.target.value) || 1;
                                  updateDi(di, {
                                    adicoes: di.adicoes.map((x, xi) => (xi === aIdx ? { ...x, numSeqAdicao } : x)),
                                  });
                                }}
                              />
                            </label>
                            <label>
                              <span>Fabricante</span>
                              <input
                                type="text"
                                maxLength={60}
                                value={ad.codigoFabricante || ''}
                                readOnly={isReadOnly}
                                onChange={(e) => {
                                  const codigoFabricante = e.target.value;
                                  updateDi(di, {
                                    adicoes: di.adicoes.map((x, xi) => (xi === aIdx ? { ...x, codigoFabricante } : x)),
                                  });
                                }}
                              />
                            </label>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              )}
            </form>
          </>
        )}

        <footer className="modal-card__footer">
          {!isReadOnly && det && (
            <>
              <button type="submit" form={formId} className="primary-button" disabled={salvando}>
                <IoSaveOutline size={16} />
                {salvando ? 'Salvando...' : 'Salvar Alterações'}
              </button>
              {onSolicitarEmissao && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={salvando}
                  onClick={() => {
                    onClose();
                    onSolicitarEmissao(det.codigoImportacao);
                  }}
                >
                  <IoCheckmarkCircleOutline size={16} />
                  Emitir NF
                </button>
              )}
            </>
          )}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Fechar
          </button>
        </footer>
      </article>
    </section>
  );
}
