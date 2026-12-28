import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../../contexts/ToastContext';
import { obterApoioManut, type ApoioManut } from '../../../services/manutencaoApi';
import { mensagemErro } from '../../../utils/moduloUtils';

const VAZIO: ApoioManut = {
  equipamentos: [],
  tecnicos: [],
  tipos_Plano: [],
  atividades: [],
  motivos_Retirada: [],
  parametros: { ratear_Periodo: false, validacao_Credito_Uso: false, separar_Material: false },
};

/** Máquinas, técnicos, tipos de plano, atividades, motivos e parâmetros em uma chamada só. */
export function useManutencaoApoio() {
  const { showToast } = useToast();
  const [apoio, setApoio] = useState<ApoioManut>(VAZIO);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      setApoio(await obterApoioManut());
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setCarregando(false);
    }
  }, [showToast]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  return { apoio, carregando, recarregar };
}
