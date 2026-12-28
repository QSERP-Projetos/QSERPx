import { useState, type FormEvent } from 'react';
import { IoAddOutline, IoCreateOutline, IoTrashOutline } from 'react-icons/io5';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DataList, DataListItem } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  excluirAtividadeManut,
  excluirMotivoRetirada,
  excluirTipoPlanoManut,
  salvarAtividadeManut,
  salvarMotivoRetirada,
  salvarParametrosManut,
  salvarTipoPlanoManut,
  type ApoioManut,
  type AtividadeManut,
  type MotivoRetirada,
  type TipoPlanoManut,
} from '../../../services/manutencaoApi';
import { filterListByTerm } from '../../../utils/filterListByTerm';
import { mensagemErro, rotulo, type Opcao } from '../../../utils/moduloUtils';
import { TIPOS_ATIVIDADE } from '../utils/manutencaoUtils';
import { BotaoLinha, BotaoTopo, CampoMarcar, ConfirmacaoPopup, EstadoLista, Popup, TopoLista, type Confirmacao } from '../../../components/ModuloUi';

export type TipoCadastro = 'tipos' | 'atividades' | 'motivos';

const NATUREZAS: Opcao[] = [
  { value: '1', label: 'Normal' },
  { value: '2', label: 'Rotineiro' },
];
const TIPOS_AGENDA: Opcao[] = [
  { value: '1', label: 'Dia da semana' },
  { value: '2', label: 'Quinzena' },
  { value: '3', label: 'Dia do mês' },
  { value: '4', label: 'Sem dia preferido' },
];
const DIAS_SEMANA: Opcao[] = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'].map((label, i) => ({ value: String(i + 1), label }));
const QUINZENAS: Opcao[] = [
  { value: '1', label: 'Primeira quinzena' },
  { value: '2', label: 'Segunda quinzena' },
];
const DIAS_MES: Opcao[] = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
const DESTINOS: Opcao[] = [
  { value: '1', label: 'Conserto' },
  { value: '2', label: 'Substituição' },
  { value: '3', label: 'Sucata' },
];

const opcoesDia = (tipoAgenda: string) => (tipoAgenda === '1' ? DIAS_SEMANA : tipoAgenda === '2' ? QUINZENAS : DIAS_MES);

const TEXTOS: Record<TipoCadastro, { titulo: string; novo: string; vazio: string; pesquisa: string }> = {
  tipos: { titulo: 'Tipos de plano', novo: 'Novo tipo de plano', vazio: 'Nenhum tipo de plano encontrado.', pesquisa: 'Pesquisar tipo de plano' },
  atividades: { titulo: 'Atividades de manutenção', novo: 'Nova atividade', vazio: 'Nenhuma atividade encontrada.', pesquisa: 'Pesquisar atividade' },
  motivos: { titulo: 'Motivos de retirada', novo: 'Novo motivo de retirada', vazio: 'Nenhum motivo de retirada encontrado.', pesquisa: 'Pesquisar motivo' },
};

type Linha = { codigo: number; titulo: string; subtitulo?: string; detalhes: Array<{ label: string; value: string } | null>; ativo: boolean };

const agendaDoTipo = (t: TipoPlanoManut) => {
  if (t.tipo_Plano === 2) return null;
  const agenda = String(t.tipo_Agenda ?? '');
  return { label: 'Agenda', value: agenda === '4' ? rotulo(TIPOS_AGENDA, agenda) : agenda === '3' ? `Dia ${t.dia_Preferido}` : rotulo(opcoesDia(agenda), t.dia_Preferido) };
};

const montarLinhas = (tipo: TipoCadastro, apoio: ApoioManut): Linha[] => {
  if (tipo === 'tipos')
    return apoio.tipos_Plano.map((t) => ({
      codigo: t.codigo_Tipo_Plano_Manut,
      titulo: t.descricao_Plano,
      detalhes: [{ label: 'Natureza', value: rotulo(NATUREZAS, t.tipo_Plano) }, agendaDoTipo(t), t.hora_De ? { label: 'Horário', value: [t.hora_De, t.hora_Ate].filter(Boolean).join(' - ') } : null],
      ativo: t.ativo,
    }));
  if (tipo === 'atividades')
    return apoio.atividades.map((a) => ({
      codigo: a.codigo_Atividade,
      titulo: a.descricao_Atividade,
      subtitulo: a.descricao_Detalhada ?? undefined,
      detalhes: [{ label: 'Tipo', value: rotulo(TIPOS_ATIVIDADE, a.tipo_Atividade) }],
      ativo: a.ativo,
    }));
  return apoio.motivos_Retirada.map((m) => ({
    codigo: m.codigo_Motivo,
    titulo: m.descricao_Motivo,
    detalhes: [{ label: 'Destino da peça', value: rotulo(DESTINOS, m.destino_Peca) }],
    ativo: m.ativo,
  }));
};

