import { useCallback, useEffect, useState } from 'react';
import { IoAddOutline, IoCopyOutline, IoPowerOutline, IoPrintOutline, IoRefreshOutline, IoTrashOutline } from 'react-icons/io5';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  alterarSituacaoPlanoManut,
  duplicarPlanoManut,
  excluirPlanoManut,
  listarPlanosManut,
  obterPlanoManut,
  type ApoioManut,
  type PlanoManutDetalhe,
  type PlanoManutLinha,
} from '../../../services/manutencaoApi';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { mensagemErro, numero } from '../../../utils/moduloUtils';
import { opcoesMateriaisMaquina, opcoesTipos } from '../utils/manutencaoUtils';
import { BotaoLinha, BotaoTopo, ConfirmacaoPopup, EstadoLista, Popup, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { PlanoModal } from './PlanoModal';

type Campo = 'maquina' | 'tipo' | 'plano';
const CAMPOS: Record<Campo, (p: PlanoManutLinha) => string | number> = {
  maquina: (p) => `${p.descricao_Portug} ${p.descricao_Plano} ${999 - p.num_Revisao}`,
  tipo: (p) => `${p.descricao_Plano} ${p.descricao_Portug}`,
  plano: (p) => p.num_Plano,
};

export function PlanosTab({ apoio }: { apoio: ApoioManut }) {
  const { showToast } = useToast();
  const [todos, setTodos] = useState<PlanoManutLinha[]>([]);
  const [verInativos, setVerInativos] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState<{ plano: PlanoManutDetalhe | null } | null>(null);
  const [duplicando, setDuplicando] = useState<PlanoManutLinha | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const { busca, setBusca, campo, direcao, ordenar, visiveis: filtrados } = useOrdenacao(todos, CAMPOS, 'maquina');
  const visiveis = verInativos ? filtrados : filtrados.filter((p) => p.situacao_Plano !== 9);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setTodos(await listarPlanosManut());
    } catch (e) {
      showToast(mensagemErro(e), 'error');
      setTodos([]);
    } finally {
      setCarregando(false);
    }
  }, [showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const abrir = async (num: number) => {
    try {
      setEditando({ plano: await obterPlanoManut(num) });
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };

  const imprimir = async (num: number) => {
    try {
      const { gerarPdfPlano } = await import('../utils/impressaoManutencao');
      gerarPdfPlano(await obterPlanoManut(num)).save(`plano-manutencao-${num}.pdf`);
      showToast('PDF do plano de manutenção gerado com sucesso.', 'success');
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar o PDF do plano de manutenção.'), 'error');
    }
  };

  const mudarSituacao = (p: PlanoManutLinha) => {
    const ativar = p.situacao_Plano !== 3;
    setConfirmacao({
      titulo: ativar ? 'Ativar plano' : 'Inativar plano',
      pergunta: ativar
        ? `Deseja ativar a revisão ${p.num_Revisao} do plano? Outra revisão ativa da mesma máquina e tipo será inativada.`
        : `Deseja inativar o plano ${p.num_Plano}?`,
      botao: ativar ? 'Sim, ativar' : 'Sim, inativar',
      tom: 'warning',
      acao: async () => {
        try {
          showToast((await alterarSituacaoPlanoManut(p.num_Plano, ativar)).message, 'success');
          await carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });
  };

  const excluir = async (p: PlanoManutLinha, confirmarCreditos: boolean) => {
    try {
      const resp = await excluirPlanoManut(p.num_Plano, confirmarCreditos);
      if (resp.confirmar) {
        // Espera o popup atual fechar antes de abrir o segundo aviso.
        window.setTimeout(
          () => setConfirmacao({ titulo: 'Confirmar exclusão', pergunta: resp.message, botao: 'Sim, excluir', andamento: 'Excluindo...', tom: 'danger', acao: () => excluir(p, true) }),
          0,
        );
        return;
      }
      showToast(resp.message, 'success');
      await carregar();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };

  return (
    <>
      <TopoLista titulo="Planos de manutenção" resumo={`${visiveis.length} encontrados`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Planos" placeholder="Pesquisar máquina, tipo ou plano" />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
        <BotaoTopo titulo="Novo plano" primario icone={<IoAddOutline size={16} />} onClick={() => setEditando({ plano: null })} />
      </TopoLista>
      <EstadoLista carregando={carregando} textoCarregando="Carregando planos de manutenção..." vazio={todos.length === 0} textoVazio="Nenhum plano de manutenção encontrado.">
        <div className="data-cards-region">
          <DataListSortBar
            options={[
              { field: 'maquina', label: 'Máquina' },
              { field: 'tipo', label: 'Tipo' },
              { field: 'plano', label: 'Plano' },
            ]}
            active={campo}
            direction={direcao}
            onSort={ordenar}
          >
            <label className="modulo-marcar-todas">
              <input type="checkbox" checked={verInativos} onChange={(e) => setVerInativos(e.target.checked)} />
              <span>Mostrar inativos</span>
            </label>
          </DataListSortBar>
          {visiveis.length === 0 ? (
            <p className="module-empty">Nenhum plano de manutenção encontrado.</p>
          ) : (
            <DataList ariaLabel="Planos de manutenção">
              {visiveis.map((p) => (
                <DataListItem
                  key={p.num_Plano}
                  code={`Plano ${p.num_Plano}`}
                  title={`${p.codigo_Material} - ${p.descricao_Portug}`}
                  subtitle={p.descricao_Plano}
                  details={[
                    { label: 'Revisão', value: `${p.num_Revisao} de ${p.data_Plano}` },
                    { label: 'Atividades', value: p.qtd_Itens },
                    { label: 'Tempo', value: `${numero(p.qtd_Horas_Manut, 2)} h` },
                    p.tipo_Plano === 1 ? { label: 'Créditos', value: numero(p.creditos_Uso, 0) } : null,
                  ]}
                  status={<StatusBadge label={p.descricao_Situacao} />}
                  onOpen={() => void abrir(p.num_Plano)}
                  actions={
                    <>
                      <BotaoLinha titulo="Imprimir" icone={<IoPrintOutline size={16} />} onClick={() => void imprimir(p.num_Plano)} />
                      <BotaoLinha titulo="Duplicar plano" icone={<IoCopyOutline size={16} />} onClick={() => setDuplicando(p)} />
                      <BotaoLinha titulo={p.situacao_Plano === 3 ? 'Inativar plano' : 'Ativar plano'} icone={<IoPowerOutline size={16} />} onClick={() => mudarSituacao(p)} />
                      <BotaoLinha
                        titulo="Excluir plano"
                        perigo
                        icone={<IoTrashOutline size={16} />}
                        onClick={() =>
                          setConfirmacao({
                            titulo: 'Confirmar exclusão',
                            pergunta: `Deseja realmente excluir o plano ${p.num_Plano}?`,
                            botao: 'Sim, excluir',
                            andamento: 'Excluindo...',
                            tom: 'danger',
                            acao: () => excluir(p, false),
                          })
                        }
                      />
                    </>
                  }
                />
              ))}
            </DataList>
          )}
        </div>
      </EstadoLista>
      {editando ? (
        <PlanoModal
          apoio={apoio}
          plano={editando.plano}
          planos={todos}
          onClose={() => setEditando(null)}
          onSalvo={() => {
            setEditando(null);
            void carregar();
          }}
        />
      ) : null}
      {duplicando ? (
        <DuplicarModal
          apoio={apoio}
          plano={duplicando}
          onClose={() => setDuplicando(null)}
          onDuplicado={(num) => {
            setDuplicando(null);
            void carregar();
            void abrir(num);
          }}
        />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

function DuplicarModal({ apoio, plano, onClose, onDuplicado }: { apoio: ApoioManut; plano: PlanoManutLinha; onClose: () => void; onDuplicado: (num: number) => void }) {
  const { showToast } = useToast();
  const [material, setMaterial] = useState(plano.codigo_Material);
  const [tipo, setTipo] = useState(String(plano.codigo_Tipo_Plano_Manut));
  const [salvando, setSalvando] = useState(false);

  const duplicar = async () => {
    setSalvando(true);
    try {
      const resp = await duplicarPlanoManut(plano.num_Plano, material, Number(tipo));
      showToast(resp.message, 'success');
      onDuplicado(resp.num_Plano);
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Popup titulo={`Duplicar plano ${plano.num_Plano}`} onClose={onClose} disabled={salvando}>
      <p className="modulo-ajuda">A cópia é criada em elaboração e abre em seguida para revisão.</p>
      <div className="form-grid-3">
        <label className="form-grid-3__span2">
          <span>Para o material *</span>
          <SearchableSelect value={material} onChange={setMaterial} options={opcoesMateriaisMaquina(apoio)} ariaLabel="Para o material" />
        </label>
        <label>
          <span>Para o tipo de plano *</span>
          <SearchableSelect value={tipo} onChange={setTipo} options={opcoesTipos(apoio, plano.tipo_Plano)} ariaLabel="Para o tipo de plano" />
        </label>
      </div>
      <footer className="modal-card__footer">
        <button type="button" className="primary-button" onClick={() => void duplicar()} disabled={salvando || !material || !tipo}>
          {salvando ? 'Duplicando...' : 'Duplicar'}
        </button>
        <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
          Cancelar
        </button>
      </footer>
    </Popup>
  );
}
