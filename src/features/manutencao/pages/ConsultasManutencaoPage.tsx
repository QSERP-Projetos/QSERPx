import { useCallback, useEffect, useRef, useState } from 'react';
import { IoCalculatorOutline, IoDownloadOutline, IoFilterOutline, IoRefreshOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DataList, DataListItem } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  alterarSituacaoOrdemManut,
  calcularCustosManut,
  listarAgendaMaquina,
  listarCustosManut,
  listarIndicadoresManut,
  listarOrdensManut,
  obterOrdemManut,
  type AgendaMaquina,
  type CustoManut,
  type IndicadorManut,
  type OrdemManutLinha,
} from '../../../services/manutencaoApi';
import { useFiltroPainel } from '../../../hooks/useFiltroPainel';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { Abas, BotaoTopo, ConfirmacaoPopup, EstadoLista, PaginaModulo, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { OrdemManutencaoModal, type AbaOrdem } from '../components/OrdemManutencaoModal';
import { useManutencaoApoio } from '../hooks/useManutencaoApoio';
import { hoje, instante, juntarDataHora, mensagemErro, moeda, numero, validarPeriodo } from '../../../utils/moduloUtils';
import { numeroOM, opcoesEquipamentos } from '../utils/manutencaoUtils';

type Aba = 'historico' | 'causa' | 'custos' | 'indicadores' | 'agenda';
const ABAS = [
  { id: 'historico' as Aba, label: 'Histórico' },
  { id: 'causa' as Aba, label: 'Causa raiz' },
  { id: 'custos' as Aba, label: 'Custos' },
  { id: 'indicadores' as Aba, label: 'Indicadores' },
  { id: 'agenda' as Aba, label: 'Agenda da máquina' },
];
const TITULOS: Record<Aba, string> = {
  historico: 'Histórico de manutenções',
  causa: 'Causa raiz e plano de ação',
  custos: 'Custo das manutenções',
  indicadores: 'Indicadores por máquina',
  agenda: 'Agenda da máquina',
};

type Dados = { aba: Aba; ordens: OrdemManutLinha[]; custos: CustoManut[]; indicadores: IndicadorManut[]; usaTurnos: boolean; agenda: AgendaMaquina[] };
const VAZIO = { ordens: [], custos: [], indicadores: [], usaTurnos: true, agenda: [] };

const horas = (v: number) => `${numero(v, 1)} h`;
const somar = (lista: CustoManut[], valor: (c: CustoManut) => number) => lista.reduce((t, c) => t + valor(c), 0);

function Resumo({ itens }: { itens: Array<{ rotulo: string; valor: string }> }) {
  return (
    <dl className="modulo-totais">
      {itens.map((i) => (
        <div key={i.rotulo}>
          <dt>{i.rotulo}</dt>
          <dd>{i.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Todas as consultas usam o mesmo período e a mesma máquina: trocar de aba não obriga a filtrar de novo. */
export function ConsultasManutencaoPage() {
  const { showToast } = useToast();
  const { apoio } = useManutencaoApoio();
  const [aba, setAba] = useState<Aba>('historico');
  const painel = useFiltroPainel(
    () => ({ de: hoje(-90), ate: hoje(), ident: '' }),
    (f) => validarPeriodo(f.de, f.ate),
  );
  const { filtro, rascunho, mudar } = painel;
  const [busca, setBusca] = useState('');
  const [dados, setDados] = useState<Dados>({ aba: 'historico', ...VAZIO });
  const [carregando, setCarregando] = useState(true);
  const [selecionada, setSelecionada] = useState<{ num: number; aba: AbaOrdem } | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const pedido = useRef(0);

  const precisaMaquina = aba === 'agenda';
  const faltaMaquina = precisaMaquina && !filtro.ident;

  const carregar = useCallback(async () => {
    const atual = ++pedido.current;
    if (faltaMaquina) {
      setDados({ aba, ...VAZIO });
      setCarregando(false);
      return;
    }
    setCarregando(true);
    const { de, ate, ident } = filtro;
    try {
      const novo: Dados = { aba, ...VAZIO };
      if (aba === 'historico' || aba === 'causa') {
        const ordens = await listarOrdensManut({ dataDe: de, dataAte: ate, numIdent: ident, situacoes: aba === 'causa' ? '0,1,2,6,8' : '' });
        // Causa raiz só interessa em corretiva ou em ordem que já tenha causa ou ação registrada.
        novo.ordens = aba === 'causa' ? ordens.filter((o) => !o.planejada || o.descricao_Problema || o.descricao_Plano_Acao) : ordens;
      } else if (aba === 'custos') novo.custos = await listarCustosManut(de, ate, ident);
      else if (aba === 'indicadores') {
        const resp = await listarIndicadoresManut(de, ate, ident);
        novo.indicadores = resp.linhas;
        novo.usaTurnos = resp.usa_Turnos;
      } else novo.agenda = await listarAgendaMaquina(ident, de, ate);
      if (atual === pedido.current) setDados(novo);
    } catch (e) {
      if (atual !== pedido.current) return;
      showToast(mensagemErro(e), 'error');
      setDados({ aba, ...VAZIO });
    } finally {
      if (atual === pedido.current) setCarregando(false);
    }
  }, [aba, faltaMaquina, filtro, showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  // Enquanto a aba nova não respondeu, os dados na memória ainda são da anterior.
  const pronto = dados.aba === aba ? dados : { aba, ...VAZIO };
  const ordens = filterListByTerm(pronto.ordens, busca);
  const custos = filterListByTerm(pronto.custos, busca);
  const indicadores = filterListByTerm(pronto.indicadores, busca);
  const agenda = filterListByTerm(pronto.agenda, busca);
  const total = { historico: ordens, causa: ordens, custos, indicadores, agenda }[aba].length;

  const imprimir = async (num: number) => {
    try {
      const { gerarPdfOrdem } = await import('../utils/impressaoManutencao');
      gerarPdfOrdem(await obterOrdemManut(num)).save(`om-${numeroOM(num)}.pdf`);
      await alterarSituacaoOrdemManut(num, 'imprimir');
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar o PDF da ordem de manutenção.'), 'error');
    }
  };

  const linhasPlanilha = (): Array<Record<string, string | number>> => {
    if (aba === 'custos')
      return custos.map((c) => ({
        Tipo: c.tipo_Manutencao,
        Documento: c.documento,
        Máquina: c.num_Ident,
        Descrição: c.descricao_Portug,
        Atividade: c.descricao_Atividade ?? '',
        Plano: c.descricao_Plano ?? '',
        Técnico: c.nome_Tecnico ?? '',
        Início: c.data_Inicio,
        Fim: c.data_Fim,
        Materiais: c.custo_Materiais,
        Total: c.custo_Total,
      }));
    if (aba === 'indicadores')
      return indicadores.map((i) => ({
        Máquina: i.num_Ident,
        Descrição: i.descricao_Portug,
        'Tempo total (h)': i.tempo_Total,
        'Disponível (h)': i.tempo_Disponivel,
        'Disponível (%)': i.perc_Disponivel,
        'Reparos (h)': i.tempo_Reparos,
        'Qtd. reparos': i.qtd_Reparos,
        'Falha (%)': i.perc_Falha,
        'Planejado (h)': i.tempo_Planejado,
        'MTBF (h)': i.mtbf,
        'MTTR (h)': i.mttr,
      }));
    if (aba === 'agenda')
      return agenda.map((a) => ({ Início: juntarDataHora(a.data_De, a.hora_De), Fim: juntarDataHora(a.data_Ate, a.hora_Ate), Tipo: a.descricao, Plano: a.descricao_Plano ?? '' }));
    return ordens.map((o) => ({
      OM: o.num_Ordem,
      Máquina: o.num_Ident,
      Descrição: o.descricao_Portug,
      Tipo: o.planejada ? 'Planejada' : 'Corretiva',
      Situação: o.descricao_Situacao,
      Abertura: juntarDataHora(o.data_Abertura, o.hora_Abertura),
      Motivo: o.motivo_Abertura ?? o.descricao_Plano ?? '',
      Técnico: o.nome_Tecnico ?? '',
      'Espera (h)': o.horas_Para_Inicio ?? '',
      'Manutenção (h)': o.horas_Manutencao ?? '',
      Custo: o.custo_Total ?? 0,
      'Causa raiz': o.descricao_Problema ?? '',
      'Plano de ação': o.descricao_Plano_Acao ?? '',
      Prazo: o.data_Prazo_Acao,
      Responsável: o.responsavel_Acao ?? '',
    }));
  };

  const exportar = async () => {
    try {
      const XLSX = await import('xlsx');
      const livro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet(linhasPlanilha()), 'Manutenção');
      XLSX.writeFile(livro, `manutencao-${aba}.xlsx`);
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar a planilha.'), 'error');
    }
  };

  const recalcular = () =>
    setConfirmacao({
      titulo: 'Calcular custos',
      pergunta: `Deseja recalcular o custo das manutenções de ${filtro.de} a ${filtro.ate}? O custo digitado de serviço externo é mantido.`,
      botao: 'Sim, calcular',
      andamento: 'Calculando...',
      tom: 'warning',
      acao: async () => {
        try {
          showToast((await calcularCustosManut(filtro.de, filtro.ate)).message, 'success');
          await carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  const atrasada = (o: OrdemManutLinha) => Boolean(o.data_Prazo_Acao) && [0, 1, 2].includes(o.situacao_Ordem) && instante(o.data_Prazo_Acao) < instante(hoje());

  return (
    <PaginaModulo titulo="Consultas de Manutenção" descricao="Histórico, causas, custos e indicadores no mesmo filtro.">
      <section className="clientes-panel list-layout-panel">
        <Abas
          abas={ABAS}
          ativa={aba}
          onChange={(a) => {
            setAba(a);
            setBusca('');
          }}
          rotulo="Consultas de manutenção"
        />
        <TopoLista titulo={TITULOS[aba]} resumo={`${total} de ${filtro.de} a ${filtro.ate}`}>
          <ListSearchField value={busca} onChange={setBusca} mobileLabel="Consultas" placeholder="Pesquisar na consulta" />
          <BotaoTopo titulo="Filtros" icone={<IoFilterOutline size={16} />} onClick={painel.abrir} />
          <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
          {aba === 'custos' ? <BotaoTopo titulo="Calcular custos" icone={<IoCalculatorOutline size={16} />} onClick={recalcular} /> : null}
          <BotaoTopo titulo="Exportar para Excel" icone={<IoDownloadOutline size={16} />} onClick={() => void exportar()} disabled={total === 0} />
        </TopoLista>

        <EstadoLista
          carregando={carregando}
          textoCarregando="Carregando consulta..."
          vazio={total === 0}
          textoVazio={faltaMaquina ? 'Escolha a máquina nos filtros para ver a consulta.' : 'Nenhum registro encontrado.'}
        >
          {aba === 'historico' ? (
            <DataList ariaLabel="Histórico de manutenções">
              {ordens.map((o) => (
                <DataListItem
                  key={o.num_Ordem}
                  code={`OM ${numeroOM(o.num_Ordem)}`}
                  title={`${o.num_Ident} - ${o.descricao_Portug}`}
                  subtitle={o.motivo_Abertura ?? o.descricao_Plano ?? undefined}
                  details={[
                    { label: 'Abertura', value: juntarDataHora(o.data_Abertura, o.hora_Abertura) },
                    { label: 'Tipo', value: o.planejada ? 'Planejada' : 'Corretiva' },
                    o.nome_Tecnico ? { label: 'Técnico', value: o.nome_Tecnico } : null,
                    o.horas_Para_Inicio !== null && o.horas_Para_Inicio >= 0 ? { label: 'Espera', value: horas(o.horas_Para_Inicio) } : null,
                    o.horas_Manutencao !== null ? { label: 'Duração', value: horas(o.horas_Manutencao) } : null,
                  ]}
                  status={<StatusBadge label={o.descricao_Situacao} tone={o.situacao_Ordem === 6 || o.situacao_Ordem === 8 ? 'success' : undefined} />}
                  aside={o.custo_Total ? moeda(o.custo_Total) : null}
                  onOpen={() => setSelecionada({ num: o.num_Ordem, aba: 'apontamentos' })}
                />
              ))}
            </DataList>
          ) : null}

          {aba === 'causa' ? (
            <DataList ariaLabel="Causa raiz e plano de ação">
              {ordens.map((o) => (
                <DataListItem
                  key={o.num_Ordem}
                  code={`OM ${numeroOM(o.num_Ordem)}`}
                  title={`${o.num_Ident} - ${o.descricao_Portug}`}
                  subtitle={o.motivo_Abertura ?? o.descricao_Plano ?? undefined}
                  details={[
                    o.descricao_Problema ? { label: 'Causa', value: o.descricao_Problema } : null,
                    o.descricao_Plano_Acao ? { label: 'Ação', value: o.descricao_Plano_Acao } : null,
                    o.responsavel_Acao ? { label: 'Responsável', value: o.responsavel_Acao } : null,
                    o.data_Prazo_Acao ? { label: 'Prazo', value: o.data_Prazo_Acao } : null,
                  ]}
                  status={
                    <StatusBadge tone={!o.descricao_Plano_Acao ? 'warning' : atrasada(o) ? 'danger' : 'success'}>
                      {!o.descricao_Plano_Acao ? 'Sem plano de ação' : atrasada(o) ? 'Prazo vencido' : 'Com plano de ação'}
                    </StatusBadge>
                  }
                  onOpen={() => setSelecionada({ num: o.num_Ordem, aba: 'causa' })}
                />
              ))}
            </DataList>
          ) : null}

          {aba === 'custos' ? (
            <>
              <Resumo
                itens={[
                  { rotulo: 'Custo total', valor: moeda(somar(custos, (c) => c.custo_Total)) },
                  { rotulo: 'Materiais', valor: moeda(somar(custos, (c) => c.custo_Materiais)) },
                  { rotulo: 'Mão de obra e serviços', valor: moeda(somar(custos, (c) => c.custo_Total - c.custo_Materiais)) },
                ]}
              />
              <DataList ariaLabel="Custo das manutenções">
                {custos.map((c, i) => (
                  <DataListItem
                    key={`${c.documento}-${i}`}
                    code={c.documento}
                    title={`${c.num_Ident} - ${c.descricao_Portug}`}
                    subtitle={c.descricao_Atividade ?? undefined}
                    details={[
                      { label: 'Tipo', value: c.tipo_Manutencao },
                      { label: 'Data', value: c.data_Inicio },
                      c.nome_Tecnico ? { label: 'Técnico', value: c.nome_Tecnico } : null,
                      c.custo_Materiais ? { label: 'Materiais', value: moeda(c.custo_Materiais) } : null,
                    ]}
                    aside={moeda(c.custo_Total)}
                  />
                ))}
              </DataList>
            </>
          ) : null}

          {aba === 'indicadores' ? (
            <>
              <p className="modulo-ajuda">
                {pronto.usaTurnos ? 'O tempo total segue os turnos e o calendário de cada máquina.' : 'Sem turnos cadastrados: o tempo total considera 24 horas por dia.'}
              </p>
              <DataList ariaLabel="Indicadores por máquina">
                {indicadores.map((i) => (
                  <DataListItem
                    key={i.num_Ident}
                    code={i.num_Ident}
                    title={i.descricao_Portug}
                    details={[
                      { label: 'Tempo total', value: horas(i.tempo_Total) },
                      { label: 'Reparos', value: `${i.qtd_Reparos} em ${horas(i.tempo_Reparos)}` },
                      { label: 'Falha', value: `${numero(i.perc_Falha, 1)}%` },
                      { label: 'Planejado', value: horas(i.tempo_Planejado) },
                      { label: 'MTBF', value: i.qtd_Reparos ? horas(i.mtbf) : '-' },
                      { label: 'MTTR', value: i.qtd_Reparos ? horas(i.mttr) : '-' },
                    ]}
                    status={
                      <StatusBadge tone={i.perc_Disponivel >= 90 ? 'success' : i.perc_Disponivel >= 75 ? 'warning' : 'danger'}>{`${numero(i.perc_Disponivel, 1)}% disponível`}</StatusBadge>
                    }
                  />
                ))}
              </DataList>
            </>
          ) : null}

          {aba === 'agenda' ? (
            <DataList ariaLabel="Agenda da máquina">
              {agenda.map((a) => (
                <DataListItem
                  key={a.num_Agenda}
                  code={juntarDataHora(a.data_De, a.hora_De)}
                  title={a.descricao}
                  subtitle={a.descricao_Plano ?? undefined}
                  details={[a.data_Ate ? { label: 'Término', value: juntarDataHora(a.data_Ate, a.hora_Ate) } : null]}
                />
              ))}
            </DataList>
          ) : null}
        </EstadoLista>
      </section>

      <AdvancedFiltersPanel open={painel.aberto} onClose={painel.fechar} onApply={painel.aplicar}>
        <div className="form-grid-2">
          <label>
            <span>Data início</span>
            <CustomDatePicker value={rascunho.de} onChange={(v) => mudar({ de: v })} />
          </label>
          <label>
            <span>Data fim</span>
            <CustomDatePicker value={rascunho.ate} onChange={(v) => mudar({ ate: v })} />
          </label>
          <label>
            <span>{precisaMaquina ? 'Máquina ou equipamento *' : 'Máquina ou equipamento'}</span>
            <SearchableSelect
              value={rascunho.ident}
              onChange={(v) => mudar({ ident: v })}
              options={[{ value: '', label: precisaMaquina ? 'Selecione' : 'Todas' }, ...opcoesEquipamentos(apoio.equipamentos)]}
              ariaLabel="Máquina ou equipamento"
            />
          </label>
        </div>
      </AdvancedFiltersPanel>

      {selecionada ? (
        <OrdemManutencaoModal
          key={selecionada.num}
          numOrdem={selecionada.num}
          abaInicial={selecionada.aba}
          apoio={apoio}
          onClose={() => setSelecionada(null)}
          onAlterada={() => void carregar()}
          onImprimir={imprimir}
        />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </PaginaModulo>
  );
}
