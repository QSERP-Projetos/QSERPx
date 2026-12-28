import { useState } from 'react';
import { CadastrosTab, ParametrosTab, type TipoCadastro } from '../components/CadastrosTab';
import { Abas, PaginaManutencao } from '../components/ManutencaoUi';
import { PlanosTab } from '../components/PlanosTab';
import { useManutencaoApoio } from '../hooks/useManutencaoApoio';

type Aba = 'planos' | TipoCadastro | 'parametros';

export function PlanosManutencaoPage() {
  const { apoio, carregando, recarregar } = useManutencaoApoio();
  const [aba, setAba] = useState<Aba>('planos');
  return (
    <PaginaManutencao titulo="Planos e Cadastros de Manutenção" descricao="Planos das máquinas e os cadastros que eles usam.">
      <section className="clientes-panel list-layout-panel">
        <Abas
          abas={[
            { id: 'planos', label: 'Planos' },
            { id: 'tipos', label: 'Tipos de plano' },
            { id: 'atividades', label: 'Atividades' },
            { id: 'motivos', label: 'Motivos de retirada' },
            { id: 'parametros', label: 'Parâmetros' },
          ]}
          ativa={aba}
          onChange={setAba}
          rotulo="Planos e cadastros"
        />
        {aba === 'planos' ? <PlanosTab apoio={apoio} /> : null}
        {aba === 'tipos' || aba === 'atividades' || aba === 'motivos' ? <CadastrosTab key={aba} tipo={aba} apoio={apoio} carregando={carregando} recarregar={recarregar} /> : null}
        {aba === 'parametros' ? carregando ? <p className="module-empty">Carregando parâmetros...</p> : <ParametrosTab apoio={apoio} recarregar={recarregar} /> : null}
      </section>
    </PaginaManutencao>
  );
}
