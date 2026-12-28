import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GlobalConfig } from '../../../services/globalConfig';
import type { OrdemManutDetalhe, PlanoItem, PlanoManutDetalhe } from '../../../services/manutencaoApi';
import { POSICOES, PRIORIDADES, formatarData, horaAtual, juntarDataHora, numero, numeroOM, rotulo } from './manutencaoUtils';

const MARGEM = 14;

type DocComTabela = jsPDF & { lastAutoTable?: { finalY: number } };
const fimTabela = (doc: jsPDF) => (doc as DocComTabela).lastAutoTable?.finalY ?? 30;

const estilo = {
  theme: 'grid' as const,
  styles: { fontSize: 8.2, cellPadding: 1.6, textColor: [17, 24, 39] as [number, number, number] },
  headStyles: { fillColor: [96, 104, 118] as [number, number, number], textColor: [255, 255, 255] as [number, number, number], fontStyle: 'bold' as const },
  margin: { left: MARGEM, right: MARGEM },
};

const cabecalho = (doc: jsPDF, titulo: string, dados: string[][]) => {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(titulo, MARGEM, 14);
  doc.setFontSize(10);
  doc.text(GlobalConfig.getNomeEmpresa() || '', MARGEM, 20);
  const negrito = { fontStyle: 'bold' as const, cellWidth: 30 };
  autoTable(doc, { ...estilo, startY: 24, body: dados, columnStyles: { 0: negrito, 2: negrito } });
};

const secao = (doc: jsPDF, titulo: string, minimo = 25) => {
  let y = fimTabela(doc) + 8;
  if (y + minimo > doc.internal.pageSize.getHeight() - 12) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(titulo, MARGEM, y);
  return y + 2;
};

const texto = (doc: jsPDF, titulo: string, conteudo: string, alturaMinima = 0) => {
  autoTable(doc, {
    ...estilo,
    startY: secao(doc, titulo, alturaMinima + 10),
    body: [[conteudo]],
    bodyStyles: { minCellHeight: alturaMinima },
  });
};

const rodape = (doc: jsPDF) => {
  const paginas = doc.getNumberOfPages();
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  for (let p = 1; p <= paginas; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(`Emitido em ${formatarData(new Date())} ${horaAtual()} por ${GlobalConfig.getUsuario() || ''}`, MARGEM, altura - 6);
    doc.text(`${p}/${paginas}`, largura - MARGEM, altura - 6, { align: 'right' });
  }
};

const valorMedida = (v: number | null) => (v === null ? '' : numero(v));
const materiaisDoItem = (item: PlanoItem) =>
  item.materiais.map((m) => `${m.codigo_Material} - ${m.descricao_Portug}: ${numero(m.qtd_Material)} ${m.unidade_Medida ?? ''}`.trim()).join('\n');
const descricaoDoItem = (item: PlanoItem) =>
  [item.descricao_Atividade, item.descricao_Item, item.descricao_Detalhada, item.observacao_Item]
    .filter((t, i, lista) => t && lista.indexOf(t) === i)
    .join('\n');

