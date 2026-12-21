import { useEffect, useState } from 'react';
import {
  IoBarcodeOutline,
  IoCheckmarkDoneOutline,
  IoClipboardOutline,
  IoPrintOutline,
  IoSaveOutline,
  IoShieldCheckmarkOutline,
} from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DecimalInput } from '../../../components/DecimalInput';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { PrintChoiceModal } from '../../../components/PrintChoiceModal';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { imprimirAutorizacaoDireto, imprimirEtiquetasDireto } from '../../../services/impressorasApi';
import {
  abrirBlobPdf,
  confirmarConferenciaRecebimento,
  formatCurrencyBr,
  formatDecimal,
  gerarAutorizacaoRecebimentoPdf,
  gerarEtiquetasRecebimentoPdf,
  liberarDivergenciaCusto,
  obterConferenciaRecebimento,
  registrarContagensRecebimento,
  salvarConferenciaItens,
  toBrDateFromIso,
  toIsoDateFromBr,
  type ConferenciaDetalheDto,
  type RecebimentoCombosDto,
} from '../../../services/recebimentoApi';

interface ConferenciaItemEditState {
  qtdRecebida: number;
  qtdVolumes: number;
  numLoteForn: string;
  dataValidadeBr: string;
  qtdContada: number;
}

