import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GlobalConfig } from '../services/globalConfig';
import { formatarData, horaAtual } from './moduloUtils';

/** Cabeçalho, seções e rodapé iguais em todos os PDFs dos módulos migrados do Q4. */
export const MARGEM = 14;

type DocComTabela = jsPDF & { lastAutoTable?: { finalY: number } };
export const fimTabela = (doc: jsPDF) => (doc as DocComTabela).lastAutoTable?.finalY ?? 30;

export const estilo = {
  theme: 'grid' as const,
  styles: { fontSize: 8.2, cellPadding: 1.6, textColor: [17, 24, 39] as [number, number, number] },
  headStyles: { fillColor: [96, 104, 118] as [number, number, number], textColor: [255, 255, 255] as [number, number, number], fontStyle: 'bold' as const },
  margin: { left: MARGEM, right: MARGEM },
};

export const cabecalho = (doc: jsPDF, titulo: string, dados: string[][]) => {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(titulo, MARGEM, 14);
  doc.setFontSize(10);
  doc.text(GlobalConfig.getNomeEmpresa() || '', MARGEM, 20);
  const negrito = { fontStyle: 'bold' as const, cellWidth: 30 };
  autoTable(doc, { ...estilo, startY: 24, body: dados, columnStyles: { 0: negrito, 2: negrito } });
};

export const secao = (doc: jsPDF, titulo: string, minimo = 25) => {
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

export const texto = (doc: jsPDF, titulo: string, conteudo: string, alturaMinima = 0) => {
  autoTable(doc, {
    ...estilo,
    startY: secao(doc, titulo, alturaMinima + 10),
    body: [[conteudo]],
    bodyStyles: { minCellHeight: alturaMinima },
  });
};

export const rodape = (doc: jsPDF) => {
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
