import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { IoAddOutline, IoCreateOutline, IoPrintOutline, IoTrashOutline } from 'react-icons/io5';
import { Abas, BotaoLinha, CampoMarcar, ConfirmacaoPopup, EstadoLista, Popup, type Confirmacao } from '../../../components/ModuloUi';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { obterAnalise, prepararAnalise, salvarAnalise, type AnaliseDetalhe, type AnaliseMaterial, type AnaliseOperacao, type ApoioCusto, type MarkupCliente, type ProdutoAnalise } from '../../../services/custoApi';
import { hoje, mensagemErro, moeda, numero } from '../../../utils/moduloUtils';
import { custo, deNumero, markupEnvio, markupTexto, paraNumero, TIPOS_CUSTO } from '../utils/custoUtils';
import { MaterialCustoSelect, Partes, Resumo } from './CamposCusto';
import { CamposMarkup } from './CamposMarkup';
import { MaterialAnaliseModal, OperacaoAnaliseModal } from './ItensAnaliseModal';

type AbaAnalise = 'dados' | 'materiais' | 'processo' | 'taxas' | 'investimentos' | 'resumo';
type LinhaTaxa = { centro: number; nome: string; mod: string; moi: string; dgf: string; maquina: string };
type LinhaInvestimento = { id: number; descricao: string; valor: string; meses: string; base: string; amortizado: number | null };
type Produto = { codigo: string; descricao: string; novo: boolean };

const cotacao = (apoio: ApoioCusto, sinais: string[]) => deNumero(apoio.cotacoes.find((c) => sinais.includes(c.codigo_Moeda.trim().toUpperCase()))?.valor_Moeda);
const formInicial = (a: AnaliseDetalhe | null, apoio: ApoioCusto) => ({
  versao: a?.num_Versao_Estrutura ? String(a.num_Versao_Estrutura) : '',
  processo: a && a.num_Processo !== null ? `${a.num_Processo}/${a.num_Revisao}` : '',
  revisao: a?.data_Revisao ?? hoje(),
  vigencia: a?.data_Vigencia ?? hoje(),
  lote: deNumero(a?.lote_Minimo),
  prazo: deNumero(a ? a.prazo_Pagamento : 0),
  refugo: deNumero(a ? a.perc_Refugo : 0),
  eficiencia: deNumero(a ? a.perc_Eficiencia : 100),
  tipo: String(a?.tipo_Custo_Material ?? 1),
  dolar: a ? deNumero(a.valor_Dolar) : cotacao(apoio, ['US$', 'USD', 'U$']),
  euro: a ? deNumero(a.valor_Euro) : cotacao(apoio, ['EUR', '€', 'EU$', 'EURO']),
  cliente: a?.codigo_Cliente ? String(a.codigo_Cliente) : '',
  markup: markupTexto(a?.markup ?? null),
  observacao: a?.observacao ?? '',
});

