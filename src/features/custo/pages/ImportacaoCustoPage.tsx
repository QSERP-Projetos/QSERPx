import { useCallback, useMemo, useState } from 'react';
import { IoAddOutline, IoCreateOutline, IoDownloadOutline, IoFilterOutline, IoPricetagsOutline, IoRefreshOutline, IoTrashOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { BotaoLinha, BotaoTopo, ConfirmacaoPopup, EstadoLista, PaginaModulo, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { useFiltroPainel } from '../../../hooks/useFiltroPainel';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { excluirImportacao, listarImportacoes, obterApoioCusto, type ProcessoImportacao } from '../../../services/custoApi';
import { exportarPlanilha } from '../../../utils/exportarPlanilha';
import { hoje, instante, mensagemErro, moeda, validarPeriodo } from '../../../utils/moduloUtils';
import { FiltroData, FiltroOpcoes } from '../components/CamposCusto';
import { ImportacaoModal } from '../components/ImportacaoModal';
import { TiposLancamentoModal } from '../components/TiposLancamentoModal';
import { useDadosCusto } from '../hooks/useDadosCusto';
import { APOIO_VAZIO } from '../utils/custoUtils';

const VAZIO: ProcessoImportacao[] = [];
const CAMPOS = { data: (p: ProcessoImportacao) => instante(p.data_Processo), codigo: (p: ProcessoImportacao) => p.codigo_Processo, fornecedor: (p: ProcessoImportacao) => p.fornecedor ?? '', valor: (p: ProcessoImportacao) => p.valor_Total };

export function ImportacaoCustoPage() {
  const { showToast } = useToast();
  const { dados: apoio, carregar: carregarApoio } = useDadosCusto(obterApoioCusto, APOIO_VAZIO);
  const painel = useFiltroPainel(
    () => ({ situacao: '', de: hoje(-365), ate: hoje() }),
    (f) => validarPeriodo(f.de, f.ate),
  );
  const { filtro, rascunho, mudar } = painel;
  const [popup, setPopup] = useState<{ id: number | null } | 'tipos' | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const buscar = useMemo(() => () => listarImportacoes({ situacao: filtro.situacao, data_De: filtro.de, data_Ate: filtro.ate }), [filtro]);
  const { dados, carregando, carregar } = useDadosCusto(buscar, VAZIO);
  const lista = useOrdenacao(dados, CAMPOS, 'data', 'desc');
  const fechar = useCallback(() => setPopup(null), []);
  const exportar = () =>
    exportarPlanilha(
      'processos-de-importacao',
      'Importação',
      lista.visiveis.map((p) => ({ Processo: p.codigo_Processo, Descrição: p.descricao_Processo ?? '', Pedido: p.num_Pedido, Fornecedor: p.fornecedor ?? '', Data: p.data_Processo, Rateio: p.data_Rateio, Situação: p.confirmado ? 'Confirmado' : 'Em elaboração', Lançamentos: p.valor_Total })),
    ).catch((e: unknown) => showToast(mensagemErro(e, 'Não foi possível gerar o arquivo.'), 'error'));
  const excluir = (p: ProcessoImportacao) =>
    setConfirmacao({
      titulo: 'Excluir processo',
      pergunta: `Deseja excluir o processo ${p.codigo_Processo}? Os lançamentos e os documentos dele também serão excluídos.`,
      botao: 'Excluir',
      andamento: 'Excluindo...',
      tom: 'danger',
      acao: async () => {
        try {
          showToast((await excluirImportacao(p.iD_Processo)).message, 'success');
          void carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  return (
    <PaginaModulo titulo="Processos de Importação" descricao="Lançamentos, documentos e rateio no custo médio dos materiais importados.">
      <section className="clientes-panel list-layout-panel">
        <TopoLista titulo="Processos" resumo={`${lista.visiveis.length} de ${filtro.de} a ${filtro.ate}`}>
          <ListSearchField value={lista.busca} onChange={lista.setBusca} mobileLabel="Processos" placeholder="Pesquisar processo, pedido ou fornecedor" />
          <BotaoTopo titulo="Filtros" icone={<IoFilterOutline size={16} />} onClick={painel.abrir} />
          <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
          <BotaoTopo titulo="Exportar para Excel" icone={<IoDownloadOutline size={16} />} onClick={() => void exportar()} disabled={lista.visiveis.length === 0} />
          <BotaoTopo titulo="Tipos de lançamento" icone={<IoPricetagsOutline size={16} />} onClick={() => setPopup('tipos')} />
          <BotaoTopo titulo="Novo processo" primario icone={<IoAddOutline size={16} />} onClick={() => setPopup({ id: null })} />
        </TopoLista>
        <EstadoLista carregando={carregando} textoCarregando="Carregando processos..." vazio={lista.visiveis.length === 0} textoVazio="Nenhum processo encontrado.">
          <div className="data-cards-region">
            <DataListSortBar
              options={[
                { field: 'data', label: 'Data' },
                { field: 'codigo', label: 'Processo' },
                { field: 'fornecedor', label: 'Fornecedor' },
                { field: 'valor', label: 'Valor' },
              ]}
              active={lista.campo}
              direction={lista.direcao}
              onSort={lista.ordenar}
            />
            <DataList ariaLabel="Processos de importação">
              {lista.visiveis.map((p) => (
                <DataListItem
                  key={p.iD_Processo}
                  code={p.codigo_Processo}
                  title={p.fornecedor ?? '-'}
                  subtitle={p.descricao_Processo ?? undefined}
                  details={[
                    { label: 'Pedido', value: p.num_Pedido },
                    { label: 'Data', value: p.data_Processo },
                    { label: 'Rateio', value: p.data_Rateio },
                    { label: 'Recebimentos', value: p.recebimentos },
                  ]}
                  status={<StatusBadge tone={p.confirmado ? 'success' : 'info'}>{p.confirmado ? 'Confirmado' : 'Em elaboração'}</StatusBadge>}
                  aside={<strong>{moeda(p.valor_Total)}</strong>}
                  actions={
                    <>
                      <BotaoLinha titulo="Abrir processo" icone={<IoCreateOutline size={16} />} onClick={() => setPopup({ id: p.iD_Processo })} />
                      {!p.confirmado ? <BotaoLinha titulo="Excluir processo" perigo icone={<IoTrashOutline size={16} />} onClick={() => excluir(p)} /> : null}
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
          <FiltroOpcoes
            rotulo="Situação"
            valor={rascunho.situacao}
            onChange={(v) => mudar({ situacao: v })}
            opcoes={[
              { value: '0', label: 'Em elaboração' },
              { value: '1', label: 'Confirmado' },
            ]}
          />
          <FiltroData rotulo="Data início" valor={rascunho.de} onChange={(v) => mudar({ de: v })} />
          <FiltroData rotulo="Data fim" valor={rascunho.ate} onChange={(v) => mudar({ ate: v })} />
        </div>
      </AdvancedFiltersPanel>
      {popup === 'tipos' ? <TiposLancamentoModal tipos={apoio.lancamentos} onClose={fechar} onAlterado={carregarApoio} /> : popup ? <ImportacaoModal key={popup.id ?? 'novo'} id={popup.id} tipos={apoio.lancamentos} onClose={fechar} onAlterado={() => void carregar()} /> : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </PaginaModulo>
  );
}
