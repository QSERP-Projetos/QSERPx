import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../../../contexts/ToastContext';
import { mensagemErro } from '../../../utils/moduloUtils';

/** Carrega ao abrir e sempre que `buscar` mudar. Resposta atrasada de um filtro antigo é descartada. */
export function useDadosCusto<T>(buscar: (() => Promise<T>) | null, vazio: T) {
  const { showToast } = useToast();
  const [dados, setDados] = useState(vazio);
  const [carregando, setCarregando] = useState(Boolean(buscar));
  const inicial = useRef(vazio);
  const pedido = useRef(0);

  const carregar = useCallback(async () => {
    const atual = ++pedido.current;
    if (!buscar) {
      setDados(inicial.current);
      setCarregando(false);
      return;
    }
    setCarregando(true);
    try {
      const resposta = await buscar();
      if (atual === pedido.current) setDados(resposta);
    } catch (e) {
      if (atual !== pedido.current) return;
      setDados(inicial.current);
      showToast(mensagemErro(e), 'error');
    } finally {
      if (atual === pedido.current) setCarregando(false);
    }
  }, [buscar, showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { dados, carregando, carregar };
}
