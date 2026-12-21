import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  IoCloseCircleOutline,
  IoDownloadOutline,
  IoMailOutline,
  IoRefreshOutline,
  IoSearchOutline,
  IoSendOutline,
} from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  baixarXmlB2B,
  enviarEmailB2B,
  formatCurrencyBr,
  getTodayBr,
  listarNotasB2B,
  toBrDateFromIso,
  toIsoDateFromBr,
  type ComboOptionDto,
  type NotaFiscalB2BItemDto,
} from '../../../services/faturamentoApi';

interface Props {
  open: boolean;
  onClose: () => void;
}

const EMAIL_REGEX =
  /^[-!#$%&'*+/0-9=?A-Z^_a-z{|}~](\.?[-!#$%&'*+/0-9=?A-Z^_a-z{|}~])*@[a-zA-Z0-9](-?[a-zA-Z0-9])*(\.[a-zA-Z](-?[a-zA-Z0-9])*)+$/;

const extrairEmailsValidados = (valor?: string | null): string => {
  const txt = String(valor ?? '').trim();
  if (!txt) return '';
  const partes = txt
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  if (partes.length === 0) return '';
  return partes.every((p) => EMAIL_REGEX.test(p)) ? partes.join('; ') : '';
};

export function FaturamentoB2BModal({ open, onClose }: Props) {
  const { showToast } = useToast();
  const titleId = useId();
  const confirmDownloadTitleId = useId();
  const emailTitleId = useId();
  const emailFormId = useId();

  const [loading, setLoading] = useState(false);
  const [clientesB2B, setClientesB2B] = useState<ComboOptionDto[]>([]);
  const [notas, setNotas] = useState<NotaFiscalB2BItemDto[]>([]);

  // Filtros do modal: Data de/até (inicia na data atual) + NF, somente NF "000000", ou Data + Cliente
  const [dataInicio, setDataInicio] = useState(getTodayBr);
  const [dataFim, setDataFim] = useState(getTodayBr);
  const [codigoCliente, setCodigoCliente] = useState('');
  const [numNota, setNumNota] = useState('');

  // Confirmação de download B2B
  const [notaDownload, setNotaDownload] = useState<NotaFiscalB2BItemDto | null>(null);
  const [baixando, setBaixando] = useState(false);

  // Modal de envio por e-mail
  const [notaEmail, setNotaEmail] = useState<NotaFiscalB2BItemDto | null>(null);
  const [destinatariosEmail, setDestinatariosEmail] = useState('');
  const [enviandoEmail, setEnviandoEmail] = useState(false);

  const carregar = useCallback(
    async (filtros?: {
      dataInicio: string;
      dataFim: string;
      codigoCliente: string;
      numNota: string;
    }) => {
      const diRaw = (filtros?.dataInicio ?? dataInicio).trim();
      const dfRaw = (filtros?.dataFim ?? dataFim).trim();
      const cliRaw = (filtros?.codigoCliente ?? codigoCliente).trim();
      const nfRaw = (filtros?.numNota ?? numNota).trim();

      const diIso = diRaw ? toIsoDateFromBr(diRaw) : undefined;
      const dfIso = dfRaw ? toIsoDateFromBr(dfRaw) : undefined;

      if (diRaw && !diIso) {
        showToast('Data início inválida. Utilize o formato DD/MM/AAAA.', 'info');
        return;
      }
      if (dfRaw && !dfIso) {
        showToast('Data fim inválida. Utilize o formato DD/MM/AAAA.', 'info');
        return;
      }
      if (diIso && dfIso && diIso > dfIso) {
        showToast('A Data início não pode ser maior que a Data fim.', 'info');
        return;
      }

      setLoading(true);
      try {
        const res = await listarNotasB2B({
          dataInicio: diIso,
          dataFim: dfIso,
          codigoCliente: cliRaw ? Number(cliRaw) : undefined,
          numNota: nfRaw || undefined,
        });
        setClientesB2B(res.clientesB2B);
        setNotas(res.notas);
      } catch (err: any) {
        showToast(err?.message || 'Erro ao carregar notas fiscais B2B.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [codigoCliente, dataFim, dataInicio, numNota, showToast],
  );

  useEffect(() => {
    if (!open) return;
    const ini = getTodayBr();
    const fim = getTodayBr();
    setDataInicio(ini);
    setDataFim(fim);
    setCodigoCliente('');
    setNumNota('');
    setNotaDownload(null);
    setNotaEmail(null);
    void carregar({ dataInicio: ini, dataFim: fim, codigoCliente: '', numNota: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (baixando || enviandoEmail) return;
      if (notaDownload) {
        setNotaDownload(null);
        return;
      }
      if (notaEmail) {
        setNotaEmail(null);
        return;
      }
      if (!loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [baixando, enviandoEmail, loading, notaDownload, notaEmail, onClose, open]);

  const clienteOptions = useMemo<ComboOptionDto[]>(
    () => [{ value: '', label: 'Todos os clientes B2B' }, ...clientesB2B],
    [clientesB2B],
  );

  if (!open) return null;

  const limparDatas = () => {
    setDataInicio('');
    setDataFim('');
  };

  const limparTodosFiltros = () => {
    const ini = getTodayBr();
    const fim = getTodayBr();
    setDataInicio(ini);
    setDataFim(fim);
    setCodigoCliente('');
    setNumNota('');
    void carregar({ dataInicio: ini, dataFim: fim, codigoCliente: '', numNota: '' });
  };

  const abrirModalEmail = (row: NotaFiscalB2BItemDto) => {
    setNotaEmail(row);
    const edi = String(row.diretorioEdi ?? '').trim();
    const emailsIniciais = extrairEmailsValidados(edi);
    setDestinatariosEmail(emailsIniciais);
  };

  const confirmarDownloadB2B = async () => {
    if (!notaDownload) return;
    setBaixando(true);
    try {
      const fileName = await baixarXmlB2B(notaDownload.numNotaFiscal, notaDownload.serNotaFiscal);
      showToast(`Arquivo B2B gerado e baixado: ${fileName}`, 'success');
      setNotaDownload(null);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao gerar e baixar arquivo B2B.', 'error');
    } finally {
      setBaixando(false);
    }
  };

  const confirmarEnvioEmailB2B = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notaEmail) return;

    const limpo = destinatariosEmail.trim();
    if (!limpo) {
      showToast('Informe ao menos um e-mail de destino.', 'info');
      return;
    }

    const validados = extrairEmailsValidados(limpo);
    if (!validados) {
      showToast('Um ou mais e-mails informados são inválidos. Separe múltiplos e-mails com ";".', 'info');
      return;
    }

    setEnviandoEmail(true);
    try {
      const msg = await enviarEmailB2B(notaEmail.numNotaFiscal, notaEmail.serNotaFiscal, validados);
      showToast(msg, 'success');
      setNotaEmail(null);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao reenviar XML B2B por e-mail.', 'error');
    } finally {
      setEnviandoEmail(false);
    }
  };

  const diretorioEdiBruto = String(notaEmail?.diretorioEdi ?? '').trim();
  const diretorioEdiEhPasta = Boolean(diretorioEdiBruto) && !extrairEmailsValidados(diretorioEdiBruto);

  return (
    <>
      <section className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <article className="modal-card modal-card--wide" style={{ maxWidth: 1080 }}>
          <header className="modal-card__header">
            <div>
              <h2 id={titleId}>Gerenciador B2B</h2>
              <p className="fat-hint-text" style={{ marginTop: 2 }}>
                Notas fiscais de clientes configurados com B2B Logístico (Tipo Compl. NF-e = 4).
              </p>
            </div>
            <ModalHeaderActions onClose={onClose} disabled={loading || baixando || enviandoEmail} />
          </header>

          <div className="module-form fat-modal-body">
            <form
              className="fat-subpanel"
              onSubmit={(e) => {
                e.preventDefault();
                void carregar();
              }}
            >
              <div className="form-grid-3">
                <label>
                  <span>Data de</span>
                  <CustomDatePicker value={dataInicio} onChange={setDataInicio} />
                </label>

                <label>
                  <span>Data até</span>
                  <CustomDatePicker value={dataFim} onChange={setDataFim} />
                </label>

                <label>
                  <span>Número da NF</span>
                  <div className="pcp-modal-field pcp-modal-field--clearable">
                    <input
                      type="text"
                      value={numNota}
                      onChange={(e) => setNumNota(e.target.value)}
                      placeholder="Ex: 000000"
                    />
                    {numNota.trim() ? (
                      <button
                        type="button"
                        className="field-clear-button"
                        aria-label="Limpar número da NF"
                        title="Limpar"
                        onClick={() => setNumNota('')}
                      >
                        <IoCloseCircleOutline size={16} />
                      </button>
                    ) : null}
                  </div>
                </label>

                <label className="form-grid-3__full">
                  <span>Cliente B2B</span>
                  <SearchableSelect
                    value={codigoCliente}
                    onChange={setCodigoCliente}
                    options={clienteOptions}
                    ariaLabel="Cliente B2B"
                    searchPlaceholder="Pesquisar cliente..."
                  />
                </label>
              </div>

              <div className="fat-fila-toolbar" style={{ justifyContent: 'space-between' }}>
                <div className="fat-fila-toolbar">
                  <button type="submit" className="primary-button" disabled={loading}>
                    <IoSearchOutline size={16} />
                    {loading ? 'Buscando...' : 'Pesquisar'}
                  </button>
                  {(dataInicio || dataFim) && (
                    <button type="button" className="secondary-button" onClick={limparDatas} disabled={loading}>
                      Limpar datas (buscar só por NF)
                    </button>
                  )}
                  <button type="button" className="secondary-button" onClick={limparTodosFiltros} disabled={loading}>
                    <IoRefreshOutline size={16} />
                    Restaurar filtros
                  </button>
                </div>
                <span className="fat-hint-text">{`${notas.length} nota(s) encontrada(s)`}</span>
              </div>
            </form>

            {loading ? (
              <p className="module-empty">Carregando notas B2B...</p>
            ) : notas.length === 0 ? (
              <p className="module-empty">Nenhuma nota fiscal encontrada para clientes B2B com os filtros informados.</p>
            ) : (
              <div className="module-table" style={{ maxHeight: 420, overflowY: 'auto' }}>
                <table className="fat-table-compact">
                  <thead>
                    <tr>
                      <th>NF / Série</th>
                      <th>Emissão</th>
                      <th>Cliente</th>
                      <th>Situação</th>
                      <th style={{ textAlign: 'right' }}>Valor Total</th>
                      <th>Diretório / E-mail EDI</th>
                      <th style={{ textAlign: 'right' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notas.map((row) => (
                      <tr key={`${row.numNotaFiscal}-${row.serNotaFiscal}`}>
                        <td>
                          <strong>{`${row.numNotaFiscal}/${row.serNotaFiscal}`}</strong>
                          <span className="fat-cell-sub">
                            {`${row.entradaSaida === 'E' ? 'Entrada' : 'Saída'} • ${row.tipoNotaDescricao}${row.codigoCfo ? ` • ${row.codigoCfo}` : ''}`}
                          </span>
                        </td>
                        <td>{toBrDateFromIso(row.dataEmissao) || '-'}</td>
                        <td>
                          <span data-no-translate="">{row.nomeCliente || `Cliente ${row.codigoCliente}`}</span>
                          <span className="fat-cell-sub">{`Cód. ${row.codigoCliente}`}</span>
                        </td>
                        <td>
                          <StatusBadge label={row.situacaoDescricao} />
                          {!row.possuiXml && (
                            <span className="fat-cell-sub" style={{ color: 'var(--tone-danger)' }}>
                              Sem XML gravado
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatCurrencyBr(row.valorTotalNota)}</td>
                        <td>
                          <span className="fat-cell-sub" style={{ wordBreak: 'break-word' }}>
                            {row.diretorioEdi || '-'}
                          </span>
                        </td>
                        <td>
                          <div className="fat-fila-toolbar" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className="icon-button"
                              title={row.possuiXml ? 'Baixar XML B2B' : 'NF-e sem XML gravado no banco'}
                              aria-label={`Baixar XML B2B da NF ${row.numNotaFiscal}/${row.serNotaFiscal}`}
                              disabled={!row.possuiXml || baixando || enviandoEmail}
                              onClick={() => setNotaDownload(row)}
                            >
                              <IoDownloadOutline size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              title={row.possuiXml ? 'Reenviar XML B2B por e-mail' : 'NF-e sem XML gravado no banco'}
                              aria-label={`Reenviar XML B2B por e-mail da NF ${row.numNotaFiscal}/${row.serNotaFiscal}`}
                              disabled={!row.possuiXml || baixando || enviandoEmail}
                              onClick={() => abrirModalEmail(row)}
                            >
                              <IoMailOutline size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <footer className="modal-card__footer">
            <button
              type="button"
              className="secondary-button modal-card__close"
              onClick={onClose}
              disabled={loading || baixando || enviandoEmail}
            >
              Fechar
            </button>
          </footer>
        </article>
      </section>

      {/* Confirmação: Baixar XML B2B */}
      {notaDownload && (
        <section
          className="modal-backdrop modal-backdrop--nested"
          role="dialog"
          aria-modal="true"
          aria-labelledby={confirmDownloadTitleId}
        >
          <article className="modal-card fat-modal-narrow">
            <header className="modal-card__header">
              <h2 id={confirmDownloadTitleId}>{`Baixar XML B2B - NF ${notaDownload.numNotaFiscal}/${notaDownload.serNotaFiscal}`}</h2>
              <ModalHeaderActions onClose={() => setNotaDownload(null)} expandable={false} disabled={baixando} />
            </header>

            <div className="module-form fat-modal-body">
              <p className="fat-hint-text">
                {`Deseja gerar e baixar o arquivo XML B2B da nota fiscal ${notaDownload.numNotaFiscal}/${notaDownload.serNotaFiscal}?`}
              </p>
              <div className="fat-subpanel">
                <strong data-no-translate="">{notaDownload.nomeCliente}</strong>
                <span className="fat-cell-sub">{`Emissão: ${toBrDateFromIso(notaDownload.dataEmissao) || '-'} • Valor: ${formatCurrencyBr(notaDownload.valorTotalNota)}`}</span>
              </div>
            </div>

            <footer className="modal-card__footer">
              <button
                type="button"
                className="secondary-button modal-card__close"
                onClick={() => setNotaDownload(null)}
                disabled={baixando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={() => void confirmarDownloadB2B()}
                disabled={baixando}
              >
                <IoDownloadOutline size={16} />
                {baixando ? 'Gerando XML B2B...' : 'Sim, baixar B2B'}
              </button>
            </footer>
          </article>
        </section>
      )}

      {/* Modal: Reenviar XML B2B por E-mail */}
      {notaEmail && (
        <section
          className="modal-backdrop modal-backdrop--nested"
          role="dialog"
          aria-modal="true"
          aria-labelledby={emailTitleId}
        >
          <article className="modal-card" style={{ maxWidth: 600 }}>
            <header className="modal-card__header">
              <h2 id={emailTitleId}>{`Reenviar XML B2B - NF ${notaEmail.numNotaFiscal}/${notaEmail.serNotaFiscal}`}</h2>
              <ModalHeaderActions onClose={() => setNotaEmail(null)} expandable={false} disabled={enviandoEmail} />
            </header>

            <form
              id={emailFormId}
              className="module-form fat-modal-body"
              onSubmit={(e) => void confirmarEnvioEmailB2B(e)}
            >
              <div className="fat-subpanel">
                <strong data-no-translate="">{notaEmail.nomeCliente}</strong>
                <span className="fat-cell-sub">
                  {`Emissão: ${toBrDateFromIso(notaEmail.dataEmissao) || '-'} • Valor: ${formatCurrencyBr(notaEmail.valorTotalNota)}`}
                </span>
                {diretorioEdiEhPasta && (
                  <span className="fat-cell-sub">
                    {`Diretório EDI cadastrado no cliente: ${diretorioEdiBruto}`}
                  </span>
                )}
              </div>

              <div className="form-grid-2">
                <label className="form-grid-2__full">
                  <span>E-mail(s) de destino *</span>
                  <textarea
                    rows={3}
                    value={destinatariosEmail}
                    onChange={(e) => setDestinatariosEmail(e.target.value)}
                    placeholder="exemplo@empresa.com.br; outro@empresa.com.br"
                    disabled={enviandoEmail}
                    autoFocus
                    style={{ resize: 'vertical', lineHeight: 1.45 }}
                  />
                  <small className="fat-hint-text">
                    Carrega automaticamente os e-mails do Diretório EDI do cliente (quando houver). Para múltiplos destinatários, separe por ponto e vírgula (;).
                  </small>
                </label>
              </div>
            </form>

            <footer className="modal-card__footer">
              <button
                type="submit"
                form={emailFormId}
                className="primary-button"
                disabled={enviandoEmail}
              >
                <IoSendOutline size={16} />
                {enviandoEmail ? 'Enviando...' : 'Enviar XML B2B'}
              </button>
              <button
                type="button"
                className="secondary-button modal-card__close"
                onClick={() => setNotaEmail(null)}
                disabled={enviandoEmail}
              >
                Cancelar
              </button>
            </footer>
          </article>
        </section>
      )}
    </>
  );
}
