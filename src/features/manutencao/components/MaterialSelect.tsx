import { PesquisaMaterial } from '../../../components/ModuloUi';
import { pesquisarMateriaisManut, type MaterialManut } from '../../../services/manutencaoApi';

export function MaterialSelect(props: { value: string; descricao?: string; onChange: (material: MaterialManut) => void; disabled?: boolean; className?: string }) {
  return <PesquisaMaterial {...props} pesquisar={pesquisarMateriaisManut} />;
}
