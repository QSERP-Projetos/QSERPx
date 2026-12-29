import { useCallback, useState } from 'react';
import { useToast } from '../contexts/ToastContext';

/** Estado do painel de filtros: o usuário mexe no rascunho e a consulta só muda ao clicar em Filtrar. */
export function useFiltroPainel<T extends object>(inicial: () => T, validar: (filtro: T) => string | null) {
  const { showToast } = useToast();
  const [filtro, setFiltro] = useState(inicial);
  const [rascunho, setRascunho] = useState(filtro);
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  const mudar = (parte: Partial<T>) => setRascunho((f) => ({ ...f, ...parte }));
  const abrir = () => {
    setRascunho(filtro);
    setAberto(true);
  };
  const aplicar = () => {
    const erro = validar(rascunho);
    if (erro) {
      showToast(erro, 'error');
      return;
    }
    setFiltro(rascunho);
    setAberto(false);
  };
  return { filtro, setFiltro, rascunho, mudar, aberto, abrir, fechar, aplicar };
}
