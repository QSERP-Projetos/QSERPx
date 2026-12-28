import { useState } from 'react';
import { AgendaTab } from '../components/AgendaTab';
import { CreditosTab } from '../components/CreditosTab';
import { Abas, PaginaManutencao } from '../components/ManutencaoUi';
import { useManutencaoApoio } from '../hooks/useManutencaoApoio';

type Aba = 'agenda' | 'creditos';

export function PlanejamentoManutencaoPage() {
  const { apoio } = useManutencaoApoio();
  const [aba, setAba] = useState<Aba>('agenda');
  return (
    <PaginaManutencao titulo="Planejamento de Manutenção" descricao="Agenda das manutenções e créditos de uso das máquinas.">
      <section className="clientes-panel list-layout-panel">
        <Abas
          abas={[
            { id: 'agenda', label: 'Agenda' },
            { id: 'creditos', label: 'Créditos de uso' },
          ]}
          ativa={aba}
          onChange={setAba}
          rotulo="Planejamento"
        />
        {aba === 'agenda' ? <AgendaTab apoio={apoio} /> : <CreditosTab apoio={apoio} />}
      </section>
    </PaginaManutencao>
  );
}
