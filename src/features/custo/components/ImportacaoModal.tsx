import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { IoAddOutline, IoAttachOutline, IoCalculatorOutline, IoCloseOutline, IoDownloadOutline, IoTrashOutline } from 'react-icons/io5';
import { BotaoLinha, CampoLeitura, ConfirmacaoPopup, EstadoLista, Popup, type Confirmacao } from '../../../components/ModuloUi';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  anexarDocumento,
  baixarDocumento,
  confirmarImportacao,
  estornarImportacao,
  listarRecebimentosImportacao,
  obterImportacao,
  pesquisarPedidosImportacao,
  preverRateio,
  removerDocumento,
  salvarImportacao,
  type ItemRateio,
  type PedidoImportacao,
  type ProcessoDetalhe,
  type RecebimentoImportacao,
  type TipoLancamento,
} from '../../../services/custoApi';
import { hoje, mensagemErro, moeda, numero, SELECIONE } from '../../../utils/moduloUtils';
import { abrirArquivo, custo, deNumero, lerBase64, paraNumero } from '../utils/custoUtils';
import { Resumo } from './CamposCusto';

type LinhaLancamento = { id: number; codigo: string; valor: string; observacao: string; arquivo: string | null };
const nota = (r: RecebimentoImportacao) => `${r.num_Nota_Fiscal}/${r.ser_Nota_Fiscal}`;

