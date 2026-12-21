import { useEffect, useId, useState } from 'react';
import { IoCheckmarkCircleOutline } from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  confirmarEmissaoEntradaDevolucao,
  formatCurrencyBr,
  obterProximoNumeroSerie,
  prepararEmissaoEntradaDevolucao,
  toBrDateFromIso,
  toIsoDateFromBr,
  type EmissaoEntradaDevolucaoPrepDto,
  type FaturamentoCombosDto,
  type NotaFiscalItemDiversaDto,
} from '../../../services/faturamentoApi';

interface Props {
  open: boolean;
  numNotaOrig: string | null;
  serNotaOrig: string | null;
  combos: FaturamentoCombosDto | null;
  onClose: () => void;
  onEmitida: (
    numNota: string,
    serNota: string,
    mensagem: string,
    info?: { autorizada?: boolean; sefazOk?: boolean; destino?: number },
  ) => void;
}

export function FaturamentoEmissaoEntradaModal({
  open,
  numNotaOrig,
  serNotaOrig,
  combos,
  onClose,
  onEmitida,
}: Props) {
  const { showToast } = useToast();
  const titleId = useId();
  const formId = useId();
  const { validate, reset, wrapperClass, error } = useRequiredFields();

  const [loading, setLoading] = useState(false);
  const [emitindo, setEmitindo] = useState(false);
  const [prep, setPrep] = useState<EmissaoEntradaDevolucaoPrepDto | null>(null);
  const [aba, setAba] = useState<'geral' | 'itens'>('geral');

  const [serieNf, setSerieNf] = useState('');
  const [proximoNumero, setProximoNumero] = useState(0);
  const [destino, setDestino] = useState<'2' | '3'>('3');
  const [dataEmissao, setDataEmissao] = useState(toBrDateFromIso(new Date().toISOString()));
  const [codigoCfo, setCodigoCfo] = useState('');
  const [codigoTransportadora, setCodigoTransportadora] = useState('');
  const [estornaSaldoPedidos, setEstornaSaldoPedidos] = useState(true);
  const [observacao, setObservacao] = useState('');
  const [itens, setItens] = useState<NotaFiscalItemDiversaDto[]>([]);
  const [confirmCfopPrompt, setConfirmCfopPrompt] = useState<{ cfo: string; cfop: string } | null>(null);
  const [confirmPedEncMsg, setConfirmPedEncMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !numNotaOrig || !serNotaOrig) return;
    let active = true;
    setLoading(true);
    setAba('geral');
    setConfirmCfopPrompt(null);
    setConfirmPedEncMsg(null);
    reset();

    void prepararEmissaoEntradaDevolucao(numNotaOrig, serNotaOrig)
      .then((d) => {
        if (!active) return;
        setPrep(d);
        setSerieNf(d.serieSelecionada);
        setProximoNumero(d.proximoNumeroNf);
        setDestino('3');
        setDataEmissao(toBrDateFromIso(new Date().toISOString()));
        setCodigoCfo('');
        setCodigoTransportadora(d.codigoTransportadora ? String(d.codigoTransportadora) : '');
        setEstornaSaldoPedidos(d.estornaSaldoPedidosPadrao);
        setObservacao(d.observacao ?? '');
        setItens(d.itens);
      })
      .catch((err: any) => {
        if (active) {
          showToast(err?.message || 'Erro ao preparar NF de Entrada.', 'error');
          onClose();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, numNotaOrig, serNotaOrig, reset, showToast, onClose]);

  if (!open || !numNotaOrig || !serNotaOrig) return null;

  const natOpts = (combos?.naturezasEntrada ?? [])
    .filter((n) => ![2, 3, 4, 8].includes(n.tipoOperacao))
    .map((n) => ({
      value: n.codigoCfo,
      label: `${n.codigoCfo} - ${n.descricaoCfo}`,
    }));

  const natAtual = (combos?.naturezasEntrada ?? []).find((n) => n.codigoCfo === codigoCfo);

  const trocarSerie = async (novaSerie: string) => {
    setSerieNf(novaSerie);
    try {
      const info = await obterProximoNumeroSerie(novaSerie);
      setProximoNumero(info.proximoNumero);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao obter numeração da série.', 'error');
    }
  };

  const trocarNatureza = (novaCfo: string) => {
    setCodigoCfo(novaCfo);
    const nat = (combos?.naturezasEntrada ?? []).find((n) => n.codigoCfo === novaCfo);
    if (nat?.primeiroCfop) {
      setConfirmCfopPrompt({ cfo: novaCfo, cfop: nat.primeiroCfop });
    } else {
      setConfirmCfopPrompt(null);
    }
  };

  const aplicarCfopTodosItens = () => {
    if (!confirmCfopPrompt) return;
    setItens((prev) => prev.map((it) => ({ ...it, codigoFiscal: confirmCfopPrompt.cfop })));
    setConfirmCfopPrompt(null);
  };

  const avisosDivergencia = (() => {
    if (!prep || !natAtual) return [];
    const list: string[] = [];
    if (prep.atualizaEstoqueOrig !== natAtual.atualizaEstoque) {
      list.push(
        prep.atualizaEstoqueOrig
          ? 'A NF original atualiza estoque, mas a natureza de entrada selecionada NÃO atualiza.'
          : 'A NF original não atualiza estoque, mas a natureza de entrada selecionada ATUALIZA.',
      );
    }
    if (prep.geraOperFinOrig !== natAtual.geraOperFinanc) {
      list.push(
        prep.geraOperFinOrig
          ? 'A NF original gera financeiro, mas a natureza de entrada selecionada NÃO gera.'
          : 'A NF original não gera financeiro, mas a natureza de entrada selecionada GERA.',
      );
    }
    return list;
  })();

  const enviarEmissao = async (confirmarPedidosEncerrados = false) => {
    if (!prep) return;
    if (!validate([serieNf, dataEmissao, codigoCfo])) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }

    setEmitindo(true);
    try {
      const res = await confirmarEmissaoEntradaDevolucao({
        numNotaOrig: prep.numNotaOrig,
        serNotaOrig: prep.serNotaOrig,
        serieNf,
        destino: Number(destino),
        tipoDanfe: (combos?.tipoDanfePadrao === 6 ? 6 : 5) as 5 | 6,
        dataEmissao: toIsoDateFromBr(dataEmissao) || new Date().toISOString().slice(0, 10),
        codigoCfo,
        codigoTransportadora: codigoTransportadora ? Number(codigoTransportadora) : null,
        tipoNotaCred: prep.permiteTipoNotaCred ? 2 : null,
        observacao: observacao || null,
        estornaSaldoPedidos,
        confirmarPedidosEncerrados,
        itens,
      });

      if (res.exigeConfirmacao && res.tipoConfirmacao === 'PEDIDOS_ENCERRADOS') {
        setConfirmPedEncMsg(res.mensagem);
        return;
      }

      setConfirmPedEncMsg(null);
      const sefazRejeitada =
        Number(destino) === 3 &&
        !res.autorizadaSefaz &&
        (res.sefazOk === false || /rejei|erro/i.test(res.mensagem || ''));

      showToast(
        res.mensagem || `Nota Fiscal ${res.numNotaFiscal}/${res.serNotaFiscal} emitida!`,
        sefazRejeitada ? 'error' : 'success',
      );
      onEmitida(res.numNotaFiscal, res.serNotaFiscal, res.mensagem, {
        autorizada: res.autorizadaSefaz,
        sefazOk: res.sefazOk,
        destino: Number(destino),
      });
    } catch (err: any) {
      showToast(err?.message || 'Erro ao emitir NF de Entrada.', 'error');
    } finally {
      setEmitindo(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void enviarEmissao(false);
  };

  return (
    <section className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <h2 id={titleId}>{`Emitir NF de Entrada - Devolução NF ${numNotaOrig}/${serNotaOrig}`}</h2>
          <ModalHeaderActions onClose={onClose} disabled={emitindo} />
        </header>

        {loading ? (
          <div className="module-form">
            <p className="module-empty">Preparando nota fiscal de entrada...</p>
          </div>
        ) : !prep ? (
          <div className="module-form">
            <p className="module-empty">Nota fiscal de origem não encontrada.</p>
          </div>
        ) : (
          <>
            <div className="contas-receber-tabs fat-modal-tabs" role="tablist" aria-label="Abas NF de Entrada">
              <button
                type="button"
                role="tab"
                aria-selected={aba === 'geral'}
                className={`contas-receber-tab${aba === 'geral' ? ' contas-receber-tab--active' : ''}`}
                onClick={() => setAba('geral')}
              >
                Dados da Devolução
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
            </div>

            <form id={formId} className="module-form fat-modal-body" onSubmit={handleSubmit} noValidate>
              {aba === 'geral' && (
                <div className="form-grid-3">
                  <label>
                    <span>NF Origem</span>
                    <input type="text" value={`${prep.numNotaOrig}/${prep.serNotaOrig}`} readOnly />
                  </label>
                  <label className="form-grid-3__span2">
                    <span>Destinatário</span>
                    <input
                      type="text"
                      value={`${prep.tipoDestinatario} ${prep.codigoDestinatario} - ${prep.nomeDestinatario}`}
                      readOnly
                      data-no-translate=""
                    />
                  </label>

                  <label>
                    <span>Série Entrada *</span>
                    <SearchableSelect
                      className={wrapperClass(serieNf)}
                      value={serieNf}
                      onChange={(v) => void trocarSerie(v)}
                      options={prep.seriesDisponiveis.map((s) => ({
                        value: s.serieNf,
                        label: `Série ${s.serieNf} (Próx: ${s.proximoNumero})`,
                      }))}
                      searchPlaceholder="Pesquisar..."
                    />
                    {error(serieNf)}
                  </label>
                  <label>
                    <span>Próximo Número NF</span>
                    <input type="text" value={String(proximoNumero).padStart(6, '0')} readOnly />
                  </label>
                  <label>
                    <span>Data Emissão *</span>
                    <CustomDatePicker
                      className={wrapperClass(dataEmissao)}
                      value={dataEmissao}
                      onChange={setDataEmissao}
                    />
                    {error(dataEmissao)}
                  </label>

                  <label className="form-grid-3__span2">
                    <span>Natureza de Operação (Entrada) *</span>
                    <SearchableSelect
                      className={wrapperClass(codigoCfo)}
                      value={codigoCfo}
                      onChange={trocarNatureza}
                      options={natOpts}
                      searchPlaceholder="Pesquisar natureza de entrada..."
                    />
                    {error(codigoCfo)}
                  </label>
                  <label>
                    <span>Destino</span>
                    <SearchableSelect
                      value={destino}
                      onChange={(v) => setDestino(v === '2' ? '2' : '3')}
                      options={[
                        { value: '3', label: '3 - Transmitir NF-e' },
                        { value: '2', label: '2 - Pré-Emissão' },
                      ]}
                      searchPlaceholder="Pesquisar..."
                    />
                  </label>

                  <label className="form-grid-3__full">
                    <span>Transportadora</span>
                    <SearchableSelect
                      value={codigoTransportadora}
                      onChange={setCodigoTransportadora}
                      options={[
                        { value: '', label: 'Sem transportadora' },
                        ...(combos?.transportadoras ?? []),
                      ]}
                      searchPlaceholder="Pesquisar transportadora..."
                    />
                  </label>

                  {prep.permiteEstornarSaldoPedidos && (
                    <div className="form-grid-3__full fat-switch-row">
                      <button
                        id={`${formId}-estorna-saldo`}
                        type="button"
                        role="switch"
                        aria-checked={estornaSaldoPedidos}
                        className={`qs-switch${estornaSaldoPedidos ? ' is-on' : ''}`}
                        onClick={() => setEstornaSaldoPedidos((prev) => !prev)}
                      >
                        <span className="qs-switch__knob" />
                      </button>
                      <label htmlFor={`${formId}-estorna-saldo`} className="fat-switch-row__label">
                        Estornar saldo dos pedidos vinculados à Ordem de Separação
                      </label>
                    </div>
                  )}

                  {confirmCfopPrompt && (
                    <div className="form-grid-3__full fat-warning-box">
                      <span>{`Deseja atualizar a CFOP de todos os itens para '${confirmCfopPrompt.cfop}'?`}</span>
                      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <button type="button" className="primary-button" onClick={aplicarCfopTodosItens}>
                          Sim, atualizar todos
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setConfirmCfopPrompt(null)}
                        >
                          Manter CFOPs atuais
                        </button>
                      </div>
                    </div>
                  )}

                  {avisosDivergencia.length > 0 && (
                    <div className="form-grid-3__full fat-warning-box">
                      {avisosDivergencia.map((msg, i) => (
                        <div key={i}>{msg}</div>
                      ))}
                    </div>
                  )}

                  <div className="form-grid-3__full fat-subcard">
                    <div className="form-grid-3">
                      <div>
                        <span className="fat-hint-text">Valor Itens</span>
                        <div><strong>{formatCurrencyBr(prep.valorTotalItens)}</strong></div>
                      </div>
                      <div>
                        <span className="fat-hint-text">Base / Valor ICMS</span>
                        <div>
                          <strong>
                            {`${formatCurrencyBr(prep.baseIcms)} / ${formatCurrencyBr(prep.valorIcms)}`}
                          </strong>
                        </div>
                      </div>
                      <div>
                        <span className="fat-hint-text">Valor Total NF</span>
                        <div><strong>{formatCurrencyBr(prep.valorTotalNota)}</strong></div>
                      </div>
                    </div>
                  </div>

                  <label className="form-grid-3__full">
                    <span>Observação</span>
                    <textarea
                      rows={4}
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                    />
                  </label>
                </div>
              )}

              {aba === 'itens' && (
                <div className="module-form">
                  {itens.map((it, idx) => (
                    <div key={it.numItem} className="fat-subcard">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <strong data-no-translate="">{`${it.numItem}. ${it.codigoMaterial} - ${it.descricaoMaterial}`}</strong>
                        <span>{`${it.qtdMaterial} ${it.unidMedida || ''} • ${formatCurrencyBr(it.valorTotalItem)}`}</span>
                      </div>
                      <div className="form-grid-3">
                        <label>
                          <span>CFOP *</span>
                          <input
                            type="text"
                            maxLength={4}
                            value={it.codigoFiscal || ''}
                            onChange={(e) =>
                              setItens((prev) =>
                                prev.map((x, xi) => (xi === idx ? { ...x, codigoFiscal: e.target.value } : x)),
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>CST ICMS</span>
                          <input
                            type="text"
                            maxLength={2}
                            value={it.tributacaoIcms || ''}
                            onChange={(e) =>
                              setItens((prev) =>
                                prev.map((x, xi) => (xi === idx ? { ...x, tributacaoIcms: e.target.value } : x)),
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>CST IPI</span>
                          <input
                            type="text"
                            maxLength={2}
                            value={it.tributacaoIpi || ''}
                            onChange={(e) =>
                              setItens((prev) =>
                                prev.map((x, xi) => (xi === idx ? { ...x, tributacaoIpi: e.target.value } : x)),
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {confirmPedEncMsg && (
                <div className="fat-warning-box" style={{ marginTop: 12 }}>
                  <strong>{confirmPedEncMsg}</strong>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={emitindo}
                      onClick={() => void enviarEmissao(true)}
                    >
                      Sim, continuar mesmo assim
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={emitindo}
                      onClick={() => setConfirmPedEncMsg(null)}
                    >
                      Voltar
                    </button>
                  </div>
                </div>
              )}
            </form>
          </>
        )}

        <footer className="modal-card__footer">
          {prep && !confirmPedEncMsg && (
            <button type="submit" form={formId} className="primary-button" disabled={emitindo}>
              <IoCheckmarkCircleOutline size={16} />
              {emitindo ? 'Emitindo NF...' : 'Confirmar e Emitir NF Entrada'}
            </button>
          )}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={emitindo}>
            Cancelar
          </button>
        </footer>
      </article>
    </section>
  );
}
