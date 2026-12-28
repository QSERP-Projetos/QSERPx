import { useMemo, useState } from 'react';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { compareSortNumber, compareSortText, sortByComparator, type SortDirection } from '../../../utils/tableSort';

/** Pesquisa + ordenação das listas do módulo. Cada campo diz de onde sai o valor comparado. */
export function useOrdenacao<T, F extends string>(
  linhas: T[],
  campos: Record<F, (linha: T) => string | number>,
  inicial: NoInfer<F>,
  direcaoInicial: SortDirection = 'asc',
) {
  const [busca, setBusca] = useState('');
  const [campo, setCampo] = useState<F>(inicial);
  const [direcao, setDirecao] = useState<SortDirection>(direcaoInicial);

  const ordenar = (novo: F) => {
    if (novo === campo) setDirecao((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setCampo(novo);
      setDirecao('asc');
    }
  };

  const visiveis = useMemo(() => {
    const valor = campos[campo];
    return sortByComparator(filterListByTerm(linhas, busca), direcao, (a, b) => {
      const va = valor(a);
      const vb = valor(b);
      return typeof va === 'number' ? compareSortNumber(va, vb) : compareSortText(va, vb);
    });
    // `campos` é declarado fora dos componentes e não muda.
  }, [linhas, busca, campo, direcao, campos]);

  return { busca, setBusca, campo, direcao, ordenar, visiveis };
}
