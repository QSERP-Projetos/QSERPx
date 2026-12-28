import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { IoAddOutline, IoFilterOutline, IoRefreshOutline, IoTrashOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  excluirRotineira,
  gravarRotineira,
  listarRotineiras,
  obterItensRotineira,
  type ApoioManut,
  type RotineiraItens,
  type RotineiraLinha,
} from '../../../services/manutencaoApi';
import { BotaoLinha, BotaoTopo, CampoLeitura, ConfirmacaoPopup, EstadoLista, PaginaModulo, Popup, TopoLista, type Confirmacao } from '../../../components/ModuloUi';
import { useManutencaoApoio } from '../hooks/useManutencaoApoio';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { SELECIONE, hoje, horaAtual, instante, juntarDataHora, mensagemErro, moeda, rotulo, validarPeriodo } from '../../../utils/moduloUtils';
import { POSICOES, TURNOS, opcoesEquipamentos, opcoesTecnicos } from '../utils/manutencaoUtils';

type Campo = 'data' | 'maquina' | 'tecnico';
const CAMPOS: Record<Campo, (r: RotineiraLinha) => string | number> = {
  data: (r) => instante(r.data_Inicio, r.hora_Inicio),
  maquina: (r) => r.num_Ident,
  tecnico: (r) => r.nome_Tecnico ?? '',
};

const falhas = (r: RotineiraLinha) => r.itens.filter((i) => !i.manutencao_Ok).length;

