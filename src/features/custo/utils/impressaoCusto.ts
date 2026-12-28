import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AnaliseDetalhe, CustoOF } from '../../../services/custoApi';
import { cabecalho, estilo, rodape, secao, texto } from '../../../utils/impressaoModulo';
import { moeda, numero } from '../../../utils/moduloUtils';
import { custo } from './custoUtils';

const direita = (...colunas: number[]) => Object.fromEntries(colunas.map((c) => [c, { halign: 'right' as const }]));

/** Relatório simples: mesmas colunas da planilha exportada. */
export function gerarPdfLista(titulo: string, linhas: Array<Record<string, string | number>>): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  cabecalho(doc, titulo, []);
  const colunas = Object.keys(linhas[0] ?? {});
  const numerica = (c: string) => linhas.every((l) => typeof l[c] === 'number');
  autoTable(doc, {
    ...estilo,
    startY: 26,
    head: [colunas],
    body: linhas.map((l) => colunas.map((c) => (typeof l[c] === 'number' ? numero(l[c] as number, 4) : String(l[c])))),
    columnStyles: Object.fromEntries(colunas.map((c, i) => [i, numerica(c) ? { halign: 'right' as const } : {}])),
  });
  rodape(doc);
  return doc;
}

export function gerarPdfAnalise(a: AnaliseDetalhe): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const r = a.resumo;
  cabecalho(doc, `Análise de Custo ${a.num_Analise_Custo}`, [
    ['Produto', `${a.codigo_Produto} - ${a.descricao_Portug ?? ''}`, 'Cliente', a.nome_Cliente ?? '-'],
    ['Revisão', a.data_Revisao, 'Vigência', a.data_Vigencia],
    ['Estrutura', a.num_Versao_Estrutura ? `Versão ${a.num_Versao_Estrutura}` : '-', 'Processo', a.num_Processo !== null ? `${a.num_Processo} / ${a.num_Revisao}` : '-'],
    ['Lote mínimo', numero(a.lote_Minimo), 'Materiais por', a.descricao_Tipo_Custo],
    ['Refugo', `${numero(a.perc_Refugo, 2)}%`, 'Eficiência', `${numero(a.perc_Eficiencia, 2)}%`],
    ['Pagamento', `${numero(a.prazo_Pagamento)} dias`, 'Responsável', a.nome_Usuario ?? a.usuario_Responsavel ?? '-'],
  ]);
  autoTable(doc, {
    ...estilo,
    startY: secao(doc, 'Materiais e serviços'),
    head: [['Material', 'Descrição', 'Procedência', 'Quantidade', 'Custo unit.', 'Custo', 'Transformação']],
    body: a.materiais.map((m) => [m.codigo_Componente, [m.descricao_Portug, m.espec_Material].filter(Boolean).join('\n'), m.produto_Final ? 'Produto final' : m.descricao_Procedencia, `${numero(m.qtd_Utilizada, 5)} ${m.unid_Medida}`, custo(m.preco_Custo), custo(m.custo_Total), custo(m.custo_Transformacao)]),
    columnStyles: direita(3, 4, 5, 6),
  });
  if (a.operacoes.length)
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Processo'),
      head: [['Componente', 'Oper.', 'Descrição', 'Centro de custo', 'Produção (min)', 'Preparação (min)', 'Custo por peça']],
      body: a.operacoes.map((o) => [o.codigo_Componente, String(o.num_Operacao), o.descricao_Operacao ?? '', o.descricao_CCusto ?? '', numero(o.tempo_Producao, 5), numero(o.tempo_Preparacao, 5), custo(o.custo)]),
      columnStyles: direita(4, 5, 6),
    });
  if (a.taxas.length)
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Taxas por hora'),
      head: [['Centro de custo', 'Mão de obra direta', 'Mão de obra indireta', 'Despesas gerais', 'Máquina']],
      body: a.taxas.map((t) => [t.descricao_CCusto ?? '', custo(t.taxa_MOD), custo(t.taxa_MOI), custo(t.taxa_DGF), custo(t.taxa_Deprec_Maq)]),
      columnStyles: direita(1, 2, 3, 4),
    });
  if (a.investimentos.length)
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Investimentos (fora do preço)'),
      head: [['Descrição', 'Valor', 'Meses', 'Quantidade por mês', 'Por peça']],
      body: a.investimentos.map((i) => [i.descricao, moeda(i.valor), numero(i.meses), numero(i.qtd_Base ?? a.lote_Minimo), moeda(i.amortizado)]),
      columnStyles: direita(1, 2, 3, 4),
    });
  const m = a.markup;
  autoTable(doc, {
    ...estilo,
    startY: secao(doc, 'Resumo e preço', 60),
    head: [['Custo', 'Por peça', 'Preço', 'Por peça']],
    body: [
      ['Materiais nacionais', custo(r.materiais_Nacionais), 'Custo industrial com refugo', custo(r.industrial_Refugo)],
      ['Materiais importados', custo(r.materiais_Importados), `Lucro ${numero(m.lucro, 2)}%, frete ${numero(m.frete, 2)}%, financeiro ${numero(m.desp_Financ, 2)}%, outros ${numero(m.outros, 2)}%`, custo(r.preco_Sem_Impostos - r.industrial_Refugo)],
      ['Outros materiais', custo(r.materiais_Outros), 'Preço sem impostos', custo(r.preco_Sem_Impostos)],
      ['Serviços', custo(r.servico), `ICMS ${numero(m.icms, 2)}%, PIS ${numero(m.pis, 2)}%, COFINS ${numero(m.cofins, 2)}%`, custo(r.preco_Com_Impostos - r.preco_Sem_Impostos)],
      ['Processo, com a eficiência', custo(r.processo_Eficiencia), 'Preço com impostos', custo(r.preco_Com_Impostos)],
      ['Custo industrial', custo(r.industrial), 'Em dólar', r.preco_Dolar ? numero(r.preco_Dolar, 4) : '-'],
      ['Refugo', custo(r.refugo), 'Em euro', r.preco_Euro ? numero(r.preco_Euro, 4) : '-'],
    ],
    columnStyles: direita(1, 3),
    didParseCell: (c) => {
      if (c.section === 'body' && ((c.row.index === 5 && c.column.index < 2) || ([0, 2, 4].includes(c.row.index) && c.column.index > 1))) c.cell.styles.fontStyle = 'bold';
    },
  });
  if (a.observacao) texto(doc, 'Observação', a.observacao);
  rodape(doc);
  return doc;
}

