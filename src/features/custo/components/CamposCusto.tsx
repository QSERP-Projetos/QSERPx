import type { ReactNode } from 'react';
import { PesquisaMaterial } from '../../../components/ModuloUi';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { pesquisarMateriaisManut, type MaterialManut } from '../../../services/manutencaoApi';
import type { Opcao } from '../../../utils/moduloUtils';

export function MaterialCustoSelect(props: { value: string; descricao?: string | null; onChange: (material: MaterialManut) => void; disabled?: boolean; className?: string; ariaLabel?: string }) {
  return <PesquisaMaterial {...props} pesquisar={pesquisarMateriaisManut} />;
}

export type MaterialFiltro = { codigo: string; descricao: string };
export const SEM_MATERIAL: MaterialFiltro = { codigo: '', descricao: '' };

/** Filtro de material; para voltar a todos, use LimparFiltros. */
export function FiltroMaterial({ valor, onChange, rotulo = 'Material' }: { valor: MaterialFiltro; onChange: (m: MaterialFiltro) => void; rotulo?: string }) {
  return (
    <label>
      <span>{rotulo}</span>
      <MaterialCustoSelect value={valor.codigo} descricao={valor.descricao} onChange={(m) => onChange({ codigo: m.codigo_Material, descricao: m.descricao_Portug })} ariaLabel={rotulo} />
    </label>
  );
}

export function FiltroData({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange: (v: string) => void }) {
  return (
    <label>
      <span>{rotulo}</span>
      <CustomDatePicker value={valor} onChange={onChange} />
    </label>
  );
}

export function FiltroOpcoes({ rotulo, valor, opcoes, onChange, todos = 'Todos', pesquisa = false }: { rotulo: string; valor: string; opcoes: Opcao[]; onChange: (v: string) => void; todos?: string | null; pesquisa?: boolean }) {
  return (
    <label>
      <span>{rotulo}</span>
      <SearchableSelect value={valor} onChange={onChange} options={todos === null ? opcoes : [{ value: '', label: todos }, ...opcoes]} enableSearch={pesquisa} ariaLabel={rotulo} />
    </label>
  );
}

export function Resumo({ titulo, linha, selos }: { titulo: string; linha?: ReactNode; selos?: ReactNode }) {
  return (
    <div className="modulo-resumo">
      <div>
        <strong>{titulo}</strong>
        {linha ? <p>{linha}</p> : null}
      </div>
      {selos ? <span className="modulo-resumo__selos">{selos}</span> : null}
    </div>
  );
}

/** Informações em linha separadas por ponto; cada uma em seu elemento para a tradução funcionar. */
export function Partes({ itens }: { itens: Array<string | null | undefined> }) {
  return (
    <span className="modulo-partes">
      {itens.filter(Boolean).map((texto) => (
        <span key={texto}>{texto}</span>
      ))}
    </span>
  );
}

export function LimparFiltros({ visivel, onClick }: { visivel: boolean; onClick: () => void }) {
  return visivel ? (
    <div className="form-grid-3__full modulo-acoes">
      <button type="button" className="secondary-button" onClick={onClick}>
        Limpar filtros
      </button>
    </div>
  ) : null;
}