export function ManutencaoRotineiraPage() {
  const { showToast } = useToast();
  const { apoio } = useManutencaoApoio();
  const [linhas, setLinhas] = useState<RotineiraLinha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState(() => ({ de: hoje(-30), ate: hoje(), ident: '' }));
  const [rascunho, setRascunho] = useState(filtro);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [novo, setNovo] = useState(false);
  const [consulta, setConsulta] = useState<RotineiraLinha | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const { busca, setBusca, campo, direcao, ordenar, visiveis } = useOrdenacao(linhas, CAMPOS, 'data', 'desc');

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setLinhas(await listarRotineiras(filtro.de, filtro.ate, filtro.ident));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
      setLinhas([]);
    } finally {
      setCarregando(false);
    }
  }, [filtro, showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const excluir = (r: RotineiraLinha) =>
    setConfirmacao({
      titulo: 'Confirmar exclusão',
      pergunta: `Deseja realmente excluir o apontamento de ${juntarDataHora(r.data_Inicio, r.hora_Inicio)} da máquina ${r.num_Ident}?`,
      botao: 'Sim, excluir',
      andamento: 'Excluindo...',
      tom: 'danger',
      acao: async () => {
        try {
          showToast((await excluirRotineira(r.num_Plano, r.num_Apont)).message, 'success');
          await carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  return (
    <PaginaModulo titulo="Manutenção Rotineira" descricao="Checagem por turno, no início ou no fim da produção.">
      <section className="clientes-panel list-layout-panel">
        <TopoLista titulo="Total de apontamentos" resumo={`${visiveis.length} de ${filtro.de} a ${filtro.ate}`}>
          <ListSearchField value={busca} onChange={setBusca} mobileLabel="Manutenção Rotineira" placeholder="Pesquisar máquina ou funcionário" />
          <BotaoTopo
            titulo="Filtros"
            icone={<IoFilterOutline size={16} />}
            onClick={() => {
              setRascunho(filtro);
              setFiltrosAbertos(true);
            }}
          />
          <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
          <BotaoTopo titulo="Novo apontamento" primario icone={<IoAddOutline size={16} />} onClick={() => setNovo(true)} />
        </TopoLista>
        <EstadoLista carregando={carregando} textoCarregando="Carregando manutenções rotineiras..." vazio={visiveis.length === 0} textoVazio="Nenhuma manutenção rotineira encontrada.">
          <div className="data-cards-region">
            <DataListSortBar
              options={[
                { field: 'data', label: 'Data' },
                { field: 'maquina', label: 'Máquina' },
                { field: 'tecnico', label: 'Funcionário' },
              ]}
              active={campo}
              direction={direcao}
              onSort={ordenar}
            />
            <DataList ariaLabel="Manutenções rotineiras">
              {visiveis.map((r) => {
                const problemas = falhas(r);
                return (
                  <DataListItem
                    key={`${r.num_Plano}|${r.num_Apont}`}
                    code={juntarDataHora(r.data_Inicio, r.hora_Inicio)}
                    title={`${r.num_Ident} - ${r.descricao_Portug}`}
                    subtitle={r.descricao_Plano}
                    details={[
                      { label: 'Turno', value: rotulo(TURNOS, r.turno_Apont) },
                      { label: 'Quando', value: rotulo(POSICOES, r.posicao_Apont) },
                      r.nome_Tecnico ? { label: 'Funcionário', value: r.nome_Tecnico } : null,
                    ]}
                    status={<StatusBadge tone={problemas ? 'danger' : 'success'}>{problemas ? (problemas === 1 ? `${problemas} item com problema` : `${problemas} itens com problema`) : 'Tudo certo'}</StatusBadge>}
                    onOpen={() => setConsulta(r)}
                    actions={<BotaoLinha titulo="Excluir" perigo icone={<IoTrashOutline size={16} />} onClick={() => excluir(r)} />}
                  />
                );
              })}
            </DataList>
          </div>
        </EstadoLista>
      </section>

      <AdvancedFiltersPanel
        open={filtrosAbertos}
        onClose={() => setFiltrosAbertos(false)}
        onApply={() => {
          const erro = validarPeriodo(rascunho.de, rascunho.ate);
          if (erro) {
            showToast(erro, 'error');
            return;
          }
          setFiltro(rascunho);
          setFiltrosAbertos(false);
        }}
      >
        <div className="form-grid-2">
          <label>
            <span>Data início</span>
            <CustomDatePicker value={rascunho.de} onChange={(v) => setRascunho((f) => ({ ...f, de: v }))} />
          </label>
          <label>
            <span>Data fim</span>
            <CustomDatePicker value={rascunho.ate} onChange={(v) => setRascunho((f) => ({ ...f, ate: v }))} />
          </label>
          <label>
            <span>Máquina ou equipamento</span>
            <SearchableSelect value={rascunho.ident} onChange={(v) => setRascunho((f) => ({ ...f, ident: v }))} options={[{ value: '', label: 'Todas' }, ...opcoesEquipamentos(apoio.equipamentos)]} ariaLabel="Máquina ou equipamento" />
          </label>
        </div>
      </AdvancedFiltersPanel>

      {novo ? (
        <NovoRotineiraModal
          apoio={apoio}
          onClose={() => setNovo(false)}
          onGravado={() => {
            setNovo(false);
            void carregar();
          }}
        />
      ) : null}
      {consulta ? (
        <Popup titulo="Manutenção rotineira" onClose={() => setConsulta(null)}>
          <div className="form-grid-3">
            <CampoLeitura rotulo="Máquina" valor={`${consulta.num_Ident} - ${consulta.descricao_Portug}`} className="form-grid-3__span2" />
            <CampoLeitura rotulo="Funcionário" valor={consulta.nome_Tecnico ?? ''} />
            <CampoLeitura rotulo="Início" valor={juntarDataHora(consulta.data_Inicio, consulta.hora_Inicio)} />
            <CampoLeitura rotulo="Fim" valor={juntarDataHora(consulta.data_Fim, consulta.hora_Fim)} />
            <CampoLeitura rotulo="Custo" valor={moeda(consulta.custo_Apont)} />
          </div>
          <DataList ariaLabel="Itens apontados">
            {consulta.itens.map((i) => (
              <DataListItem
                key={i.num_Item}
                code={`Item ${i.num_Item}`}
                title={i.descricao_Atividade}
                subtitle={i.descricao_Item ?? undefined}
                details={[{ label: 'Período', value: `${juntarDataHora(i.data_Inicio, i.hora_Inicio)} a ${i.hora_Fim}` }]}
                status={<StatusBadge tone={i.manutencao_Ok ? 'success' : 'danger'}>{i.manutencao_Ok ? 'Certo' : 'Com problema'}</StatusBadge>}
              />
            ))}
          </DataList>
          <footer className="modal-card__footer">
            <button type="button" className="secondary-button modal-card__close" onClick={() => setConsulta(null)}>
              Fechar
            </button>
          </footer>
        </Popup>
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </PaginaModulo>
  );
}

type Resposta = { ok: boolean | null; dataInicio: string; horaInicio: string; dataFim: string; horaFim: string };

function NovoRotineiraModal({ apoio, onClose, onGravado }: { apoio: ApoioManut; onClose: () => void; onGravado: () => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [form, setForm] = useState(() => ({ ident: '', posicao: '1', turno: '', tecnico: '', dataInicio: hoje(), horaInicio: '', dataFim: hoje(), horaFim: horaAtual() }));
  const [plano, setPlano] = useState<RotineiraItens | null>(null);
  const [erroPlano, setErroPlano] = useState('');
  const [respostas, setRespostas] = useState<Record<number, Resposta>>({});
  const [salvando, setSalvando] = useState(false);
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const responder = (item: number, parte: Partial<Resposta>) => setRespostas((r) => ({ ...r, [item]: { ...r[item], ...parte } }));

  // Os itens aparecem assim que máquina, momento e turno estão escolhidos: não há botão para carregar.
  useEffect(() => {
    let ativo = true;
    setPlano(null);
    setErroPlano('');
    if (!form.ident || !form.turno) return undefined;
    obterItensRotineira(form.ident, Number(form.posicao), form.turno)
      .then((p) => {
        if (!ativo) return;
        setPlano(p);
        setRespostas(Object.fromEntries(p.itens.map((i) => [i.num_Item, { ok: null, dataInicio: hoje(), horaInicio: '', dataFim: hoje(), horaFim: '' }])));
      })
      .catch((e) => ativo && setErroPlano(mensagemErro(e)));
    return () => {
      ativo = false;
    };
  }, [form.ident, form.posicao, form.turno]);

  const itens = plano?.itens ?? [];
  const rateio = plano?.ratear_Periodo ?? true;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.ident, form.turno, form.tecnico, ...(rateio ? [form.dataInicio, form.horaInicio, form.dataFim, form.horaFim] : [])])) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    if (!plano) {
      showToast(erroPlano || 'Aguarde os itens carregarem.', 'error');
      return;
    }
    if (itens.some((i) => respostas[i.num_Item]?.ok == null)) {
      showToast('Informe se cada item está certo ou com problema.', 'error');
      return;
    }
    if (!rateio && itens.some((i) => !respostas[i.num_Item].horaInicio || !respostas[i.num_Item].horaFim)) {
      showToast('Informe o período de cada item.', 'error');
      return;
    }
    setSalvando(true);
    try {
      const resp = await gravarRotineira({
        num_Ident: form.ident,
        num_Plano: plano.num_Plano,
        posicao_Apont: Number(form.posicao),
        turno_Apont: form.turno,
        num_Registro_Tecnico: form.tecnico,
        data_Inicio: rateio ? form.dataInicio : undefined,
        hora_Inicio: rateio ? form.horaInicio : undefined,
        data_Fim: rateio ? form.dataFim : undefined,
        hora_Fim: rateio ? form.horaFim : undefined,
        itens: itens.map((i) => {
          const r = respostas[i.num_Item];
          return {
            num_Item: i.num_Item,
            manutencao_Ok: Boolean(r.ok),
            ...(rateio ? {} : { data_Inicio: r.dataInicio, hora_Inicio: r.horaInicio, data_Fim: r.dataFim, hora_Fim: r.horaFim }),
          };
        }),
      });
      showToast(resp.message, 'success');
      onGravado();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Popup titulo="Novo apontamento rotineiro" onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
        <div className="form-grid-3">
          <label className="form-grid-3__full">
            <span>Máquina ou equipamento *</span>
            <SearchableSelect className={obrig.wrapperClass(form.ident)} value={form.ident} onChange={(v) => mudar({ ident: v })} options={[SELECIONE, ...opcoesEquipamentos(apoio.equipamentos)]} ariaLabel="Máquina ou equipamento" />
            {obrig.error(form.ident)}
          </label>
          <label>
            <span>Momento</span>
            <SearchableSelect value={form.posicao} onChange={(v) => mudar({ posicao: v })} options={POSICOES} enableSearch={false} ariaLabel="Momento" />
          </label>
          <label>
            <span>Turno *</span>
            <SearchableSelect className={obrig.wrapperClass(form.turno)} value={form.turno} onChange={(v) => mudar({ turno: v })} options={TURNOS} enableSearch={false} ariaLabel="Turno" />
            {obrig.error(form.turno)}
          </label>
          <label>
            <span>Funcionário *</span>
            <SearchableSelect className={obrig.wrapperClass(form.tecnico)} value={form.tecnico} onChange={(v) => mudar({ tecnico: v })} options={[SELECIONE, ...opcoesTecnicos(apoio)]} ariaLabel="Funcionário" />
            {obrig.error(form.tecnico)}
          </label>
        </div>
        {rateio ? (
          <div className="modulo-periodo">
            <label>
              <span>Data início *</span>
              <CustomDatePicker className={obrig.wrapperClass(form.dataInicio)} value={form.dataInicio} onChange={(v) => mudar({ dataInicio: v })} />
              {obrig.error(form.dataInicio)}
            </label>
            <label>
              <span>Hora início *</span>
              <CustomTimePicker className={obrig.wrapperClass(form.horaInicio)} value={form.horaInicio} onChange={(v) => mudar({ horaInicio: v })} />
              {obrig.error(form.horaInicio)}
            </label>
            <label>
              <span>Data fim *</span>
              <CustomDatePicker className={obrig.wrapperClass(form.dataFim)} value={form.dataFim} onChange={(v) => mudar({ dataFim: v })} />
              {obrig.error(form.dataFim)}
            </label>
            <label>
              <span>Hora fim *</span>
              <CustomTimePicker className={obrig.wrapperClass(form.horaFim)} value={form.horaFim} onChange={(v) => mudar({ horaFim: v })} />
              {obrig.error(form.horaFim)}
            </label>
          </div>
        ) : null}

        {erroPlano ? <p className="modulo-aviso">{erroPlano}</p> : null}
        {itens.length ? (
          <div className="modulo-titulo-secao">
            <h3>Itens da checagem</h3>
            <button type="button" className="secondary-button" onClick={() => itens.forEach((i) => responder(i.num_Item, { ok: true }))}>
              Marcar todos como certo
            </button>
          </div>
        ) : null}
        {itens.map((i) => {
          const r = respostas[i.num_Item];
          return (
            <section key={i.num_Item} className="modulo-bloco" aria-label={`Item ${i.num_Item}`}>
              <div className="modulo-checagem">
                <div>
                  <strong>{i.descricao_Atividade}</strong>
                  <p>{i.descricao_Item || i.descricao_Detalhada}</p>
                </div>
                <div className="modulo-escolha" role="radiogroup" aria-label={`Resultado do item ${i.num_Item}`}>
                  <label>
                    <input type="radio" name={`item-${i.num_Item}`} checked={r?.ok === true} onChange={() => responder(i.num_Item, { ok: true })} />
                    <span>Certo</span>
                  </label>
                  <label>
                    <input type="radio" name={`item-${i.num_Item}`} checked={r?.ok === false} onChange={() => responder(i.num_Item, { ok: false })} />
                    <span>Com problema</span>
                  </label>
                </div>
              </div>
              {!rateio && r ? (
                <div className="modulo-periodo">
                  <label>
                    <span>Data início</span>
                    <CustomDatePicker value={r.dataInicio} onChange={(v) => responder(i.num_Item, { dataInicio: v })} />
                  </label>
                  <label>
                    <span>Hora início</span>
                    <CustomTimePicker value={r.horaInicio} onChange={(v) => responder(i.num_Item, { horaInicio: v })} />
                  </label>
                  <label>
                    <span>Data fim</span>
                    <CustomDatePicker value={r.dataFim} onChange={(v) => responder(i.num_Item, { dataFim: v })} />
                  </label>
                  <label>
                    <span>Hora fim</span>
                    <CustomTimePicker value={r.horaFim} onChange={(v) => responder(i.num_Item, { horaFim: v })} />
                  </label>
                </div>
              ) : null}
            </section>
          );
        })}

        <footer className="modal-card__footer">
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
