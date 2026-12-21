import { useCallback, useEffect, useState } from 'react';
import {
  IoCheckmarkDoneOutline,
  IoCloudDownloadOutline,
  IoDocumentTextOutline,
  IoRefreshOutline,
  IoSendOutline,
} from 'react-icons/io5';
import { DataList, DataListItem } from '../../../components/DataList';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  consultarSefazDestinados,
  formatCurrencyBr,
  manifestarDestinatarioSefaz,
  obterDocumentosDestinados,
  prepararImportacaoChaveDestinada,
  toBrDateFromIso,
  type DocumentoDestinadoDto,
  type DocumentosDestinadosResumoDto,
  type PrevisualizarXmlResponse,
} from '../../../services/recebimentoApi';

type AbaSefaz = 'nfe' | 'eventos' | 'ocorrencias';

const TIPOS_MANIFESTACAO = [
  { value: '210210', label: '210210 - Ciência da operação' },
  { value: '210200', label: '210200 - Confirmação da operação' },
  { value: '210220', label: '210220 - Desconhecimento da operação' },
  { value: '210240', label: '210240 - Operação não realizada' },
];

export function RecebimentoSefazModal({
  open,
  onOpenRecebimento,
  onPrepararXmlImport,
  onClose,
}: {
  open: boolean;
  onOpenRecebimento: (numReceb: number) => void;
  onPrepararXmlImport: (preview: PrevisualizarXmlResponse) => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();

  const [aba, setAba] = useState<AbaSefaz>('nfe');
  const [resumo, setResumo] = useState<DocumentosDestinadosResumoDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [consultando, setConsultando] = useState(false);

  const [apenasPendentes, setApenasPendentes] = useState(true);
  const [ocultarEntradas, setOcultarEntradas] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroEvento, setFiltroEvento] = useState('');

  // Manifestação do destinatário
  const [manifTarget, setManifTarget] = useState<DocumentoDestinadoDto | null>(null);
  const [tpEvento, setTpEvento] = useState('210210');
  const [justificativa, setJustificativa] = useState('');
  const [enviandoManif, setEnviandoManif] = useState(false);

  const carregarDestinados = useCallback(async () => {
    setLoading(true);
    try {
      const data = await obterDocumentosDestinados({
        apenasPendentes,
        ocultarEntradas,
        tipoEvento: filtroEvento || undefined,
      });
      setResumo(data);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar documentos destinados.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [apenasPendentes, ocultarEntradas, filtroEvento, showAlert]);

  useEffect(() => {
    if (!open) return;
    setManifTarget(null);
    void carregarDestinados();
  }, [open, carregarDestinados]);

  if (!open) return null;

  const docs = (resumo?.documentos || []).filter((d) => {
    const t = busca.trim().toLowerCase();
    if (!t) return true;
    return (
      d.numNotaFiscal.toLowerCase().includes(t) ||
      d.nomeEmitente.toLowerCase().includes(t) ||
      d.cnpjEmitente.includes(t) ||
      d.chaveNFe.includes(t)
    );
  });

  const handleConsultarSefaz = async () => {
    setConsultando(true);
    try {
      const res = await consultarSefazDestinados();
      if (res.sucesso) {
        showToast(res.mensagem, 'success');
      } else {
        showAlert(res.mensagem, { variant: 'error' });
      }
      await carregarDestinados();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao consultar documentos na SEFAZ.', { variant: 'error' });
    } finally {
      setConsultando(false);
    }
  };

  const handleEnviarManifestacao = async () => {
    if (!manifTarget) return;
    if (tpEvento === '210240' && justificativa.trim().length < 15) {
      showAlert('Informe a justificativa com pelo menos 15 caracteres.', { variant: 'warning' });
      return;
    }

    setEnviandoManif(true);
    try {
      const res = await manifestarDestinatarioSefaz({
        chaveNFe: manifTarget.chaveNFe,
        tpEvento,
        justificativa: tpEvento === '210240' ? justificativa.trim() : null,
      });
      if (!res.sucesso) {
        showAlert(res.mensagem || 'Rejeição ao enviar manifestação.', { variant: 'error' });
        return;
      }
      showToast(res.mensagem || 'Manifestação registrada na SEFAZ com sucesso.', 'success');
      setManifTarget(null);
      setJustificativa('');
      await carregarDestinados();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao enviar manifestação do destinatário.', { variant: 'error' });
    } finally {
      setEnviandoManif(false);
    }
  };

  const handleImportarChave = async (doc: DocumentoDestinadoDto) => {
    try {
      const prev = await prepararImportacaoChaveDestinada(doc.chaveNFe);
      if (!prev.sucesso) {
        showAlert(prev.mensagem, { variant: 'info' });
        return;
      }
      onPrepararXmlImport(prev);
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao localizar XML da nota destinada.', { variant: 'error' });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Consultar SEFAZ e Documentos Destinados">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Consultar SEFAZ — Documentos Destinados</h2>
            <p className="fat-modal-subtitle">
              {`Último NSU consultado: ${resumo?.ultimoNsu || '000000000000000'} • Distribuição DF-e e Manifestação do Destinatário`}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} />
        </header>

        <div className="fat-modal-body module-form">
          <div className="modal-card__header-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => void handleConsultarSefaz()}
              disabled={consultando || loading || Boolean(resumo?.bloqueadoConsulta)}
            >
              <IoCloudDownloadOutline size={16} />
              {consultando ? 'Consultando SEFAZ...' : 'Consultar na SEFAZ (DF-e)'}
            </button>
            <button
              type="button"
              className="icon-button module-action-button"
              onClick={() => void carregarDestinados()}
              disabled={loading}
              title="Atualizar lista"
              aria-label="Atualizar lista"
            >
              <IoRefreshOutline size={16} />
            </button>
          </div>

          {resumo?.bloqueadoConsulta && resumo.motivoBloqueio ? (
            <div className="module-alert module-alert--warning">
              <p>{resumo.motivoBloqueio}</p>
            </div>
          ) : null}

          <div className="contas-receber-tabs fat-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'nfe'}
              className={`contas-receber-tab${aba === 'nfe' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('nfe')}
            >
              {`NF-e Destinadas (${resumo?.documentos.length ?? 0})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'eventos'}
              className={`contas-receber-tab${aba === 'eventos' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('eventos')}
            >
              {`Eventos & CC-e (${resumo?.eventos.length ?? 0})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'ocorrencias'}
              className={`contas-receber-tab${aba === 'ocorrencias' ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba('ocorrencias')}
            >
              {`Histórico SEFAZ (${resumo?.ocorrencias.length ?? 0})`}
            </button>
          </div>

          {aba === 'nfe' ? (
            <>
              <div className="form-grid-3">
                <label>
                  <span>Pesquisar</span>
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="NF, emitente, CNPJ ou chave"
                  />
                </label>
                <label>
                  <span>Última Manifestação</span>
                  <SearchableSelect
                    options={[
                      { value: '', label: 'Todas' },
                      ...TIPOS_MANIFESTACAO,
                    ]}
                    value={filtroEvento}
                    searchPlaceholder="Pesquisar..."
                    onChange={setFiltroEvento}
                  />
                </label>
                <div className="fat-field">
                  <span>Exibição</span>
                  <div className="rec-inline-checks">
                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={apenasPendentes}
                        onChange={(e) => setApenasPendentes(e.target.checked)}
                      />
                      <span>Apenas não importadas</span>
                    </label>
                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={ocultarEntradas}
                        onChange={(e) => setOcultarEntradas(e.target.checked)}
                      />
                      <span>Ocultar entradas</span>
                    </label>
                  </div>
                </div>
              </div>

              {manifTarget ? (
                <div className="module-alert module-alert--info">
                  <p>
                    {`Enviar manifestação para NF ${manifTarget.numNotaFiscal}/${manifTarget.serNotaFiscal} (${manifTarget.nomeEmitente})`}
                  </p>
                  <div className="form-grid-2">
                    <label>
                      <span>Evento *</span>
                      <SearchableSelect
                        options={TIPOS_MANIFESTACAO}
                        value={tpEvento}
                        enableSearch={false}
                        onChange={setTpEvento}
                      />
                    </label>
                    {tpEvento === '210240' ? (
                      <label>
                        <span>Justificativa (mínimo 15 caracteres) *</span>
                        <input
                          type="text"
                          value={justificativa}
                          onChange={(e) => setJustificativa(e.target.value)}
                          placeholder="Informe o motivo da operação não realizada"
                        />
                      </label>
                    ) : null}
                  </div>
                  <div className="modal-card__header-actions">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleEnviarManifestacao()}
                      disabled={enviandoManif}
                    >
                      <IoCheckmarkDoneOutline size={16} />
                      {enviandoManif ? 'Enviando...' : 'Transmitir Manifestação'}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setManifTarget(null)}
                      disabled={enviandoManif}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : null}

              {loading ? (
                <p className="module-empty">Carregando documentos destinados...</p>
              ) : docs.length === 0 ? (
                <p className="module-empty">Nenhum documento destinado encontrado.</p>
              ) : (
                <DataList ariaLabel="Documentos destinados na SEFAZ">
                  {docs.map((doc) => (
                    <DataListItem
                      key={doc.numDocNFe}
                      code={`NF ${doc.numNotaFiscal || '-'}`}
                      title={doc.nomeEmitente}
                      subtitle={`CNPJ ${doc.cnpjEmitente} • Chave ${doc.chaveNFe}`}
                      details={[
                        { label: 'Emissão', value: toBrDateFromIso(doc.dataEmissao) || '-' },
                        { label: 'Situação NF-e', value: doc.situacaoNFeDescricao },
                        {
                          label: 'Manifestação',
                          value: doc.ultimaManifestacaoDescricao || 'Não manifestada',
                        },
                      ]}
                      status={
                        <StatusBadge
                          label={
                            doc.jaImportada && doc.numRecebImportado
                              ? `Importada NR ${String(doc.numRecebImportado).padStart(6, '0')}`
                              : doc.xmlDisponivelParaImportar
                                ? 'XML disponível'
                                : doc.ultimaManifestacaoDescricao || 'Aguardando manifestação'
                          }
                        />
                      }
                      aside={formatCurrencyBr(doc.valorDocumento)}
                      actions={
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            title="Manifestar destinatário"
                            aria-label="Manifestar destinatário"
                            onClick={() => {
                              setManifTarget(doc);
                              setTpEvento('210210');
                            }}
                          >
                            <IoSendOutline size={16} />
                          </button>
                          {doc.jaImportada && doc.numRecebImportado ? (
                            <button
                              type="button"
                              className="icon-button"
                              title="Abrir recebimento"
                              aria-label="Abrir recebimento"
                              onClick={() => {
                                onOpenRecebimento(doc.numRecebImportado!);
                                onClose();
                              }}
                            >
                              <IoDocumentTextOutline size={16} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="icon-button"
                              title="Importar XML baixado"
                              aria-label="Importar XML baixado"
                              onClick={() => void handleImportarChave(doc)}
                            >
                              <IoCloudDownloadOutline size={16} />
                            </button>
                          )}
                        </>
                      }
                    />
                  ))}
                </DataList>
              )}
            </>
          ) : aba === 'eventos' ? (
            (resumo?.eventos.length ?? 0) === 0 ? (
              <p className="module-empty">Nenhum evento destinado registrado.</p>
            ) : (
              <DataList ariaLabel="Eventos destinados">
                {resumo!.eventos.map((ev) => (
                  <DataListItem
                    key={ev.numEvento}
                    code={`SEQ ${ev.numSeqEvento}`}
                    title={`${ev.descricaoEvento}${ev.numNotaFiscal ? ` • NF ${ev.numNotaFiscal}/${ev.serNotaFiscal}` : ''}`}
                    subtitle={`Chave ${ev.chaveNFe}${ev.descricaoJust ? ` • ${ev.descricaoJust}` : ''}`}
                    details={[
                      { label: 'Data', value: toBrDateFromIso(ev.dataEvento) || '-' },
                      { label: 'Protocolo', value: ev.numProtocolo || '-' },
                    ]}
                    status={<StatusBadge label={ev.descrSituacao || `cStat ${ev.codigoSituacao ?? '-'}`} />}
                    actions={
                      ev.numReceb ? (
                        <button
                          type="button"
                          className="icon-button"
                          title="Abrir recebimento vinculado"
                          aria-label="Abrir recebimento vinculado"
                          onClick={() => {
                            onOpenRecebimento(ev.numReceb!);
                            onClose();
                          }}
                        >
                          <IoDocumentTextOutline size={16} />
                        </button>
                      ) : undefined
                    }
                  />
                ))}
              </DataList>
            )
          ) : (resumo?.ocorrencias.length ?? 0) === 0 ? (
            <p className="module-empty">Nenhuma ocorrência SEFAZ registrada.</p>
          ) : (
            <DataList ariaLabel="Ocorrências SEFAZ">
              {resumo!.ocorrencias.map((oc) => (
                <DataListItem
                  key={oc.numOcorrencia}
                  code={`cStat ${oc.codigoOcorrencia}`}
                  title={oc.descricaoOcorrencia || `Ocorrência ${oc.codigoOcorrencia}`}
                  details={[
                    { label: 'Data', value: toBrDateFromIso(oc.dataOcorrencia) || '-' },
                    { label: 'Hora', value: oc.horaOcorrencia || '-' },
                  ]}
                  status={<StatusBadge label={oc.codigoOcorrencia === 138 ? 'Localizado' : `Cód. ${oc.codigoOcorrencia}`} />}
                />
              ))}
            </DataList>
          )}
        </div>

        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}
