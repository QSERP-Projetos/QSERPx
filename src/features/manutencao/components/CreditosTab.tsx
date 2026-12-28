import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { IoAddOutline, IoArrowUndoOutline, IoOptionsOutline, IoRefreshOutline, IoTimeOutline } from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  alterarCreditos,
  apontarUso,
  estornarUso,
  listarCreditosMaterial,
  listarMovimentosCredito,
  listarUsos,
  monitorarCreditos,
  type ApoioManut,
  type CreditoMonitor,
  type MovimentoCredito,
  type UsoIdent,
} from '../../../services/manutencaoApi';
import { useOrdenacao } from '../../../hooks/useOrdenacao';
import { SELECIONE, hoje, horaAtual, instante, juntarDataHora, mensagemErro, numero, rotulo, validarPeriodo } from '../../../utils/moduloUtils';
import { TIPOS_CREDITO, opcoesEquipamentos, opcoesMateriaisMaquina, opcoesTipos } from '../utils/manutencaoUtils';
import { Abas, BotaoLinha, BotaoTopo, ConfirmacaoPopup, EstadoLista, Popup, TopoLista, type Confirmacao } from '../../../components/ModuloUi';

type Campo = 'gasto' | 'maquina' | 'previsao';
const CAMPOS: Record<Campo, (c: CreditoMonitor) => string | number> = {
  gasto: (c) => c.perc_Gasto,
  maquina: (c) => c.num_Ident,
  previsao: (c) => instante(c.data_Previsao) || Number.MAX_SAFE_INTEGER,
};

const faixa = (p: number) => (p >= 100 ? 'danger' : p >= 80 ? 'warning' : 'success');

export function CreditosTab({ apoio }: { apoio: ApoioManut }) {
  const { showToast } = useToast();
  const [linhas, setLinhas] = useState<CreditoMonitor[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [uso, setUso] = useState<string | null>(null);
  const [alterar, setAlterar] = useState<{ material: string; tipo: string } | null>(null);
  const [historico, setHistorico] = useState<string | null>(null);
  const { busca, setBusca, campo, direcao, ordenar, visiveis } = useOrdenacao(linhas, CAMPOS, 'gasto', 'desc');

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setLinhas(await monitorarCreditos());
    } catch (e) {
      showToast(mensagemErro(e), 'error');
      setLinhas([]);
    } finally {
      setCarregando(false);
    }
  }, [showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <>
      <TopoLista titulo="Créditos de uso" resumo={`${visiveis.length} encontrados`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel="Créditos de uso" placeholder="Pesquisar máquina ou plano" />
        <BotaoTopo titulo="Atualizar" icone={<IoRefreshOutline size={16} />} onClick={() => void carregar()} disabled={carregando} />
        <BotaoTopo titulo="Alterar créditos" icone={<IoOptionsOutline size={16} />} onClick={() => setAlterar({ material: '', tipo: '' })} />
        <BotaoTopo titulo="Apontar uso" primario icone={<IoAddOutline size={16} />} onClick={() => setUso('')} />
      </TopoLista>

      <EstadoLista carregando={carregando} textoCarregando="Carregando créditos de uso..." vazio={visiveis.length === 0} textoVazio="Nenhum crédito de uso encontrado.">
        <div className="data-cards-region">
          <DataListSortBar
            options={[
              { field: 'gasto', label: 'Consumo' },
              { field: 'maquina', label: 'Máquina' },
              { field: 'previsao', label: 'Previsão' },
            ]}
            active={campo}
            direction={direcao}
            onSort={ordenar}
          />
          <DataList ariaLabel="Créditos de uso">
            {visiveis.map((c) => (
              <DataListItem
                key={`${c.num_Ident}|${c.codigo_Tipo_Plano_Manut}`}
                code={c.num_Ident}
                title={c.descricao_Portug}
                subtitle={c.descricao_Plano}
                details={[
                  { label: 'Usados', value: `${numero(c.credito_Uso_Gasto, 0)} de ${numero(c.credito_Uso_Inicial, 0)}` },
                  { label: 'Conta por', value: `${rotulo(TIPOS_CREDITO, c.tipo_Credito_Uso)} x ${c.credito_Por_Uni}` },
                  { label: 'Desde', value: c.data_Credito_Inicial },
                  c.data_Previsao ? { label: 'Próxima manutenção', value: c.data_Previsao } : null,
                  c.aviso ? { label: 'Aviso', value: c.aviso } : null,
                ]}
                status={
                  <>
                    <progress className={`modulo-barra modulo-barra--${faixa(c.perc_Gasto)}`} max={100} value={Math.min(100, c.perc_Gasto)} aria-label={`Consumo da máquina ${c.num_Ident}`} />
                    <StatusBadge tone={faixa(c.perc_Gasto)}>{`${numero(c.perc_Gasto, 0)}%`}</StatusBadge>
                  </>
                }
                onOpen={() => setHistorico(c.num_Ident)}
                actions={
                  <>
                    <BotaoLinha titulo="Apontar uso" icone={<IoTimeOutline size={16} />} onClick={() => setUso(c.num_Ident)} />
                    <BotaoLinha titulo="Alterar créditos" icone={<IoOptionsOutline size={16} />} onClick={() => setAlterar({ material: c.codigo_Material, tipo: String(c.codigo_Tipo_Plano_Manut) })} />
                  </>
                }
              />
            ))}
          </DataList>
        </div>
      </EstadoLista>

      {uso !== null ? (
        <ApontarUsoModal
          apoio={apoio}
          inicial={uso}
          pedeQuantidade={(ident) => linhas.some((l) => l.num_Ident === ident && l.tipo_Credito_Uso === 1)}
          onClose={() => setUso(null)}
          onGravado={() => {
            setUso(null);
            void carregar();
          }}
        />
      ) : null}
      {alterar ? (
        <AlterarCreditosModal
          apoio={apoio}
          inicial={alterar}
          onClose={() => setAlterar(null)}
          onSalvo={() => {
            setAlterar(null);
            void carregar();
          }}
        />
      ) : null}
      {historico ? <HistoricoModal numIdent={historico} onClose={() => setHistorico(null)} onAlterado={() => void carregar()} /> : null}
    </>
  );
}

