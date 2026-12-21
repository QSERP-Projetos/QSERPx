import { useEffect, useState } from 'react';
import { IoBarcodeOutline, IoPrintOutline, IoSearchOutline } from 'react-icons/io5';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { PrintChoiceModal } from '../../../components/PrintChoiceModal';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { imprimirEtiquetasDireto, obterImpressorasUsuario } from '../../../services/impressorasApi';
import {
  abrirBlobPdf,
  formatDecimal,
  gerarEtiquetasLotePdf,
  gerarEtiquetasRecebimentoPdf,
  obterInfoLoteEtiqueta,
  obterInfoRecebimentoEtiquetas,
  toBrDateFromIso,
  type RecebimentoCombosDto,
  type RecebimentoEtiquetasInfoDto,
  type RecebimentoLoteInfoDto,
} from '../../../services/recebimentoApi';

const LINGUAGEM_OPCOES = [
  { value: '2', label: 'Zebra ZPL (Visualização PDF + Código de Barras)' },
  { value: '4', label: 'Zebra EPL (Visualização PDF + Código de Barras)' },
  { value: '1', label: 'Argox / Datamax (Sem visualização PDF)' },
];

type LoadedEtiquetaTarget =
  | { mode: 'receb'; data: RecebimentoEtiquetasInfoDto }
  | { mode: 'lote'; data: RecebimentoLoteInfoDto };