/** Folha da OM. Planejada leva os itens do plano; não planejada leva o motivo e linhas em branco para o técnico. */
export function gerarPdfOrdem(om: OrdemManutDetalhe): jsPDF {
  const doc = new jsPDF({ orientation: om.planejada ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  cabecalho(doc, `Ordem de Manutenção ${numeroOM(om.num_Ordem)}`, [
    ['Máquina', `${om.num_Ident} - ${om.descricao_Portug}`, 'Situação', om.descricao_Situacao],
    ['Abertura', juntarDataHora(om.data_Abertura, om.hora_Abertura), 'Aberta por', om.aberto_Por ?? ''],
    om.planejada
      ? ['Plano', `${om.num_Plano} - ${om.descricao_Plano ?? ''} (rev. ${om.num_Revisao ?? ''})`, 'Técnico', om.nome_Tecnico ?? '']
      : ['Prioridade', rotulo(PRIORIDADES, om.prioridade_Atendimento), 'Técnico', om.nome_Tecnico ?? ''],
    [
      'Previsão início',
      juntarDataHora(om.data_Previsao_Inicio, om.hora_Previsao_Inicio),
      'Previsão término',
      juntarDataHora(om.data_Previsao_Termino, om.hora_Previsao_Termino),
    ],
  ]);

  if (om.planejada) {
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Atividades do plano'),
      head: [['Item', 'Atividade', 'Mín.', 'Máx.', 'Encontrado', 'Regulado', 'Materiais', 'Funcionário', 'Data', 'Início', 'Fim']],
      body: om.itens.map((i) => [
        String(i.num_Item),
        descricaoDoItem(i),
        valorMedida(i.valor_Regulagem_Min),
        valorMedida(i.valor_Regulagem_Max),
        '',
        '',
        materiaisDoItem(i),
        '',
        '',
        '',
        '',
      ]),
      bodyStyles: { minCellHeight: 11 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'right' },
        2: { cellWidth: 14, halign: 'right' },
        3: { cellWidth: 14, halign: 'right' },
        4: { cellWidth: 20 },
        5: { cellWidth: 17 },
        6: { cellWidth: 52 },
        7: { cellWidth: 34 },
        8: { cellWidth: 19 },
        9: { cellWidth: 14 },
        10: { cellWidth: 14 },
      },
      rowPageBreak: 'avoid',
    });
    if (om.observacao_Plano) texto(doc, 'Observação do plano', om.observacao_Plano);
  } else {
    texto(doc, 'Motivo da abertura', om.motivo_Abertura ?? '', 12);
    autoTable(doc, {
      ...estilo,
      startY: secao(doc, 'Serviços executados', 80),
      head: [['Atividade', 'Funcionário', 'Data', 'Início', 'Fim']],
      body: Array.from({ length: 8 }, () => ['', '', '', '', '']),
      bodyStyles: { minCellHeight: 9 },
      columnStyles: { 1: { cellWidth: 45 }, 2: { cellWidth: 22 }, 3: { cellWidth: 16 }, 4: { cellWidth: 16 } },
    });
  }

  autoTable(doc, {
    ...estilo,
    startY: secao(doc, 'Materiais utilizados', 45),
    head: [['Código', 'Descrição', 'Lote', 'Quantidade', 'Unid.']],
    body: Array.from({ length: 4 }, () => ['', '', '', '', '']),
    bodyStyles: { minCellHeight: 8 },
    columnStyles: { 0: { cellWidth: 32 }, 2: { cellWidth: 28 }, 3: { cellWidth: 26 }, 4: { cellWidth: 14 } },
  });
  texto(doc, 'Observações', om.observacao_Ordem ?? '', 16);
  autoTable(doc, {
    ...estilo,
    startY: secao(doc, 'Encerramento', 22),
    head: [['Saída da máquina', 'Retorno da máquina', 'Encerrado em', 'Visto']],
    body: [['____/____/______  ____:____', '____/____/______  ____:____', '____/____/______  ____:____', '']],
    bodyStyles: { minCellHeight: 12, valign: 'middle' },
    columnStyles: { 0: { cellWidth: 45 }, 1: { cellWidth: 45 }, 2: { cellWidth: 45 } },
  });
  rodape(doc);
  return doc;
}

const turnosDoItem = (i: PlanoItem) =>
  [i.turno_Normal && 'Único', i.turno_A && '1', i.turno_B && '2', i.turno_C && '3'].filter(Boolean).join(', ');

export function gerarPdfPlano(plano: PlanoManutDetalhe): jsPDF {
  const rotineiro = plano.tipo_Plano === 2;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  cabecalho(doc, `Plano de Manutenção ${plano.num_Plano}`, [
    ['Material', `${plano.codigo_Material} - ${plano.descricao_Portug}`, 'Situação', plano.descricao_Situacao],
    ['Tipo de plano', plano.descricao_Plano, 'Revisão', `${plano.num_Revisao} de ${plano.data_Plano}`],
    ['Tempo previsto', `${numero(plano.qtd_Horas_Manut, 2)} h`, 'Créditos de uso', numero(plano.creditos_Uso, 0)],
  ]);
  autoTable(doc, {
    ...estilo,
    startY: secao(doc, 'Atividades do plano'),
    head: [rotineiro ? ['Item', 'Atividade', 'Turnos', 'Posição', 'Materiais'] : ['Item', 'Atividade', 'Mín.', 'Máx.', 'Obrigatório', 'Materiais']],
    body: plano.itens.map((i) =>
      rotineiro
        ? [String(i.num_Item), descricaoDoItem(i), turnosDoItem(i), rotulo(POSICOES, i.posicao_Item), materiaisDoItem(i)]
        : [
            String(i.num_Item),
            descricaoDoItem(i),
            valorMedida(i.valor_Regulagem_Min),
            valorMedida(i.valor_Regulagem_Max),
            i.apont_Controlado ? 'Sim' : 'Não',
            materiaisDoItem(i),
          ],
    ),
    columnStyles: { 0: { cellWidth: 11, halign: 'right' } },
    rowPageBreak: 'avoid',
  });
  if (plano.observacao_Plano) texto(doc, 'Observação do plano', plano.observacao_Plano);
  rodape(doc);
  return doc;
}
