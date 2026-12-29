import { useMemo, useState, type FormEvent } from 'react';
import { IoAddOutline, IoCheckmarkCircleOutline, IoCloseCircleOutline, IoDownloadOutline, IoFilterOutline, IoRefreshOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { Abas, BotaoLinha, BotaoTopo, ConfirmacaoPopup, EstadoLista, PaginaModulo, Popup, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { DataList, DataListItem } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { useFiltroPainel } from '../../../hooks/useFiltroPainel';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { incluirAjuste, listarAjustes, listarDivergencias, obterCustoAtual, type AjusteCusto, type CustoAtual, type RecebimentoDivergente } from '../../../services/custoApi';
import { cancelarRecebimentoPendente, liberarDivergenciaCusto } from '../../../services/recebimentoApi';
import { exportarPlanilha } from '../../../utils/exportarPlanilha';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { hoje, mensagemErro, moeda, numero, validarPeriodo } from '../../../utils/moduloUtils';
import { FiltroData, FiltroMaterial, LimparFiltros, MaterialCustoSelect, SEM_MATERIAL } from '../components/CamposCusto';
import { useDadosCusto } from '../hooks/useDadosCusto';
import { custo, paraNumero } from '../utils/custoUtils';

const AJUSTES: AjusteCusto[] = [];
const DIVERGENTES: RecebimentoDivergente[] = [];

export function EstoqueCustoPage() {
  const [aba, setAba] = useState<'divergencias' | 'ajustes'>('divergencias');
  return (
    <PaginaModulo titulo="Custo do Estoque" descricao="Recebimentos com custo divergente e ajustes do valor do estoque.">
      <section className="clientes-panel list-layout-panel">
        <Abas
          abas={[
            { id: 'divergencias', label: 'Recebimentos divergentes' },
            { id: 'ajustes', label: 'Ajustes de custo' },
          ]}
          ativa={aba}
          onChange={setAba}
          rotulo="Custo do estoque"
        />
        {aba === 'divergencias' ? <DivergenciasTab /> : <AjustesTab />}
      </section>
    </PaginaModulo>
  );
}

function DivergenciasTab() {
  const { showToast } = useToast();
  const { dados, carregando, carregar } = useDadosCusto(listarDivergencias, DIVERGENTES);
  const [busca, setBusca] = useState('');
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  // A pesquisa também olha o código dos materiais do recebimento.
  const linhas = filterListByTerm(
    dados.map((r) => ({ ...r, materiais: r.itens.map((i) => `${i.codigo_Material} ${i.descricao_Portug}`).join(' ') })),
    busca,
  );
  const identificar = (r: RecebimentoDivergente) => `${r.num_Receb} (nota ${r.num_Nota_Fiscal})`;
  const liberar = (r: RecebimentoDivergente) =>
    setConfirmacao({
      titulo: 'Liberar recebimento',
      pergunta: `O recebimento ${identificar(r)} será liberado com o custo da nota e o custo médio dos materiais vai mudar. Deseja continuar?`,
      botao: 'Liberar',
      tom: 'warning',
      acao: async () => {
        try {
          const resp = await liberarDivergenciaCusto(r.num_Receb);
          showToast(resp.mensagem, resp.sucesso ? 'success' : 'error');
          if (resp.sucesso) void carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });
  const cancelar = async (r: RecebimentoDivergente, comLote: boolean) => {
    try {
      const resp = await cancelarRecebimentoPendente(r.num_Receb, comLote);
      if (resp.requerConfirmacao) {
        // A confirmação atual fecha ao terminar; a próxima pergunta abre em seguida.
        window.setTimeout(() => setConfirmacao({ titulo: 'Cancelar recebimento', pergunta: resp.mensagem, botao: 'Cancelar mesmo assim', tom: 'danger', acao: () => cancelar(r, true) }), 0);
        return;
      }
      showToast(resp.mensagem, resp.sucesso ? 'success' : 'error');
      if (resp.sucesso) void carregar();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };
  return (
    <>
      <TopoLista titulo="Aguardando liberação" resumo={`${linhas.length} encontrados`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Recebimentos" placeholder="Pesquisar nota, fornecedor ou material" />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
      </TopoLista>
      <EstadoLista carregando={carregando} textoCarregando="Carregando recebimentos..." vazio={linhas.length === 0} textoVazio="Nenhum recebimento com custo divergente.">
        <DataList ariaLabel="Recebimentos divergentes">
          {linhas.map((r) => (
            <DataListItem
              key={r.num_Receb}
              code={String(r.num_Receb)}
              title={r.emitente ?? '-'}
              subtitle={
                <>
                  {r.itens.map((i, n) => (
                    <span key={i.num_Item}>
                      {n ? <br /> : null}
                      <strong translate="no">{i.codigo_Material}</strong> {`${i.descricao_Portug}: de ${custo(i.custo_Atual)} para ${custo(i.custo_Novo)} (${i.perc_Divergencia > 0 ? '+' : ''}${numero(i.perc_Divergencia, 2)}%)`}
                    </span>
                  ))}
                </>
              }
              details={[
                { label: 'Nota', value: `${r.num_Nota_Fiscal}/${r.ser_Nota_Fiscal}` },
                { label: 'Recebido em', value: r.data_Recebimento },
                { label: 'Valor da nota', value: moeda(r.valor_Nota) },
              ]}
              status={<StatusBadge tone="warning">Custo divergente</StatusBadge>}
              actions={
                <>
                  <BotaoLinha titulo="Liberar recebimento" icone={<IoCheckmarkCircleOutline size={16} />} onClick={() => liberar(r)} />
                  {r.pendente ? (
                    <BotaoLinha
                      titulo="Cancelar recebimento"
                      perigo
                      icone={<IoCloseCircleOutline size={16} />}
                      onClick={() => setConfirmacao({ titulo: 'Cancelar recebimento', pergunta: `Deseja cancelar o recebimento ${identificar(r)}?`, botao: 'Cancelar recebimento', tom: 'danger', acao: () => cancelar(r, false) })}
                    />
                  ) : null}
                </>
              }
            />
          ))}
        </DataList>
      </EstadoLista>
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

function AjustesTab() {
  const { showToast } = useToast();
  const painel = useFiltroPainel(
    () => ({ de: hoje(-30), ate: hoje(), material: SEM_MATERIAL }),
    (f) => validarPeriodo(f.de, f.ate),
  );
  const { filtro, rascunho, mudar } = painel;
  const [busca, setBusca] = useState('');
  const [incluindo, setIncluindo] = useState(false);
  const buscar = useMemo(() => () => listarAjustes({ data_De: filtro.de, data_Ate: filtro.ate, codigo_Material: filtro.material.codigo }), [filtro]);
  const { dados, carregando, carregar } = useDadosCusto(buscar, AJUSTES);
  const linhas = filterListByTerm(dados, busca);
  const exportar = () =>
    exportarPlanilha(
      'ajustes-de-custo',
      'Ajustes',
      linhas.map((a) => ({ Data: a.data, Material: a.codigo_Material, Descrição: a.descricao_Portug, Tipo: a.tipo, Valor: a.valor_Ajuste, Usuário: a.codigo_Usuario ?? '', Observação: a.observacao ?? '' })),
    ).catch((e: unknown) => showToast(mensagemErro(e, 'Não foi possível gerar o arquivo.'), 'error'));
  return (
    <>
      <TopoLista titulo="Ajustes de custo" resumo={`${linhas.length} de ${filtro.de} a ${filtro.ate}`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Ajustes" placeholder="Pesquisar material ou observação" />
        <BotaoTopo titulo="Filtros" icone={<IoFilterOutline size={16} />} onClick={painel.abrir} />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
        <BotaoTopo titulo="Exportar para Excel" icone={<IoDownloadOutline size={16} />} onClick={() => void exportar()} disabled={linhas.length === 0} />
        <BotaoTopo titulo="Novo ajuste" primario icone={<IoAddOutline size={16} />} onClick={() => setIncluindo(true)} />
      </TopoLista>
      <EstadoLista carregando={carregando} textoCarregando="Carregando ajustes..." vazio={linhas.length === 0} textoVazio="Nenhum ajuste encontrado.">
        <DataList ariaLabel="Ajustes de custo">
          {linhas.map((a) => (
            <DataListItem
              key={a.num_Movimento}
              code={a.data}
              title={`${a.codigo_Material} - ${a.descricao_Portug}`}
              subtitle={a.observacao ?? undefined}
              details={[{ label: 'Usuário', value: a.codigo_Usuario ?? '-' }]}
              status={<StatusBadge tone={a.tipo_Movimento === 1 ? 'success' : 'danger'}>{a.tipo_Movimento === 1 ? 'Entrada' : 'Saída'}</StatusBadge>}
              aside={<strong>{moeda(a.valor_Ajuste)}</strong>}
            />
          ))}
        </DataList>
      </EstadoLista>
      <AdvancedFiltersPanel open={painel.aberto} onClose={painel.fechar} onApply={painel.aplicar}>
        <div className="form-grid-2">
          <FiltroData rotulo="Data início" valor={rascunho.de} onChange={(v) => mudar({ de: v })} />
          <FiltroData rotulo="Data fim" valor={rascunho.ate} onChange={(v) => mudar({ ate: v })} />
          <FiltroMaterial valor={rascunho.material} onChange={(m) => mudar({ material: m })} />
          <LimparFiltros visivel={Boolean(rascunho.material.codigo)} onClick={() => mudar({ material: SEM_MATERIAL })} />
        </div>
      </AdvancedFiltersPanel>
      {incluindo ? (
        <AjusteModal
          onClose={() => setIncluindo(false)}
          onSalvo={() => {
            setIncluindo(false);
            void carregar();
          }}
        />
      ) : null}
    </>
  );
}

function AjusteModal({ onClose, onSalvo }: { onClose: () => void; onSalvo: () => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [atual, setAtual] = useState<CustoAtual | null>(null);
  const [form, setForm] = useState({ data: hoje(), tipo: '1', valor: '', observacao: '' });
  const [salvando, setSalvando] = useState(false);
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const escolher = async (codigo: string) => {
    try {
      setAtual(await obterCustoAtual(codigo));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([atual?.codigo_Material, form.data, form.valor])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    setSalvando(true);
    try {
      showToast((await incluirAjuste({ codigo_Material: atual?.codigo_Material ?? '', data_Movimento: form.data, tipo_Movimento: Number(form.tipo), valor_Ajuste: paraNumero(form.valor), observacao: form.observacao })).message, 'success');
      onSalvo();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
      setSalvando(false);
    }
  };
  return (
    <Popup titulo="Novo ajuste de custo" onClose={onClose} largo={false} disabled={salvando}>
      <form className="module-form form-grid-3 modulo-coluna" onSubmit={(e) => void salvar(e)} noValidate>
        <label>
          <span>Material *</span>
          <MaterialCustoSelect className={obrig.wrapperClass(atual?.codigo_Material)} value={atual?.codigo_Material ?? ''} descricao={atual?.descricao_Portug} onChange={(m) => void escolher(m.codigo_Material)} />
          {obrig.error(atual?.codigo_Material)}
        </label>
        {atual ? <p className="modulo-ajuda">{`Saldo ${numero(atual.saldo)} ${atual.unid_Med_Estq ?? ''}, custo médio ${custo(atual.custo_Medio)}, total ${moeda(atual.valor_Total)}`}</p> : null}
        <div className="modulo-dupla">
          <label>
            <span>Data *</span>
            <CustomDatePicker className={obrig.wrapperClass(form.data)} value={form.data} onChange={(v) => mudar({ data: v })} />
            {obrig.error(form.data)}
          </label>
          <label>
            <span>Tipo</span>
            <SearchableSelect
              value={form.tipo}
              onChange={(v) => mudar({ tipo: v })}
              options={[
                { value: '1', label: 'Entrada' },
                { value: '2', label: 'Saída' },
              ]}
              enableSearch={false}
              ariaLabel="Tipo"
            />
          </label>
        </div>
        <label>
          <span>Valor do ajuste *</span>
          <input inputMode="decimal" className={obrig.inputClass(form.valor)} value={form.valor} onChange={(e) => mudar({ valor: e.target.value })} />
          {obrig.error(form.valor)}
        </label>
        <label>
          <span>Observação</span>
          <textarea rows={2} value={form.observacao} onChange={(e) => mudar({ observacao: e.target.value })} />
        </label>
        <p className="modulo-ajuda">O valor entra no fechamento do estoque do mês. O custo médio do cadastro não muda na hora.</p>
        <footer className="modal-card__footer form-grid-3__full">
          <button type="submit" className="primary-button" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Cancelar
          </button>
        </footer>
      </form>
    </Popup>
  );
}