export function RecebimentoEtiquetasModal({
  open,
  combos,
  numLoteInicial = '',
  onClose,
}: {
  open: boolean;
  combos: RecebimentoCombosDto;
  numLoteInicial?: string;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const obrig = useRequiredFields();

  const [codigoBusca, setCodigoBusca] = useState('');
  const [recebInfo, setRecebInfo] = useState<RecebimentoEtiquetasInfoDto | null>(null);
  const [loteInfo, setLoteInfo] = useState<RecebimentoLoteInfoDto | null>(null);
  const [buscando, setBuscando] = useState(false);

  const [qtdPorEmb, setQtdPorEmb] = useState<string>('');
  const [qtdEtiquetas, setQtdEtiquetas] = useState<string>('1');
  const [modelo, setModelo] = useState<string>('4');
  const [linguagem, setLinguagem] = useState<string>('2');
  const [printing, setPrinting] = useState(false);
  const [printChoiceOpen, setPrintChoiceOpen] = useState(false);

  const carregarCodigo = async (
    raw: string,
    silentIfMissing = false,
  ): Promise<LoadedEtiquetaTarget | null> => {
    const clean = raw.replace(/\D+/g, '');
    if (clean.length === 0) {
      if (!silentIfMissing) {
        showAlert('Informe o NR (até 6 dígitos) para todo o recebimento ou o Lote NNNNNNII (8 dígitos) para um item.', {
          variant: 'warning',
        });
      }
      return null;
    }

    setBuscando(true);
    try {
      if (clean.length <= 6) {
        const nr = Number(clean);
        if (!Number.isFinite(nr) || nr <= 0) {
          if (!silentIfMissing) {
            showAlert('Informe um número de recebimento (NR) válido.', { variant: 'warning' });
          }
          return null;
        }
        const paddedNr = String(nr).padStart(6, '0');
        setCodigoBusca(paddedNr);
        const info = await obterInfoRecebimentoEtiquetas(nr);
        setRecebInfo(info);
        setLoteInfo(null);
        const totalEtiq = info.itens.reduce((acc, it) => acc + Math.max(1, it.qtdVolumes || 1), 0);
        setQtdPorEmb('');
        setQtdEtiquetas(String(totalEtiq));
        return { mode: 'receb', data: info };
      }

      const paddedLote = clean.length <= 8 ? clean.padStart(8, '0') : clean;
      setCodigoBusca(paddedLote);
      const info = await obterInfoLoteEtiqueta(paddedLote);
      setLoteInfo(info);
      setRecebInfo(null);
      const vols = Math.max(1, info.qtdVolumes || 1);
      const porEmb =
        info.qtdRecebida > 0 ? Math.round((info.qtdRecebida / vols) * 1000) / 1000 : info.qtdNotaFiscal;
      setQtdPorEmb(String(porEmb));
      setQtdEtiquetas(String(vols));
      return { mode: 'lote', data: info };
    } catch (err: any) {
      setRecebInfo(null);
      setLoteInfo(null);
      if (!silentIfMissing) {
        showAlert(err?.message || 'Não foi possível localizar o recebimento/lote informado.', {
          variant: 'warning',
        });
      }
      return null;
    } finally {
      setBuscando(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    obrig.reset();
    setRecebInfo(null);
    setLoteInfo(null);

    const defModel = combos.modeloEtiquetaRecebDefault ?? combos.modelosEtiqueta[0]?.codigo ?? 4;
    const defLing = combos.linguagemImpressoraDefault ?? 2;
    setModelo(String(defModel));
    setLinguagem(String(defLing));

    void obterImpressorasUsuario()
      .then((res) => {
        if (!active || !res.padraoEtiquetaId) return;
        const padrao = res.impressoras.find((i) => i.idImpressora === res.padraoEtiquetaId);
        if (!padrao) return;
        const mod = padrao.modelo.toUpperCase();
        if (mod === 'ZEBRA_ZPL') setLinguagem('2');
        else if (mod === 'ZEBRA_EPL') setLinguagem('4');
        else if (mod === 'ARGOX') setLinguagem('1');
      })
      .catch(() => {
        // Mantém fallback da empresa se o endpoint de impressoras ainda não responder
      });

    if (numLoteInicial.trim()) {
      setCodigoBusca(numLoteInicial.trim());
      void carregarCodigo(numLoteInicial.trim(), true);
    } else {
      setCodigoBusca('');
      setQtdPorEmb('');
      setQtdEtiquetas('1');
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, numLoteInicial]);

  if (!open) return null;

  const cleanInput = codigoBusca.replace(/\D+/g, '');
  const isModoLoteItem = cleanInput.length >= 7;
  const isModoRecebimento = cleanInput.length > 0 && cleanInput.length <= 6;

  const modeloNum = Number(modelo) || 4;
  const isModeloA4 = modeloNum === 24;
  const linguagemNum = Number(linguagem) || 2;
  const isArgox = !isModeloA4 && linguagemNum === 1;

  const codigoCarregadoConfere = () => {
    if (!cleanInput) return false;
    if (isModoRecebimento) {
      return recebInfo !== null && recebInfo.numReceb === Number(cleanInput);
    }
    const padded = cleanInput.length <= 8 ? cleanInput.padStart(8, '0') : cleanInput;
    return loteInfo !== null && loteInfo.numLote === padded;
  };

  const handleImprimir = async () => {
    if (!cleanInput) {
      obrig.validate(['', modelo]);
      showAlert(REQUIRED_FIELDS_MESSAGE, { variant: 'warning' });
      return;
    }

    let currentReceb = recebInfo;
    let currentLote = loteInfo;
    let localQtdEmb = Number(qtdPorEmb.replace(',', '.')) || 0;
    let localQtdEtiq = Math.trunc(Number(qtdEtiquetas) || 0);

    if (!codigoCarregadoConfere()) {
      const loaded = await carregarCodigo(codigoBusca, false);
      if (!loaded) return;
      if (loaded.mode === 'receb') {
        currentReceb = loaded.data;
        currentLote = null;
      } else {
        currentLote = loaded.data;
        currentReceb = null;
        const vols = Math.max(1, loaded.data.qtdVolumes || 1);
        localQtdEmb =
          loaded.data.qtdRecebida > 0
            ? Math.round((loaded.data.qtdRecebida / vols) * 1000) / 1000
            : loaded.data.qtdNotaFiscal;
        localQtdEtiq = vols;
      }
    }

    if (isModoLoteItem) {
      if (
        !obrig.validate([
          cleanInput,
          localQtdEmb > 0 ? localQtdEmb : '',
          localQtdEtiq > 0 ? localQtdEtiq : '',
          modelo,
        ])
      ) {
        showAlert(REQUIRED_FIELDS_MESSAGE, { variant: 'warning' });
        return;
      }
      if (!currentLote) return;
    } else {
      if (!obrig.validate([cleanInput, modelo])) {
        showAlert(REQUIRED_FIELDS_MESSAGE, { variant: 'warning' });
        return;
      }
      if (!currentReceb) return;
    }

    setPrintChoiceOpen(true);
  };

  const handleVisualizarPdf = async () => {
    setPrinting(true);
    try {
      if (isModoLoteItem) {
        const padded = cleanInput.length <= 8 ? cleanInput.padStart(8, '0') : cleanInput;
        const qtdEmbNum = Number(qtdPorEmb.replace(',', '.')) || 0;
        const qtdEtiqNum = Math.trunc(Number(qtdEtiquetas) || 0);
        const pdf = await gerarEtiquetasLotePdf({
          numLote: padded,
          qtdPorEmbalagem: qtdEmbNum,
          qtdEtiquetas: qtdEtiqNum,
          modeloEtiqueta: modeloNum,
          linguagemImpressora: isModeloA4 ? 2 : linguagemNum,
        });
        abrirBlobPdf(pdf);
      } else {
        const nr = recebInfo?.numReceb ?? Number(cleanInput);
        const pdf = await gerarEtiquetasRecebimentoPdf(
          nr,
          modeloNum,
          isModeloA4 ? 2 : linguagemNum,
        );
        abrirBlobPdf(pdf);
      }
      showToast('Etiquetas geradas com sucesso.', 'success');
    } finally {
      setPrinting(false);
    }
  };

  const handleImprimirDireto = async (idImpressora: number) => {
    setPrinting(true);
    try {
      if (isModoLoteItem) {
        const padded = cleanInput.length <= 8 ? cleanInput.padStart(8, '0') : cleanInput;
        const qtdEmbNum = Number(qtdPorEmb.replace(',', '.')) || 0;
        const qtdEtiqNum = Math.trunc(Number(qtdEtiquetas) || 0);
        await imprimirEtiquetasDireto({
          numLote: padded,
          qtdPorEmbalagem: qtdEmbNum,
          qtdEtiquetas: qtdEtiqNum,
          modeloEtiqueta: modeloNum,
          idImpressora,
        });
      } else {
        const nr = recebInfo?.numReceb ?? Number(cleanInput);
        await imprimirEtiquetasDireto({
          numReceb: nr,
          modeloEtiqueta: modeloNum,
          idImpressora,
        });
      }
    } finally {
      setPrinting(false);
    }
  };

  const totalEtiquetasReceb = recebInfo
    ? recebInfo.itens.reduce((acc, it) => acc + Math.max(1, it.qtdVolumes || 1), 0)
    : 0;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Relatório de Etiquetas de Recebimento">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Etiquetas de Recebimento</h2>
            <p className="fat-hint-text">
              Informe o NR (6 dígitos) para imprimir todo o recebimento, ou o Lote (NR + Item, 8 dígitos) para imprimir apenas 1 item.
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={printing} expandable={false} />
        </header>

        <div className="fat-modal-body module-form">
          <div className="form-grid-3">
            <div className="fat-field">
              <span>NR ou Lote (NR + Item) *</span>
              <div className="clientes-cep-input">
                <input
                  type="text"
                  maxLength={10}
                  placeholder="Ex: 066293 ou 06629301"
                  value={codigoBusca}
                  disabled={printing || buscando}
                  className={obrig.inputClass(cleanInput.length > 0 ? codigoBusca : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCodigoBusca(val);
                    const nextDigits = val.replace(/\D+/g, '');
                    if (nextDigits.length <= 6) {
                      setLoteInfo(null);
                      if (recebInfo && recebInfo.numReceb !== Number(nextDigits)) {
                        setRecebInfo(null);
                      }
                    } else {
                      setRecebInfo(null);
                      const nextPadded = nextDigits.length <= 8 ? nextDigits.padStart(8, '0') : nextDigits;
                      if (loteInfo && loteInfo.numLote !== nextPadded) {
                        setLoteInfo(null);
                      }
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void carregarCodigo(codigoBusca, false);
                    }
                  }}
                />
                <button
                  type="button"
                  className="icon-button clientes-cep-search"
                  title="Buscar dados do recebimento ou lote"
                  aria-label="Buscar dados do recebimento ou lote"
                  disabled={printing || buscando}
                  onClick={() => void carregarCodigo(codigoBusca, false)}
                >
                  <IoSearchOutline size={16} />
                </button>
              </div>
              {obrig.error(cleanInput.length > 0 ? codigoBusca : '')}
            </div>

            <label>
              <span>Quantidade por embalagem {isModoLoteItem ? '*' : '(por item)'}</span>
              <input
                type="number"
                step="0.001"
                placeholder={isModoRecebimento ? 'Automático por item' : '0,000'}
                value={isModoRecebimento ? '' : qtdPorEmb}
                disabled={printing || isModoRecebimento}
                className={
                  isModoLoteItem
                    ? obrig.inputClass((Number(qtdPorEmb) || 0) > 0 ? qtdPorEmb : '')
                    : undefined
                }
                onChange={(e) => setQtdPorEmb(e.target.value)}
              />
              {isModoLoteItem ? obrig.error((Number(qtdPorEmb) || 0) > 0 ? qtdPorEmb : '') : null}
            </label>

            <label>
              <span>Quantidade de etiquetas {isModoLoteItem ? '*' : '(total do NR)'}</span>
              <input
                type="number"
                step="1"
                min="1"
                placeholder="1"
                value={qtdEtiquetas}
                disabled={printing || isModoRecebimento}
                className={
                  isModoLoteItem
                    ? obrig.inputClass((Number(qtdEtiquetas) || 0) > 0 ? qtdEtiquetas : '')
                    : undefined
                }
                onChange={(e) => setQtdEtiquetas(e.target.value)}
              />
              {isModoLoteItem ? obrig.error((Number(qtdEtiquetas) || 0) > 0 ? qtdEtiquetas : '') : null}
            </label>
          </div>

          <div className="form-grid-2">
            <label>
              <span>Modelo da etiqueta *</span>
              <SearchableSelect
                className={obrig.wrapperClass(modelo)}
                options={combos.modelosEtiqueta.map((m) => ({
                  value: String(m.codigo),
                  label: m.descricao,
                }))}
                value={modelo}
                disabled={printing}
                searchPlaceholder="Pesquisar modelo..."
                onChange={setModelo}
              />
              {obrig.error(modelo)}
            </label>

            <label>
              <span>Tipo / Linguagem da Impressora *</span>
              <SearchableSelect
                options={LINGUAGEM_OPCOES}
                value={isModeloA4 ? '2' : linguagem}
                enableSearch={false}
                disabled={printing || isModeloA4}
                onChange={(val) => {
                  setLinguagem(val);
                  if (val === '1' && !isModeloA4) {
                    showAlert(
                      'A impressora Argox / Datamax não possui visualização gráfica em PDF neste módulo. Selecione Zebra ZPL, Zebra EPL ou o modelo Grande (A4) para visualizar.',
                      { title: 'Aviso sobre Argox / Datamax', variant: 'info' },
                    );
                  }
                }}
              />
            </label>
          </div>

          {isArgox ? (
            <div className="module-alert module-alert--warning">
              <strong>Argox / Datamax selecionada:</strong> este tipo de impressora térmica utiliza comandos proprietários sem pré-visualização gráfica em PDF. Altere para Zebra (ZPL/EPL) ou selecione o modelo Grande (A4) caso deseje visualizar o PDF.
            </div>
          ) : null}

          {recebInfo ? (
            <div className="rec-section-box">
              <div className="rec-section-box__head">
                <h4 className="rec-section-box__title">
                  <IoBarcodeOutline size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                  Recebimento NR {String(recebInfo.numReceb).padStart(6, '0')} • {recebInfo.itens.length}{' '}
                  {recebInfo.itens.length === 1 ? 'item' : 'itens'} ({totalEtiquetasReceb}{' '}
                  {totalEtiquetasReceb === 1 ? 'etiqueta' : 'etiquetas'})
                </h4>
              </div>

              <div className="form-grid-2" style={{ marginBottom: 10 }}>
                <div className="fat-field">
                  <span>Emitente</span>
                  <input type="text" readOnly value={recebInfo.emitenteNome || '-'} />
                </div>
                <div className="fat-field">
                  <span>NF / Série • Entrada</span>
                  <input
                    type="text"
                    readOnly
                    value={`${recebInfo.numNotaFiscal || '-'}/${recebInfo.serNotaFiscal || '-'} • ${toBrDateFromIso(recebInfo.dataRecebimento) || '-'}`}
                  />
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Lote</th>
                      <th>Material / Descrição</th>
                      <th>Qtd Recebida</th>
                      <th>Etiquetas</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {recebInfo.itens.map((it) => {
                      const vols = Math.max(1, it.qtdVolumes || 1);
                      return (
                        <tr key={it.numLote}>
                          <td>{it.numLote}</td>
                          <td>{`${it.codigoMaterial} - ${it.descricaoMaterial}`}</td>
                          <td>{`${formatDecimal(it.qtdRecebida, 3)} ${it.unidadeMedida}`}</td>
                          <td>{vols}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={printing || buscando}
                              onClick={() => void carregarCodigo(it.numLote, false)}
                            >
                              Só este item
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {loteInfo ? (
            <div className="rec-section-box">
              <div className="rec-section-box__head">
                <h4 className="rec-section-box__title">
                  <IoBarcodeOutline size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                  Dados do Lote {loteInfo.numLote} (Somente item {String(loteInfo.numItem).padStart(2, '0')})
                </h4>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={printing || buscando}
                  onClick={() => void carregarCodigo(String(loteInfo.numReceb).padStart(6, '0'), false)}
                >
                  Imprimir todo o NR {String(loteInfo.numReceb).padStart(6, '0')}
                </button>
              </div>
              <div className="form-grid-3">
                <div className="fat-field">
                  <span>Material / Desenho</span>
                  <input type="text" readOnly value={`${loteInfo.codigoMaterial} - ${loteInfo.descricaoMaterial}`} />
                </div>
                <div className="fat-field">
                  <span>Emitente</span>
                  <input type="text" readOnly value={loteInfo.emitenteNome || '-'} />
                </div>
                <div className="fat-field">
                  <span>NF / Série • Entrada</span>
                  <input
                    type="text"
                    readOnly
                    value={`${loteInfo.numNotaFiscal || '-'}/${loteInfo.serNotaFiscal || '-'} • ${toBrDateFromIso(loteInfo.dataRecebimento) || '-'}`}
                  />
                </div>
                <div className="fat-field">
                  <span>Qtd Recebida / Volumes</span>
                  <input
                    type="text"
                    readOnly
                    value={`${formatDecimal(loteInfo.qtdRecebida, 3)} ${loteInfo.unidadeMedida} (${loteInfo.qtdVolumes} vol.)`}
                  />
                </div>
                <div className="fat-field">
                  <span>Lote Fornecedor</span>
                  <input type="text" readOnly value={loteInfo.numLoteForn || '-'} />
                </div>
                <div className="fat-field">
                  <span>Validade</span>
                  <input type="text" readOnly value={toBrDateFromIso(loteInfo.dataValidade) || '-'} />
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <footer className="modal-card__footer">
          <button type="button" className="primary-button" disabled={printing} onClick={() => void handleImprimir()}>
            <IoPrintOutline size={16} />
            {printing ? 'Processando...' : 'Imprimir'}
          </button>
          <button type="button" className="secondary-button modal-card__close" disabled={printing} onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>

      <PrintChoiceModal
        open={printChoiceOpen}
        tituloDocumento={
          isModoLoteItem
            ? `Etiquetas do Lote ${cleanInput.padStart(8, '0')}`
            : `Etiquetas do Recebimento NR ${String(recebInfo?.numReceb ?? Number(cleanInput)).padStart(6, '0')}`
        }
        categoria={isModeloA4 ? 'A4' : 'ETIQUETA'}
        visualizarDisabledReason={
          isArgox
            ? 'O modelo de impressora Argox/Datamax não possui visualização gráfica em PDF. Use "Direto na impressora" ou altere para Zebra (ZPL/EPL) ou Grande (A4).'
            : null
        }
        onVisualizarTela={handleVisualizarPdf}
        onImprimirDireto={handleImprimirDireto}
        onClose={() => setPrintChoiceOpen(false)}
      />
    </div>
  );
}
