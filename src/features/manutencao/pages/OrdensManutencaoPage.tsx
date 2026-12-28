import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IoAddOutline, IoCloseCircleOutline, IoFilterOutline, IoLockClosedOutline, IoLockOpenOutline, IoPrintOutline, IoRefreshOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { obterUsuariosTransacoesSistemaAcaoCall } from '../../../services/apiCalls';
import { GlobalConfig } from '../../../services/globalConfig';
import {
  alterarSituacaoOrdemManut,
  listarOrdensManut,
  obterOrdemManut,
  type AcaoOrdemManut,
  type OrdemManutLinha,
} from '../../../services/manutencaoApi';
import { Abas, BotaoLinha, BotaoTopo, ConfirmacaoPopup, EstadoLista, PaginaModulo, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { NovaOrdemModal } from '../components/NovaOrdemModal';
import { OrdemManutencaoModal } from '../components/OrdemManutencaoModal';
import { useManutencaoApoio } from '../hooks/useManutencaoApoio';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { instante, juntarDataHora, mensagemErro, validarPeriodo } from '../../../utils/moduloUtils';
import { SITUACOES_ORDEM, numeroOM, opcoesEquipamentos, opcoesTecnicos } from '../utils/manutencaoUtils';

type AbaLista = '' | 'C' | 'P';
const ABAS = [
  { id: '' as AbaLista, label: 'Todas' },
  { id: 'C' as AbaLista, label: 'Corretivas' },
  { id: 'P' as AbaLista, label: 'Planejadas' },
];

type Campo = 'prioridade' | 'ordem' | 'maquina' | 'abertura' | 'previsao';
const CAMPOS: Record<Campo, (o: OrdemManutLinha) => string | number> = {
  prioridade: (o) => o.prioridade_Atendimento ?? 0,
  ordem: (o) => o.num_Ordem,
  maquina: (o) => `${o.num_Ident} ${o.descricao_Portug}`,
  abertura: (o) => instante(o.data_Abertura, o.hora_Abertura),
  previsao: (o) => instante(o.data_Previsao_Inicio, o.hora_Previsao_Inicio),
};
const COLUNAS: Array<{ field: Campo; label: string }> = [
  { field: 'prioridade', label: 'Prioridade' },
  { field: 'ordem', label: 'OM' },
  { field: 'maquina', label: 'Máquina' },
  { field: 'abertura', label: 'Abertura' },
  { field: 'previsao', label: 'Previsão' },
];

const FILTRO_INICIAL = { situacoes: '0,1,2', numOrdem: '', numIdent: '', numTecnico: '', dataDe: '', dataAte: '' };
const TOM_PRIORIDADE = { 1: 'neutral', 2: 'warning', 3: 'danger' } as const;

export function OrdensManutencaoPage() {
  const { showToast } = useToast();
  const { apoio } = useManutencaoApoio();
  const [params, setParams] = useSearchParams();
  const [aba, setAba] = useState<AbaLista>('');
  const [linhas, setLinhas] = useState<OrdemManutLinha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState(FILTRO_INICIAL);
  const [rascunho, setRascunho] = useState(FILTRO_INICIAL);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [novaAberta, setNovaAberta] = useState(false);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [selecionada, setSelecionada] = useState<number | null>(() => Number(params.get('om')) || null);
  const { busca, setBusca, campo, direcao, ordenar, visiveis } = useOrdenacao(linhas, CAMPOS, 'prioridade', 'desc');

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setLinhas(await listarOrdensManut({ tipo: aba, ...filtro }));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
      setLinhas([]);
    } finally {
      setCarregando(false);
    }
  }, [aba, filtro, showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const aplicarFiltros = () => {
    if (rascunho.dataDe || rascunho.dataAte) {
      const erro = validarPeriodo(rascunho.dataDe, rascunho.dataAte);
      if (erro) {
        showToast(erro, 'error');
        return;
      }
    }
    setFiltro(rascunho);
    setFiltrosAbertos(false);
  };

  const abrirNova = async () => {
    try {
      const resp = await obterUsuariosTransacoesSistemaAcaoCall(GlobalConfig.getBaseUrl(), GlobalConfig.getJwToken(), GlobalConfig.getUsuario(), '25', '13');
      if (!resp.succeeded) {
        showToast('Você não possui permissão para incluir manutenção.', 'error');
        return;
      }
      setNovaAberta(true);
    } catch (e) {
      showToast(mensagemErro(e, 'Erro ao validar permissão para inclusão.'), 'error');
    }
  };

  const imprimir = async (num: number) => {
    try {
      const { gerarPdfOrdem } = await import('../utils/impressaoManutencao');
      gerarPdfOrdem(await obterOrdemManut(num)).save(`om-${numeroOM(num)}.pdf`);
      await alterarSituacaoOrdemManut(num, 'imprimir');
      showToast('PDF da ordem de manutenção gerado com sucesso.', 'success');
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar o PDF da ordem de manutenção.'), 'error');
    }
  };

  const confirmarAcao = (acao: AcaoOrdemManut, titulo: string, pergunta: string, botao: string, num: number, tom?: 'danger' | 'warning') =>
    setConfirmacao({
      titulo,
      pergunta,
      botao,
      tom,
      acao: async () => {
        try {
          showToast((await alterarSituacaoOrdemManut(num, acao)).message, 'success');
          await carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  const fechar = () => {
    setSelecionada(null);
    if (params.has('om')) setParams({}, { replace: true });
  };

  return (
    <PaginaModulo titulo="Ordens de Manutenção" descricao="Abertura, apontamento e encerramento de ordens em um só lugar.">
      <section className="clientes-panel list-layout-panel">
        <Abas abas={ABAS} ativa={aba} onChange={setAba} rotulo="Tipo de manutenção" />
        <TopoLista titulo="Total de ordens" resumo={`${visiveis.length} encontradas`}>
          <ListSearchField value={busca} onChange={setBusca} mobileLabel="Ordens de Manutenção" placeholder="Pesquisar OM, máquina ou motivo" />
          <BotaoTopo
            titulo="Filtros"
            icone={<IoFilterOutline size={16} />}
            onClick={() => {
              setRascunho(filtro);
              setFiltrosAbertos(true);
            }}
          />
          <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
          <BotaoTopo titulo="Nova ordem" primario icone={<IoAddOutline size={16} />} onClick={() => void abrirNova()} />
        </TopoLista>

        <EstadoLista carregando={carregando} textoCarregando="Carregando ordens de manutenção..." vazio={visiveis.length === 0} textoVazio="Nenhuma ordem de manutenção encontrada.">
          <div className="data-cards-region">
            <DataListSortBar options={COLUNAS} active={campo} direction={direcao} onSort={ordenar} />
            <DataList ariaLabel="Ordens de manutenção">
              {visiveis.map((o) => {
                const aberta = [0, 1, 2].includes(o.situacao_Ordem);
                return (
                  <DataListItem
                    key={o.num_Ordem}
                    code={`OM ${numeroOM(o.num_Ordem)}`}
                    title={`${o.num_Ident} - ${o.descricao_Portug}`}
                    subtitle={o.planejada ? (o.descricao_Plano ?? undefined) : (o.motivo_Abertura ?? undefined)}
                    details={[
                      { label: 'Abertura', value: juntarDataHora(o.data_Abertura, o.hora_Abertura) },
                      o.planejada ? { label: 'Previsão', value: juntarDataHora(o.data_Previsao_Inicio, o.hora_Previsao_Inicio) } : null,
                      o.nome_Tecnico ? { label: 'Técnico', value: o.nome_Tecnico } : null,
                      o.qtd_Apontamentos ? { label: 'Apontamentos', value: o.qtd_Apontamentos } : null,
                      { label: 'Máquina', value: o.descricao_Situacao_Uso },
                    ]}
                    status={
                      <>
                        {o.prioridade ? <StatusBadge tone={TOM_PRIORIDADE[o.prioridade_Atendimento as 1 | 2 | 3] ?? 'neutral'}>{o.prioridade}</StatusBadge> : null}
                        <StatusBadge label={o.descricao_Situacao} tone={o.situacao_Ordem === 6 || o.situacao_Ordem === 8 ? 'success' : undefined} />
                      </>
                    }
                    onOpen={() => setSelecionada(o.num_Ordem)}
                    actions={
                      <>
                        <BotaoLinha titulo="Imprimir" icone={<IoPrintOutline size={16} />} onClick={() => void imprimir(o.num_Ordem).then(carregar)} />
                        {aberta && o.situacao_Uso === 0 ? (
                          <BotaoLinha
                            titulo="Bloquear máquina"
                            icone={<IoLockClosedOutline size={16} />}
                            onClick={() => confirmarAcao('bloquear', 'Bloquear máquina', `Deseja bloquear a máquina ${o.num_Ident} para uso?`, 'Sim, bloquear', o.num_Ordem, 'warning')}
                          />
                        ) : null}
                        {aberta && o.situacao_Uso === 1 ? (
                          <BotaoLinha
                            titulo="Liberar máquina"
                            icone={<IoLockOpenOutline size={16} />}
                            onClick={() =>
                              confirmarAcao('liberar', 'Liberar máquina', `Deseja liberar a máquina ${o.num_Ident} para uso com a ordem ainda em aberto?`, 'Sim, liberar', o.num_Ordem)
                            }
                          />
                        ) : null}
                        {aberta && o.qtd_Apontamentos === 0 ? (
                          <BotaoLinha
                            titulo="Cancelar ordem"
                            perigo
                            icone={<IoCloseCircleOutline size={16} />}
                            onClick={() => confirmarAcao('cancelar', 'Cancelar ordem', `Deseja realmente cancelar a ordem ${numeroOM(o.num_Ordem)}?`, 'Sim, cancelar', o.num_Ordem, 'danger')}
                          />
                        ) : null}
                      </>
                    }
                  />
                );
              })}
            </DataList>
          </div>
        </EstadoLista>
      </section>

      <AdvancedFiltersPanel open={filtrosAbertos} onClose={() => setFiltrosAbertos(false)} onApply={aplicarFiltros}>
        <div className="form-grid-2">
          <label>
            <span>Situação</span>
            <SearchableSelect value={rascunho.situacoes} onChange={(v) => setRascunho((f) => ({ ...f, situacoes: v }))} options={SITUACOES_ORDEM} enableSearch={false} ariaLabel="Situação" />
          </label>
          <label>
            <span>Número da OM</span>
            <input inputMode="numeric" value={rascunho.numOrdem} onChange={(e) => setRascunho((f) => ({ ...f, numOrdem: e.target.value.replace(/\D/g, '') }))} placeholder="Ex: 123" />
          </label>
          <label>
            <span>Máquina ou equipamento</span>
            <SearchableSelect
              value={rascunho.numIdent}
              onChange={(v) => setRascunho((f) => ({ ...f, numIdent: v }))}
              options={[{ value: '', label: 'Todas' }, ...opcoesEquipamentos(apoio.equipamentos)]}
              ariaLabel="Máquina ou equipamento"
            />
          </label>
          <label>
            <span>Técnico</span>
            <SearchableSelect
              value={rascunho.numTecnico}
              onChange={(v) => setRascunho((f) => ({ ...f, numTecnico: v }))}
              options={[{ value: '', label: 'Todos' }, ...opcoesTecnicos(apoio)]}
              ariaLabel="Técnico"
            />
          </label>
          <label>
            <span>Data início</span>
            <CustomDatePicker value={rascunho.dataDe} onChange={(v) => setRascunho((f) => ({ ...f, dataDe: v }))} />
          </label>
          <label>
            <span>Data fim</span>
            <CustomDatePicker value={rascunho.dataAte} onChange={(v) => setRascunho((f) => ({ ...f, dataAte: v }))} />
          </label>
        </div>
      </AdvancedFiltersPanel>

      {novaAberta ? (
        <NovaOrdemModal
          apoio={apoio}
          onClose={() => setNovaAberta(false)}
          onAberta={(num) => {
            setNovaAberta(false);
            setSelecionada(num);
            void carregar();
          }}
        />
      ) : null}
      {selecionada ? (
        <OrdemManutencaoModal key={selecionada} numOrdem={selecionada} apoio={apoio} onClose={fechar} onAlterada={() => void carregar()} onImprimir={imprimir} />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </PaginaModulo>
  );
}