/** Análise de custo: composição, processo, taxas, investimentos e preço no mesmo popup (no Q4 eram oito telas). */
export function AnaliseModal({ num: numInicial, apoio, markups, onClose, onGravada }: { num: number | null; apoio: ApoioCusto; markups: MarkupCliente[]; onClose: () => void; onGravada: () => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [num, setNum] = useState(numInicial);
  const [analise, setAnalise] = useState<AnaliseDetalhe | null>(null);
  const [aba, setAba] = useState<AbaAnalise>(numInicial ? 'resumo' : 'dados');
  const [produto, setProduto] = useState<Produto>({ codigo: '', descricao: '', novo: false });
  const [preparo, setPreparo] = useState<ProdutoAnalise | null>(null);
  const [form, setForm] = useState(() => formInicial(null, apoio));
  const [materiais, setMateriais] = useState<AnaliseMaterial[]>([]);
  const [operacoes, setOperacoes] = useState<AnaliseOperacao[]>([]);
  const [taxas, setTaxas] = useState<LinhaTaxa[]>([]);
  const [investimentos, setInvestimentos] = useState<LinhaInvestimento[]>([]);
  const [carregando, setCarregando] = useState(numInicial !== null);
  const [ocupado, setOcupado] = useState(false);
  const [pendente, setPendente] = useState(numInicial === null);
  const [item, setItem] = useState<{ tipo: 'material'; atual: AnaliseMaterial | null } | { tipo: 'operacao'; atual: AnaliseOperacao | null } | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);

  const mudar = (parte: Partial<typeof form>) => {
    setPendente(true);
    setForm((f) => ({ ...f, ...parte }));
  };
  const alterar = <T,>(gravar: (v: T) => void) => (v: T) => {
    setPendente(true);
    gravar(v);
  };

  const carregar = useCallback(
    async (codigo: number) => {
      setCarregando(true);
      try {
        const a = await obterAnalise(codigo);
        setNum(codigo);
        setAnalise(a);
        setProduto({ codigo: a.codigo_Produto, descricao: a.descricao_Portug ?? '', novo: a.produto_Novo });
        setForm(formInicial(a, apoio));
        setMateriais(a.materiais);
        setOperacoes(a.operacoes);
        setTaxas(a.taxas.map((t) => ({ centro: t.centro_Custo, nome: t.descricao_CCusto ?? '', mod: deNumero(t.taxa_MOD), moi: deNumero(t.taxa_MOI), dgf: deNumero(t.taxa_DGF), maquina: deNumero(t.taxa_Deprec_Maq) })));
        setInvestimentos(a.investimentos.map((i, id) => ({ id, descricao: i.descricao, valor: deNumero(i.valor), meses: String(i.meses), base: deNumero(i.qtd_Base), amortizado: i.amortizado })));
        setPendente(false);
        if (!a.produto_Novo) prepararAnalise(a.codigo_Produto).then(setPreparo, () => setPreparo(null));
      } catch (e) {
        showToast(mensagemErro(e), 'error');
        onClose();
      } finally {
        setCarregando(false);
      }
    },
    // `apoio` só preenche a cotação de análise nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onClose, showToast],
  );
  useEffect(() => {
    if (numInicial) void carregar(numInicial);
  }, [carregar, numInicial]);

  const escolherProduto = async (codigo: string, descricao: string) => {
    setProduto({ codigo, descricao, novo: false });
    try {
      const p = await prepararAnalise(codigo);
      setPreparo(p);
      mudar({ versao: p.versao_Atual ? String(p.versao_Atual) : '', processo: p.num_Processo !== null ? `${p.num_Processo}/${p.num_Revisao}` : '', lote: deNumero(p.lote_Minimo) });
    } catch (e) {
      setProduto({ codigo: '', descricao: '', novo: false });
      showToast(mensagemErro(e), 'error');
    }
  };
  const escolherCliente = (codigo: string) => {
    const m = markups.find((x) => String(x.codigo_Cliente) === codigo)?.markup;
    mudar({ cliente: codigo, ...(m ? { markup: markupTexto(m) } : {}) });
  };

  const salvar = async (recalcular: boolean) => {
    if (!obrig.validate([produto.codigo, form.revisao, form.vigencia, form.lote, form.eficiencia, ...(produto.novo ? [produto.descricao] : [])])) {
      setAba('dados');
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    if (investimentos.some((i) => !i.descricao.trim() || !paraNumero(i.valor) || !Number(i.meses))) {
      setAba('investimentos');
      showToast('Informe descrição, valor e meses de cada investimento.', 'error');
      return;
    }
    const [processo, revisao] = form.processo ? form.processo.split('/').map(Number) : [null, null];
    setOcupado(true);
    try {
      const r = await salvarAnalise(num, {
        codigo_Produto: produto.codigo.trim().toUpperCase(),
        produto_Novo: produto.novo,
        descricao_Nova: produto.novo ? produto.descricao : '',
        num_Versao_Estrutura: form.versao ? Number(form.versao) : null,
        num_Processo: processo,
        num_Revisao: revisao,
        data_Revisao: form.revisao,
        data_Vigencia: form.vigencia,
        lote_Minimo: paraNumero(form.lote) === null ? null : Math.round(paraNumero(form.lote)!),
        prazo_Pagamento: form.prazo ? Number(form.prazo) : null,
        perc_Refugo: paraNumero(form.refugo),
        perc_Eficiencia: paraNumero(form.eficiencia),
        tipo_Custo_Material: Number(form.tipo),
        valor_Dolar: paraNumero(form.dolar),
        valor_Euro: paraNumero(form.euro),
        codigo_Cliente: form.cliente ? Number(form.cliente) : null,
        markup: markupEnvio(form.markup),
        observacao: form.observacao,
        recalcular,
        materiais: materiais.map((m) => ({ codigo_Componente: m.codigo_Componente, qtd_Utilizada: m.qtd_Utilizada, unid_Medida: m.unid_Medida, preco_Custo: m.preco_Custo, espec_Material: m.espec_Material ?? '', perc_Despesas_Gerais: m.perc_Despesas_Gerais })),
        operacoes: operacoes.map((o) => ({
          codigo_Componente: o.codigo_Componente,
          num_Processo: o.num_Processo,
          num_Revisao: o.num_Revisao,
          num_Operacao: o.num_Operacao,
          descricao_Operacao: o.descricao_Operacao ?? '',
          centro_Custo: o.centro_Custo,
          tempo_Producao: o.tempo_Producao,
          tempo_Preparacao: o.tempo_Preparacao,
          qtd_Producao_Hora: o.qtd_Producao_Hora,
          qtd_Operador: o.qtd_Operador,
          qtd_Maquina: o.qtd_Maquina,
        })),
        // Só os centros ainda usados: um centro novo entra com a taxa vigente.
        taxas: taxas.filter((t) => operacoes.some((o) => o.centro_Custo === t.centro)).map((t) => ({ centro_Custo: t.centro, taxa_MOD: paraNumero(t.mod), taxa_MOI: paraNumero(t.moi), taxa_DGF: paraNumero(t.dgf), taxa_Deprec_Maq: paraNumero(t.maquina) })),
        investimentos: investimentos.map((i) => ({ descricao: i.descricao, valor: paraNumero(i.valor), meses: Number(i.meses), qtd_Base: paraNumero(i.base) })),
      });
      showToast(r.message, 'success');
      onGravada();
      await carregar(r.num_Analise_Custo);
      if (num === null || recalcular) setAba('resumo');
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setOcupado(false);
    }
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void salvar(num === null && !produto.novo);
  };
  const recalcular = () =>
    setConfirmacao({
      titulo: 'Montar pela estrutura',
      pergunta: 'Materiais, operações e taxas desta análise serão refeitos pela estrutura e pelo processo do produto. O que foi digitado neles será perdido. Deseja continuar?',
      botao: 'Montar de novo',
      tom: 'warning',
      acao: () => salvar(true),
    });
  const imprimir = async () => {
    try {
      if (analise) (await import('../utils/impressaoCusto')).gerarPdfAnalise(analise).save(`analise-custo-${analise.codigo_Produto}-${analise.num_Analise_Custo}.pdf`);
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar o PDF.'), 'error');
    }
  };

  const comListas = num !== null || produto.novo;
  const componentes = [{ value: produto.codigo.trim().toUpperCase(), label: `${produto.codigo.trim().toUpperCase()} - ${produto.descricao}` }, ...materiais.filter((m) => m.codigo_Componente !== produto.codigo && m.procedencia === 'P').map((m) => ({ value: m.codigo_Componente, label: `${m.codigo_Componente} - ${m.descricao_Portug ?? ''}` }))].filter((c) => c.value);
  const opcoesVersao = [{ value: '', label: 'Sem estrutura' }, ...(preparo?.versoes ?? []).map((v) => ({ value: String(v.versao_Produto), label: `${v.versao_Produto} (desde ${v.inicio_Validade})` }))];
  if (form.versao && !opcoesVersao.some((o) => o.value === form.versao)) opcoesVersao.push({ value: form.versao, label: form.versao });
  const opcoesProcesso = [{ value: '', label: 'Sem processo' }, ...(preparo?.processos ?? []).map((p) => ({ value: `${p.num_Processo}/${p.num_Revisao}`, label: `${p.num_Processo} / ${p.num_Revisao}${p.aprovado ? '' : ' (não aprovado)'}` }))];
  if (form.processo && !opcoesProcesso.some((o) => o.value === form.processo)) opcoesProcesso.push({ value: form.processo, label: form.processo.replace('/', ' / ') });

  const campo = (rotulo: string, chave: 'lote' | 'prazo' | 'refugo' | 'eficiencia' | 'dolar' | 'euro', obrigatorio = false) => (
    <label>
      <span>{rotulo}</span>
      <input inputMode="decimal" className={obrigatorio ? obrig.inputClass(form[chave]) : undefined} value={form[chave]} onChange={(e) => mudar({ [chave]: e.target.value })} />
      {obrigatorio ? obrig.error(form[chave]) : null}
    </label>
  );

  return (
    <>
      <Popup titulo={num ? `Análise de custo ${num}` : 'Nova análise de custo'} onClose={onClose} disabled={ocupado}>
        <EstadoLista carregando={carregando && !analise} textoCarregando="Carregando análise..." vazio={false} textoVazio="">
          <form className="module-form" onSubmit={enviar} noValidate>
            {num ? (
              <Resumo
                titulo={`${produto.codigo} - ${produto.descricao}`}
                linha={<Partes itens={[analise?.nome_Cliente, analise?.descricao_Tipo_Custo, analise?.nome_Usuario ? `Responsável: ${analise.nome_Usuario}` : null]} />}
                selos={analise ? <strong>{`${moeda(analise.resumo.preco_Com_Impostos)} com impostos`}</strong> : null}
              />
            ) : null}
            {comListas ? (
              <Abas
                abas={[
                  { id: 'dados', label: 'Dados' },
                  { id: 'materiais', label: 'Materiais e serviços' },
                  { id: 'processo', label: 'Processo' },
                  { id: 'taxas', label: 'Taxas' },
                  { id: 'investimentos', label: 'Investimentos' },
                  ...(num ? [{ id: 'resumo' as const, label: 'Resumo e preço' }] : []),
                ]}
                ativa={aba}
                onChange={setAba}
                rotulo="Partes da análise"
              />
            ) : null}

            {aba === 'dados' ? (
              <div className="form-grid-3">
                {num === null ? (
                  <>
                    <CampoMarcar
                      rotulo="Produto ainda não cadastrado"
                      checked={produto.novo}
                      full
                      onChange={(novo) => {
                        setProduto({ codigo: '', descricao: '', novo });
                        setPreparo(null);
                        mudar({ versao: '', processo: '' });
                      }}
                    />
                    {produto.novo ? (
                      <>
                        <label>
                          <span>Código do produto *</span>
                          <input maxLength={10} className={obrig.inputClass(produto.codigo)} value={produto.codigo} onChange={(e) => setProduto((p) => ({ ...p, codigo: e.target.value.toUpperCase() }))} />
                          {obrig.error(produto.codigo)}
                        </label>
                        <label>
                          <span>Descrição *</span>
                          <input maxLength={100} className={obrig.inputClass(produto.descricao)} value={produto.descricao} onChange={(e) => setProduto((p) => ({ ...p, descricao: e.target.value }))} />
                          {obrig.error(produto.descricao)}
                        </label>
                        <span className="modulo-quebra" />
                      </>
                    ) : (
                      <label className="form-grid-3__full">
                        <span>Produto *</span>
                        <MaterialCustoSelect className={obrig.wrapperClass(produto.codigo)} value={produto.codigo} descricao={produto.descricao} onChange={(m) => void escolherProduto(m.codigo_Material, m.descricao_Portug)} ariaLabel="Produto" />
                        {obrig.error(produto.codigo)}
                      </label>
                    )}
                  </>
                ) : produto.novo ? (
                  <label className="form-grid-3__full">
                    <span>Descrição *</span>
                    <input maxLength={100} value={produto.descricao} onChange={(e) => alterar(setProduto)({ ...produto, descricao: e.target.value })} />
                  </label>
                ) : null}
                {!produto.novo ? (
                  <>
                    <label>
                      <span>Versão da estrutura</span>
                      <SearchableSelect value={form.versao} onChange={(v) => mudar({ versao: v })} options={opcoesVersao} enableSearch={false} disabled={!produto.codigo} ariaLabel="Versão da estrutura" />
                    </label>
                    <label>
                      <span>Processo / revisão</span>
                      <SearchableSelect value={form.processo} onChange={(v) => mudar({ processo: v })} options={opcoesProcesso} enableSearch={false} disabled={!produto.codigo} ariaLabel="Processo e revisão" />
                    </label>
                  </>
                ) : null}
                <label>
                  <span>Custo dos materiais</span>
                  <SearchableSelect value={form.tipo} onChange={(v) => mudar({ tipo: v })} options={TIPOS_CUSTO} enableSearch={false} ariaLabel="Custo dos materiais" />
                </label>
                <label>
                  <span>Data da revisão *</span>
                  <CustomDatePicker className={obrig.wrapperClass(form.revisao)} value={form.revisao} onChange={(v) => mudar({ revisao: v })} />
                  {obrig.error(form.revisao)}
                </label>
                <label>
                  <span>Vigência *</span>
                  <CustomDatePicker className={obrig.wrapperClass(form.vigencia)} value={form.vigencia} onChange={(v) => mudar({ vigencia: v })} />
                  {obrig.error(form.vigencia)}
                </label>
                {campo('Lote mínimo *', 'lote', true)}
                {campo('Refugo (%)', 'refugo')}
                {campo('Eficiência (%) *', 'eficiencia', true)}
                {campo('Prazo de pagamento (dias)', 'prazo')}
                {campo('Dólar (R$)', 'dolar')}
                {campo('Euro (R$)', 'euro')}
                <label>
                  <span>Cliente</span>
                  <SearchableSelect value={form.cliente} onChange={escolherCliente} options={[{ value: '', label: 'Nenhum' }, ...markups.map((m) => ({ value: String(m.codigo_Cliente), label: m.nome_Fantasia }))]} ariaLabel="Cliente" />
                </label>
                <div className="modulo-titulo-secao form-grid-3__full">
                  <h3>Mark-up</h3>
                </div>
                <CamposMarkup valor={form.markup} onChange={(markup) => mudar({ markup })} />
                <label className="form-grid-3__full">
                  <span>Observação</span>
                  <textarea rows={2} value={form.observacao} onChange={(e) => mudar({ observacao: e.target.value })} />
                </label>
              </div>
            ) : null}

            {aba === 'materiais' ? (
              <>
                <div className="modulo-titulo-secao">
                  <h3>{`Materiais e serviços: ${materiais.length}`}</h3>
                  <button type="button" className="secondary-button" onClick={() => setItem({ tipo: 'material', atual: null })}>
                    <IoAddOutline size={15} /> Incluir material
                  </button>
                </div>
                <EstadoLista carregando={false} textoCarregando="" vazio={materiais.length === 0} textoVazio="Nenhum material na análise.">
                  <div className="table-scroll">
                    <table className="clientes-table modulo-tabela">
                      <thead>
                        <tr>
                          <th>Material</th>
                          <th>Procedência</th>
                          <th className="modulo-num">Quantidade</th>
                          <th className="modulo-num">Custo unitário</th>
                          <th className="modulo-num">Custo</th>
                          <th className="modulo-num">Transformação</th>
                          <th aria-label="Ações" />
                        </tr>
                      </thead>
                      <tbody>
                        {materiais.map((m) => (
                          <tr key={m.codigo_Componente}>
                            <td>
                              <strong translate="no">{m.codigo_Componente}</strong> {m.descricao_Portug}
                              {m.espec_Material ? <small>{m.espec_Material}</small> : null}
                              {m.perc_Despesas_Gerais ? <small>{`Despesas gerais: ${numero(m.perc_Despesas_Gerais, 2)}%`}</small> : null}
                            </td>
                            <td>{m.produto_Final ? 'Produto final' : m.descricao_Procedencia}</td>
                            <td className="modulo-num">{`${numero(m.qtd_Utilizada, 5)} ${m.unid_Medida}`}</td>
                            <td className="modulo-num">{custo(m.preco_Custo)}</td>
                            <td className="modulo-num">{custo(m.custo_Total)}</td>
                            <td className="modulo-num">{m.custo_Transformacao ? custo(m.custo_Transformacao) : '-'}</td>
                            <td>
                              {!m.produto_Final ? (
                                <span className="modulo-bloco__acoes">
                                  <BotaoLinha titulo="Alterar material" icone={<IoCreateOutline size={16} />} onClick={() => setItem({ tipo: 'material', atual: m })} />
                                  <BotaoLinha
                                    titulo="Excluir material"
                                    perigo
                                    icone={<IoTrashOutline size={16} />}
                                    onClick={() => {
                                      alterar(setMateriais)(materiais.filter((x) => x !== m));
                                      setOperacoes((l) => l.filter((o) => o.codigo_Componente !== m.codigo_Componente));
                                    }}
                                  />
                                </span>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </EstadoLista>
              </>
            ) : null}

            {aba === 'processo' ? (
              <>
                <div className="modulo-titulo-secao">
                  <h3>{`Operações: ${operacoes.length}`}</h3>
                  <button type="button" className="secondary-button" onClick={() => setItem({ tipo: 'operacao', atual: null })} disabled={componentes.length === 0}>
                    <IoAddOutline size={15} /> Incluir operação
                  </button>
                </div>
                <EstadoLista carregando={false} textoCarregando="" vazio={operacoes.length === 0} textoVazio="Nenhuma operação na análise.">
                  <div className="table-scroll">
                    <table className="clientes-table modulo-tabela">
                      <thead>
                        <tr>
                          <th>Operação</th>
                          <th>Centro de custo</th>
                          <th className="modulo-num">Produção (min)</th>
                          <th className="modulo-num">Preparação (min)</th>
                          <th className="modulo-num">Operadores / máquinas</th>
                          <th className="modulo-num">Custo por peça</th>
                          <th aria-label="Ações" />
                        </tr>
                      </thead>
                      <tbody>
                        {operacoes.map((o) => (
                          <tr key={`${o.codigo_Componente}|${o.num_Processo}|${o.num_Revisao}|${o.num_Operacao}`}>
                            <td>
                              <strong translate="no">{`${o.codigo_Componente} · ${o.num_Operacao}`}</strong> {o.descricao_Operacao}
                            </td>
                            <td>{o.descricao_CCusto ?? '-'}</td>
                            <td className="modulo-num">{numero(o.tempo_Producao, 5)}</td>
                            <td className="modulo-num">{numero(o.tempo_Preparacao, 5)}</td>
                            <td className="modulo-num">{`${numero(o.qtd_Operador)} / ${numero(o.qtd_Maquina)}`}</td>
                            <td className="modulo-num">{o.custo ? custo(o.custo) : '-'}</td>
                            <td>
                              <span className="modulo-bloco__acoes">
                                <BotaoLinha titulo="Alterar operação" icone={<IoCreateOutline size={16} />} onClick={() => setItem({ tipo: 'operacao', atual: o })} />
                                <BotaoLinha titulo="Excluir operação" perigo icone={<IoTrashOutline size={16} />} onClick={() => alterar(setOperacoes)(operacoes.filter((x) => x !== o))} />
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </EstadoLista>
              </>
            ) : null}

            {aba === 'taxas' ? (
              <>
                <p className="modulo-ajuda">Valores por hora usados só nesta análise. Um centro de custo novo entra com a taxa vigente ao salvar.</p>
                <EstadoLista carregando={false} textoCarregando="" vazio={taxas.length === 0} textoVazio="Nenhuma taxa na análise.">
                  <div className="table-scroll">
                    <table className="clientes-table modulo-tabela">
                      <thead>
                        <tr>
                          <th>Centro de custo</th>
                          <th className="modulo-num">Mão de obra direta</th>
                          <th className="modulo-num">Mão de obra indireta</th>
                          <th className="modulo-num">Despesas gerais</th>
                          <th className="modulo-num">Máquina</th>
                        </tr>
                      </thead>
                      <tbody>
                        {taxas.map((t) => (
                          <tr key={t.centro}>
                            <td>{t.nome}</td>
                            {(['mod', 'moi', 'dgf', 'maquina'] as const).map((c) => (
                              <td key={c} className="modulo-num">
                                <input inputMode="decimal" aria-label={`Taxa de ${t.nome}`} value={t[c]} onChange={(e) => alterar(setTaxas)(taxas.map((x) => (x === t ? { ...t, [c]: e.target.value } : x)))} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </EstadoLista>
              </>
            ) : null}

            {aba === 'investimentos' ? (
              <>
                <div className="modulo-titulo-secao">
                  <h3>{`Investimentos: ${investimentos.length}`}</h3>
                  <button type="button" className="secondary-button" onClick={() => alterar(setInvestimentos)([...investimentos, { id: Math.max(-1, ...investimentos.map((i) => i.id)) + 1, descricao: '', valor: '', meses: '', base: '', amortizado: null }])}>
                    <IoAddOutline size={15} /> Incluir investimento
                  </button>
                </div>
                <p className="modulo-ajuda">A amortização por peça é informativa e não entra no preço. Sem quantidade por mês, vale o lote mínimo.</p>
                <EstadoLista carregando={false} textoCarregando="" vazio={investimentos.length === 0} textoVazio="Nenhum investimento na análise.">
                  <div className="table-scroll">
                    <table className="clientes-table modulo-tabela">
                      <thead>
                        <tr>
                          <th>Descrição</th>
                          <th className="modulo-num">Valor</th>
                          <th className="modulo-num">Meses</th>
                          <th className="modulo-num">Quantidade por mês</th>
                          <th className="modulo-num">Por peça</th>
                          <th aria-label="Ações" />
                        </tr>
                      </thead>
                      <tbody>
                        {investimentos.map((i, n) => {
                          const mudarLinha = (parte: Partial<LinhaInvestimento>) => alterar(setInvestimentos)(investimentos.map((x) => (x === i ? { ...i, ...parte, amortizado: null } : x)));
                          return (
                            <tr key={i.id}>
                              <td>
                                <input maxLength={50} aria-label={`Descrição do investimento ${n + 1}`} value={i.descricao} onChange={(e) => mudarLinha({ descricao: e.target.value })} />
                              </td>
                              <td className="modulo-num">
                                <input inputMode="decimal" aria-label={`Valor do investimento ${n + 1}`} value={i.valor} onChange={(e) => mudarLinha({ valor: e.target.value })} />
                              </td>
                              <td className="modulo-num">
                                <input inputMode="numeric" maxLength={3} aria-label={`Meses do investimento ${n + 1}`} value={i.meses} onChange={(e) => mudarLinha({ meses: e.target.value.replace(/\D/g, '') })} />
                              </td>
                              <td className="modulo-num">
                                <input inputMode="decimal" aria-label={`Quantidade por mês do investimento ${n + 1}`} value={i.base} onChange={(e) => mudarLinha({ base: e.target.value })} />
                              </td>
                              <td className="modulo-num">{i.amortizado === null ? '-' : moeda(i.amortizado)}</td>
                              <td>
                                <BotaoLinha titulo="Excluir investimento" perigo icone={<IoTrashOutline size={16} />} onClick={() => alterar(setInvestimentos)(investimentos.filter((x) => x !== i))} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </EstadoLista>
              </>
            ) : null}

            {aba === 'resumo' && analise ? <ResumoAnalise analise={analise} pendente={pendente} /> : null}

            <footer className="modal-card__footer">
              <button type="submit" className="primary-button" disabled={ocupado || !pendente}>
                {ocupado ? 'Salvando...' : num ? 'Salvar' : 'Criar análise'}
              </button>
              {num && !produto.novo ? (
                <button type="button" className="secondary-button" onClick={recalcular} disabled={ocupado}>
                  Montar pela estrutura
                </button>
              ) : null}
              {num ? (
                <button type="button" className="secondary-button" onClick={() => void imprimir()} disabled={ocupado || pendente}>
                  <IoPrintOutline size={15} /> Imprimir
                </button>
              ) : null}
              <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={ocupado}>
                {num ? 'Fechar' : 'Cancelar'}
              </button>
            </footer>
          </form>
        </EstadoLista>
      </Popup>
      {item?.tipo === 'material' ? (
        <MaterialAnaliseModal
          item={item.atual}
          usados={materiais.filter((m) => m !== item.atual).map((m) => m.codigo_Componente)}
          produto={produto.codigo}
          versao={form.versao ? Number(form.versao) : null}
          tipoCusto={Number(form.tipo)}
          unidades={apoio.unidades}
          onClose={() => setItem(null)}
          onConfirmar={(novo) => {
            const atual = item.atual;
            alterar(setMateriais)(atual ? materiais.map((m) => (m === atual ? novo : m)) : [...materiais, novo]);
            setItem(null);
          }}
        />
      ) : null}
      {item?.tipo === 'operacao' ? (
        <OperacaoAnaliseModal
          item={item.atual}
          componentes={componentes}
          usadas={operacoes.filter((o) => o !== item.atual).map((o) => `${o.codigo_Componente}|${o.num_Operacao}`)}
          centros={apoio.centros_Custo}
          onClose={() => setItem(null)}
          onConfirmar={(novo) => {
            const atual = item.atual;
            alterar(setOperacoes)(atual ? operacoes.map((o) => (o === atual ? { ...novo, custo: 0 } : o)) : [...operacoes, novo]);
            setItem(null);
          }}
        />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

function ResumoAnalise({ analise, pendente }: { analise: AnaliseDetalhe; pendente: boolean }) {
  const r = analise.resumo;
  const linhas: Array<[string, number, boolean?]> = [
    ['Materiais nacionais', r.materiais_Nacionais],
    ['Materiais importados', r.materiais_Importados],
    ['Outros materiais', r.materiais_Outros],
    ['Serviços', r.servico],
    ['Processo, com a eficiência', r.processo_Eficiencia],
    ['Custo industrial', r.industrial, true],
    [`Refugo (${numero(analise.perc_Refugo, 2)}%)`, r.refugo],
    ['Custo industrial com refugo', r.industrial_Refugo, true],
    ['Preço sem impostos', r.preco_Sem_Impostos, true],
    ['Preço com impostos', r.preco_Com_Impostos, true],
  ];
  return (
    <>
      {pendente ? <p className="modulo-aviso">Há alterações não salvas. O resumo mostra os valores da última gravação.</p> : null}
      <dl className="modulo-totais">
        <div>
          <dt>Custo industrial com refugo</dt>
          <dd>{custo(r.industrial_Refugo)}</dd>
        </div>
        <div>
          <dt>Preço sem impostos</dt>
          <dd>{custo(r.preco_Sem_Impostos)}</dd>
        </div>
        <div>
          <dt>Preço com impostos</dt>
          <dd>{custo(r.preco_Com_Impostos)}</dd>
        </div>
      </dl>
      <div className="table-scroll">
        <table className="clientes-table modulo-tabela">
          <thead>
            <tr>
              <th>Composição do preço</th>
              <th className="modulo-num">Por peça</th>
              <th className="modulo-num">Sobre o preço sem impostos</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(([nome, valor, total]) => (
              <tr key={nome}>
                <td>{total ? <strong>{nome}</strong> : nome}</td>
                <td className="modulo-num">{total ? <strong>{custo(valor)}</strong> : custo(valor)}</td>
                <td className="modulo-num">{r.preco_Sem_Impostos ? `${numero((valor / r.preco_Sem_Impostos) * 100, 2)}%` : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="modulo-ajuda">
        <Partes
          itens={[
            r.preco_Dolar ? `Em dólar: ${numero(r.preco_Dolar, 4)}` : null,
            r.preco_Euro ? `Em euro: ${numero(r.preco_Euro, 4)}` : null,
            r.investimento_Amortizado ? `Investimentos por peça, fora do preço: ${moeda(r.investimento_Amortizado)}` : null,
          ]}
        />
      </p>
    </>
  );
}