const EXCLUIR = { tipos: excluirTipoPlanoManut, atividades: excluirAtividadeManut, motivos: excluirMotivoRetirada };

export function CadastrosTab({ tipo, apoio, carregando, recarregar }: { tipo: TipoCadastro; apoio: ApoioManut; carregando: boolean; recarregar: () => Promise<void> }) {
  const { showToast } = useToast();
  const [busca, setBusca] = useState('');
  const [editando, setEditando] = useState<number | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const textos = TEXTOS[tipo];
  const linhas = filterListByTerm(montarLinhas(tipo, apoio), busca);

  const fechar = () => setEditando(null);
  const salvo = () => {
    fechar();
    void recarregar();
  };

  return (
    <>
      <TopoLista titulo={textos.titulo} resumo={`${linhas.length} encontrados`}>
        <ListSearchField value={busca} onChange={setBusca} mobileLabel={textos.titulo} placeholder={textos.pesquisa} />
        <BotaoTopo titulo={textos.novo} primario icone={<IoAddOutline size={16} />} onClick={() => setEditando(0)} />
      </TopoLista>
      <EstadoLista carregando={carregando} textoCarregando="Carregando registros..." vazio={linhas.length === 0} textoVazio={textos.vazio}>
        <DataList ariaLabel={textos.titulo}>
          {linhas.map((l) => (
            <DataListItem
              key={l.codigo}
              code={`#${l.codigo}`}
              title={l.titulo}
              subtitle={l.subtitulo}
              details={l.detalhes}
              status={<StatusBadge label={l.ativo ? 'Ativo' : 'Inativo'} />}
              actions={
                <>
                  <BotaoLinha titulo="Editar" icone={<IoCreateOutline size={16} />} onClick={() => setEditando(l.codigo)} />
                  <BotaoLinha
                    titulo="Excluir"
                    perigo
                    icone={<IoTrashOutline size={16} />}
                    onClick={() =>
                      setConfirmacao({
                        titulo: 'Confirmar exclusão',
                        pergunta: `Deseja realmente excluir ${l.titulo}?`,
                        botao: 'Sim, excluir',
                        andamento: 'Excluindo...',
                        tom: 'danger',
                        acao: async () => {
                          try {
                            showToast((await EXCLUIR[tipo](l.codigo)).message, 'success');
                            await recarregar();
                          } catch (e) {
                            showToast(mensagemErro(e), 'error');
                          }
                        },
                      })
                    }
                  />
                </>
              }
            />
          ))}
        </DataList>
      </EstadoLista>
      {editando !== null && tipo === 'tipos' ? <TipoPlanoModal atual={apoio.tipos_Plano.find((t) => t.codigo_Tipo_Plano_Manut === editando)} onClose={fechar} onSalvo={salvo} /> : null}
      {editando !== null && tipo === 'atividades' ? <AtividadeModal atual={apoio.atividades.find((a) => a.codigo_Atividade === editando)} onClose={fechar} onSalvo={salvo} /> : null}
      {editando !== null && tipo === 'motivos' ? <MotivoModal atual={apoio.motivos_Retirada.find((m) => m.codigo_Motivo === editando)} onClose={fechar} onSalvo={salvo} /> : null}
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

type PropsCadastro<T> = { atual?: T; onClose: () => void; onSalvo: () => void };

function useSalvar(onSalvo: () => void) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [salvando, setSalvando] = useState(false);
  const enviar = async (obrigatorios: unknown[], acao: () => Promise<{ message: string }>) => {
    if (!obrig.validate(obrigatorios)) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    setSalvando(true);
    try {
      showToast((await acao()).message, 'success');
      onSalvo();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando(false);
    }
  };
  return { obrig, salvando, enviar };
}

function RodapeSalvar({ salvando, onClose }: { salvando: boolean; onClose: () => void }) {
  return (
    <footer className="modal-card__footer">
      <button type="submit" className="primary-button" disabled={salvando}>
        {salvando ? 'Salvando...' : 'Salvar'}
      </button>
      <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
        Cancelar
      </button>
    </footer>
  );
}

function TipoPlanoModal({ atual, onClose, onSalvo }: PropsCadastro<TipoPlanoManut>) {
  const { obrig, salvando, enviar } = useSalvar(onSalvo);
  const [form, setForm] = useState({
    descricao: atual?.descricao_Plano ?? '',
    natureza: String(atual?.tipo_Plano ?? 1),
    agenda: String(atual?.tipo_Agenda ?? 4),
    dia: String(atual?.dia_Preferido ?? ''),
    de: atual?.hora_De ?? '',
    ate: atual?.hora_Ate ?? '',
    ativo: atual?.ativo ?? true,
  });
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const normal = form.natureza === '1';
  const pedeDia = normal && form.agenda !== '4';

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    void enviar([form.descricao, ...(pedeDia ? [form.dia] : [])], () =>
      salvarTipoPlanoManut({
        codigo_Tipo_Plano_Manut: atual?.codigo_Tipo_Plano_Manut ?? null,
        descricao_Plano: form.descricao,
        tipo_Plano: Number(form.natureza),
        tipo_Agenda: normal ? Number(form.agenda) : null,
        dia_Preferido: pedeDia ? Number(form.dia) : null,
        hora_De: normal ? form.de : '',
        hora_Ate: normal ? form.ate : '',
        ativo: form.ativo,
      }),
    );
  };

  return (
    <Popup titulo={atual ? 'Editar tipo de plano' : 'Novo tipo de plano'} onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={salvar} noValidate>
        <div className="form-grid-3">
          <label className="form-grid-3__span2">
            <span>Descrição *</span>
            <input className={obrig.inputClass(form.descricao)} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value })} placeholder="Ex: Preventiva mensal" />
            {obrig.error(form.descricao)}
          </label>
          <label>
            <span>Natureza</span>
            <SearchableSelect value={form.natureza} onChange={(v) => mudar({ natureza: v })} options={NATUREZAS} enableSearch={false} ariaLabel="Natureza" />
          </label>
          {normal ? (
            <>
              <label>
                <span>Dia preferido por</span>
                <SearchableSelect value={form.agenda} onChange={(v) => mudar({ agenda: v, dia: '' })} options={TIPOS_AGENDA} enableSearch={false} ariaLabel="Dia preferido por" />
              </label>
              {pedeDia ? (
                <label>
                  <span>{`${rotulo(TIPOS_AGENDA, form.agenda)} *`}</span>
                  <SearchableSelect className={obrig.wrapperClass(form.dia)} value={form.dia} onChange={(v) => mudar({ dia: v })} options={opcoesDia(form.agenda)} enableSearch={false} ariaLabel="Dia preferido" />
                  {obrig.error(form.dia)}
                </label>
              ) : null}
              <label>
                <span>Hora inicial</span>
                <CustomTimePicker value={form.de} onChange={(v) => mudar({ de: v })} />
              </label>
              <label>
                <span>Hora final</span>
                <CustomTimePicker value={form.ate} onChange={(v) => mudar({ ate: v })} />
              </label>
            </>
          ) : null}
          <CampoMarcar rotulo="Ativo" checked={form.ativo} onChange={(v) => mudar({ ativo: v })} />
        </div>
        <RodapeSalvar salvando={salvando} onClose={onClose} />
      </form>
    </Popup>
  );
}

