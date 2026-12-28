import { useCallback, useEffect, useState } from 'react';
import { IoCalculatorOutline, IoCreateOutline, IoFilterOutline, IoRefreshOutline, IoTrashOutline } from 'react-icons/io5';
import { AdvancedFiltersPanel } from '../../../components/AdvancedFiltersPanel';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { DecimalInput } from '../../../components/DecimalInput';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  alterarAgendaManut,
  calcularAgendaManut,
  confirmarAgendaManut,
  excluirAgendasManut,
  gerarOrdensManut,
  listarAgendasManut,
  preverMateriaisManut,
  type AgendaCalculada,
  type AgendaLinha,
  type ApoioManut,
  type MaterialPrevisto,
} from '../../../services/manutencaoApi';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { hoje, instante, juntarDataHora, mensagemErro, numero, validarPeriodo } from '../../../utils/moduloUtils';
import { numeroOM, opcoesTipos } from '../utils/manutencaoUtils';
import { BotaoLinha, BotaoTopo, CampoMarcar, ConfirmacaoPopup, EstadoLista, Popup, TopoLista, type Confirmacao } from '../../../components/ModuloUi';

type Campo = 'data' | 'maquina' | 'plano';
const CAMPOS: Record<Campo, (a: AgendaLinha) => string | number> = {
  data: (a) => instante(a.data_De, a.hora_De),
  maquina: (a) => a.num_Ident,
  plano: (a) => a.descricao_Plano,
};
const chave = (a: { num_Ident: string; num_Agenda: number }) => `${a.num_Ident}|${a.num_Agenda}`;

