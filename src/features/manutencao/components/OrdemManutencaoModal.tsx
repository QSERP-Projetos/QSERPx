import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  IoAddOutline,
  IoArrowUndoOutline,
  IoCreateOutline,
  IoDownloadOutline,
  IoPrintOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DataList, DataListItem } from '../../../components/DataList';
import { DecimalInput } from '../../../components/DecimalInput';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  alterarSituacaoOrdemManut,
  atualizarOrdemManut,
  baixarArquivoManut,
  criarRequisicaoManut,
  estornarApontamentoManut,
  excluirApontamentoManut,
  excluirArquivoManut,
  obterOrdemManut,
  salvarPlanoAcaoManut,
  type AcaoOrdemManut,
  type ApoioManut,
  type ApontamentoManut,
  type OrdemManutDetalhe,
  type PlanoItem,
} from '../../../services/manutencaoApi';
import {
  PRIORIDADES,
  SELECIONE,
  TIPOS_ATIVIDADE,
  baixarBlob,
  hoje,
  juntarDataHora,
  mensagemErro,
  moeda,
  numero,
  numeroOM,
  opcoesTecnicos,
  opcoesTipos,
  rotulo,
} from '../utils/manutencaoUtils';
import { ApontamentoModal } from './ApontamentoModal';
import { Abas, BotaoLinha, CampoLeitura, ConfirmacaoPopup, MaterialSelect, Popup, type Confirmacao } from './ManutencaoUi';

export type AbaOrdem = 'dados' | 'apontamentos' | 'causa' | 'requisicoes';

const ABAS = [
  { id: 'apontamentos' as AbaOrdem, label: 'Atividades e apontamentos' },
  { id: 'dados' as AbaOrdem, label: 'Dados da ordem' },
  { id: 'causa' as AbaOrdem, label: 'Causa raiz e plano de ação' },
  { id: 'requisicoes' as AbaOrdem, label: 'Requisições' },
];

const ordemAberta = (om: { situacao_Ordem: number }) => [0, 1, 2].includes(om.situacao_Ordem);

const SITUACAO_REQUISICAO: Record<number, string> = { 0: 'Pendente', 1: 'Pendente', 2: 'Aprovado', 3: 'Liberado', 8: 'Encerrada', 9: 'Cancelada' };