function AtividadeModal({ atual, onClose, onSalvo }: PropsCadastro<AtividadeManut>) {
  const { obrig, salvando, enviar } = useSalvar(onSalvo);
  const [form, setForm] = useState({ descricao: atual?.descricao_Atividade ?? '', tipo: String(atual?.tipo_Atividade ?? 1), detalhe: atual?.descricao_Detalhada ?? '', ativo: atual?.ativo ?? true });
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    void enviar([form.descricao, form.detalhe], () =>
      salvarAtividadeManut({
        codigo_Atividade: atual?.codigo_Atividade ?? null,
        descricao_Atividade: form.descricao,
        tipo_Atividade: Number(form.tipo),
        descricao_Detalhada: form.detalhe,
        ativo: form.ativo,
      }),
    );
  };

  return (
    <Popup titulo={atual ? 'Editar atividade' : 'Nova atividade'} onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={salvar} noValidate>
        <div className="form-grid-3">
          <label className="form-grid-3__span2">
            <span>Descrição *</span>
            <input className={obrig.inputClass(form.descricao)} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value })} placeholder="Ex: Lubrificação" />
            {obrig.error(form.descricao)}
          </label>
          <label>
            <span>Tipo</span>
            <SearchableSelect value={form.tipo} onChange={(v) => mudar({ tipo: v })} options={TIPOS_ATIVIDADE} enableSearch={false} ariaLabel="Tipo" />
          </label>
          <label className="form-grid-3__full">
            <span>Descrição detalhada *</span>
            <textarea rows={4} className={obrig.inputClass(form.detalhe)} value={form.detalhe} onChange={(e) => mudar({ detalhe: e.target.value })} placeholder="Descreva como a atividade é feita" />
            {obrig.error(form.detalhe)}
          </label>
          <CampoMarcar rotulo="Ativo" checked={form.ativo} onChange={(v) => mudar({ ativo: v })} />
        </div>
        <RodapeSalvar salvando={salvando} onClose={onClose} />
      </form>
    </Popup>
  );
}

