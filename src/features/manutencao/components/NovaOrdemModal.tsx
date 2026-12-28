import { useEffect, useState, type FormEvent } from 'react';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { abrirOrdemManut, listarPlanosDaMaquina, type ApoioManut, type PlanoDaMaquina } from '../../../services/manutencaoApi';
import { SELECIONE, hoje, horaAtual, mensagemErro } from '../../../utils/moduloUtils';
import { PRIORIDADES, numeroOM, opcoesEquipamentos } from '../utils/manutencaoUtils';
import { Abas, CampoMarcar, Popup } from '../../../components/ModuloUi';

type Modo = 'solicitacao' | 'nao_planejada' | 'planejada';

const MODOS = [
  { id: 'solicitacao' as Modo, label: 'Solicitação' },
  { id: 'nao_planejada' as Modo, label: 'Não planejada' },
  { id: 'planejada' as Modo, label: 'Planejada' },
];

const EXPLICACAO: Record<Modo, string> = {
  solicitacao: 'Pedido de quem opera a máquina. A abertura é registrada agora.',
  nao_planejada: 'Corretiva lançada pela manutenção, com a data e hora em que começou.',
  planejada: 'Usa um plano ativo da máquina.',
};

export function NovaOrdemModal({ apoio, onClose, onAberta }: { apoio: ApoioManut; onClose: () => void; onAberta: (num: number) => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [modo, setModo] = useState<Modo>('solicitacao');
  const [salvando, setSalvando] = useState(false);
  const [planos, setPlanos] = useState<PlanoDaMaquina[]>([]);
  const [form, setForm] = useState(() => ({
    numIdent: '',
    motivo: '',
    prioridade: '1',
    parada: false,
    numPlano: '',
    dataAbertura: hoje(),
    horaAbertura: horaAtual(),
    dataPrevisao: hoje(),
    horaPrevisao: horaAtual(),
  }));
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  useEffect(() => {
    let ativo = true;
    if (modo !== 'planejada' || !form.numIdent) return undefined;
    listarPlanosDaMaquina(form.numIdent)
      .then((lista) => {
        if (!ativo) return;
        const normais = lista.filter((p) => p.tipo_Plano === 1);
        setPlanos(normais);
        setForm((f) => ({ ...f, numPlano: normais.length === 1 ? String(normais[0].num_Plano) : '' }));
      })
      .catch((e) => ativo && showToast(mensagemErro(e), 'error'));
    return () => {
      ativo = false;
    };
  }, [modo, form.numIdent, showToast]);

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault();
    const obrigatorios =
      modo === 'solicitacao'
        ? [form.numIdent, form.motivo]
        : modo === 'nao_planejada'
          ? [form.numIdent, form.motivo, form.dataAbertura, form.horaAbertura]
          : [form.numIdent, form.numPlano, form.dataAbertura, form.horaAbertura, form.dataPrevisao, form.horaPrevisao];
    if (!obrig.validate(obrigatorios)) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    setSalvando(true);
    try {
      const planejada = modo === 'planejada';
      const resp = await abrirOrdemManut({
        num_Ident: form.numIdent,
        planejada,
        solicitacao: modo === 'solicitacao',
        num_Plano: planejada ? Number(form.numPlano) : null,
        motivo_Abertura: planejada ? undefined : form.motivo,
        data_Abertura: form.dataAbertura,
        hora_Abertura: form.horaAbertura,
        data_Previsao_Inicio: planejada ? form.dataPrevisao : undefined,
        hora_Previsao_Inicio: planejada ? form.horaPrevisao : undefined,
        prioridade: planejada ? null : Number(form.prioridade),
        maquina_Parada: modo === 'solicitacao' && form.parada,
      });
      showToast(`Ordem de manutenção ${numeroOM(resp.num_Ordem)} aberta com sucesso.`, 'success');
      onAberta(resp.num_Ordem);
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando(false);
    }
  };

  const maquina = apoio.equipamentos.find((e) => e.num_Ident === form.numIdent);

  return (
    <Popup titulo="Nova ordem de manutenção" onClose={onClose} disabled={salvando}>
      <Abas
        abas={MODOS}
        ativa={modo}
        rotulo="Tipo de ordem"
        onChange={(m) => {
          setModo(m);
          obrig.reset();
        }}
      />
      <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
        <p className="modulo-ajuda">{EXPLICACAO[modo]}</p>
        <div className="form-grid-3">
          <label className="form-grid-3__full">
            <span>Máquina ou equipamento *</span>
            <SearchableSelect
              className={obrig.wrapperClass(form.numIdent)}
              value={form.numIdent}
              onChange={(v) => mudar({ numIdent: v })}
              options={[SELECIONE, ...opcoesEquipamentos(apoio.equipamentos)]}
              ariaLabel="Máquina ou equipamento"
              searchPlaceholder="Pesquisar máquina"
            />
            {obrig.error(form.numIdent)}
            {maquina && maquina.situacao_Uso !== 0 ? (
              <small className="modulo-aviso">{`Situação atual da máquina: ${maquina.descricao_Situacao_Uso}.`}</small>
            ) : null}
          </label>

          {modo === 'planejada' ? (
            <label className="form-grid-3__full">
              <span>Plano de manutenção *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.numPlano)}
                value={form.numPlano}
                onChange={(v) => mudar({ numPlano: v })}
                options={[SELECIONE, ...planos.map((p) => ({ value: String(p.num_Plano), label: `${p.num_Plano} - ${p.descricao_Plano} (rev. ${p.num_Revisao})` }))]}
                emptyText="Nenhum plano ativo para essa máquina."
                ariaLabel="Plano de manutenção"
                searchPlaceholder="Pesquisar plano"
                disabled={!form.numIdent}
              />
              {obrig.error(form.numPlano)}
            </label>
          ) : null}

          {modo !== 'solicitacao' ? (
            <>
              <label>
                <span>Data abertura *</span>
                <CustomDatePicker className={obrig.wrapperClass(form.dataAbertura)} value={form.dataAbertura} onChange={(v) => mudar({ dataAbertura: v })} />
                {obrig.error(form.dataAbertura)}
              </label>
              <label>
                <span>Hora abertura *</span>
                <CustomTimePicker className={obrig.wrapperClass(form.horaAbertura)} value={form.horaAbertura} onChange={(v) => mudar({ horaAbertura: v })} />
                {obrig.error(form.horaAbertura)}
              </label>
            </>
          ) : null}

          {modo === 'planejada' ? (
            <>
              <span className="modulo-quebra" />
              <label>
                <span>Previsão início *</span>
                <CustomDatePicker className={obrig.wrapperClass(form.dataPrevisao)} value={form.dataPrevisao} onChange={(v) => mudar({ dataPrevisao: v })} />
                {obrig.error(form.dataPrevisao)}
              </label>
              <label>
                <span>Hora prevista *</span>
                <CustomTimePicker className={obrig.wrapperClass(form.horaPrevisao)} value={form.horaPrevisao} onChange={(v) => mudar({ horaPrevisao: v })} />
                {obrig.error(form.horaPrevisao)}
              </label>
            </>
          ) : (
            <label>
              <span>Prioridade</span>
              <SearchableSelect value={form.prioridade} onChange={(v) => mudar({ prioridade: v })} options={PRIORIDADES} ariaLabel="Prioridade" enableSearch={false} />
            </label>
          )}

          {modo === 'solicitacao' ? <CampoMarcar rotulo="Máquina parada" checked={form.parada} onChange={(v) => mudar({ parada: v })} /> : null}

          {modo !== 'planejada' ? (
            <label className="form-grid-3__full">
              <span>Motivo *</span>
              <textarea
                rows={4}
                className={obrig.inputClass(form.motivo)}
                value={form.motivo}
                onChange={(e) => mudar({ motivo: e.target.value })}
                placeholder="Descreva o motivo da manutenção"
              />
              {obrig.error(form.motivo)}
            </label>
          ) : null}
        </div>
        <footer className="modal-card__footer">
          <button type="submit" className="primary-button" disabled={salvando}>
            {salvando ? 'Abrindo...' : 'Abrir OM'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Cancelar
          </button>
        </footer>
      </form>
    </Popup>
  );
}