export function OrdemManutencaoModal({
  numOrdem,
  apoio,
  abaInicial = 'apontamentos',
  onClose,
  onAlterada,
  onImprimir,
}: {
  numOrdem: number;
  apoio: ApoioManut;
  abaInicial?: AbaOrdem;
  onClose: () => void;
  onAlterada: () => void;
  onImprimir: (num: number) => Promise<void>;
}) {
  const { showToast } = useToast();
  const [ordem, setOrdem] = useState<OrdemManutDetalhe | null>(null);
  const [aba, setAba] = useState<AbaOrdem>(abaInicial);
  const [apontando, setApontando] = useState<{ apontamento?: ApontamentoManut; item?: PlanoItem } | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);

  const carregar = useCallback(async () => {
    try {
      setOrdem(await obterOrdemManut(numOrdem));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
      onClose();
    }
    // `onClose` só fecha o popup; entrar nas dependências recarregaria a ordem a cada render da lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numOrdem, showToast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const recarregar = async () => {
    await carregar();
    onAlterada();
  };

  const mudarSituacao = (acao: AcaoOrdemManut, titulo: string, pergunta: string, botao: string, tom?: 'danger' | 'warning') =>
    setConfirmacao({
      titulo,
      pergunta,
      botao,
      tom,
      acao: async () => {
        try {
          showToast((await alterarSituacaoOrdemManut(numOrdem, acao)).message, 'success');
          await recarregar();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  if (!ordem) {
    return (
      <Popup titulo={`Ordem de manutenção ${numeroOM(numOrdem)}`} onClose={onClose}>
        <p className="module-empty">Carregando ordem de manutenção...</p>
      </Popup>
    );
  }

  const aberta = ordemAberta(ordem);

  return (
    <>
      <Popup titulo={`Ordem de manutenção ${numeroOM(ordem.num_Ordem)}`} onClose={onClose}>
        <div className="manutencao-resumo">
          <div>
            <strong>{`${ordem.num_Ident} - ${ordem.descricao_Portug}`}</strong>
            <p>{ordem.planejada ? `Plano ${ordem.num_Plano}: ${ordem.descricao_Plano ?? ''}` : (ordem.motivo_Abertura ?? '')}</p>
          </div>
          <div className="manutencao-resumo__selos">
            <StatusBadge label={ordem.descricao_Situacao} tone={ordem.situacao_Ordem === 6 || ordem.situacao_Ordem === 8 ? 'success' : undefined} />
            <StatusBadge tone={ordem.situacao_Uso === 0 ? 'success' : ordem.situacao_Uso === 3 ? 'info' : 'danger'}>
              {`Máquina: ${ordem.descricao_Situacao_Uso}`}
            </StatusBadge>
          </div>
        </div>
        <Abas abas={ABAS} ativa={aba} onChange={setAba} rotulo="Partes da ordem de manutenção" />

        {aba === 'dados' ? <AbaDados key={ordem.num_Ordem} ordem={ordem} apoio={apoio} editavel={aberta} onSalvo={recarregar} /> : null}
        {aba === 'apontamentos' ? (
          <AbaApontamentos
            ordem={ordem}
            editavel={aberta}
            onApontar={(dados) => setApontando(dados)}
            onConfirmar={setConfirmacao}
            onAlterado={recarregar}
          />
        ) : null}
        {aba === 'causa' ? <AbaCausa key={ordem.num_Ordem} ordem={ordem} onSalvo={recarregar} /> : null}
        {aba === 'requisicoes' ? <AbaRequisicoes ordem={ordem} editavel={aberta} onGerada={recarregar} /> : null}

        <footer className="modal-card__footer">
          <button type="button" className="secondary-button" onClick={() => void onImprimir(ordem.num_Ordem).then(recarregar)}>
            <IoPrintOutline size={15} /> Imprimir
          </button>
          {aberta && ordem.situacao_Uso === 0 ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => mudarSituacao('bloquear', 'Bloquear máquina', `Deseja bloquear a máquina ${ordem.num_Ident} para uso?`, 'Sim, bloquear', 'warning')}
            >
              Bloquear máquina
            </button>
          ) : null}
          {aberta && ordem.situacao_Uso === 1 ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                mudarSituacao('liberar', 'Liberar máquina', `Deseja liberar a máquina ${ordem.num_Ident} para uso com a ordem ainda em aberto?`, 'Sim, liberar')
              }
            >
              Liberar máquina
            </button>
          ) : null}
          {ordem.situacao_Ordem === 8 ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => mudarSituacao('reabrir', 'Reabrir ordem', `Deseja reabrir a ordem ${numeroOM(ordem.num_Ordem)}? A máquina volta a ficar bloqueada.`, 'Sim, reabrir', 'warning')}
            >
              Reabrir
            </button>
          ) : null}
          {aberta ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                mudarSituacao(
                  'encerrar',
                  'Encerrar ordem',
                  `Deseja encerrar a ordem ${numeroOM(ordem.num_Ordem)} sem finalizar? A máquina fica bloqueada e os créditos de uso não são renovados.`,
                  'Sim, encerrar',
                  'warning',
                )
              }
            >
              Encerrar OM
            </button>
          ) : null}
          {aberta && ordem.apontamentos.length === 0 ? (
            <button
              type="button"
              className="secondary-button secondary-button--danger"
              onClick={() => mudarSituacao('cancelar', 'Cancelar ordem', `Deseja realmente cancelar a ordem ${numeroOM(ordem.num_Ordem)}?`, 'Sim, cancelar', 'danger')}
            >
              Cancelar OM
            </button>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </Popup>

      {apontando ? (
        <ApontamentoModal
          ordem={ordem}
          apoio={apoio}
          apontamento={apontando.apontamento}
          item={apontando.item}
          onClose={() => setApontando(null)}
          onGravado={() => {
            setApontando(null);
            void recarregar();
          }}
        />
      ) : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

function AbaDados({ ordem, apoio, editavel, onSalvo }: { ordem: OrdemManutDetalhe; apoio: ApoioManut; editavel: boolean; onSalvo: () => Promise<void> }) {
  const { showToast } = useToast();
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState({
    tecnico: ordem.num_Registro_Tecnico ?? '',
    tipo: String(ordem.codigo_Tipo_Plano_Manut ?? ''),
    prioridade: String(ordem.prioridade_Atendimento ?? ''),
    dataTermino: ordem.data_Previsao_Termino,
    horaTermino: ordem.hora_Previsao_Termino,
    observacao: ordem.observacao_Ordem ?? '',
  });
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const resp = await atualizarOrdemManut(ordem.num_Ordem, {
        num_Registro_Tecnico: form.tecnico,
        codigo_Tipo_Plano_Manut: form.tipo ? Number(form.tipo) : null,
        descricao_Problema: ordem.descricao_Problema ?? '',
        observacao_Ordem: form.observacao,
        data_Previsao_Termino: form.dataTermino,
        hora_Previsao_Termino: form.horaTermino,
        prioridade: form.prioridade ? Number(form.prioridade) : null,
      });
      showToast(resp.message, 'success');
      await onSalvo();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
      <div className="form-grid-3">
        <CampoLeitura rotulo="Abertura" valor={juntarDataHora(ordem.data_Abertura, ordem.hora_Abertura)} />
        <CampoLeitura rotulo="Aberta por" valor={ordem.aberto_Por ?? ''} />
        <CampoLeitura rotulo="Origem" valor={ordem.descricao_Origem} />
        {!ordem.planejada ? (
          <label className="form-grid-3__full">
            <span>Motivo da abertura</span>
            <textarea rows={2} value={ordem.motivo_Abertura ?? ''} readOnly />
          </label>
        ) : null}
        <label>
          <span>Técnico responsável</span>
          <SearchableSelect value={form.tecnico} onChange={(v) => mudar({ tecnico: v })} options={[SELECIONE, ...opcoesTecnicos(apoio)]} ariaLabel="Técnico responsável" disabled={!editavel} />
        </label>
        {ordem.planejada ? (
          <>
            <CampoLeitura rotulo="Previsão início" valor={juntarDataHora(ordem.data_Previsao_Inicio, ordem.hora_Previsao_Inicio)} />
            <div className="manutencao-dupla">
              <label>
                <span>Previsão término</span>
                <CustomDatePicker value={form.dataTermino} onChange={(v) => mudar({ dataTermino: v })} disabled={!editavel} />
              </label>
              <label>
                <span>Hora</span>
                <CustomTimePicker value={form.horaTermino} onChange={(v) => mudar({ horaTermino: v })} disabled={!editavel} />
              </label>
            </div>
          </>
        ) : (
          <>
            <label>
              <span>Tipo de plano</span>
              <SearchableSelect value={form.tipo} onChange={(v) => mudar({ tipo: v })} options={[SELECIONE, ...opcoesTipos(apoio, 1)]} ariaLabel="Tipo de plano" disabled={!editavel} />
            </label>
            <label>
              <span>Prioridade</span>
              <SearchableSelect value={form.prioridade} onChange={(v) => mudar({ prioridade: v })} options={PRIORIDADES} enableSearch={false} ariaLabel="Prioridade" disabled={!editavel} />
            </label>
          </>
        )}
        <CampoLeitura rotulo="Custo total" valor={moeda(ordem.custo_Total)} />
        {ordem.situacao_Ordem === 9 ? <CampoLeitura rotulo="Cancelada por" valor={[ordem.cancelado_Por, ordem.data_Cancelado].filter(Boolean).join(' em ')} /> : null}
        <label className="form-grid-3__full">
          <span>Observação</span>
          <textarea rows={3} value={form.observacao} onChange={(e) => mudar({ observacao: e.target.value })} readOnly={!editavel} />
        </label>
      </div>
      {editavel ? (
        <div className="form-actions manutencao-acoes">
          <button type="submit" className="primary-button" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar dados'}
          </button>
        </div>
      ) : null}
    </form>
  );
}

function AbaApontamentos({
  ordem,
  editavel,
  onApontar,
  onConfirmar,
  onAlterado,
}: {
  ordem: OrdemManutDetalhe;
  editavel: boolean;
  onApontar: (dados: { apontamento?: ApontamentoManut; item?: PlanoItem }) => void;
  onConfirmar: (c: Confirmacao) => void;
  onAlterado: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const podeEstornar = editavel || ordem.situacao_Ordem === 6;

  const executar = (acao: () => Promise<{ message: string }>) => async () => {
    try {
      showToast((await acao()).message || 'Operação concluída com sucesso.', 'success');
      await onAlterado();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };

  const baixar = async (codigo: number, nome: string) => {
    try {
      baixarBlob(await baixarArquivoManut(ordem.num_Ordem, codigo), nome);
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };

  const linhaApontamento = (a: ApontamentoManut) => {
    const pendente = a.situacao_Apont === 0;
    const extras = [
      ...a.materiais.map((m) => `${m.descricao_Portug}: ${numero(m.qtd_Utilizada)} ${m.unidade_Medida ?? ''}${m.codigo_Lote ? ` (lote ${m.codigo_Lote})` : ''}`),
      ...a.idents.map((i) => `${i.tipo_Movimento === 1 ? 'Retirado' : i.tipo_Movimento === 2 ? 'Colocado' : 'Auxiliar'}: ${i.num_Ident} - ${i.descricao_Portug}`),
    ];
    return (
      <DataListItem
        key={`ap-${a.num_Apont}`}
        code={`Ap. ${a.num_Apont}`}
        title={a.descricao_Atividade ?? '-'}
        subtitle={a.descricao_Manutencao && a.descricao_Manutencao !== a.descricao_Atividade ? a.descricao_Manutencao : undefined}
        details={[
          { label: 'Início', value: juntarDataHora(a.data_Inicio, a.hora_Inicio) },
          a.data_Fim ? { label: 'Fim', value: juntarDataHora(a.data_Fim, a.hora_Fim) } : null,
          a.nome_Tecnico ? { label: 'Técnico', value: a.nome_Tecnico } : null,
          a.valor_Regulado !== null ? { label: 'Regulado', value: `${numero(a.valor_Regulado_Encontrado)} → ${numero(a.valor_Regulado)}` } : null,
          a.observacoes_Apont ? { label: 'Obs.', value: a.observacoes_Apont } : null,
          extras.length ? { label: 'Uso', value: extras.join('; ') } : null,
        ]}
        status={<StatusBadge tone={pendente ? 'warning' : 'success'}>{pendente ? 'Em andamento' : 'Confirmado'}</StatusBadge>}
        aside={pendente ? null : moeda(a.custo_Apont)}
        actions={
          <>
            {pendente && editavel ? (
              <>
                <BotaoLinha titulo="Continuar apontamento" icone={<IoCreateOutline size={16} />} onClick={() => onApontar({ apontamento: a })} />
                <BotaoLinha
                  titulo="Excluir apontamento"
                  perigo
                  icone={<IoTrashOutline size={16} />}
                  onClick={() =>
                    onConfirmar({
                      titulo: 'Confirmar exclusão',
                      pergunta: `Deseja realmente excluir o apontamento ${a.num_Apont}?`,
                      botao: 'Sim, excluir',
                      andamento: 'Excluindo...',
                      tom: 'danger',
                      acao: executar(() => excluirApontamentoManut(ordem.num_Ordem, a.num_Apont)),
                    })
                  }
                />
              </>
            ) : null}
            {!pendente && podeEstornar ? (
              <BotaoLinha
                titulo="Estornar apontamento"
                icone={<IoArrowUndoOutline size={16} />}
                onClick={() =>
                  onConfirmar({
                    titulo: 'Estornar apontamento',
                    pergunta: `Deseja estornar o apontamento ${a.num_Apont}? Materiais, componentes e créditos voltam ao que eram e o apontamento fica pendente.`,
                    botao: 'Sim, estornar',
                    andamento: 'Estornando...',
                    tom: 'warning',
                    acao: executar(() => estornarApontamentoManut(ordem.num_Ordem, a.num_Apont)),
                  })
                }
              />
            ) : null}
          </>
        }
      />
    );
  };

  const anexos = ordem.apontamentos.flatMap((a) => a.arquivos.map((x) => ({ ...x, apont: a })));
  const semItem = ordem.planejada ? [] : ordem.apontamentos;

  return (
    <div className="manutencao-secoes">
      {editavel && !ordem.planejada ? (
        <div className="manutencao-acoes">
          <button type="button" className="primary-button" onClick={() => onApontar({})}>
            <IoAddOutline size={16} /> Novo apontamento
          </button>
        </div>
      ) : null}

      {ordem.planejada ? (
        <DataList ariaLabel="Atividades do plano">
          {ordem.itens.flatMap((i) => {
            const lista = ordem.apontamentos.filter((a) => a.num_Item === i.num_Item);
            const feito = lista.some((a) => a.situacao_Apont === 1);
            const pendente = lista.some((a) => a.situacao_Apont === 0);
            return [
              <DataListItem
                key={`item-${i.num_Item}`}
                className="manutencao-item-plano"
                code={`Item ${i.num_Item}`}
                title={i.descricao_Atividade}
                subtitle={i.descricao_Item ?? undefined}
                details={[
                  i.tipo_Atividade !== 1 ? { label: 'Tipo', value: rotulo(TIPOS_ATIVIDADE, i.tipo_Atividade) } : null,
                  i.valor_Regulagem_Min !== null || i.valor_Regulagem_Max !== null
                    ? { label: 'Faixa', value: `${numero(i.valor_Regulagem_Min)} a ${numero(i.valor_Regulagem_Max)}` }
                    : null,
                  i.materiais.length ? { label: 'Previsto', value: i.materiais.map((m) => `${m.descricao_Portug} ${numero(m.qtd_Material)} ${m.unidade_Medida ?? ''}`.trim()).join('; ') } : null,
                ]}
                status={feito || pendente ? null : <StatusBadge tone={i.apont_Controlado ? 'warning' : 'neutral'}>{i.apont_Controlado ? 'A fazer' : 'Opcional'}</StatusBadge>}
                actions={editavel && !pendente ? <BotaoLinha titulo="Apontar atividade" icone={<IoAddOutline size={16} />} onClick={() => onApontar({ item: i })} /> : undefined}
              />,
              ...lista.map(linhaApontamento),
            ];
          })}
        </DataList>
      ) : semItem.length === 0 ? (
        <p className="module-empty">Nenhum apontamento registrado nesta ordem.</p>
      ) : (
        <DataList ariaLabel="Apontamentos">{semItem.map(linhaApontamento)}</DataList>
      )}

      {anexos.length ? (
        <section className="manutencao-bloco" aria-label="Anexos">
          <header>
            <h3>Anexos</h3>
          </header>
          {anexos.map((x) => (
            <div key={x.codigo_Arquivo} className="manutencao-arquivo">
              <span data-no-translate>{x.nome_Arquivo}</span>
              <span className="manutencao-bloco__acoes">
                <BotaoLinha titulo="Baixar arquivo" icone={<IoDownloadOutline size={16} />} onClick={() => void baixar(x.codigo_Arquivo, x.nome_Arquivo)} />
                {editavel ? (
                  <BotaoLinha
                    titulo="Excluir arquivo"
                    perigo
                    icone={<IoTrashOutline size={16} />}
                    onClick={() =>
                      onConfirmar({
                        titulo: 'Confirmar exclusão',
                        pergunta: `Deseja realmente excluir o arquivo ${x.nome_Arquivo}?`,
                        botao: 'Sim, excluir',
                        andamento: 'Excluindo...',
                        tom: 'danger',
                        acao: executar(() => excluirArquivoManut(ordem.num_Ordem, x.apont.num_Apont, x.codigo_Arquivo)),
                      })
                    }
                  />
                ) : null}
              </span>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function AbaCausa({ ordem, onSalvo }: { ordem: OrdemManutDetalhe; onSalvo: () => Promise<void> }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState({
    problema: ordem.descricao_Problema ?? '',
    plano: ordem.descricao_Plano_Acao ?? '',
    prazo: ordem.data_Prazo_Acao,
    responsavel: ordem.responsavel_Acao ?? '',
  });
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const editavel = ordem.situacao_Ordem !== 9;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.problema, form.plano, form.prazo, form.responsavel])) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    setSalvando(true);
    try {
      const resp = await salvarPlanoAcaoManut(ordem.num_Ordem, {
        descricao_Problema: form.problema,
        descricao_Plano_Acao: form.plano,
        data_Prazo_Acao: form.prazo,
        responsavel_Acao: form.responsavel,
      });
      showToast(resp.message, 'success');
      await onSalvo();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
      <div className="form-grid-3">
        <label className="form-grid-3__full">
          <span>Causa raiz do problema *</span>
          <textarea rows={3} className={obrig.inputClass(form.problema)} value={form.problema} onChange={(e) => mudar({ problema: e.target.value })} readOnly={!editavel} />
          {obrig.error(form.problema)}
        </label>
        <label className="form-grid-3__full">
          <span>Plano de ação *</span>
          <textarea rows={3} className={obrig.inputClass(form.plano)} value={form.plano} onChange={(e) => mudar({ plano: e.target.value })} readOnly={!editavel} />
          {obrig.error(form.plano)}
        </label>
        <label>
          <span>Prazo *</span>
          <CustomDatePicker className={obrig.wrapperClass(form.prazo)} value={form.prazo} onChange={(v) => mudar({ prazo: v })} disabled={!editavel} />
          {obrig.error(form.prazo)}
        </label>
        <label className="form-grid-3__span2">
          <span>Responsável *</span>
          <input className={obrig.inputClass(form.responsavel)} maxLength={50} value={form.responsavel} onChange={(e) => mudar({ responsavel: e.target.value })} readOnly={!editavel} />
          {obrig.error(form.responsavel)}
        </label>
      </div>
      {editavel ? (
        <div className="form-actions manutencao-acoes">
          <button type="submit" className="primary-button" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar plano de ação'}
          </button>
        </div>
      ) : null}
    </form>
  );
}

type TipoRequisicao = 'material' | 'compra' | 'servico';
const TIPOS_REQUISICAO = [
  { value: 'material', label: 'Material do estoque' },
  { value: 'compra', label: 'Compra' },
  { value: 'servico', label: 'Serviço' },
];
const itemVazio = () => ({ codigo: '', descricao: '', unidade: '', quantidade: 0 });

function AbaRequisicoes({ ordem, editavel, onGerada }: { ordem: OrdemManutDetalhe; editavel: boolean; onGerada: () => Promise<void> }) {
  const { showToast } = useToast();
  const [nova, setNova] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [tipo, setTipo] = useState<TipoRequisicao>('material');
  const [itens, setItens] = useState([itemVazio()]);
  const [necessidade, setNecessidade] = useState(hoje(7));
  const [servico, setServico] = useState({ descricao: '', quantidade: 1, unidade: 'UN' });
  const [observacao, setObservacao] = useState('');

  const gerar = async (e: FormEvent) => {
    e.preventDefault();
    if (tipo === 'servico' ? !servico.descricao.trim() || servico.quantidade <= 0 : itens.some((i) => !i.codigo || i.quantidade <= 0)) {
      showToast(tipo === 'servico' ? 'Informe a descrição e a quantidade do serviço.' : 'Informe o material e a quantidade de cada linha.', 'error');
      return;
    }
    setSalvando(true);
    try {
      const resp = await criarRequisicaoManut(ordem.num_Ordem, {
        tipo,
        observacao,
        data_Necessidade: tipo === 'compra' ? necessidade : undefined,
        itens: tipo === 'servico' ? undefined : itens.map((i) => ({ codigo_Material: i.codigo, quantidade: i.quantidade })),
        descricao_Servico: servico.descricao,
        qtd_Servico: servico.quantidade,
        unid_Servico: servico.unidade,
      });
      showToast(`Requisição ${resp.num_Requisicao} gerada com sucesso.`, 'success');
      setNova(false);
      setItens([itemVazio()]);
      setServico({ descricao: '', quantidade: 1, unidade: 'UN' });
      setObservacao('');
      await onGerada();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="manutencao-secoes">
      {editavel && !nova ? (
        <div className="manutencao-acoes">
          <button type="button" className="primary-button" onClick={() => setNova(true)}>
            <IoAddOutline size={16} /> Nova requisição
          </button>
        </div>
      ) : null}
      {nova ? (
        <form className="module-form manutencao-bloco" onSubmit={(e) => void gerar(e)} noValidate>
          <div className="form-grid-3">
            <label>
              <span>Tipo de requisição</span>
              <SearchableSelect value={tipo} onChange={(v) => setTipo(v as TipoRequisicao)} options={TIPOS_REQUISICAO} enableSearch={false} ariaLabel="Tipo de requisição" />
            </label>
            {tipo === 'compra' ? (
              <label>
                <span>Data necessidade *</span>
                <CustomDatePicker value={necessidade} onChange={setNecessidade} />
              </label>
            ) : null}
            {tipo === 'servico' ? (
              <>
                <label>
                  <span>Quantidade *</span>
                  <DecimalInput value={servico.quantidade} onChange={(v) => setServico((s) => ({ ...s, quantidade: v }))} decimals={3} minDecimals={0} min={0} ariaLabel="Quantidade do serviço" />
                </label>
                <label>
                  <span>Unidade</span>
                  <input maxLength={3} value={servico.unidade} onChange={(e) => setServico((s) => ({ ...s, unidade: e.target.value.toUpperCase() }))} />
                </label>
                <label className="form-grid-3__full">
                  <span>Descrição do serviço *</span>
                  <textarea rows={2} value={servico.descricao} onChange={(e) => setServico((s) => ({ ...s, descricao: e.target.value }))} placeholder="Descreva o serviço a contratar" />
                </label>
              </>
            ) : null}
          </div>
          {tipo !== 'servico'
            ? itens.map((item, n) => (
                // As linhas não têm código próprio e só entram no fim ou saem inteiras.
                <div key={n} className="manutencao-linha manutencao-linha--requisicao">
                  <label>
                    <span>Material *</span>
                    <MaterialSelect
                      value={item.codigo}
                      descricao={item.descricao}
                      onChange={(m) => setItens((l) => l.map((x, i) => (i === n ? { ...x, codigo: m.codigo_Material, descricao: m.descricao_Portug, unidade: m.unidade_Medida ?? '' } : x)))}
                    />
                  </label>
                  <label>
                    <span>{item.unidade ? `Quantidade (${item.unidade}) *` : 'Quantidade *'}</span>
                    <DecimalInput value={item.quantidade} onChange={(v) => setItens((l) => l.map((x, i) => (i === n ? { ...x, quantidade: v } : x)))} decimals={3} minDecimals={0} min={0} ariaLabel="Quantidade" />
                  </label>
                  {n === itens.length - 1 ? (
                    <BotaoLinha titulo="Adicionar material" icone={<IoAddOutline size={16} />} onClick={() => setItens((l) => [...l, itemVazio()])} />
                  ) : (
                    <BotaoLinha titulo="Remover material" perigo icone={<IoTrashOutline size={16} />} onClick={() => setItens((l) => l.filter((_, i) => i !== n))} />
                  )}
                </div>
              ))
            : null}
          {tipo !== 'servico' ? (
            <div className="form-grid-3">
              <label className="form-grid-3__full">
                <span>Observação</span>
                <input value={observacao} onChange={(e) => setObservacao(e.target.value)} />
              </label>
            </div>
          ) : null}
          <div className="form-actions manutencao-acoes">
            <button type="submit" className="primary-button" disabled={salvando}>
              {salvando ? 'Gerando...' : 'Gerar requisição'}
            </button>
            <button type="button" className="secondary-button" onClick={() => setNova(false)} disabled={salvando}>
              Cancelar
            </button>
          </div>
        </form>
      ) : null}
      {ordem.requisicoes.length === 0 ? (
        nova ? null : <p className="module-empty">Nenhuma requisição encontrada.</p>
      ) : (
        <DataList ariaLabel="Requisições">
          {ordem.requisicoes.map((r) => (
            <DataListItem
              key={`${r.tipo}-${r.num_Requisicao}`}
              code={`#${r.num_Requisicao}`}
              title={r.tipo}
              details={[{ label: 'Data', value: r.data }]}
              status={<StatusBadge label={SITUACAO_REQUISICAO[r.situacao ?? 0] ?? 'Em andamento'} />}
            />
          ))}
        </DataList>
      )}
    </div>
  );
}