function MotivoModal({ atual, onClose, onSalvo }: PropsCadastro<MotivoRetirada>) {
  const { obrig, salvando, enviar } = useSalvar(onSalvo);
  const [form, setForm] = useState({ descricao: atual?.descricao_Motivo ?? '', destino: String(atual?.destino_Peca ?? 1), ativo: atual?.ativo ?? true });
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    void enviar([form.descricao], () =>
      salvarMotivoRetirada({ codigo_Motivo: atual?.codigo_Motivo ?? null, descricao_Motivo: form.descricao, destino_Peca: Number(form.destino), ativo: form.ativo }),
    );
  };

  return (
    <Popup titulo={atual ? 'Editar motivo de retirada' : 'Novo motivo de retirada'} onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={salvar} noValidate>
        <div className="form-grid-3">
          <label className="form-grid-3__span2">
            <span>Descrição *</span>
            <input className={obrig.inputClass(form.descricao)} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value })} placeholder="Ex: Desgaste" />
            {obrig.error(form.descricao)}
          </label>
          <label>
            <span>Destino da peça</span>
            <SearchableSelect value={form.destino} onChange={(v) => mudar({ destino: v })} options={DESTINOS} enableSearch={false} ariaLabel="Destino da peça" />
          </label>
          <CampoMarcar rotulo="Ativo" checked={form.ativo} onChange={(v) => mudar({ ativo: v })} />
        </div>
        <RodapeSalvar salvando={salvando} onClose={onClose} />
      </form>
    </Popup>
  );
}

export function ParametrosTab({ apoio, recarregar }: { apoio: ApoioManut; recarregar: () => Promise<void> }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(apoio.parametros);
  const [salvando, setSalvando] = useState(false);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      showToast((await salvarParametrosManut(form)).message, 'success');
      await recarregar();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form className="module-form modulo-parametros" onSubmit={(e) => void salvar(e)} noValidate>
      <div className="form-grid-3">
        <CampoMarcar full rotulo="Dividir o período da manutenção rotineira entre os itens" checked={form.ratear_Periodo} onChange={(v) => setForm((f) => ({ ...f, ratear_Periodo: v }))} />
        <CampoMarcar full rotulo="Informar os créditos de uso ao finalizar ordem planejada" checked={form.validacao_Credito_Uso} onChange={(v) => setForm((f) => ({ ...f, validacao_Credito_Uso: v }))} />
        <CampoMarcar full rotulo="Exigir separação do material antes do apontamento" checked={form.separar_Material} onChange={(v) => setForm((f) => ({ ...f, separar_Material: v }))} />
      </div>
      <div className="modulo-acoes">
        <button type="submit" className="primary-button" disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </form>
  );
}
