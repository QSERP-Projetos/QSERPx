import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IoAddOutline,
  IoCheckmarkDoneOutline,
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoMailOutline,
  IoRefreshOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { DataList, DataListItem } from '../../../components/DataList';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  buscarEmitentesRecebimento,
  buscarXmlEmailPasta,
  excluirArquivoDFePendente,
  formatCurrencyBr,
  formatDecimal,
  importarXmlRecebimento,
  listarArquivosDFePendentes,
  obterXmlConfigRecebimento,
  previsualizarXmlRecebimento,
  toBrDateFromIso,
  type ArquivoDFePendenteDto,
  type EmitenteLookupDto,
  type ErroValidacaoDFeDto,
  type PrevisualizarXmlResponse,
  type RecebimentoXmlConfigDto,
} from '../../../services/recebimentoApi';

type AbaXml = 'pendentes' | 'erros';

export function RecebimentoXmlModal({
  open,
  previewInicial,
  onImported,
  onOpenRecebimento,
  onClose,
}: {
  open: boolean;
  previewInicial?: PrevisualizarXmlResponse | null;
  onImported: (numReceb: number) => void;
  onOpenRecebimento: (numReceb: number) => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [aba, setAba] = useState<AbaXml>('pendentes');
  const [config, setConfig] = useState<RecebimentoXmlConfigDto | null>(null);
  const [pendentes, setPendentes] = useState<ArquivoDFePendenteDto[]>([]);
  const [erros, setErros] = useState<ErroValidacaoDFeDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [buscandoEmail, setBuscandoEmail] = useState(false);
  const [importando, setImportando] = useState(false);

  const [tipoFiltro, setTipoFiltro] = useState('Todos');
  const [busca, setBusca] = useState('');

  // Pré-visualização de importação (Upload ou Fila)
  const [preview, setPreview] = useState<PrevisualizarXmlResponse | null>(null);
  const [arquivoDFeSelId, setArquivoDFeSelId] = useState<number | null>(null);
  const [emitentes, setEmitentes] = useState<EmitenteLookupDto[]>([]);
  const [tipoEmitSel, setTipoEmitSel] = useState<'F' | 'C'>('F');
  const [codigoEmitSel, setCodigoEmitSel] = useState<number>(0);
  const [materiaisSel, setMateriaisSel] = useState<string[]>([]);

  const carregarFila = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, fila] = await Promise.all([
        obterXmlConfigRecebimento(),
        listarArquivosDFePendentes({ tipo: tipoFiltro === 'Todos' ? undefined : tipoFiltro }),
      ]);
      setConfig(cfg);
      setPendentes(fila.pendentes);
      setErros(fila.errosValidacao);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar arquivos XML pendentes.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [tipoFiltro, showAlert]);

  const prepararPreview = useCallback(
    (resp: PrevisualizarXmlResponse, dfeId: number | null) => {
      setPreview(resp);
      setArquivoDFeSelId(dfeId);
      setTipoEmitSel((resp.tipoEmitenteSugerido === 'C' ? 'C' : 'F'));
      setCodigoEmitSel(resp.codigoEmitenteSugerido || 0);
      setMateriaisSel(resp.itens.map((i) => i.codigoMaterialSugerido || 'S/N'));
      if (resp.candidatosEmitente.length > 0) {
        setEmitentes(resp.candidatosEmitente);
      } else {
        void buscarEmitentesRecebimento().then(setEmitentes).catch(() => {});
      }
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    setPreview(null);
    setArquivoDFeSelId(null);
    void carregarFila();
    if (previewInicial) {
      prepararPreview(previewInicial, null);
    }
  }, [open, previewInicial, carregarFila, prepararPreview]);

  if (!open) return null;

  const pendentesFiltrados = pendentes.filter((p) => {
    const t = busca.trim().toLowerCase();
    if (!t) return true;
    return (
      p.numero.toLowerCase().includes(t) ||
      p.cnpj.toLowerCase().includes(t) ||
      p.nomeArquivo.toLowerCase().includes(t) ||
      p.tipo.toLowerCase().includes(t)
    );
  });

  const handleBuscarEmailPasta = async () => {
    setBuscandoEmail(true);
    try {
      const res = await buscarXmlEmailPasta();
      if (res.sucesso) {
        showToast(res.mensagem || 'Consulta de XML concluída.', 'success');
      } else {
        showAlert(res.mensagem || 'Consulta de XML concluída com avisos.', { variant: 'warning' });
      }
      await carregarFila();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao buscar XML do e-mail/pasta.', { variant: 'error' });
    } finally {
      setBuscandoEmail(false);
    }
  };

  const handleArquivoUpload = async (file: File | null) => {
    if (!file) return;
    setLoading(true);
    try {
      const text = await file.text();
      const resp = await previsualizarXmlRecebimento({ xmlContent: text });
      if (!resp.sucesso) {
        showAlert(resp.mensagem || 'Não foi possível ler o XML informado.', { variant: 'error' });
        return;
      }
      prepararPreview(resp, null);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao processar o arquivo XML.', { variant: 'error' });
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSelecionarFila = async (item: ArquivoDFePendenteDto) => {
    setLoading(true);
    try {
      const resp = await previsualizarXmlRecebimento({ arquivoDFeId: item.id });
      if (!resp.sucesso) {
        showAlert(resp.mensagem || 'Não foi possível abrir o XML selecionado.', { variant: 'error' });
        return;
      }
      prepararPreview(resp, item.id);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao pré-visualizar arquivo da fila.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleExcluirFila = async (item: ArquivoDFePendenteDto) => {
    try {
      await excluirArquivoDFePendente(item.id);
      showToast('Registro removido da fila.', 'success');
      await carregarFila();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao remover registro pendente.', { variant: 'error' });
    }
  };

  const handleConfirmarImportacao = async () => {
    if (!preview) return;
    if (preview.tipoDocumento !== 'CCe' && codigoEmitSel <= 0) {
      showAlert('Selecione o emitente correspondente antes de importar.', { variant: 'warning' });
      return;
    }

    setImportando(true);
    try {
      const res = await importarXmlRecebimento({
        xmlContent: preview.xmlContentNormalized,
        arquivoDFeId: arquivoDFeSelId,
        tipoEmitente: tipoEmitSel,
        codigoEmitente: codigoEmitSel,
        materiaisRecebimento: preview.tipoDocumento === 'NFe' ? materiaisSel : undefined,
      });

      if (!res.sucesso) {
        showAlert(res.mensagem || 'Não foi possível importar o XML.', { variant: 'error' });
        return;
      }

      showToast(res.mensagem, 'success');
      setPreview(null);
      if (res.numReceb > 0) {
        onImported(res.numReceb);
        onClose();
      } else {
        await carregarFila();
      }
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao importar XML.', { variant: 'error' });
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Buscar e Importar XML">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Buscar e Importar XML (DF-e)</h2>
            <p className="fat-modal-subtitle">
              {preview
                ? `Pré-visualização ${preview.tipoDocumento} • Nota ${preview.numeroNf}/${preview.serieNf}`
                : 'Busque XMLs no e-mail/pasta do servidor, carregue um XML local ou importe da fila DF-e.'}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} />
        </header>

        <div className="fat-modal-body module-form">
          {!preview ? (
            <>
              <div className="modal-card__header-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xml,text/xml,application/xml"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleArquivoUpload(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                >
                  <IoCloudUploadOutline size={16} />
                  Carregar arquivo XML
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleBuscarEmailPasta()}
                  disabled={buscandoEmail || loading}
                >
                  <IoMailOutline size={16} />
                  {buscandoEmail ? 'Buscando no e-mail/pasta...' : 'Buscar XML do e-mail/pasta'}
                </button>
                <button
                  type="button"
                  className="icon-button module-action-button"
                  onClick={() => void carregarFila()}
                  disabled={loading}
                  title="Atualizar fila"
                  aria-label="Atualizar fila"
                >
                  <IoRefreshOutline size={16} />
                </button>
              </div>

              {config && (!config.emailConfigurado || !config.pastasConfiguradas) ? (
                <div className="module-alert module-alert--info">
                  <p>{config.mensagem}</p>
                </div>
              ) : null}

              <div className="contas-receber-tabs fat-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={aba === 'pendentes'}
                  className={`contas-receber-tab${aba === 'pendentes' ? ' contas-receber-tab--active' : ''}`}
                  onClick={() => setAba('pendentes')}
                >
                  {`XMLs Pendentes (${pendentes.length})`}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={aba === 'erros'}
                  className={`contas-receber-tab${aba === 'erros' ? ' contas-receber-tab--active' : ''}`}
                  onClick={() => setAba('erros')}
                >
                  {`Falhas de Validação (${erros.length})`}
                </button>
              </div>

              {aba === 'pendentes' ? (
                <>
                  <div className="form-grid-2">
                    <label>
                      <span>Pesquisar na fila</span>
                      <input
                        type="search"
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Número NF, CNPJ ou nome do arquivo"
                      />
                    </label>
                    <label>
                      <span>Tipo de documento</span>
                      <SearchableSelect
                        options={[
                          { value: 'Todos', label: 'Todos' },
                          { value: 'NFe', label: 'NF-e' },
                          { value: 'CTe', label: 'CT-e' },
                          { value: 'CCe', label: 'CC-e' },
                          { value: 'Erros', label: 'Com Erros' },
                        ]}
                        value={tipoFiltro}
                        enableSearch={false}
                        onChange={setTipoFiltro}
                      />
                    </label>
                  </div>

                  {loading ? (
                    <p className="module-empty">Carregando XMLs pendentes...</p>
                  ) : pendentesFiltrados.length === 0 ? (
                    <p className="module-empty">
                      Nenhum XML pendente na fila. Clique em &ldquo;Carregar arquivo XML&rdquo; ou &ldquo;Buscar XML do e-mail/pasta&rdquo;.
                    </p>
                  ) : (
                    <DataList ariaLabel="Fila de XMLs pendentes">
                      {pendentesFiltrados.map((item) => (
                        <DataListItem
                          key={item.id}
                          code={item.tipo || 'DFe'}
                          title={`Nota ${item.numero}/${item.serie}${item.seq && item.seq !== '0' ? ` (Seq. ${item.seq})` : ''}`}
                          subtitle={`CNPJ ${item.cnpj || '-'} • ${item.nomeArquivo}`}
                          details={[
                            { label: 'Data', value: toBrDateFromIso(item.data) || '-' },
                          ]}
                          status={
                            <StatusBadge label={item.temErro ? 'Com erro' : 'Pronto p/ importar'} />
                          }
                          onOpen={() => void handleSelecionarFila(item)}
                          actions={
                            <>
                              <button
                                type="button"
                                className="icon-button"
                                title="Pré-visualizar e importar"
                                aria-label="Pré-visualizar e importar"
                                onClick={() => void handleSelecionarFila(item)}
                              >
                                <IoCloudDownloadOutline size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-button icon-button--danger"
                                title="Remover da fila"
                                aria-label="Remover da fila"
                                onClick={() => void handleExcluirFila(item)}
                              >
                                <IoTrashOutline size={16} />
                              </button>
                            </>
                          }
                        />
                      ))}
                    </DataList>
                  )}
                </>
              ) : erros.length === 0 ? (
                <p className="module-empty">Nenhuma falha de validação registrada.</p>
              ) : (
                <DataList ariaLabel="Falhas de validação DF-e">
                  {erros.map((err) => (
                    <DataListItem
                      key={err.numErro}
                      code={`ERR ${err.numErro}`}
                      title={`${err.nomeEmitente} (${err.idEmitente})`}
                      subtitle={err.descricaoErro}
                      details={[{ label: 'Chave DF-e', value: err.chaveDFe }]}
                      status={<StatusBadge label="Rejeitado" />}
                    />
                  ))}
                </DataList>
              )}
            </>
          ) : (
            <>
              <div className="module-alert module-alert--info">
                <p>{preview.mensagem}</p>
              </div>

              <div className="form-grid-3">
                <label>
                  <span>Tipo do Documento</span>
                  <input type="text" readOnly value={`${preview.tipoDocumento} (${preview.tipoRecebimentoSugerido})`} />
                </label>
                <label>
                  <span>Nota / Série</span>
                  <input type="text" readOnly value={`${preview.numeroNf} / ${preview.serieNf}`} />
                </label>
                <label>
                  <span>Valor Total</span>
                  <input type="text" readOnly value={formatCurrencyBr(preview.valorTotalNf)} />
                </label>
              </div>

              <div className="form-grid-2">
                <label>
                  <span>Chave de Acesso</span>
                  <input type="text" readOnly value={preview.chaveAcesso} />
                </label>
                <label>
                  <span>Emitente no XML</span>
                  <input type="text" readOnly value={`${preview.cnpjEmitente} - ${preview.nomeEmitente}`} />
                </label>
              </div>

              {preview.tipoDocumento !== 'CCe' ? (
                <div className="form-grid-2">
                  <label>
                    <span>Tipo Cadastro Emitente</span>
                    <SearchableSelect
                      options={[
                        { value: 'F', label: 'Fornecedor' },
                        { value: 'C', label: 'Cliente' },
                      ]}
                      value={tipoEmitSel}
                      enableSearch={false}
                      onChange={(val) => {
                        const t = (val === 'C' ? 'C' : 'F') as 'F' | 'C';
                        setTipoEmitSel(t);
                        setCodigoEmitSel(0);
                        void buscarEmitentesRecebimento(t).then(setEmitentes).catch(() => {});
                      }}
                    />
                  </label>
                  <label>
                    <span>Emitente Cadastrado no Sistema *</span>
                    <SearchableSelect
                      options={emitentes
                        .filter((e) => e.tipoEmitente === tipoEmitSel)
                        .map((e) => ({
                          value: String(e.codigoEmitente),
                          label: e.nomeFantasia,
                        }))}
                      value={codigoEmitSel > 0 ? String(codigoEmitSel) : ''}
                      onChange={(v) => setCodigoEmitSel(Number(v) || 0)}
                      searchPlaceholder="Pesquisar por código, nome ou CNPJ..."
                      onSearchInputChange={(q) => {
                        if (q.trim().length >= 2 || q.trim().length === 0) {
                          void buscarEmitentesRecebimento(tipoEmitSel, q.trim() || undefined)
                            .then((res) => {
                              setEmitentes((prev) => {
                                const atual = prev.find((p) => p.codigoEmitente === codigoEmitSel && p.tipoEmitente === tipoEmitSel);
                                const merged = [...res];
                                if (atual && !merged.some((m) => m.codigoEmitente === atual.codigoEmitente && m.tipoEmitente === atual.tipoEmitente)) {
                                  merged.unshift(atual);
                                }
                                return merged;
                              });
                            })
                            .catch(() => {});
                        }
                      }}
                      placeholder="Selecione o fornecedor/cliente..."
                    />
                  </label>
                </div>
              ) : null}

              {preview.tipoDocumento === 'NFe' && preview.itens.length > 0 ? (
                <div className="fat-field">
                  <span>{`Itens da NF-e (${preview.itens.length}) — Vincule ao código do material`}</span>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Produto XML</th>
                          <th>CFOP</th>
                          <th>Qtd</th>
                          <th>Total</th>
                          <th>Código Material</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.itens.map((it, idx) => (
                          <tr key={it.numItem}>
                            <td>{it.numItem}</td>
                            <td>
                              <strong>{it.codigoProdutoXml}</strong>
                              <div>{it.descricaoProdutoXml}</div>
                            </td>
                            <td>{it.cfop || '-'}</td>
                            <td>{`${formatDecimal(it.quantidade, 3)} ${it.unidade}`}</td>
                            <td>{formatCurrencyBr(it.valorTotal)}</td>
                            <td>
                              <input
                                type="text"
                                value={materiaisSel[idx] ?? 'S/N'}
                                onChange={(e) => {
                                  const next = [...materiaisSel];
                                  next[idx] = e.target.value;
                                  setMateriaisSel(next);
                                }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          {preview ? (
            <>
              {preview.jaImportada && preview.numRecebExistente ? (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    onOpenRecebimento(preview.numRecebExistente!);
                    onClose();
                  }}
                >
                  <IoDocumentTextOutline size={16} />
                  {`Abrir NR ${String(preview.numRecebExistente).padStart(6, '0')}`}
                </button>
              ) : (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void handleConfirmarImportacao()}
                  disabled={importando}
                >
                  <IoCheckmarkDoneOutline size={16} />
                  {importando ? 'Importando...' : 'Confirmar importação para Recebimento'}
                </button>
              )}
              <button
                type="button"
                className="secondary-button"
                onClick={() => setPreview(null)}
                disabled={importando}
              >
                <IoAddOutline size={16} />
                Voltar à lista
              </button>
            </>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}
