import type { ApoioCusto, Markup, MarkupEnvio } from '../../../services/custoApi';
import { baixarBlob, type Opcao } from '../../../utils/moduloUtils';

export const TAMANHO_MAXIMO_ARQUIVO = 10 * 1024 * 1024;
export const APOIO_VAZIO: ApoioCusto = { centros_Custo: [], unidades: [], tipos_Material: [], motivos: [], tipos_Movimento: [], lancamentos: [], cotacoes: [] };

/** "" vira nulo; aceita vírgula como separador decimal. */
export const paraNumero = (v: string): number | null => {
  const texto = v.trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (texto === '') return null;
  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
};
export const deNumero = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','));

/** Custos unitários precisam das quatro casas que o banco guarda. */
export const custo = (v: number | null | undefined) => Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const TIPOS_CUSTO: Opcao[] = [
  { value: '1', label: 'Custo médio' },
  { value: '2', label: 'Preço de compra' },
  { value: '3', label: 'Última compra' },
];

/** MM/yyyy do mês atual. */
export const mesAtual = () => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};
/** Põe a barra enquanto a pessoa digita o mês. */
export const mascaraMes = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 6);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
export const mesValido = (v: string) => /^(0[1-9]|1[0-2])\/\d{4}$/.test(v);

export type MarkupTexto = Record<keyof Markup, string>;
export const CAMPOS_MARKUP: Array<{ campo: keyof Markup; rotulo: string }> = [
  { campo: 'lucro', rotulo: 'Lucro (%)' },
  { campo: 'icms', rotulo: 'ICMS (%)' },
  { campo: 'pis', rotulo: 'PIS (%)' },
  { campo: 'cofins', rotulo: 'COFINS (%)' },
  { campo: 'frete', rotulo: 'Frete (%)' },
  { campo: 'desp_Financ', rotulo: 'Despesas financeiras (%)' },
  { campo: 'outros', rotulo: 'Outros (%)' },
];
export const markupTexto = (m: Markup | null): MarkupTexto => Object.fromEntries(CAMPOS_MARKUP.map(({ campo }) => [campo, deNumero(m ? m[campo] : 0)])) as MarkupTexto;
export const markupEnvio = (m: MarkupTexto): MarkupEnvio => Object.fromEntries(CAMPOS_MARKUP.map(({ campo }) => [campo, paraNumero(m[campo])])) as MarkupEnvio;

export const lerBase64 = (arquivo: File) =>
  new Promise<string>((resolve, reject) => {
    if (arquivo.size > TAMANHO_MAXIMO_ARQUIVO) {
      reject(new Error(`O arquivo ${arquivo.name} passa de 10 MB.`));
      return;
    }
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(',')[1] ?? '');
    leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    leitor.readAsDataURL(arquivo);
  });

/** Imagem abre em outra aba; o resto é baixado com o nome original. */
export const abrirArquivo = (blob: Blob, nome: string) => {
  if (!blob.type.startsWith('image/')) {
    baixarBlob(blob, nome);
    return;
  }
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
};
