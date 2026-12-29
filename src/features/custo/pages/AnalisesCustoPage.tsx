import { useCallback, useMemo, useState } from 'react';
import { IoAddOutline, IoCopyOutline, IoCreateOutline, IoDownloadOutline, IoFilterOutline, IoRefreshCircleOutline, IoRefreshOutline, IoSyncOutline, IoTrashOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { BotaoLinha, BotaoTopo, ConfirmacaoPopup, EstadoLista, PaginaModulo, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { useFiltroPainel } from '../../../hooks/useFiltroPainel';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { excluirAnalise, listarAnalises, listarMarkups, obterApoioCusto, type AnaliseResumo, type MarkupCliente } from '../../../services/custoApi';
import { exportarPlanilha } from '../../../utils/exportarPlanilha';
import { hoje, instante, mensagemErro, validarPeriodo } from '../../../utils/moduloUtils';
import { AnaliseModal } from '../components/AnaliseModal';
import { AtualizarAnalisesModal, DuplicarAnaliseModal } from '../components/AcoesAnaliseModal';
import { FiltroData, FiltroMaterial, FiltroOpcoes, LimparFiltros, SEM_MATERIAL } from '../components/CamposCusto';
import { useDadosCusto } from '../hooks/useDadosCusto';
import { APOIO_VAZIO, custo } from '../utils/custoUtils';

const LIMITE = 500;
const VAZIO: AnaliseResumo[] = [];
const MARKUPS: MarkupCliente[] = [];
const CAMPOS = { numero: (a: AnaliseResumo) => a.num_Analise_Custo, produto: (a: AnaliseResumo) => a.codigo_Produto, vigencia: (a: AnaliseResumo) => instante(a.data_Vigencia), preco: (a: AnaliseResumo) => a.preco_Com_Impostos };

export function AnalisesCustoPage() {
  const { showToast } = useToast();
  const { dados: apoio, carregando: carregandoApoio } = useDadosCusto(obterApoioCusto, APOIO_VAZIO);
  const { dados: markups } = useDadosCusto(listarMarkups, MARKUPS);
  const painel = useFiltroPainel(
    () => ({ material: SEM_MATERIAL, base: '1', de: hoje(-365), ate: hoje(365) }),
    (f) => validarPeriodo(f.de, f.ate),
  );
  const { filtro, rascunho, mudar } = painel;
  const [popup, setPopup] = useState<{ tipo: 'analise'; num: number | null } | { tipo: 'duplicar'; analise: AnaliseResumo } | { tipo: 'atualizar'; analise: AnaliseResumo | null } | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const produto = filtro.material.codigo;
  const buscar = useMemo(() => () => listarAnalises({ codigo_Produto: produto, data_De: filtro.de, data_Ate: filtro.ate, data_Base: filtro.base }), [filtro.ate, filtro.base, filtro.de, produto]);
  const { dados, carregando, carregar } = useDadosCusto(buscar, VAZIO);
  const lista = useOrdenacao(dados, CAMPOS, 'numero', 'desc');
  const fechar = useCallback(() => setPopup(null), []);

  const exportar = () =>
    exportarPlanilha(
      'analises-de-custo',
      'Análises',
      lista.visiveis.map((a) => ({
        Análise: a.num_Analise_Custo,
        Produto: a.codigo_Produto,
        Descrição: a.descricao_Portug ?? '',
        Cliente: a.cliente ?? '',
        Revisão: a.data_Revisao,
        Vigência: a.data_Vigencia,
        'Custo industrial': a.custo_Industrial,
        'Preço sem impostos': a.preco_Sem_Impostos,
        'Preço com impostos': a.preco_Com_Impostos,
      })),
    ).catch((e: unknown) => showToast(mensagemErro(e, 'Não foi possível gerar o arquivo.'), 'error'));
  const excluir = (a: AnaliseResumo) =>
    setConfirmacao({
      titulo: 'Excluir análise',
      pergunta: `Deseja excluir a análise ${a.num_Analise_Custo} do produto ${a.codigo_Produto}? Materiais, operações, taxas e investimentos dela também serão excluídos.`,
      botao: 'Excluir',
      andamento: 'Excluindo...',
      tom: 'danger',
      acao: async () => {
        try {
          showToast((await excluirAnalise(a.num_Analise_Custo)).message, 'success');
          void carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  return (
    <PaginaModulo titulo="Análise de Custo" descricao="Composição, processo, taxas e preço de venda de cada produto em um só lugar.">
      <section className="clientes-panel list-layout-panel">
        <TopoLista titulo="Análises" resumo={`${lista.visiveis.length} de ${filtro.de} a ${filtro.ate}`}>
          <ListSearchField value={lista.busca} onChange={lista.setBusca} mobileLabel="Análises" placeholder="Pesquisar produto ou cliente" />
          <BotaoTopo titulo="Filtros" icone={<IoFilterOutline size={16} />} onClick={painel.abrir} />
          <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
          <BotaoTopo titulo="Exportar para Excel" icone={<IoDownloadOutline size={16} />} onClick={() => void exportar()} disabled={lista.visiveis.length === 0} />
          <BotaoTopo titulo="Atualizar valores do período" icone={<IoRefreshCircleOutline size={16} />} onClick={() => setPopup({ tipo: 'atualizar', analise: null })} />
          <BotaoTopo titulo="Nova análise" primario icone={<IoAddOutline size={16} />} onClick={() => setPopup({ tipo: 'analise', num: null })} disabled={carregandoApoio} />
        </TopoLista>
        {dados.length === LIMITE ? <p className="modulo-aviso">A lista mostra as 500 análises mais recentes. Filtre pelo produto ou pelo período para ver as outras.</p> : null}

        <EstadoLista carregando={carregando} textoCarregando="Carregando análises..." vazio={lista.visiveis.length === 0} textoVazio="Nenhuma análise encontrada.">
          <div className="data-cards-region">
            <DataListSortBar
              options={[
                { field: 'numero', label: 'Análise' },
                { field: 'produto', label: 'Produto' },
                { field: 'vigencia', label: 'Vigência' },
                { field: 'preco', label: 'Preço' },
              ]}
              active={lista.campo}
              direction={lista.direcao}
              onSort={lista.ordenar}
            />
            <DataList ariaLabel="Análises de custo">
              {lista.visiveis.map((a) => (
                <DataListItem
                  key={a.num_Analise_Custo}
                  code={String(a.num_Analise_Custo)}
                  title={`${a.codigo_Produto} - ${a.descricao_Portug ?? ''}`}
                  subtitle={a.cliente ?? undefined}
                  details={[
                    { label: 'Vigência', value: a.data_Vigencia },
                    { label: 'Revisão', value: a.data_Revisao },
                    { label: 'Custo industrial', value: custo(a.custo_Industrial) },
                    { label: 'Sem impostos', value: custo(a.preco_Sem_Impostos) },
                    { label: 'Materiais', value: a.tipo_Custo },
                  ]}
                  status={a.produto_Novo ? <StatusBadge tone="info">Produto não cadastrado</StatusBadge> : null}
                  aside={<strong>{custo(a.preco_Com_Impostos)}</strong>}
                  actions={
                    <>
                      <BotaoLinha titulo="Abrir análise" icone={<IoCreateOutline size={16} />} onClick={() => setPopup({ tipo: 'analise', num: a.num_Analise_Custo })} disabled={carregandoApoio} />
                      <BotaoLinha titulo="Atualizar valores" icone={<IoSyncOutline size={16} />} onClick={() => setPopup({ tipo: 'atualizar', analise: a })} />
                      <BotaoLinha titulo="Duplicar análise" icone={<IoCopyOutline size={16} />} onClick={() => setPopup({ tipo: 'duplicar', analise: a })} />
                      <BotaoLinha titulo="Excluir análise" perigo icone={<IoTrashOutline size={16} />} onClick={() => excluir(a)} />
                    </>
                  }
                />
              ))}
            </DataList>
          </div>
        </EstadoLista>
      </section>
      <AdvancedFiltersPanel open={painel.aberto} onClose={painel.fechar} onApply={painel.aplicar}>
        <div className="form-grid-2">
          <FiltroMaterial rotulo="Produto" valor={rascunho.material} onChange={(m) => mudar({ material: m })} />
          <FiltroOpcoes
            rotulo="Período pela"
            valor={rascunho.base}
            onChange={(v) => mudar({ base: v })}
            todos={null}
            opcoes={[
              { value: '1', label: 'Data de vigência' },
              { value: '2', label: 'Data da revisão' },
            ]}
          />
          <FiltroData rotulo="Data início" valor={rascunho.de} onChange={(v) => mudar({ de: v })} />
          <FiltroData rotulo="Data fim" valor={rascunho.ate} onChange={(v) => mudar({ ate: v })} />
          <LimparFiltros visivel={Boolean(rascunho.material.codigo)} onClick={() => mudar({ material: SEM_MATERIAL })} />
        </div>
      </AdvancedFiltersPanel>
      {popup?.tipo === 'analise' ? <AnaliseModal key={popup.num ?? 'nova'} num={popup.num} apoio={apoio} markups={markups} onClose={fechar} onGravada={() => void carregar()} /> : null}
      {popup?.tipo === 'duplicar' ? (
        <DuplicarAnaliseModal
          analise={popup.analise}
          onClose={fechar}
          onFeito={(num) => {
            setPopup({ tipo: 'analise', num });
            void carregar();
          }}
        />
      ) : null}
      {popup?.tipo === 'atualizar' ? (
        <AtualizarAnalisesModal
          analise={popup.analise}
          onClose={fechar}
          onFeito={() => {
            setPopup(null);
            void carregar();
          }}
        />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </PaginaModulo>
  );
}