export function ConfereRecebimentoModal({
  open,
  numReceb,
  combos,
  onConfirmed,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  combos: RecebimentoCombosDto;
  onConfirmed: (etiquetasInfo?: { numReceb: number; modeloEtiqueta: number }) => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<ConferenciaDetalheDto | null>(null);
  const [modeloEtiqueta, setModeloEtiqueta] = useState<string>('24');
  const [codigoMotivoBloqueio, setCodigoMotivoBloqueio] = useState<string>('');
  const [requerMotivoBloqueio, setRequerMotivoBloqueio] = useState(false);
  const [itensEdit, setItensEdit] = useState<Record<number, ConferenciaItemEditState>>({});
  const [printMode, setPrintMode] = useState<'autorizacao' | 'etiquetas' | null>(null);

  const [confirmPrompt, setConfirmPrompt] = useState<{
    mensagem: string;
    bloqueado?: boolean;
    divergencias: Array<{ numItem: number; codigoMaterial: string; custoAnterior: number; novoCusto: number; percVariacao: number }>;
  } | null>(null);

  const carregar = async () => {
    setLoading(true);
    try {
      const res = await obterConferenciaRecebimento(numReceb);
      setData(res);
      setModeloEtiqueta(res.modeloEtiquetaSugerido ? String(res.modeloEtiquetaSugerido) : '24');

      const paramBloq = combos.parametros?.motivoBloqueioRecebimento;
      if (paramBloq && !codigoMotivoBloqueio) {
        setCodigoMotivoBloqueio(String(paramBloq));
      }

      const nextMap: Record<number, ConferenciaItemEditState> = {};
      for (const it of res.itens) {
        const qtdInit = res.usaContagemCega || res.tipoContagemRecebimento === -1
          ? it.qtdRecebida
          : (it.qtdRecebida > 0 ? it.qtdRecebida : it.qtdNotaFiscal);
        nextMap[it.numItem] = {
          qtdRecebida: qtdInit,
          qtdVolumes: it.qtdVolumes > 0 ? it.qtdVolumes : 1,
          numLoteForn: it.numLoteForn || '',
          dataValidadeBr: toBrDateFromIso(it.dataValidade) || '',
          qtdContada: it.contagemBatida ? it.qtdRecebida : 0,
        };
      }
      setItensEdit(nextMap);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar dados para conferência.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && numReceb > 0) {
      setConfirmPrompt(null);
      setRequerMotivoBloqueio(false);
      setCodigoMotivoBloqueio(
        combos.parametros?.motivoBloqueioRecebimento
          ? String(combos.parametros.motivoBloqueioRecebimento)
          : '',
      );
      void carregar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, numReceb]);

  if (!open) return null;

  const updateItemField = <K extends keyof ConferenciaItemEditState>(
    numItem: number,
    field: K,
    value: ConferenciaItemEditState[K],
  ) => {
    setItensEdit((prev) => {
      const cur = prev[numItem] ?? {
        qtdRecebida: 0,
        qtdVolumes: 1,
        numLoteForn: '',
        dataValidadeBr: '',
        qtdContada: 0,
      };
      return { ...prev, [numItem]: { ...cur, [field]: value } };
    });
  };

  const montarItensAtualizados = () => {
    if (!data) return [];
    return data.itens.map((it) => {
      const ed = itensEdit[it.numItem];
      const qtdRec = ed ? ed.qtdRecebida : it.qtdRecebida;
      const vols = ed ? Math.max(1, Math.trunc(ed.qtdVolumes || 1)) : Math.max(1, it.qtdVolumes || 1);
      const lote = ed ? ed.numLoteForn.trim() : (it.numLoteForn || '');
      const validadeIso = ed?.dataValidadeBr?.trim() ? (toIsoDateFromBr(ed.dataValidadeBr.trim()) ?? null) : null;
      return {
        numItem: it.numItem,
        qtdRecebida: qtdRec,
        qtdVolumes: vols,
        numLoteForn: lote || null,
        dataValidade: validadeIso,
      };
    });
  };

  const handleSalvarRascunho = async () => {
    if (!data) return;
    setSaving(true);
    try {
      await salvarConferenciaItens(numReceb, montarItensAtualizados());
      showToast('Dados da conferência salvos.', 'success');
      await carregar();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar quantidades conferidas.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRegistrarContagens = async () => {
    if (!data) return;
    const pendentes = data.itens.filter((it) => !it.contagemBatida);
    if (pendentes.length === 0) return;

    const entries = pendentes
      .map((it) => ({
        numItem: it.numItem,
        qtdContada: itensEdit[it.numItem]?.qtdContada ?? 0,
      }))
      .filter((x) => x.qtdContada > 0);

    if (entries.length === 0) {
      showAlert('Informe a quantidade contada (maior que zero) para ao menos um item em aberto.', { variant: 'warning' });
      return;
    }

    setSaving(true);
    try {
      const res = await registrarContagensRecebimento(numReceb, entries);
      if (!res.sucesso) {
        showAlert(res.mensagem || 'Não foi possível registrar a contagem.', { variant: 'error' });
        return;
      }
      showToast(res.mensagem, res.contagemFinalizada ? 'success' : 'info');
      await carregar();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao registrar contagens.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleLiberarDivergencia = async () => {
    setSaving(true);
    try {
      const res = await liberarDivergenciaCusto(numReceb);
      if (!res.sucesso) {
        showAlert(res.mensagem || 'Não foi possível liberar a divergência de custo.', { variant: 'error' });
        return;
      }
      showToast(res.mensagem, 'success');
      setConfirmPrompt(null);
      onConfirmed();
      await carregar();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao liberar divergência de custo.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmar = async (aceitarAvisos = false) => {
    setSaving(true);
    try {
      const itensPayload = montarItensAtualizados();
      const res = await confirmarConferenciaRecebimento({
        numReceb,
        modeloEtiquetaReceb: modeloEtiqueta ? Number(modeloEtiqueta) : null,
        codigoMotivoBloqueio: codigoMotivoBloqueio ? Number(codigoMotivoBloqueio) : null,
        imprimirEtiquetas: Boolean(modeloEtiqueta),
        aceitarSemEtiqueta: aceitarAvisos,
        aceitarDivergenciaCusto: aceitarAvisos,
        aceitarAvisos,
        itensAtualizados: itensPayload,
      });

      if (res.requerMotivoBloqueio) {
        setRequerMotivoBloqueio(true);
        showAlert(res.mensagem || 'Selecione o motivo de bloqueio para confirmar o recebimento.', { variant: 'warning' });
        return;
      }

      if (res.bloqueadoDivergenciaCusto) {
        setConfirmPrompt({
          mensagem: res.mensagem,
          bloqueado: true,
          divergencias: res.divergenciasCusto || [],
        });
        onConfirmed();
        return;
      }

      if (res.requerConfirmacao) {
        setConfirmPrompt({
          mensagem: res.mensagem,
          bloqueado: false,
          divergencias: res.divergenciasCusto || [],
        });
        return;
      }

      if (!res.sucesso) {
        showAlert(res.mensagem || 'Não foi possível confirmar a conferência.', { variant: 'error' });
        return;
      }

      showToast(res.mensagem, 'success');
      if (res.imprimirEtiquetasDisponivel && modeloEtiqueta) {
        onConfirmed({ numReceb, modeloEtiqueta: Number(modeloEtiqueta) });
      } else {
        onConfirmed();
      }
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao confirmar conferência.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleImprimirAutorizacao = async () => {
    try {
      const pdf = await gerarAutorizacaoRecebimentoPdf(numReceb);
      abrirBlobPdf(pdf);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao gerar autorização de recebimento.', { variant: 'error' });
    }
  };

  const handleImprimirEtiquetas = async () => {
    try {
      const pdf = await gerarEtiquetasRecebimentoPdf(
        numReceb,
        modeloEtiqueta ? Number(modeloEtiqueta) : 4,
        2,
      );
      abrirBlobPdf(pdf);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao gerar etiquetas.', { variant: 'error' });
    }
  };

  const operacaoExigeMotivo =
    requerMotivoBloqueio || [4, 6, 11, 12].includes(data?.recebimento.tipoOperacao ?? 0);
  const ocultaQtdNf = Boolean(data?.usaContagemCega && !data.contagemFinalizada);
  const bloqueiaConfirmarPorContagem = Boolean(data?.usaContagemCega && !data.contagemFinalizada);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Conferência física de recebimento">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Conferência de recebimento NR {String(numReceb).padStart(6, '0')}</h2>
            {data ? (
              <p className="fat-hint-text">
                NF {data.recebimento.numNotaFiscal}/{data.recebimento.serNotaFiscal} • {data.recebimento.emitenteNome} •{' '}
                <StatusBadge label={data.recebimento.situacaoDescricao} />
              </p>
            ) : null}
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving}>
            <button
              type="button"
              className="icon-button modal-card__header-button"
              title="Imprimir autorização / boletim"
              aria-label="Imprimir autorização / boletim"
              onClick={() => setPrintMode('autorizacao')}
            >
              <IoPrintOutline size={17} />
            </button>
            <button
              type="button"
              className="icon-button modal-card__header-button"
              title="Imprimir etiquetas"
              aria-label="Imprimir etiquetas"
              onClick={() => setPrintMode('etiquetas')}
            >
              <IoBarcodeOutline size={17} />
            </button>
          </ModalHeaderActions>
        </header>

        <div className="fat-modal-body module-form">
          {loading || !data ? (
            <p className="module-empty">Carregando conferência...</p>
          ) : (
            <>
              {data.usaContagemCega ? (
                <div className={`module-alert ${data.contagemFinalizada ? 'module-alert--info' : 'module-alert--warning'}`}>
                  <p>
                    {data.contagemFinalizada
                      ? `Contagem cega finalizada (tipo ${data.tipoContagemRecebimento}): todas as quantidades foram validadas.`
                      : `Contagem cega ativa (tipo ${data.tipoContagemRecebimento}): informe as quantidades contadas e clique em "Registrar contagem" antes de confirmar.`}
                  </p>
                </div>
              ) : data.tipoContagemRecebimento === -1 ? (
                <div className="module-alert module-alert--info">
                  <p>Digitação manual habilitada (-1): informe a quantidade recebida de cada item antes de confirmar.</p>
                </div>
              ) : null}

              {confirmPrompt ? (
                <div className={`module-alert ${confirmPrompt.bloqueado ? 'module-alert--error' : 'module-alert--warning'}`}>
                  <p>{confirmPrompt.mensagem}</p>
                  {confirmPrompt.divergencias.length > 0 ? (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Item</th>
                            <th>Material</th>
                            <th>Custo Atual</th>
                            <th>Novo Custo</th>
                            <th>Variação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {confirmPrompt.divergencias.map((d) => (
                            <tr key={d.numItem}>
                              <td>{String(d.numItem).padStart(2, '0')}</td>
                              <td>{d.codigoMaterial}</td>
                              <td>{formatCurrencyBr(d.custoAnterior)}</td>
                              <td>{formatCurrencyBr(d.novoCusto)}</td>
                              <td>{formatDecimal(d.percVariacao, 2)}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  <div className="modal-card__header-actions">
                    {confirmPrompt.bloqueado ? (
                      <button
                        type="button"
                        className="primary-button"
                        disabled={saving}
                        onClick={() => void handleLiberarDivergencia()}
                      >
                        <IoShieldCheckmarkOutline size={16} />
                        Liberar divergência de custo
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="primary-button"
                        disabled={saving}
                        onClick={() => void handleConfirmar(true)}
                      >
                        Confirmar mesmo assim
                      </button>
                    )}
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={saving}
                      onClick={() => setConfirmPrompt(null)}
                    >
                      {confirmPrompt.bloqueado ? 'Entendido' : 'Cancelar'}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className={operacaoExigeMotivo ? 'form-grid-3' : 'form-grid-2'}>
                <label>
                  <span>Modelo da etiqueta</span>
                  <SearchableSelect
                    options={combos.modelosEtiqueta.map((m) => ({
                      value: String(m.codigo),
                      label: m.descricao,
                    }))}
                    value={modeloEtiqueta}
                    disabled={saving}
                    searchPlaceholder="Pesquisar..."
                    onChange={setModeloEtiqueta}
                  />
                </label>
                <label>
                  <span>Local de entrega</span>
                  <input
                    type="text"
                    readOnly
                    value={
                      combos.locaisRecebimento.find((l) => l.codigoLocal === data.recebimento.localReceb)?.descricao ||
                      data.recebimento.localReceb ||
                      '-'
                    }
                  />
                </label>
                {operacaoExigeMotivo ? (
                  <label>
                    <span>Motivo de bloqueio</span>
                    <SearchableSelect
                      options={combos.motivosBloqueio.map((mb) => ({
                        value: String(mb.codigoMotivo),
                        label: `${mb.codigoMotivo} - ${mb.descricao}`,
                      }))}
                      value={codigoMotivoBloqueio}
                      disabled={saving}
                      placeholder="Selecione o motivo..."
                      searchPlaceholder="Pesquisar motivo..."
                      onChange={setCodigoMotivoBloqueio}
                    />
                  </label>
                ) : null}
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Material</th>
                      <th>UN</th>
                      {!ocultaQtdNf ? <th>Qtd NF</th> : null}
                      {data.usaContagemCega ? <th>Contagem Atual</th> : null}
                      <th>Qtd Recebida</th>
                      <th>Volumes</th>
                      <th>Lote Forn.</th>
                      <th>Validade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.itens.map((it) => {
                      const ed = itensEdit[it.numItem] ?? {
                        qtdRecebida: it.qtdRecebida,
                        qtdVolumes: it.qtdVolumes > 0 ? it.qtdVolumes : 1,
                        numLoteForn: it.numLoteForn || '',
                        dataValidadeBr: toBrDateFromIso(it.dataValidade) || '',
                        qtdContada: it.contagemBatida ? it.qtdRecebida : 0,
                      };
                      return (
                        <tr key={it.numItem}>
                          <td>{String(it.numItem).padStart(2, '0')}</td>
                          <td>
                            <strong>{it.codigoMaterial}</strong>
                            <div className="fat-hint-text">{it.descricaoMaterial}</div>
                          </td>
                          <td>{it.unidadeMedida}</td>
                          {!ocultaQtdNf ? <td>{formatDecimal(it.qtdNotaFiscal, 3)}</td> : null}
                          {data.usaContagemCega ? (
                            <td>
                              {it.contagemBatida ? (
                                <StatusBadge label="Liberado" />
                              ) : (
                                <div>
                                  <DecimalInput
                                    decimals={3}
                                    min={0}
                                    disabled={saving}
                                    className="fat-form__table-input"
                                    ariaLabel={`Contagem do item ${it.numItem}`}
                                    value={ed.qtdContada}
                                    onChange={(val) => updateItemField(it.numItem, 'qtdContada', val)}
                                  />
                                  <div className="fat-hint-text">{it.contagens.length} contagem(ns)</div>
                                </div>
                              )}
                            </td>
                          ) : null}
                          <td>
                            {data.usaContagemCega ? (
                              <span>{it.contagemBatida ? formatDecimal(ed.qtdRecebida, 3) : 'Aguardando'}</span>
                            ) : (
                              <DecimalInput
                                decimals={3}
                                min={0}
                                disabled={saving}
                                className="fat-form__table-input"
                                ariaLabel={`Quantidade recebida do item ${it.numItem}`}
                                value={ed.qtdRecebida}
                                onChange={(val) => updateItemField(it.numItem, 'qtdRecebida', val)}
                              />
                            )}
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              step={1}
                              disabled={saving}
                              className="fat-form__table-input"
                              aria-label={`Volumes do item ${it.numItem}`}
                              value={ed.qtdVolumes}
                              onChange={(e) =>
                                updateItemField(it.numItem, 'qtdVolumes', Math.max(1, Number(e.target.value) || 1))
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              maxLength={20}
                              disabled={saving}
                              className="fat-form__table-input"
                              aria-label={`Lote do fornecedor do item ${it.numItem}`}
                              value={ed.numLoteForn}
                              onChange={(e) => updateItemField(it.numItem, 'numLoteForn', e.target.value)}
                            />
                          </td>
                          <td>
                            <CustomDatePicker
                              value={ed.dataValidadeBr}
                              disabled={saving}
                              onChange={(val) => updateItemField(it.numItem, 'dataValidadeBr', val)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          {data?.usaContagemCega && !data.contagemFinalizada ? (
            <button
              type="button"
              className="secondary-button"
              disabled={loading || saving}
              onClick={() => void handleRegistrarContagens()}
            >
              <IoClipboardOutline size={16} />
              Registrar contagem
            </button>
          ) : null}
          <button
            type="button"
            className="secondary-button"
            disabled={loading || saving}
            onClick={() => void handleSalvarRascunho()}
          >
            <IoSaveOutline size={16} />
            Salvar alterações
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={loading || saving || bloqueiaConfirmarPorContagem}
            title={bloqueiaConfirmarPorContagem ? 'Finalize a contagem cega antes de confirmar' : undefined}
            onClick={() => void handleConfirmar(false)}
          >
            <IoCheckmarkDoneOutline size={16} />
            {saving ? 'Confirmando...' : 'Confirmar recebimento'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>

      <PrintChoiceModal
        open={printMode !== null}
        tituloDocumento={
          printMode === 'etiquetas'
            ? `Etiquetas do Recebimento NR ${String(numReceb).padStart(6, '0')}`
            : `Autorização de Recebimento NR ${String(numReceb).padStart(6, '0')}`
        }
        categoria={printMode === 'etiquetas' && Number(modeloEtiqueta) !== 24 ? 'ETIQUETA' : 'A4'}
        onVisualizarTela={async () => {
          if (printMode === 'etiquetas') await handleImprimirEtiquetas();
          else await handleImprimirAutorizacao();
        }}
        onImprimirDireto={async (idImpressora) => {
          if (printMode === 'etiquetas') {
            await imprimirEtiquetasDireto({
              numReceb,
              modeloEtiqueta: modeloEtiqueta ? Number(modeloEtiqueta) : 4,
              idImpressora,
            });
          } else {
            await imprimirAutorizacaoDireto(numReceb, idImpressora);
          }
        }}
        onClose={() => setPrintMode(null)}
      />
    </div>
  );
}