/** Agendas gravadas: aqui se calcula, confirma, ajusta e transforma em ordem de manutenção. */
export function AgendaTab({ apoio }: { apoio: ApoioManut }) {
  const { showToast } = useToast();
  const [linhas, setLinhas] = useState<AgendaLinha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState(() => ({ de: hoje(-30), ate: hoje(90), tipo: '' }));
  const [rascunho, setRascunho] = useState(filtro);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [calculando, setCalculando] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [editando, setEditando] = useState<AgendaLinha | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const { busca, setBusca, campo, direcao, ordenar, visiveis } = useOrdenacao(linhas, CAMPOS, 'data');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setMarcadas(new Set());
    try {
      setLinhas(await listarAgendasManut(filtro.de, filtro.ate, filtro.tipo));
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

  const selecionadas = visiveis.filter((a) => marcadas.has(chave(a)));
  const todas = visiveis.length > 0 && selecionadas.length === visiveis.length;
  const alternar = (a: AgendaLinha) =>
    setMarcadas((atual) => {
      const novo = new Set(atual);
      if (!novo.delete(chave(a))) novo.add(chave(a));
      return novo;
    });

  const excluir = (lista: AgendaLinha[]) =>
    setConfirmacao({
      titulo: 'Confirmar exclusão',
      pergunta: lista.length === 1 ? `Deseja realmente excluir a agenda da máquina ${lista[0].num_Ident}?` : `Deseja realmente excluir ${lista.length} agendas?`,
      botao: 'Sim, excluir',
      andamento: 'Excluindo...',
      tom: 'danger',
      acao: async () => {
        try {
          showToast((await excluirAgendasManut(lista)).message, 'success');
          await carregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  return (
    <>
      <TopoLista titulo="Manutenções agendadas" resumo={`${visiveis.length} de ${filtro.de} a ${filtro.ate}`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Agenda" placeholder="Pesquisar máquina ou plano" />
        <BotaoTopo
          titulo="Filtros"
          icone={<IoFilterOutline size={16} />}
          onClick={() => {
            setRascunho(filtro);
            setFiltrosAbertos(true);
          }}
        />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
        <BotaoTopo titulo="Calcular agenda" primario icone={<IoCalculatorOutline size={16} />} onClick={() => setCalculando(true)} />
      </TopoLista>

      {selecionadas.length ? (
        <div className="modulo-selecao">
          <span>{selecionadas.length === 1 ? `${selecionadas.length} agenda selecionada` : `${selecionadas.length} agendas selecionadas`}</span>
          <button type="button" className="primary-button" onClick={() => setGerando(true)}>
            Gerar ordens
          </button>
          <button type="button" className="secondary-button secondary-button--danger" onClick={() => excluir(selecionadas)}>
            Excluir
          </button>
        </div>
      ) : null}

      <EstadoLista carregando={carregando} textoCarregando="Carregando agendas..." vazio={visiveis.length === 0} textoVazio="Nenhuma agenda encontrada. Use Calcular agenda para montar o período.">
        <div className="data-cards-region">
          <DataListSortBar
            options={[
              { field: 'data', label: 'Data' },
              { field: 'maquina', label: 'Máquina' },
              { field: 'plano', label: 'Plano' },
            ]}
            active={campo}
            direction={direcao}
            onSort={ordenar}
          >
            <label className="modulo-marcar-todas">
              <input type="checkbox" checked={todas} onChange={() => setMarcadas(todas ? new Set() : new Set(visiveis.map(chave)))} />
              <span>Selecionar todas</span>
            </label>
          </DataListSortBar>
          <DataList ariaLabel="Agendas de manutenção">
            {visiveis.map((a) => (
              <DataListItem
                key={chave(a)}
                selected={marcadas.has(chave(a))}
                leading={<input type="checkbox" aria-label={`Selecionar agenda da máquina ${a.num_Ident}`} checked={marcadas.has(chave(a))} onChange={() => alternar(a)} />}
                code={juntarDataHora(a.data_De, a.hora_De)}
                title={`${a.num_Ident} - ${a.descricao_Portug}`}
                subtitle={a.descricao_Plano}
                details={[
                  { label: 'Término', value: juntarDataHora(a.data_Ate, a.hora_Ate) },
                  { label: 'Plano', value: a.num_Plano },
                ]}
                status={a.atrasada ? <StatusBadge tone="danger">Atrasada</StatusBadge> : null}
                actions={
                  <>
                    <BotaoLinha titulo="Alterar agenda" icone={<IoCreateOutline size={16} />} onClick={() => setEditando(a)} />
                    <BotaoLinha titulo="Excluir agenda" perigo icone={<IoTrashOutline size={16} />} onClick={() => excluir([a])} />
                  </>
                }
              />
            ))}
          </DataList>
        </div>
      </EstadoLista>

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
            <span>Tipo de plano</span>
            <SearchableSelect value={rascunho.tipo} onChange={(v) => setRascunho((f) => ({ ...f, tipo: v }))} options={[{ value: '', label: 'Todos' }, ...opcoesTipos(apoio, 1)]} ariaLabel="Tipo de plano" />
          </label>
        </div>
      </AdvancedFiltersPanel>

      {calculando ? (
        <CalcularAgendaModal
          apoio={apoio}
          onClose={() => setCalculando(false)}
          onConfirmada={() => {
            setCalculando(false);
            void carregar();
          }}
        />
      ) : null}
      {gerando ? (
        <GerarOrdensModal
          agendas={selecionadas}
          onClose={() => setGerando(false)}
          onGeradas={() => {
            setGerando(false);
            void carregar();
          }}
        />
      ) : null}
      {editando ? (
        <EditarAgendaModal
          agenda={editando}
          onClose={() => setEditando(null)}
          onSalva={() => {
            setEditando(null);
            void carregar();
          }}
        />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

const chaveCalculo = (a: AgendaCalculada) => `${a.num_Ident}|${a.num_Plano}`;

function CalcularAgendaModal({ apoio, onClose, onConfirmada }: { apoio: ApoioManut; onClose: () => void; onConfirmada: () => void }) {
  const { showToast } = useToast();
  const [periodo, setPeriodo] = useState(() => ({ de: hoje(), ate: hoje(90), tipo: '' }));
  const [resultado, setResultado] = useState<AgendaCalculada[] | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [substituir, setSubstituir] = useState(true);
  const [ocupado, setOcupado] = useState<'' | 'calcular' | 'confirmar'>('');

  const mudarLinha = (k: string, parte: Partial<AgendaCalculada>) => setResultado((l) => l?.map((a) => (chaveCalculo(a) === k ? { ...a, ...parte } : a)) ?? null);

  const calcular = async () => {
    const erro = validarPeriodo(periodo.de, periodo.ate);
    if (erro) {
      showToast(erro, 'error');
      return;
    }
    setOcupado('calcular');
    try {
      const resp = await calcularAgendaManut(periodo.de, periodo.ate, periodo.tipo ? Number(periodo.tipo) : null);
      setResultado(resp.agendas);
      setAvisos(resp.avisos);
      setMarcadas(new Set(resp.agendas.filter((a) => a.ordens_Abertas.length === 0).map(chaveCalculo)));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  const confirmar = async () => {
    const lista = (resultado ?? []).filter((a) => marcadas.has(chaveCalculo(a)));
    if (!lista.length) {
      showToast('Selecione ao menos uma agenda.', 'error');
      return;
    }
    setOcupado('confirmar');
    try {
      const resp = await confirmarAgendaManut(
        lista.map(({ num_Ident, num_Plano, data_De, hora_De, data_Ate, hora_Ate }) => ({ num_Ident, num_Plano, data_De, hora_De, data_Ate, hora_Ate })),
        substituir,
      );
      showToast(resp.gravadas === 1 ? `${resp.gravadas} agenda confirmada com sucesso.` : `${resp.gravadas} agendas confirmadas com sucesso.`, 'success');
      resp.ignoradas.forEach((aviso) => showToast(aviso, 'info'));
      onConfirmada();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  return (
    <Popup titulo="Calcular agenda" onClose={onClose} disabled={Boolean(ocupado)}>
      <p className="modulo-ajuda">A data sai do saldo de créditos de uso de cada máquina e do dia preferido do tipo de plano.</p>
      <div className="form-grid-3">
        <label>
          <span>Data início *</span>
          <CustomDatePicker value={periodo.de} onChange={(v) => setPeriodo((p) => ({ ...p, de: v }))} />
        </label>
        <label>
          <span>Data fim *</span>
          <CustomDatePicker value={periodo.ate} onChange={(v) => setPeriodo((p) => ({ ...p, ate: v }))} />
        </label>
        <label>
          <span>Tipo de plano</span>
          <SearchableSelect value={periodo.tipo} onChange={(v) => setPeriodo((p) => ({ ...p, tipo: v }))} options={[{ value: '', label: 'Todos' }, ...opcoesTipos(apoio, 1)]} ariaLabel="Tipo de plano" />
        </label>
      </div>
      {avisos.map((aviso) => (
        <p key={aviso} className="modulo-aviso">
          {aviso}
        </p>
      ))}
      {resultado ? (
        resultado.length === 0 ? (
          <p className="module-empty">Nenhuma manutenção vence nesse período.</p>
        ) : (
          <>
            <div className="table-scroll">
              <table className="clientes-table modulo-tabela">
                <thead>
                  <tr>
                    <th aria-label="Selecionar" />
                    <th>Máquina</th>
                    <th>Plano</th>
                    <th>Início</th>
                    <th>Hora</th>
                    <th>Término</th>
                    <th>Hora</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.map((a) => {
                    const k = chaveCalculo(a);
                    return (
                      <tr key={k}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Selecionar agenda da máquina ${a.num_Ident}`}
                            checked={marcadas.has(k)}
                            disabled={a.ordens_Abertas.length > 0}
                            onChange={() =>
                              setMarcadas((atual) => {
                                const novo = new Set(atual);
                                if (!novo.delete(k)) novo.add(k);
                                return novo;
                              })
                            }
                          />
                        </td>
                        <td>
                          <strong>{a.num_Ident}</strong>
                          <small>{a.descricao_Portug}</small>
                        </td>
                        <td>
                          {a.descricao_Plano}
                          {a.ordens_Abertas.length ? <small className="modulo-aviso">{`Já existe a OM ${a.ordens_Abertas.map(numeroOM).join(', ')} em aberto.`}</small> : null}
                          {a.datas_Agendadas.length ? <small>{`Já agendada para ${a.datas_Agendadas.join(', ')}.`}</small> : null}
                        </td>
                        <td>
                          <CustomDatePicker value={a.data_De} onChange={(v) => mudarLinha(k, { data_De: v })} />
                        </td>
                        <td>
                          <CustomTimePicker value={a.hora_De} onChange={(v) => mudarLinha(k, { hora_De: v })} />
                        </td>
                        <td>
                          <CustomDatePicker value={a.data_Ate} onChange={(v) => mudarLinha(k, { data_Ate: v })} />
                        </td>
                        <td>
                          <CustomTimePicker value={a.hora_Ate} onChange={(v) => mudarLinha(k, { hora_Ate: v })} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="form-grid-3">
              <CampoMarcar full rotulo="Substituir agendas futuras do mesmo plano" checked={substituir} onChange={setSubstituir} />
            </div>
          </>
        )
      ) : null}
      <footer className="modal-card__footer">
        {resultado?.length ? (
          <button type="button" className="primary-button" onClick={() => void confirmar()} disabled={Boolean(ocupado)}>
            {ocupado === 'confirmar' ? 'Confirmando...' : 'Confirmar agenda'}
          </button>
        ) : null}
        <button type="button" className={resultado?.length ? 'secondary-button' : 'primary-button'} onClick={() => void calcular()} disabled={Boolean(ocupado)}>
          {ocupado === 'calcular' ? 'Calculando...' : resultado ? 'Recalcular' : 'Calcular'}
        </button>
        <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={Boolean(ocupado)}>
          Cancelar
        </button>
      </footer>
    </Popup>
  );
}

function GerarOrdensModal({ agendas, onClose, onGeradas }: { agendas: AgendaLinha[]; onClose: () => void; onGeradas: () => void }) {
  const { showToast } = useToast();
  // As agendas marcadas não mudam enquanto o popup está aberto.
  const [lista] = useState(() => agendas.map(({ num_Ident, num_Agenda }) => ({ num_Ident, num_Agenda })));
  const [materiais, setMateriais] = useState<Array<MaterialPrevisto & { quantidade: number }> | null>(null);
  const [requisitar, setRequisitar] = useState(true);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    let ativo = true;
    preverMateriaisManut(lista)
      .then((l) => ativo && setMateriais(l.map((m) => ({ ...m, quantidade: m.qtd_Total_Planos }))))
      .catch((e) => {
        if (!ativo) return;
        setMateriais([]);
        showToast(mensagemErro(e), 'error');
      });
    return () => {
      ativo = false;
    };
  }, [lista, showToast]);

  const temMateriais = Boolean(materiais?.length);

  const gerar = async () => {
    setGerando(true);
    try {
      const resp = await gerarOrdensManut(
        lista,
        temMateriais && requisitar,
        (materiais ?? []).map((m) => ({ codigo_Material: m.codigo_Material, quantidade: m.quantidade })),
      );
      const ordens = resp.ordens.map(numeroOM).join(', ');
      showToast(
        resp.requisicoes.length
          ? `Ordens geradas: ${ordens}. Requisições geradas: ${resp.requisicoes.join(', ')}.`
          : `Ordens geradas: ${ordens}.`,
        'success',
      );
      onGeradas();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setGerando(false);
    }
  };

  return (
    <Popup titulo="Gerar ordens de manutenção" onClose={onClose} disabled={gerando}>
      <p>{lista.length === 1 ? `Deseja gerar ${lista.length} ordem de manutenção?` : `Deseja gerar ${lista.length} ordens de manutenção?`}</p>
      {materiais === null ? <p className="module-empty">Carregando materiais previstos...</p> : null}
      {temMateriais ? (
        <>
          <div className="form-grid-3">
            <CampoMarcar full rotulo="Gerar requisição dos materiais previstos" checked={requisitar} onChange={setRequisitar} />
          </div>
          <p className="modulo-ajuda">O que tem saldo vira requisição de material; o que falta vira requisição de compra.</p>
          <div className="table-scroll">
            <table className="clientes-table modulo-tabela">
              <thead>
                <tr>
                  <th>Material</th>
                  <th className="modulo-num">Disponível</th>
                  <th className="modulo-num">Previsto</th>
                  <th className="modulo-num">Requisitar</th>
                </tr>
              </thead>
              <tbody>
                {materiais?.map((m) => (
                  <tr key={m.codigo_Material}>
                    <td>
                      <strong>{m.codigo_Material}</strong>
                      <small>{m.descricao_Portug}</small>
                    </td>
                    <td className="modulo-num">{`${numero(m.qtd_Disponivel)} ${m.unid_Medida ?? ''}`}</td>
                    <td className="modulo-num">{`${numero(m.qtd_Total_Planos)} ${m.unid_Medida ?? ''}`}</td>
                    <td className="modulo-num">
                      <DecimalInput
                        value={m.quantidade}
                        decimals={3}
                        minDecimals={0}
                        min={0}
                        disabled={!requisitar}
                        ariaLabel={`Quantidade a requisitar de ${m.codigo_Material}`}
                        onChange={(v) => setMateriais((l) => l?.map((x) => (x.codigo_Material === m.codigo_Material ? { ...x, quantidade: v } : x)) ?? null)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      <footer className="modal-card__footer">
        <button type="button" className="primary-button" onClick={() => void gerar()} disabled={gerando || materiais === null}>
          {gerando ? 'Gerando...' : 'Gerar ordens'}
        </button>
        <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={gerando}>
          Cancelar
        </button>
      </footer>
    </Popup>
  );
}

function EditarAgendaModal({ agenda, onClose, onSalva }: { agenda: AgendaLinha; onClose: () => void; onSalva: () => void }) {
  const { showToast } = useToast();
  const [form, setForm] = useState({ data_De: agenda.data_De, hora_De: agenda.hora_De, data_Ate: agenda.data_Ate, hora_Ate: agenda.hora_Ate });
  const [salvando, setSalvando] = useState(false);

  const salvar = async () => {
    setSalvando(true);
    try {
      showToast((await alterarAgendaManut({ num_Ident: agenda.num_Ident, num_Agenda: agenda.num_Agenda, ...form })).message, 'success');
      onSalva();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Popup titulo="Alterar agenda" onClose={onClose} disabled={salvando}>
      <p>{`${agenda.num_Ident} - ${agenda.descricao_Plano}`}</p>
      <div className="modulo-periodo">
        <label>
          <span>Data início *</span>
          <CustomDatePicker value={form.data_De} onChange={(v) => setForm((f) => ({ ...f, data_De: v }))} />
        </label>
        <label>
          <span>Hora início *</span>
          <CustomTimePicker value={form.hora_De} onChange={(v) => setForm((f) => ({ ...f, hora_De: v }))} />
        </label>
        <label>
          <span>Data fim *</span>
          <CustomDatePicker value={form.data_Ate} onChange={(v) => setForm((f) => ({ ...f, data_Ate: v }))} />
        </label>
        <label>
          <span>Hora fim *</span>
          <CustomTimePicker value={form.hora_Ate} onChange={(v) => setForm((f) => ({ ...f, hora_Ate: v }))} />
        </label>
      </div>
      <footer className="modal-card__footer">
        <button type="button" className="primary-button" onClick={() => void salvar()} disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar'}
        </button>
        <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
          Cancelar
        </button>
      </footer>
    </Popup>
  );
}