/** Processo de importação completo: dados, lançamentos com documento, recebimentos, prévia do rateio e confirmação. */
export function ImportacaoModal({ id: idInicial, tipos, onClose, onAlterado }: { id: number | null; tipos: TipoLancamento[]; onClose: () => void; onAlterado: () => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [id, setId] = useState(idInicial);
  const [processo, setProcesso] = useState<ProcessoDetalhe | null>(null);
  const [form, setForm] = useState({ codigo: '', descricao: '', data: hoje(), rateio: hoje(), observacao: '' });
  const [pedido, setPedido] = useState<{ num: number; fornecedor: string } | null>(null);
  const [lancamentos, setLancamentos] = useState<LinhaLancamento[]>([]);
  const [recebimentos, setRecebimentos] = useState<RecebimentoImportacao[]>([]);
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [carregando, setCarregando] = useState(idInicial !== null);
  const [ocupado, setOcupado] = useState(false);
  const [pendente, setPendente] = useState(idInicial === null);
  const [rateio, setRateio] = useState<ItemRateio[] | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const confirmado = processo?.confirmado ?? false;

  const mudar = (parte: Partial<typeof form>) => {
    setPendente(true);
    setForm((f) => ({ ...f, ...parte }));
  };
  const mudarLancamentos = (l: LinhaLancamento[]) => {
    setPendente(true);
    setLancamentos(l);
  };

  const carregar = useCallback(
    async (codigo: number) => {
      setCarregando(true);
      try {
        const p = await obterImportacao(codigo);
        setId(codigo);
        setProcesso(p);
        setForm({ codigo: p.codigo_Processo, descricao: p.descricao ?? '', data: p.data_Processo, rateio: p.data_Rateio, observacao: p.observacao ?? '' });
        setPedido({ num: p.num_Pedido, fornecedor: p.fornecedor ?? '' });
        setLancamentos(p.lancamentos.map((l) => ({ id: l.codigo_Lancamento, codigo: String(l.codigo_Lancamento), valor: deNumero(l.valor), observacao: l.observacao ?? '', arquivo: l.codigo_Arquivo ? (l.nome_Arquivo ?? 'documento') : null })));
        setMarcados(new Set(p.recebimentos.map((r) => r.num_Receb)));
        setRecebimentos(p.recebimentos);
        setRateio(p.materiais);
        setPendente(false);
        if (!p.confirmado) setRecebimentos(await listarRecebimentosImportacao(p.num_Pedido, codigo));
      } catch (e) {
        showToast(mensagemErro(e), 'error');
        onClose();
      } finally {
        setCarregando(false);
      }
    },
    [onClose, showToast],
  );
  useEffect(() => {
    if (idInicial) void carregar(idInicial);
  }, [carregar, idInicial]);

  const escolherPedido = async (p: PedidoImportacao) => {
    setPedido({ num: p.num_Pedido, fornecedor: p.fornecedor });
    setPendente(true);
    setMarcados(new Set());
    try {
      setRecebimentos(await listarRecebimentosImportacao(p.num_Pedido, id));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.codigo, pedido?.num, form.data, form.rateio, ...lancamentos.flatMap((l) => [l.codigo, l.valor])])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    setOcupado(true);
    try {
      const r = await salvarImportacao(id, {
        codigo_Processo: form.codigo,
        descricao: form.descricao,
        num_Pedido: pedido?.num ?? null,
        data_Processo: form.data,
        data_Rateio: form.rateio,
        observacao: form.observacao,
        lancamentos: lancamentos.map((l) => ({ codigo_Lancamento: Number(l.codigo), valor: paraNumero(l.valor), observacao: l.observacao })),
        recebimentos: [...marcados],
      });
      showToast(r.message, 'success');
      onAlterado();
      await carregar(r.iD_Processo);
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setOcupado(false);
    }
  };
  const executar = async (acao: () => Promise<{ message: string }>) => {
    setOcupado(true);
    try {
      showToast((await acao()).message, 'success');
      onAlterado();
      if (id) await carregar(id);
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setOcupado(false);
    }
  };
  const calcular = async () => {
    if (!id) return;
    setOcupado(true);
    try {
      setRateio(await preverRateio(id));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setOcupado(false);
    }
  };
  const anexar = (linha: LinhaLancamento, arquivo: File | undefined) => {
    if (id && arquivo) void executar(async () => anexarDocumento(id, Number(linha.codigo), arquivo.name, await lerBase64(arquivo)));
  };
  const abrir = async (linha: LinhaLancamento) => {
    try {
      if (id) abrirArquivo(await baixarDocumento(id, Number(linha.codigo)), linha.arquivo ?? 'documento');
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };
  const total = lancamentos.reduce((s, l) => s + (paraNumero(l.valor) ?? 0), 0);

  return (
    <>
      <Popup titulo={id ? `Processo de importação ${processo?.codigo_Processo ?? ''}` : 'Novo processo de importação'} onClose={onClose} disabled={ocupado}>
        <EstadoLista carregando={carregando && !processo} textoCarregando="Carregando processo..." vazio={false} textoVazio="">
          <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
            {processo ? (
              <Resumo
                titulo={`Pedido ${processo.num_Pedido} - ${processo.fornecedor ?? ''}`}
                linha={processo.confirmado ? `Confirmado por ${processo.usuario_Confirmacao ?? ''}` : `Criado por ${processo.usuario_Criacao ?? ''}`}
                selos={<StatusBadge tone={confirmado ? 'success' : 'info'}>{confirmado ? 'Confirmado' : 'Em elaboração'}</StatusBadge>}
              />
            ) : null}
            <fieldset className="modulo-campos" disabled={confirmado || ocupado}>
              <div className="form-grid-3">
                <label>
                  <span>Código do processo *</span>
                  <input maxLength={15} className={obrig.inputClass(form.codigo)} value={form.codigo} onChange={(e) => mudar({ codigo: e.target.value.toUpperCase() })} />
                  {obrig.error(form.codigo)}
                </label>
                {confirmado ? (
                  <CampoLeitura rotulo="Pedido de compra" valor={pedido ? `${pedido.num} - ${pedido.fornecedor}` : ''} />
                ) : (
                  <label>
                    <span>Pedido de compra *</span>
                    <PedidoSelect className={obrig.wrapperClass(pedido?.num)} value={pedido} onChange={(p) => void escolherPedido(p)} />
                    {obrig.error(pedido?.num)}
                  </label>
                )}
                <label>
                  <span>Data *</span>
                  <CustomDatePicker className={obrig.wrapperClass(form.data)} disabled={confirmado} value={form.data} onChange={(v) => mudar({ data: v })} />
                  {obrig.error(form.data)}
                </label>
                <label>
                  <span>Data do rateio *</span>
                  <CustomDatePicker className={obrig.wrapperClass(form.rateio)} disabled={confirmado} value={form.rateio} onChange={(v) => mudar({ rateio: v })} />
                  {obrig.error(form.rateio)}
                </label>
                <label>
                  <span>Descrição</span>
                  <input maxLength={50} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
                </label>
                <label className="form-grid-3__full">
                  <span>Observação</span>
                  <textarea rows={2} value={form.observacao} onChange={(e) => mudar({ observacao: e.target.value })} />
                </label>
              </div>
            </fieldset>

            <div className="modulo-titulo-secao">
              <h3>{`Lançamentos: ${moeda(total)}`}</h3>
              {!confirmado ? (
                <button type="button" className="secondary-button" onClick={() => mudarLancamentos([...lancamentos, { id: Date.now(), codigo: '', valor: '', observacao: '', arquivo: null }])} disabled={ocupado}>
                  <IoAddOutline size={15} /> Incluir lançamento
                </button>
              ) : null}
            </div>
            <EstadoLista carregando={false} textoCarregando="" vazio={lancamentos.length === 0} textoVazio="Nenhum lançamento informado.">
              <div className="table-scroll">
                <table className="clientes-table modulo-tabela">
                  <thead>
                    <tr>
                      <th>Lançamento</th>
                      <th className="modulo-num">Valor</th>
                      <th>Observação</th>
                      <th>Documento</th>
                      <th aria-label="Ações" />
                    </tr>
                  </thead>
                  <tbody>
                    {lancamentos.map((l) => {
                      const mudarLinha = (parte: Partial<LinhaLancamento>) => mudarLancamentos(lancamentos.map((x) => (x.id === l.id ? { ...x, ...parte } : x)));
                      const salvo = processo?.lancamentos.some((x) => String(x.codigo_Lancamento) === l.codigo) ?? false;
                      return (
                        <tr key={l.id}>
                          <td>
                            <SearchableSelect
                              className={obrig.wrapperClass(l.codigo)}
                              value={l.codigo}
                              onChange={(v) => mudarLinha({ codigo: v })}
                              options={[SELECIONE, ...tipos.filter((t) => String(t.codigo_Lancamento) === l.codigo || !lancamentos.some((x) => x.codigo === String(t.codigo_Lancamento))).map((t) => ({ value: String(t.codigo_Lancamento), label: t.descricao_Lancamento }))]}
                              disabled={confirmado || salvo}
                              ariaLabel="Lançamento"
                            />
                          </td>
                          <td className="modulo-num">
                            <input inputMode="decimal" aria-label="Valor do lançamento" readOnly={confirmado} className={obrig.inputClass(l.valor)} value={l.valor} onChange={(e) => mudarLinha({ valor: e.target.value })} />
                          </td>
                          <td>
                            <input maxLength={50} aria-label="Observação do lançamento" readOnly={confirmado} value={l.observacao} onChange={(e) => mudarLinha({ observacao: e.target.value })} />
                          </td>
                          <td>
                            {l.arquivo ? (
                              <span className="modulo-arquivo">
                                <span translate="no">{l.arquivo}</span>
                                <span className="modulo-bloco__acoes">
                                  <BotaoLinha titulo="Abrir documento" icone={<IoDownloadOutline size={16} />} onClick={() => void abrir(l)} disabled={ocupado} />
                                  {!confirmado ? <BotaoLinha titulo="Remover documento" icone={<IoCloseOutline size={16} />} onClick={() => id && void executar(() => removerDocumento(id, Number(l.codigo)))} disabled={ocupado || pendente} /> : null}
                                </span>
                              </span>
                            ) : salvo && !confirmado ? (
                              <label className="secondary-button modulo-anexar" title={pendente ? 'Salve o processo antes de anexar.' : undefined}>
                                <IoAttachOutline size={15} /> Anexar
                                <input
                                  type="file"
                                  aria-label="Anexar documento"
                                  disabled={ocupado || pendente}
                                  onChange={(e) => {
                                    anexar(l, e.target.files?.[0]);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            ) : confirmado ? (
                              '-'
                            ) : (
                              <small>Salve para anexar</small>
                            )}
                          </td>
                          <td>{!confirmado ? <BotaoLinha titulo="Excluir lançamento" perigo icone={<IoTrashOutline size={16} />} onClick={() => mudarLancamentos(lancamentos.filter((x) => x.id !== l.id))} disabled={ocupado} /> : null}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </EstadoLista>

            <div className="modulo-titulo-secao">
              <h3>Recebimentos</h3>
            </div>
            {!confirmado && pedido ? <p className="modulo-ajuda">Aparecem os recebimentos fechados do fornecedor do pedido que ainda não estão em outro processo.</p> : null}
            <EstadoLista carregando={false} textoCarregando="" vazio={recebimentos.length === 0} textoVazio={pedido ? 'Nenhum recebimento disponível para este fornecedor.' : 'Escolha o pedido para ver os recebimentos.'}>
              <div className="table-scroll">
                <table className="clientes-table modulo-tabela">
                  <thead>
                    <tr>
                      {!confirmado ? <th aria-label="Selecionar" /> : null}
                      <th>Recebimento</th>
                      <th>Nota fiscal</th>
                      <th>Data</th>
                      <th className="modulo-num">Valor da nota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recebimentos.map((r) => (
                      <tr key={r.num_Receb}>
                        {!confirmado ? (
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Selecionar recebimento ${r.num_Receb}`}
                              checked={marcados.has(r.num_Receb)}
                              disabled={ocupado}
                              onChange={() => {
                                const novo = new Set(marcados);
                                if (!novo.delete(r.num_Receb)) novo.add(r.num_Receb);
                                setMarcados(novo);
                                setPendente(true);
                              }}
                            />
                          </td>
                        ) : null}
                        <td>{r.num_Receb}</td>
                        <td translate="no">{nota(r)}</td>
                        <td>{r.data_Recebimento}</td>
                        <td className="modulo-num">{moeda(r.valor_Nota)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </EstadoLista>

            {rateio?.length ? (
              <>
                <div className="modulo-titulo-secao">
                  <h3>{confirmado ? 'Rateio confirmado' : 'Prévia do rateio'}</h3>
                </div>
                {!confirmado ? <p className="modulo-ajuda">Nada foi gravado ainda. O custo médio só muda ao confirmar o processo.</p> : null}
                <div className="table-scroll">
                  <table className="clientes-table modulo-tabela">
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th className="modulo-num">Quantidade</th>
                        <th className="modulo-num">Rateio</th>
                        <th className="modulo-num">Acréscimo por unidade</th>
                        {!confirmado ? <th className="modulo-num">Custo médio atual</th> : null}
                        <th className="modulo-num">Custo médio novo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rateio.map((m) => (
                        <tr key={m.codigo_Material}>
                          <td>
                            <strong translate="no">{m.codigo_Material}</strong> {m.descricao_Portug}
                          </td>
                          <td className="modulo-num">{`${numero(m.quantidade)} ${m.unidade}`}</td>
                          <td className="modulo-num">{`${numero(m.perc_Rateio, 2)}%`}</td>
                          <td className="modulo-num">{custo(m.custo_Unitario)}</td>
                          {!confirmado ? <td className="modulo-num">{custo(m.custo_Medio_Atual)}</td> : null}
                          <td className="modulo-num">{custo(m.custo_Medio_Novo)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}

            <footer className="modal-card__footer">
              {!confirmado ? (
                <button type="submit" className={pendente || !id ? 'primary-button' : 'secondary-button'} disabled={ocupado || !pendente}>
                  {ocupado ? 'Processando...' : id ? 'Salvar' : 'Criar processo'}
                </button>
              ) : null}
              {id && !confirmado ? (
                <>
                  <button type="button" className="secondary-button" onClick={() => void calcular()} disabled={ocupado || pendente}>
                    <IoCalculatorOutline size={15} /> Ver rateio
                  </button>
                  <button
                    type="button"
                    className={pendente ? 'secondary-button' : 'primary-button'}
                    disabled={ocupado || pendente}
                    onClick={() =>
                      setConfirmacao({
                        titulo: 'Confirmar processo',
                        pergunta: `O custo médio dos materiais recebidos será recalculado com ${moeda(total)} de lançamentos. Deseja confirmar?`,
                        botao: 'Confirmar processo',
                        tom: 'warning',
                        acao: () => executar(() => confirmarImportacao(id)),
                      })
                    }
                  >
                    Confirmar processo
                  </button>
                </>
              ) : null}
              {id && confirmado ? (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={ocupado}
                  onClick={() =>
                    setConfirmacao({
                      titulo: 'Estornar processo',
                      pergunta: 'O acréscimo deste processo será retirado do custo médio dos materiais e ele volta para elaboração. Deseja continuar?',
                      botao: 'Estornar',
                      tom: 'danger',
                      acao: () => executar(() => estornarImportacao(id)),
                    })
                  }
                >
                  Estornar
                </button>
              ) : null}
              <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={ocupado}>
                {id ? 'Fechar' : 'Cancelar'}
              </button>
            </footer>
          </form>
        </EstadoLista>
      </Popup>
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

function PedidoSelect({ value, onChange, className }: { value: { num: number; fornecedor: string } | null; onChange: (p: PedidoImportacao) => void; className?: string }) {
  const [lista, setLista] = useState<PedidoImportacao[]>([]);
  const [termo, setTermo] = useState('');
  const pedido = useRef(0);
  useEffect(() => {
    const atual = ++pedido.current;
    // Sem termo, vêm os pedidos mais recentes.
    const timer = window.setTimeout(() => {
      pesquisarPedidosImportacao(termo.trim())
        .then((r) => atual === pedido.current && setLista(r))
        .catch(() => atual === pedido.current && setLista([]));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [termo]);
  return (
    <SearchableSelect
      className={className}
      value={value ? String(value.num) : ''}
      displayValue={value ? `${value.num} - ${value.fornecedor}` : undefined}
      options={lista.map((p) => ({ value: String(p.num_Pedido), label: `${p.num_Pedido} - ${p.fornecedor} (${p.data_Pedido})` }))}
      onChange={(v) => {
        const p = lista.find((x) => String(x.num_Pedido) === v);
        if (p) onChange(p);
      }}
      onSearchInputChange={setTermo}
      searchPlaceholder="Pesquisar pedido ou fornecedor"
      emptyText="Nenhum pedido de fornecedor estrangeiro encontrado."
      ariaLabel="Pedido de compra"
    />
  );
}