function ApontarUsoModal({ apoio, inicial, pedeQuantidade, onClose, onGravado }: {
  apoio: ApoioManut;
  inicial: string;
  pedeQuantidade: (ident: string) => boolean;
  onClose: () => void;
  onGravado: () => void;
}) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(() => ({ ident: inicial, dataInicio: hoje(), horaInicio: '', dataFim: hoje(), horaFim: horaAtual(), quantidade: '', documento: '' }));
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const comQuantidade = pedeQuantidade(form.ident);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.ident, form.dataInicio, form.horaInicio, form.dataFim, form.horaFim, ...(comQuantidade ? [form.quantidade] : [])])) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    setSalvando(true);
    try {
      const resp = await apontarUso({
        num_Ident: form.ident,
        data_Inicio: form.dataInicio,
        hora_Inicio: form.horaInicio,
        data_Fim: form.dataFim,
        hora_Fim: form.horaFim,
        quantidade: form.quantidade ? Number(form.quantidade) : null,
        documento: form.documento,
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
    <Popup titulo="Apontar uso" onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
        <div className="form-grid-3">
          <label className="form-grid-3__full">
            <span>Máquina ou equipamento *</span>
            <SearchableSelect className={obrig.wrapperClass(form.ident)} value={form.ident} onChange={(v) => mudar({ ident: v })} options={[SELECIONE, ...opcoesEquipamentos(apoio.equipamentos)]} ariaLabel="Máquina ou equipamento" />
            {obrig.error(form.ident)}
          </label>
        </div>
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
        <div className="form-grid-3">
          <label>
            <span>{comQuantidade ? 'Quantidade *' : 'Quantidade'}</span>
            <input className={comQuantidade ? obrig.inputClass(form.quantidade) : undefined} inputMode="numeric" value={form.quantidade} onChange={(e) => mudar({ quantidade: e.target.value.replace(/\D/g, '') })} />
            {comQuantidade ? obrig.error(form.quantidade) : null}
          </label>
          <label className="form-grid-3__span2">
            <span>Documento</span>
            <input value={form.documento} maxLength={20} onChange={(e) => mudar({ documento: e.target.value })} placeholder="Ex: OF 1234" />
          </label>
        </div>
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

type LinhaCredito = { ident: string; tipo: string; porUnidade: string; inicial: string; data: string; gasto: number; marcada: boolean };

function AlterarCreditosModal({ apoio, inicial, onClose, onSalvo }: { apoio: ApoioManut; inicial: { material: string; tipo: string }; onClose: () => void; onSalvo: () => void }) {
  const { showToast } = useToast();
  const [chave, setChave] = useState(inicial);
  const [linhas, setLinhas] = useState<LinhaCredito[]>([]);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    if (!chave.material || !chave.tipo) return undefined;
    listarCreditosMaterial(chave.material, Number(chave.tipo))
      .then((lista) => {
        if (!ativo) return;
        setLinhas(
          lista.map((c) => ({
            ident: c.num_Ident,
            tipo: String(c.tipo_Credito_Uso ?? 2),
            porUnidade: String(c.credito_Por_Uni ?? 1),
            inicial: c.credito_Uso_Inicial == null ? '' : String(c.credito_Uso_Inicial),
            data: c.data_Credito_Inicial || hoje(),
            gasto: c.credito_Uso_Gasto ?? 0,
            marcada: c.tipo_Credito_Uso != null,
          })),
        );
      })
      .catch((e) => ativo && showToast(mensagemErro(e), 'error'));
    return () => {
      ativo = false;
    };
  }, [chave, showToast]);

  const mudar = (ident: string, parte: Partial<LinhaCredito>) => setLinhas((l) => l.map((x) => (x.ident === ident ? { ...x, marcada: true, ...parte } : x)));

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const itens = linhas.filter((l) => l.marcada);
    if (!itens.length) {
      showToast('Selecione ao menos uma máquina.', 'error');
      return;
    }
    if (itens.some((l) => !Number(l.porUnidade) || !Number(l.inicial) || !l.data)) {
      showToast('Informe os créditos por unidade, os créditos iniciais e a data das máquinas selecionadas.', 'error');
      return;
    }
    setSalvando(true);
    try {
      const resp = await alterarCreditos(
        Number(chave.tipo),
        itens.map((l) => ({ num_Ident: l.ident, tipo_Credito_Uso: Number(l.tipo), credito_Por_Uni: Number(l.porUnidade), credito_Uso_Inicial: Number(l.inicial), data_Credito_Inicial: l.data })),
      );
      showToast(resp.message, 'success');
      onSalvo();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Popup titulo="Alterar créditos de uso" onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
        <div className="form-grid-3">
          <label className="form-grid-3__span2">
            <span>Material da máquina *</span>
            <SearchableSelect value={chave.material} onChange={(v) => setChave((c) => ({ ...c, material: v }))} options={opcoesMateriaisMaquina(apoio)} ariaLabel="Material da máquina" />
          </label>
          <label>
            <span>Tipo de plano *</span>
            <SearchableSelect value={chave.tipo} onChange={(v) => setChave((c) => ({ ...c, tipo: v }))} options={opcoesTipos(apoio, 1)} ariaLabel="Tipo de plano" />
          </label>
        </div>
        {!chave.material || !chave.tipo ? (
          <p className="module-empty">Escolha o material e o tipo de plano para ver as máquinas.</p>
        ) : linhas.length === 0 ? (
          <p className="module-empty">Nenhuma máquina liberada encontrada para esse material.</p>
        ) : (
          <>
            <p className="modulo-ajuda">Mudar a forma de contar ou os créditos por unidade zera o consumo já registrado.</p>
            <div className="table-scroll">
              <table className="clientes-table modulo-tabela">
                <thead>
                  <tr>
                    <th aria-label="Selecionar" />
                    <th>Máquina</th>
                    <th>Conta por</th>
                    <th className="modulo-num">Créditos por unidade</th>
                    <th className="modulo-num">Créditos iniciais</th>
                    <th>Data inicial</th>
                    <th className="modulo-num">Usados</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((l) => (
                    <tr key={l.ident}>
                      <td>
                        <input type="checkbox" aria-label={`Selecionar máquina ${l.ident}`} checked={l.marcada} onChange={() => mudar(l.ident, { marcada: !l.marcada })} />
                      </td>
                      <td>
                        <strong>{l.ident}</strong>
                      </td>
                      <td>
                        <SearchableSelect value={l.tipo} onChange={(v) => mudar(l.ident, { tipo: v })} options={TIPOS_CREDITO} enableSearch={false} ariaLabel="Conta por" />
                      </td>
                      <td className="modulo-num">
                        <input inputMode="numeric" aria-label="Créditos por unidade" value={l.porUnidade} onChange={(e) => mudar(l.ident, { porUnidade: e.target.value.replace(/\D/g, '') })} />
                      </td>
                      <td className="modulo-num">
                        <input inputMode="numeric" aria-label="Créditos iniciais" value={l.inicial} onChange={(e) => mudar(l.ident, { inicial: e.target.value.replace(/\D/g, '') })} />
                      </td>
                      <td>
                        <CustomDatePicker value={l.data} onChange={(v) => mudar(l.ident, { data: v })} />
                      </td>
                      <td className="modulo-num">{numero(l.gasto, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <footer className="modal-card__footer">
          <button type="submit" className="primary-button" disabled={salvando || !linhas.length}>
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

function HistoricoModal({ numIdent, onClose, onAlterado }: { numIdent: string; onClose: () => void; onAlterado: () => void }) {
  const { showToast } = useToast();
  const [aba, setAba] = useState<'usos' | 'movimentos'>('usos');
  const [periodo, setPeriodo] = useState(() => ({ de: hoje(-90), ate: hoje() }));
  const [usos, setUsos] = useState<UsoIdent[] | null>(null);
  const [movimentos, setMovimentos] = useState<MovimentoCredito[]>([]);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);

  const carregar = useCallback(
    () =>
      validarPeriodo(periodo.de, periodo.ate)
        ? Promise.resolve()
        : Promise.all([listarUsos(numIdent, periodo.de, periodo.ate), listarMovimentosCredito(numIdent, periodo.de, periodo.ate)])
            .then(([u, m]) => {
              setUsos(u);
              setMovimentos(m);
            })
            .catch((e) => {
              showToast(mensagemErro(e), 'error');
              setUsos([]);
            }),
    [numIdent, periodo, showToast],
  );

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <>
      <Popup titulo={`Histórico de créditos: ${numIdent}`} onClose={onClose}>
        <div className="form-grid-3">
          <label>
            <span>Data início</span>
            <CustomDatePicker value={periodo.de} onChange={(v) => setPeriodo((p) => ({ ...p, de: v }))} />
          </label>
          <label>
            <span>Data fim</span>
            <CustomDatePicker value={periodo.ate} onChange={(v) => setPeriodo((p) => ({ ...p, ate: v }))} />
          </label>
        </div>
        <Abas
          abas={[
            { id: 'usos', label: 'Usos apontados' },
            { id: 'movimentos', label: 'Movimentos de créditos' },
          ]}
          ativa={aba}
          onChange={setAba}
          rotulo="Histórico"
        />
        {usos === null ? (
          <p className="module-empty">Carregando histórico...</p>
        ) : aba === 'usos' ? (
          usos.length === 0 ? (
            <p className="module-empty">Nenhum uso encontrado.</p>
          ) : (
            <DataList ariaLabel="Usos apontados">
              {usos.map((u) => (
                <DataListItem
                  key={u.num_Agenda}
                  title={`${juntarDataHora(u.data_Inicio, u.hora_Inicio)} a ${juntarDataHora(u.data_Fim, u.hora_Fim)}`}
                  details={[u.quantidade ? { label: 'Quantidade', value: numero(u.quantidade) } : null, u.num_Documento ? { label: 'Documento', value: u.num_Documento } : null]}
                  actions={
                    <BotaoLinha
                      titulo="Estornar uso"
                      icone={<IoArrowUndoOutline size={16} />}
                      onClick={() =>
                        setConfirmacao({
                          titulo: 'Estornar uso',
                          pergunta: `Deseja estornar o uso de ${juntarDataHora(u.data_Inicio, u.hora_Inicio)}?`,
                          botao: 'Sim, estornar',
                          andamento: 'Estornando...',
                          tom: 'warning',
                          acao: async () => {
                            try {
                              showToast((await estornarUso(numIdent, u.num_Agenda)).message, 'success');
                              await carregar();
                              onAlterado();
                            } catch (e) {
                              showToast(mensagemErro(e), 'error');
                            }
                          },
                        })
                      }
                    />
                  }
                />
              ))}
            </DataList>
          )
        ) : movimentos.length === 0 ? (
          <p className="module-empty">Nenhum movimento encontrado.</p>
        ) : (
          <DataList ariaLabel="Movimentos de créditos">
            {movimentos.map((m) => (
              <DataListItem
                key={m.num_Movimento}
                code={m.data_Movimento}
                title={m.descricao_Movimento}
                subtitle={m.descricao_Plano ?? undefined}
                details={[
                  { label: 'Sobre', value: m.sobre },
                  { label: 'Saldo', value: numero(m.credito_Resultante, 0) },
                  m.num_Documento ? { label: 'Documento', value: m.num_Documento } : null,
                  m.codigo_Usuario ? { label: 'Usuário', value: m.codigo_Usuario } : null,
                ]}
                aside={numero(m.credito_Uso_Movimento, 0)}
              />
            ))}
          </DataList>
        )}
        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </Popup>
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}
