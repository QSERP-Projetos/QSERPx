import { useCallback, useState } from 'react';
import { IoCopyOutline, IoCreateOutline, IoDownloadOutline, IoFilterOutline, IoRefreshOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { Abas, BotaoLinha, BotaoTopo, EstadoLista, PaginaModulo, TopoLista } from '../../../components/ModuloUi';
import { DataList, DataListItem } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { useFiltroPainel } from '../../../hooks/useFiltroPainel';
import { listarMarkups, listarTaxas, listarTiposCusto, salvarTipoCusto, type MarkupCliente, type TaxaCentro, type TipoCusto } from '../../../services/custoApi';
import { exportarPlanilha } from '../../../utils/exportarPlanilha';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { mensagemErro, numero } from '../../../utils/moduloUtils';
import { MarkupModal } from '../components/MarkupModal';
import { DuplicarTaxasModal, TaxaModal } from '../components/TaxaModal';
import { useDadosCusto } from '../hooks/useDadosCusto';
import { CAMPOS_MARKUP, custo, mascaraMes, mesAtual, mesValido } from '../utils/custoUtils';

type AbaTaxas = 'taxas' | 'tipos' | 'markups';
const TAXAS: TaxaCentro[] = [];
const TIPOS: TipoCusto[] = [];
const MARKUPS: MarkupCliente[] = [];

export function TaxasCustoPage() {
  const [aba, setAba] = useState<AbaTaxas>('taxas');
  return (
    <PaginaModulo titulo="Taxas e Parâmetros de Custo" descricao="Taxas dos centros de custo, custo por tipo de material e mark-up dos clientes.">
      <section className="clientes-panel list-layout-panel">
        <Abas
          abas={[
            { id: 'taxas', label: 'Taxas por centro de custo' },
            { id: 'tipos', label: 'Custo por tipo de material' },
            { id: 'markups', label: 'Mark-up do cliente' },
          ]}
          ativa={aba}
          onChange={setAba}
          rotulo="Parâmetros de custo"
        />
        {aba === 'taxas' ? <TaxasTab /> : aba === 'tipos' ? <TiposTab /> : <MarkupsTab />}
      </section>
    </PaginaModulo>
  );
}

function TaxasTab() {
  const { showToast } = useToast();
  const painel = useFiltroPainel(
    () => ({ mes: mesAtual() }),
    (f) => (mesValido(f.mes) ? null : 'Informe o mês no formato MM/AAAA.'),
  );
  const { filtro, setFiltro, rascunho, mudar } = painel;
  const { mes } = filtro;
  const [busca, setBusca] = useState('');
  const [popup, setPopup] = useState<{ centro: number } | 'duplicar' | null>(null);
  const buscar = useCallback(() => listarTaxas(mes), [mes]);
  const { dados, carregando, carregar } = useDadosCusto(buscar, TAXAS);
  const linhas = filterListByTerm(dados, busca);
  const centro = popup && popup !== 'duplicar' ? dados.find((c) => c.iD_CCusto === popup.centro) : undefined;
  const exportar = () =>
    exportarPlanilha(
      'taxas-centro-de-custo',
      'Taxas',
      linhas.map((t) => ({ Centro: t.codigo_CCusto, Descrição: t.descricao_CCusto, Vigência: t.mes_Ano ?? '', 'Mão de obra direta': t.taxa_MOD ?? 0, 'Mão de obra indireta': t.taxa_MOI ?? 0, 'Despesas gerais': t.taxa_DGF ?? 0, 'Depreciação da máquina': t.taxa_Deprec_Maq ?? 0, Total: t.total ?? 0 })),
    ).catch((e: unknown) => showToast(mensagemErro(e, 'Não foi possível gerar o arquivo.'), 'error'));

  return (
    <>
      <TopoLista titulo="Centros de custo" resumo={`${linhas.length} encontrados em ${mes}`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Centros de custo" placeholder="Pesquisar centro de custo" />
        <BotaoTopo titulo="Filtros" icone={<IoFilterOutline size={16} />} onClick={painel.abrir} />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
        <BotaoTopo titulo="Exportar para Excel" icone={<IoDownloadOutline size={16} />} onClick={() => void exportar()} disabled={linhas.length === 0} />
        <BotaoTopo titulo="Duplicar taxas para outro mês" primario icone={<IoCopyOutline size={16} />} onClick={() => setPopup('duplicar')} />
      </TopoLista>
      <EstadoLista carregando={carregando && dados.length === 0} textoCarregando="Carregando taxas..." vazio={linhas.length === 0} textoVazio="Nenhum centro de custo encontrado.">
        <DataList ariaLabel="Taxas por centro de custo">
          {linhas.map((t) => (
            <DataListItem
              key={t.iD_CCusto}
              code={t.codigo_CCusto}
              title={t.descricao_CCusto}
              subtitle={t.mes_Ano ? `Vigente desde ${t.mes_Ano}` : undefined}
              details={
                t.mes_Ano
                  ? [
                      { label: 'Mão de obra direta', value: custo(t.taxa_MOD) },
                      { label: 'Mão de obra indireta', value: custo(t.taxa_MOI) },
                      { label: 'Despesas gerais', value: custo(t.taxa_DGF) },
                      { label: 'Máquina', value: custo(t.taxa_Deprec_Maq) },
                    ]
                  : []
              }
              status={t.mes_Ano ? null : <StatusBadge tone="warning">Sem taxa</StatusBadge>}
              aside={t.total !== null ? <strong>{`${custo(t.total)}/h`}</strong> : null}
              actions={<BotaoLinha titulo="Taxas e histórico" icone={<IoCreateOutline size={16} />} onClick={() => setPopup({ centro: t.iD_CCusto })} />}
            />
          ))}
        </DataList>
      </EstadoLista>
      <AdvancedFiltersPanel open={painel.aberto} onClose={painel.fechar} onApply={painel.aplicar}>
        <div className="form-grid-2">
          <label>
            <span>Taxa vigente em</span>
            <input inputMode="numeric" placeholder="MM/AAAA" value={rascunho.mes} onChange={(e) => mudar({ mes: mascaraMes(e.target.value) })} />
          </label>
        </div>
      </AdvancedFiltersPanel>
      {centro ? <TaxaModal centro={centro} onClose={() => setPopup(null)} onAlterada={() => void carregar()} /> : null}
      {popup === 'duplicar' ? (
        <DuplicarTaxasModal
          mesOrigem={dados.find((c) => c.mes_Ano)?.mes_Ano ?? ''}
          onClose={() => setPopup(null)}
          onFeito={(novo) => {
            setPopup(null);
            if (novo === mes) void carregar();
            else setFiltro({ mes: novo });
          }}
        />
      ) : null}
    </>
  );
}

function TiposTab() {
  const { showToast } = useToast();
  const { dados, carregando, carregar } = useDadosCusto(listarTiposCusto, TIPOS);
  const [busca, setBusca] = useState('');
  const [salvando, setSalvando] = useState('');
  const linhas = filterListByTerm(dados, busca);
  const mudar = async (tipo: TipoCusto, valor: string) => {
    if (valor === String(tipo.tipo_Custo ?? '')) return;
    setSalvando(tipo.codigo);
    try {
      showToast((await salvarTipoCusto(tipo.codigo, Number(valor))).message, 'success');
      await carregar();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando('');
    }
  };
  return (
    <>
      <p className="modulo-ajuda">Define se a produção apontada entra no estoque pelo custo teórico (tempos do processo) ou pelo custo real (tempos apontados). A escolha é gravada na hora.</p>
      <TopoLista titulo="Tipos de material" resumo={`${linhas.length} encontrados`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Tipos de material" placeholder="Pesquisar tipo de material" />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
      </TopoLista>
      <EstadoLista carregando={carregando && dados.length === 0} textoCarregando="Carregando tipos de material..." vazio={linhas.length === 0} textoVazio="Nenhum tipo de material encontrado.">
        <DataList ariaLabel="Custo por tipo de material">
          {linhas.map((t) => (
            <DataListItem
              key={t.codigo}
              code={t.codigo}
              title={t.descricao_Tipo}
              aside={
                <SearchableSelect
                  value={String(t.tipo_Custo ?? '')}
                  onChange={(v) => void mudar(t, v)}
                  options={[
                    ...(t.tipo_Custo ? [] : [{ value: '', label: 'Não definido' }]),
                    { value: '1', label: 'Custo teórico' },
                    { value: '2', label: 'Custo real' },
                  ]}
                  enableSearch={false}
                  disabled={salvando === t.codigo}
                  ariaLabel={`Custo de ${t.descricao_Tipo}`}
                />
              }
            />
          ))}
        </DataList>
      </EstadoLista>
    </>
  );
}

function MarkupsTab() {
  const { dados, carregando, carregar } = useDadosCusto(listarMarkups, MARKUPS);
  const [busca, setBusca] = useState('');
  const [cliente, setCliente] = useState<MarkupCliente | null>(null);
  const linhas = filterListByTerm(dados, busca);
  return (
    <>
      <TopoLista titulo="Mark-up do cliente" resumo={`${dados.filter((c) => c.markup).length} de ${dados.length} clientes com mark-up`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Clientes" placeholder="Pesquisar cliente" />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
      </TopoLista>
      <EstadoLista carregando={carregando && dados.length === 0} textoCarregando="Carregando clientes..." vazio={linhas.length === 0} textoVazio="Nenhum cliente encontrado.">
        <DataList ariaLabel="Mark-up do cliente">
          {linhas.map((c) => (
            <DataListItem
              key={c.codigo_Cliente}
              code={String(c.codigo_Cliente)}
              title={c.nome_Fantasia}
              details={CAMPOS_MARKUP.map(({ campo, rotulo }) => (c.markup && c.markup[campo] ? { label: rotulo.replace(' (%)', ''), value: `${numero(c.markup[campo], 2)}%` } : null))}
              status={c.markup ? null : <StatusBadge tone="neutral">Sem mark-up</StatusBadge>}
              actions={<BotaoLinha titulo="Alterar mark-up" icone={<IoCreateOutline size={16} />} onClick={() => setCliente(c)} />}
            />
          ))}
        </DataList>
      </EstadoLista>
      {cliente ? (
        <MarkupModal
          cliente={cliente}
          clientes={dados}
          onClose={() => setCliente(null)}
          onSalvo={() => {
            setCliente(null);
            void carregar();
          }}
        />
      ) : null}
    </>
  );
}