export function gerarPdfCustoOF(ordens: CustoOF[]): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  ordens.forEach((o, i) => {
    if (i) doc.addPage();
    cabecalho(doc, `Custo da Ordem de Fabricação ${o.num_Ordem}`, [
      ['Produto', `${o.codigo_Produto} - ${o.descricao_Portug}`, 'Emissão', o.emissao],
      ['A produzir', `${numero(o.qtd_Produzir)} ${o.unidade ?? ''}`, 'Produzida', `${numero(o.qtd_Produzida)} boas, ${numero(o.qtd_Rejeitada)} rejeitadas`],
    ]);
    const linha = (nome: string, t: number, r: number, tu: number, ru: number) => [nome, moeda(t), moeda(r), moeda(r - t), moeda(tu), moeda(ru)];
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Teórico e real'),
      head: [['Custo', 'Teórico', 'Real', 'Diferença', 'Teórico por peça', 'Real por peça']],
      body: [
        linha('Transformação', o.teorico.transformacao, o.real.transformacao, o.teorico.transformacao_Unitario, o.real.transformacao_Unitario),
        linha('Materiais', o.teorico.materiais, o.real.materiais, o.teorico.materiais_Unitario, o.real.materiais_Unitario),
        linha('Total', o.teorico.total, o.real.total, o.teorico.total_Unitario, o.real.total_Unitario),
      ],
      columnStyles: direita(1, 2, 3, 4, 5),
    });
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Operações'),
      head: [['Operação', 'Boas', 'Rejeitadas', 'Horas teóricas', 'Horas reais', 'Preparação (h)', 'Teórico', 'Real']],
      body: o.operacoes.map((x) => [`${x.num_Operacao} - ${x.descricao_Operacao ?? ''}`, numero(x.qtd_Produzida), numero(x.qtd_Rejeitada), numero(x.horas_Teoricas, 2), numero(x.horas_Reais, 2), numero(x.horas_Preparacao, 2), moeda(x.custo_Teorico), moeda(x.custo_Real)]),
      columnStyles: direita(1, 2, 3, 4, 5, 6, 7),
    });
    if (o.materiais.length)
      autoTable(doc, {
        ...estilo,
        startY: secao(doc, 'Materiais consumidos'),
        head: [['Material', 'Descrição', 'Tipo', 'Lote', 'Quantidade', 'Custo médio', 'Custo real']],
        body: o.materiais.map((x) => [x.codigo_Material, x.descricao_Portug, x.descricao_Tipo, x.codigo_Lote || '-', `${numero(x.quantidade)} ${x.unidade}`, moeda(x.custo_Medio), moeda(x.custo_Real)]),
        columnStyles: direita(4, 5, 6),
      });
  });
  rodape(doc);
  return doc;
}
