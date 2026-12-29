import { useCallback, useMemo, useState } from 'react';
import { IoDownloadOutline, IoEyeOutline, IoFilterOutline, IoPrintOutline, IoRefreshOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { Abas, BotaoLinha, BotaoTopo, CampoMarcar, EstadoLista, PaginaModulo, Popup, TopoLista } from '../../../components/ModuloUi';
import { DataList, DataListItem } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { useToast } from '../../../contexts/ToastContext';
import { useFiltroPainel } from '../../../hooks/useFiltroPainel';
import { consultarCusto, listarOrdensEncerradas, obterApoioCusto, type ConsultaCusto, type DetalhePerda, type LinhaCusto } from '../../../services/custoApi';
import { exportarPlanilha } from '../../../utils/exportarPlanilha';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { hoje, mensagemErro, moeda, numero, validarPeriodo } from '../../../utils/moduloUtils';
import { FiltroData, FiltroMaterial, FiltroOpcoes, LimparFiltros, SEM_MATERIAL } from '../components/CamposCusto';
import { CustoOFModal } from '../components/CustoOFModal';
import { useDadosCusto } from '../hooks/useDadosCusto';
import { APOIO_VAZIO, custo } from '../utils/custoUtils';

type Consulta = ConsultaCusto | 'ordens';
type Coluna = { campo: string; titulo: string; tipo?: 'numero' | 'moeda' | 'custo' | 'percentual' | 'horas'; un?: string };
type Visao = {
  id: string;
  nome: string;
  codigo?: string;
  titulo: (l: LinhaCusto) => string;
  subtitulo?: string;
  colunas: Coluna[];
  destaque?: Coluna;
  /** Colunas somadas no resumo; saldo inicial e final só fazem sentido por material ou grupo. */
  totais?: Coluna[];
};
type Filtro = 'material' | 'tipo' | 'motivo' | 'centro' | 'movimento' | 'documento' | 'ordem';
type Definicao = { nome: string; aba: string; filtros: Filtro[]; visoes: Visao[]; ajuda?: string };

const t = (v: LinhaCusto[string]) => (Array.isArray(v) ? '' : String(v ?? ''));
const material = (l: LinhaCusto) => `${t(l.codigo_Material)} - ${t(l.descricao_Portug)}`;
const produto = (l: LinhaCusto) => `${t(l.codigo_Produto)} - ${t(l.descricao_Portug)}`;
const VALOR: Coluna = { campo: 'valor', titulo: 'Valor', tipo: 'moeda' };
const PERCENTUAL: Coluna = { campo: 'percentual', titulo: 'Participação', tipo: 'percentual' };
const ENTRADA: Coluna = { campo: 'valor_Entrada', titulo: 'Entradas', tipo: 'moeda' };
const SAIDA: Coluna = { campo: 'valor_Saida', titulo: 'Saídas', tipo: 'moeda' };
const SALDOS: Coluna[] = [{ campo: 'valor_Inicial', titulo: 'Valor inicial', tipo: 'moeda' }, ENTRADA, SAIDA, { campo: 'valor_Final', titulo: 'Valor final', tipo: 'moeda' }];
const HORAS: Coluna[] = [
  { campo: 'horas_Preparacao', titulo: 'Preparação', tipo: 'horas' },
  { campo: 'horas_Producao', titulo: 'Produção', tipo: 'horas' },
  { campo: 'horas_Total', titulo: 'Total', tipo: 'horas' },
  { campo: 'custo_MOD', titulo: 'Mão de obra direta', tipo: 'moeda' },
  { campo: 'custo_MOI', titulo: 'Mão de obra indireta', tipo: 'moeda' },
  { campo: 'custo_DGF', titulo: 'Despesas gerais', tipo: 'moeda' },
  { campo: 'custo_Deprec', titulo: 'Máquina', tipo: 'moeda' },
];
const TOTAL_HORAS: Coluna = { campo: 'custo_Total', titulo: 'Custo', tipo: 'moeda' };

const CONSULTAS: Record<Consulta, Definicao> = {
  ordens: {
    nome: 'Custo por ordem de fabricação',
    aba: 'Ordens',
    filtros: ['material', 'ordem'],
    ajuda: 'Ordens encerradas com apontamento no período. Abra uma ordem para comparar o custo teórico com o real.',
    visoes: [
      {
        id: '',
        nome: '',
        codigo: 'num_Ordem',
        titulo: produto,
        colunas: [
          { campo: 'qtd_Produzir', titulo: 'A produzir', tipo: 'numero', un: 'unidade' },
          { campo: 'emissao', titulo: 'Emissão' },
          { campo: 'inicio', titulo: 'Início' },
          { campo: 'fim', titulo: 'Fim' },
        ],
      },
    ],
  },
  producao: {
    nome: 'Custo de produção',
    aba: 'Produção',
    filtros: ['material', 'tipo'],
    ajuda: 'A quantidade soma os apontamentos de todas as operações do produto no período.',
    visoes: [
      {
        id: '',
        nome: '',
        titulo: produto,
        subtitulo: 'descricao_Tipo',
        colunas: [
          { campo: 'qtd_Produzida', titulo: 'Boas', tipo: 'numero', un: 'unidade' },
          { campo: 'horas_Produzidas', titulo: 'Tempo', tipo: 'horas' },
          { campo: 'custo_Materiais', titulo: 'Materiais', tipo: 'moeda' },
          { campo: 'transformacao_Medio', titulo: 'Transformação médio', tipo: 'moeda' },
          { campo: 'transformacao_Real', titulo: 'Transformação real', tipo: 'moeda' },
          { campo: 'custo_Medio', titulo: 'Custo médio', tipo: 'moeda' },
          { campo: 'qtd_Rejeitada', titulo: 'Rejeitadas', tipo: 'numero' },
          { campo: 'rejeicao_Real', titulo: 'Rejeição real', tipo: 'moeda' },
        ],
        destaque: { campo: 'custo_Real', titulo: 'Custo real', tipo: 'moeda' },
        totais: [
          { campo: 'custo_Medio', titulo: 'Custo médio', tipo: 'moeda' },
          { campo: 'custo_Real', titulo: 'Custo real', tipo: 'moeda' },
          { campo: 'rejeicao_Real', titulo: 'Rejeição real', tipo: 'moeda' },
        ],
      },
    ],
  },
  horas: {
    nome: 'Horas de produção',
    aba: 'Horas',
    filtros: ['material', 'tipo', 'centro'],
    ajuda: 'Horas e custos teóricos, calculados pelos tempos do processo sobre a quantidade apontada.',
    visoes: [
      { id: 'centro', nome: 'Centro de custo e produto', codigo: 'codigo_CCusto', titulo: produto, subtitulo: 'descricao_CCusto', colunas: HORAS, destaque: TOTAL_HORAS, totais: [HORAS[2], TOTAL_HORAS] },
      { id: 'produto', nome: 'Produto', titulo: produto, colunas: HORAS, destaque: TOTAL_HORAS, totais: [HORAS[2], TOTAL_HORAS] },
    ],
  },
  refugo: {
    nome: 'Refugo valorizado',
    aba: 'Refugo',
    filtros: ['material', 'tipo', 'motivo'],
    visoes: [
      {
        id: '',
        nome: 'Detalhado',
        codigo: 'data',
        titulo: material,
        subtitulo: 'motivo',
        colunas: [
          { campo: 'codigo_Lote', titulo: 'Lote' },
          { campo: 'quantidade', titulo: 'Quantidade', tipo: 'numero', un: 'unidade' },
          { campo: 'custo_Unitario', titulo: 'Custo unitário', tipo: 'custo' },
          { campo: 'origem', titulo: 'Origem' },
          { campo: 'codigo_Usuario', titulo: 'Usuário' },
        ],
        destaque: VALOR,
        totais: [VALOR],
      },
      { id: 'motivo', nome: 'Curva ABC por motivo', titulo: (l) => t(l.motivo) || 'Sem motivo', colunas: [{ campo: 'ocorrencias', titulo: 'Ocorrências', tipo: 'numero' }, PERCENTUAL, { campo: 'acumulado', titulo: 'Acumulado', tipo: 'percentual' }], destaque: VALOR, totais: [VALOR] },
    ],
  },
  movimentos: {
    nome: 'Movimentação valorizada do estoque',
    aba: 'Movimentação',
    filtros: ['material', 'tipo', 'movimento', 'documento'],
    visoes: [
      {
        id: 'material',
        nome: 'Por material, com saldos',
        titulo: material,
        subtitulo: 'tipo',
        colunas: [
          { campo: 'qtd_Inicial', titulo: 'Saldo inicial', tipo: 'numero', un: 'unidade' },
          { campo: 'qtd_Entrada', titulo: 'Qtd. entrada', tipo: 'numero' },
          { campo: 'qtd_Saida', titulo: 'Qtd. saída', tipo: 'numero' },
          { campo: 'qtd_Final', titulo: 'Saldo final', tipo: 'numero' },
          ...SALDOS.slice(0, 3),
          { campo: 'custo_Medio_Final', titulo: 'Custo médio', tipo: 'custo' },
        ],
        destaque: SALDOS[3],
        totais: SALDOS,
      },
      { id: 'grupo', nome: 'Por tipo de material, com saldos', titulo: (l) => t(l.descricao_Tipo), colunas: [{ campo: 'materiais', titulo: 'Materiais', tipo: 'numero' }, ...SALDOS.slice(0, 3)], destaque: SALDOS[3], totais: SALDOS },
      {
        id: 'detalhado',
        nome: 'Detalhado',
        codigo: 'data',
        titulo: material,
        subtitulo: 'descricao_Movimento',
        colunas: [{ campo: 'documento', titulo: 'Documento' }, { campo: 'sentido', titulo: 'Sentido' }, { campo: 'quantidade', titulo: 'Quantidade', tipo: 'numero', un: 'unidade' }, { campo: 'lote', titulo: 'Lote' }, { campo: 'custo_Unitario', titulo: 'Custo unitário', tipo: 'custo' }],
        destaque: VALOR,
      },
      { id: 'documento', nome: 'Por documento', titulo: (l) => t(l.documento) || 'Sem documento', subtitulo: 'descricao_Movimento', colunas: [{ campo: 'itens', titulo: 'Itens', tipo: 'numero' }, ENTRADA, SAIDA], totais: [ENTRADA, SAIDA] },
      { id: 'movimento', nome: 'Por tipo de movimento', codigo: 'codigo_Movimento', titulo: (l) => t(l.descricao_Movimento), colunas: [{ campo: 'itens', titulo: 'Itens', tipo: 'numero' }, ENTRADA, SAIDA], totais: [ENTRADA, SAIDA] },
    ],
  },
  importacao: {
    nome: 'Custos de importação',
    aba: 'Importação',
    filtros: [],
    ajuda: 'Processos confirmados, pela data do rateio.',
    visoes: [
      {
        id: 'processo',
        nome: 'Por processo e material',
        codigo: 'codigo_Processo',
        titulo: material,
        subtitulo: 'fornecedor',
        colunas: [{ campo: 'data', titulo: 'Rateio' }, { campo: 'quantidade', titulo: 'Quantidade', tipo: 'numero', un: 'unidade' }, { campo: 'custo_Unitario', titulo: 'Acréscimo por unidade', tipo: 'custo' }, PERCENTUAL],
        destaque: VALOR,
        totais: [VALOR],
      },
      { id: 'fornecedor', nome: 'Por fornecedor e lançamento', titulo: (l) => t(l.fornecedor), subtitulo: 'lancamento', colunas: [PERCENTUAL], destaque: VALOR, totais: [VALOR] },
      { id: 'lancamento', nome: 'Por lançamento e fornecedor', titulo: (l) => t(l.lancamento), subtitulo: 'fornecedor', colunas: [PERCENTUAL], destaque: VALOR, totais: [VALOR] },
    ],
  },
  perdas: {
    nome: 'Perdas de industrialização',
    aba: 'Industrialização',
    filtros: ['documento'],
    ajuda: 'Compara o material consumido e a mão de obra do terceiro com o valor que entrou nos produtos.',
    visoes: [
      {
        id: '',
        nome: '',
        codigo: 'num_Nota_Fiscal',
        titulo: (l) => t(l.emitente),
        colunas: [
          { campo: 'data', titulo: 'Data' },
          { campo: 'custo_Material', titulo: 'Material', tipo: 'moeda' },
          { campo: 'mao_Obra', titulo: 'Mão de obra', tipo: 'moeda' },
          { campo: 'total', titulo: 'Total', tipo: 'moeda' },
          { campo: 'rateado', titulo: 'Rateado', tipo: 'moeda' },
        ],
        destaque: { campo: 'diferenca', titulo: 'Diferença', tipo: 'moeda' },
        totais: [
          { campo: 'total', titulo: 'Total', tipo: 'moeda' },
          { campo: 'rateado', titulo: 'Rateado', tipo: 'moeda' },
          { campo: 'diferenca', titulo: 'Diferença', tipo: 'moeda' },
        ],
      },
    ],
  },
};
const ABAS = (Object.keys(CONSULTAS) as Consulta[]).map((id) => ({ id, label: CONSULTAS[id].aba }));
const VAZIO: { chave: string; linhas: LinhaCusto[] } = { chave: '', linhas: [] };
const inicioDoMes = () => hoje().replace(/^\d{2}/, '01');

const exibir = (l: LinhaCusto, c: Coluna) => {
  const v = l[c.campo];
  if (v === null || v === undefined || v === '') return '';
  if (c.tipo === 'moeda') return moeda(Number(v));
  if (c.tipo === 'custo') return custo(Number(v));
  if (c.tipo === 'percentual') return `${numero(Number(v), 2)}%`;
  if (c.tipo === 'horas') return `${numero(Number(v), 2)} h`;
  if (c.tipo === 'numero') return `${numero(Number(v))}${c.un && l[c.un] ? ` ${t(l[c.un])}` : ''}`;
  return t(v);
};

export function ConsultasCustoPage() {
  const { showToast } = useToast();
  const { dados: apoio } = useDadosCusto(obterApoioCusto, APOIO_VAZIO);
  const [tipo, setTipo] = useState<Consulta>('ordens');
  const def = CONSULTAS[tipo];
  const acharVisao = (id: string) => def.visoes.find((v) => v.id === id) ?? def.visoes[0];
  // Saldo inicial e final só existem para o estoque inteiro do material.
  const temSaldo = (v: Visao) => tipo === 'movimentos' && (v.id === 'material' || v.id === 'grupo');
  const validar = (de: string, ate: string, v: Visao) => validarPeriodo(de, ate) ?? (temSaldo(v) && !de.startsWith('01/') ? 'Para ver os saldos, comece no primeiro dia do mês.' : null);
  const painel = useFiltroPainel(
    () => ({ visao: '', de: inicioDoMes(), ate: hoje(), material: SEM_MATERIAL, tipoMaterial: '', motivo: '', centro: '', movimento: '', documento: '', ordem: '', apontamento: false, terceiros: false }),
    (f) => validar(f.de, f.ate, acharVisao(f.visao)),
  );
  const { filtro, setFiltro, rascunho, mudar } = painel;
  const [busca, setBusca] = useState('');
  const [popup, setPopup] = useState<{ ordem: number } | { perda: LinhaCusto } | null>(null);
  const fechar = useCallback(() => setPopup(null), []);
  const visao = acharVisao(filtro.visao);
  const visaoRascunho = acharVisao(rascunho.visao);
  const tem = (f: Filtro, v: Visao) => def.filtros.includes(f) && !(temSaldo(v) && (f === 'movimento' || f === 'documento'));
  const erroPeriodo = validar(filtro.de, filtro.ate, visao);
  const chave = `${tipo}|${visao.id}`;

  const params = useMemo(() => {
    const usa = (f: Filtro, v: string) => (tem(f, visao) ? v : '');
    return {
      data_De: filtro.de,
      data_Ate: filtro.ate,
      codigo_Material: usa('material', filtro.material.codigo),
      tipo_Material: usa('tipo', filtro.tipoMaterial),
      codigo_Motivo: usa('motivo', filtro.motivo),
      iD_CCusto: usa('centro', filtro.centro),
      codigo_Movimento: usa('movimento', filtro.movimento),
      documento: usa('documento', filtro.documento),
      num_Ordem: usa('ordem', filtro.ordem),
      agrupar: visao.id,
      ...(tipo === 'horas' ? { pelo_Apontamento: filtro.apontamento } : {}),
      ...(tipo === 'movimentos' ? { de_Terceiros: filtro.terceiros } : {}),
    };
    // `tem` depende só da consulta e da visão.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro, tipo, visao.id]);
  const buscar = useMemo(() => {
    if (erroPeriodo) return null;
    return async () => {
      const linhas = tipo === 'ordens' ? await listarOrdensEncerradas({ data_De: params.data_De, data_Ate: params.data_Ate, codigo_Produto: params.codigo_Material, num_Ordem: params.num_Ordem }) : await consultarCusto(tipo, params);
      return { chave, linhas: linhas as LinhaCusto[] };
    };
  }, [chave, erroPeriodo, params, tipo]);
  const { dados, carregando, carregar } = useDadosCusto(buscar, VAZIO);
  // Enquanto a consulta nova não respondeu, as linhas na memória ainda são da anterior.
  const linhas = filterListByTerm(dados.chave === chave ? dados.linhas : [], busca);
  const colunas = visao.destaque ? [...visao.colunas, visao.destaque] : visao.colunas;

  const planilha = () =>
    linhas.map((l) => {
      const linha: Record<string, string | number> = {};
      if (visao.codigo) linha[{ data: 'Data', num_Ordem: 'Ordem', codigo_Processo: 'Processo', codigo_CCusto: 'Centro', codigo_Movimento: 'Movimento', num_Nota_Fiscal: 'Nota' }[visao.codigo] ?? 'Código'] = t(l[visao.codigo]);
      const codigo = l.codigo_Material ?? l.codigo_Produto;
      if (codigo) {
        linha[l.codigo_Material ? 'Material' : 'Produto'] = t(codigo);
        linha.Descrição = t(l.descricao_Portug);
      } else linha.Nome = visao.titulo(l);
      if (visao.subtitulo) linha[{ descricao_Tipo: 'Tipo de material', tipo: 'Tipo de material', descricao_CCusto: 'Centro de custo', motivo: 'Motivo', descricao_Movimento: 'Tipo de movimento', lancamento: 'Lançamento', fornecedor: 'Fornecedor' }[visao.subtitulo] ?? 'Detalhe'] = t(l[visao.subtitulo]);
      colunas.forEach((c) => {
        const titulo = c.tipo === 'percentual' ? `${c.titulo} (%)` : c.tipo === 'horas' ? `${c.titulo} (h)` : c.titulo;
        linha[titulo] = c.tipo ? Number(l[c.campo] ?? 0) : t(l[c.campo]);
        if (c.un) linha['Un.'] = t(l[c.un]);
      });
      return linha;
    });
  const gerar = async (pdf: boolean) => {
    const titulo = visao.nome ? `${def.nome} - ${visao.nome}` : def.nome;
    try {
      if (pdf) (await import('../utils/impressaoCusto')).gerarPdfLista(`${titulo} (${filtro.de} a ${filtro.ate})`, planilha()).save(`custo-${tipo}.pdf`);
      else await exportarPlanilha(`custo-${tipo}`, 'Custo', planilha());
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar o arquivo.'), 'error');
    }
  };
  const temFiltro = Boolean(rascunho.material.codigo || rascunho.tipoMaterial || rascunho.motivo || rascunho.centro || rascunho.movimento || rascunho.documento || rascunho.ordem);
  const totais = visao.totais?.filter((c, i, l) => l.findIndex((x) => x.campo === c.campo) === i);

  return (
    <PaginaModulo titulo="Consultas de Custo" descricao="Produção, horas, refugo, movimentação, importação e industrialização em um lugar só.">
      <section className="clientes-panel list-layout-panel">
        <Abas
          abas={ABAS}
          ativa={tipo}
          onChange={(t) => {
            setTipo(t);
            setFiltro((f) => ({ ...f, visao: '' }));
            setBusca('');
          }}
          rotulo="Consultas de custo"
        />
        {def.ajuda ? <p className="modulo-ajuda">{def.ajuda}</p> : null}
        {erroPeriodo ? <p className="modulo-aviso">{erroPeriodo}</p> : null}

        <TopoLista titulo={visao.nome || def.nome} resumo={`${linhas.length} de ${filtro.de} a ${filtro.ate}`}>
          <ListSearchField value={busca} onChange={setBusca} mobileLabel="Consultas" placeholder="Pesquisar na consulta" />
          <BotaoTopo titulo="Filtros" icone={<IoFilterOutline size={16} />} onClick={painel.abrir} />
          <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
          <BotaoTopo titulo="Exportar para Excel" icone={<IoDownloadOutline size={16} />} onClick={() => void gerar(false)} disabled={linhas.length === 0} />
          <BotaoTopo titulo="Imprimir" icone={<IoPrintOutline size={16} />} onClick={() => void gerar(true)} disabled={linhas.length === 0} />
        </TopoLista>
        {totais && linhas.length > 0 && !carregando ? (
          <dl className="modulo-totais">
            {totais.map((c) => (
              <div key={c.campo}>
                <dt>{c.titulo}</dt>
                <dd>{exibir({ [c.campo]: linhas.reduce((s, l) => s + Number(l[c.campo] ?? 0), 0) }, c)}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <EstadoLista carregando={carregando} textoCarregando="Carregando consulta..." vazio={linhas.length === 0} textoVazio="Nenhum registro encontrado.">
          <DataList ariaLabel={def.nome}>
            {linhas.map((l, i) => (
              <DataListItem
                key={`${chave}-${i}`}
                code={visao.codigo ? t(l[visao.codigo]) || undefined : undefined}
                title={visao.titulo(l)}
                subtitle={visao.subtitulo ? t(l[visao.subtitulo]) || undefined : undefined}
                details={visao.colunas.map((c) => {
                  const valor = exibir(l, c);
                  return valor ? { label: c.titulo, value: valor } : null;
                })}
                aside={visao.destaque ? <strong title={visao.destaque.titulo}>{exibir(l, visao.destaque)}</strong> : null}
                actions={
                  tipo === 'ordens' ? (
                    <BotaoLinha titulo="Ver custo da ordem" icone={<IoEyeOutline size={16} />} onClick={() => setPopup({ ordem: Number(l.num_Ordem) })} />
                  ) : tipo === 'perdas' ? (
                    <BotaoLinha titulo="Ver materiais da nota" icone={<IoEyeOutline size={16} />} onClick={() => setPopup({ perda: l })} />
                  ) : null
                }
              />
            ))}
          </DataList>
        </EstadoLista>
      </section>
      <AdvancedFiltersPanel open={painel.aberto} onClose={painel.fechar} onApply={painel.aplicar}>
        <div className="form-grid-2">
          <FiltroData rotulo="Data início" valor={rascunho.de} onChange={(v) => mudar({ de: v })} />
          <FiltroData rotulo="Data fim" valor={rascunho.ate} onChange={(v) => mudar({ ate: v })} />
          {def.visoes.length > 1 ? <FiltroOpcoes rotulo="Mostrar" valor={visaoRascunho.id} onChange={(v) => mudar({ visao: v })} todos={null} opcoes={def.visoes.map((v) => ({ value: v.id, label: v.nome }))} /> : null}
          {tem('material', visaoRascunho) ? <FiltroMaterial rotulo={tipo === 'refugo' || tipo === 'movimentos' ? 'Material' : 'Produto'} valor={rascunho.material} onChange={(m) => mudar({ material: m })} /> : null}
          {tem('tipo', visaoRascunho) ? <FiltroOpcoes rotulo="Tipo de material" valor={rascunho.tipoMaterial} onChange={(v) => mudar({ tipoMaterial: v })} opcoes={apoio.tipos_Material.map((x) => ({ value: x.codigo, label: x.descricao_Tipo }))} pesquisa /> : null}
          {tem('motivo', visaoRascunho) ? <FiltroOpcoes rotulo="Motivo" valor={rascunho.motivo} onChange={(v) => mudar({ motivo: v })} opcoes={apoio.motivos.map((x) => ({ value: String(x.codigo_Bloqueio), label: x.descricao_Bloqueio }))} pesquisa /> : null}
          {tem('centro', visaoRascunho) ? <FiltroOpcoes rotulo="Centro de custo" valor={rascunho.centro} onChange={(v) => mudar({ centro: v })} opcoes={apoio.centros_Custo.map((x) => ({ value: String(x.iD_CCusto), label: x.descricao_CCusto }))} pesquisa /> : null}
          {tem('movimento', visaoRascunho) ? <FiltroOpcoes rotulo="Tipo de movimento" valor={rascunho.movimento} onChange={(v) => mudar({ movimento: v })} opcoes={apoio.tipos_Movimento.map((x) => ({ value: x.codigo_Movimento, label: `${x.codigo_Movimento} - ${x.descricao_Tipo}` }))} pesquisa /> : null}
          {tem('documento', visaoRascunho) ? (
            <label>
              <span>{tipo === 'perdas' ? 'Nota fiscal' : 'Documento'}</span>
              <input maxLength={20} value={rascunho.documento} onChange={(e) => mudar({ documento: e.target.value })} />
            </label>
          ) : null}
          {tem('ordem', visaoRascunho) ? (
            <label>
              <span>Ordem de fabricação</span>
              <input inputMode="numeric" maxLength={9} value={rascunho.ordem} onChange={(e) => mudar({ ordem: e.target.value.replace(/\D/g, '') })} />
            </label>
          ) : null}
          {tipo === 'horas' ? <CampoMarcar rotulo="Usar a data do apontamento" checked={rascunho.apontamento} onChange={(v) => mudar({ apontamento: v })} /> : null}
          {tipo === 'movimentos' ? <CampoMarcar rotulo="Incluir materiais de terceiros" checked={rascunho.terceiros} onChange={(v) => mudar({ terceiros: v })} /> : null}
          <LimparFiltros visivel={temFiltro} onClick={() => mudar({ material: SEM_MATERIAL, tipoMaterial: '', motivo: '', centro: '', movimento: '', documento: '', ordem: '' })} />
        </div>
      </AdvancedFiltersPanel>
      {popup && 'ordem' in popup ? <CustoOFModal ordem={popup.ordem} onClose={fechar} /> : null}
      {popup && 'perda' in popup ? <PerdaModal linha={popup.perda} onClose={fechar} /> : null}
    </PaginaModulo>
  );
}

function PerdaModal({ linha, onClose }: { linha: LinhaCusto; onClose: () => void }) {
  const detalhes = (linha.detalhes ?? []) as DetalhePerda[];
  return (
    <Popup titulo={`Industrialização da nota ${t(linha.num_Nota_Fiscal)}`} onClose={onClose}>
      <div className="module-form">
        <div className="table-scroll">
          <table className="clientes-table modulo-tabela">
            <thead>
              <tr>
                <th>Movimento</th>
                <th>Material</th>
                <th className="modulo-num">Quantidade</th>
                <th className="modulo-num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {detalhes.map((d, i) => (
                <tr key={`${d.codigo_Material}-${i}`}>
                  <td>{d.tipo}</td>
                  <td>
                    <strong translate="no">{d.codigo_Material}</strong> {d.descricao_Portug}
                  </td>
                  <td className="modulo-num">{`${numero(d.quantidade)} ${d.unidade}`}</td>
                  <td className="modulo-num">{moeda(d.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </div>
    </Popup>
  );
}
