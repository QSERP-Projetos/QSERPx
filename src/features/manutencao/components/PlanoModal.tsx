import { useState, type FormEvent } from 'react';
import { IoAddOutline, IoArrowDownOutline, IoArrowUpOutline, IoTrashOutline } from 'react-icons/io5';
import { DecimalInput } from '../../../components/DecimalInput';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { salvarPlanoManut, type ApoioManut, type PlanoManutDetalhe, type PlanoManutLinha } from '../../../services/manutencaoApi';
import { SELECIONE, mensagemErro } from '../../../utils/moduloUtils';
import { POSICOES, opcoesAtividades, opcoesMateriaisMaquina, opcoesTipos } from '../utils/manutencaoUtils';
import { BotaoLinha, CampoMarcar, ConfirmacaoPopup, Popup, type Confirmacao } from '../../../components/ModuloUi';
import { MaterialSelect } from './MaterialSelect';

type LinhaMaterial = { chave: number; codigo: string; descricao: string; quantidade: number; unidade: string };
type LinhaItem = {
  chave: number;
  atividade: string;
  descricao: string;
  turnos: { normal: boolean; a: boolean; b: boolean; c: boolean };
  posicao: string;
  min: number | null;
  max: number | null;
  obrigatorio: boolean;
  observacao: string;
  materiais: LinhaMaterial[];
};

let proxima = 1;
const itemNovo = (): LinhaItem => ({
  chave: proxima++,
  atividade: '',
  descricao: '',
  turnos: { normal: false, a: false, b: false, c: false },
  posicao: '1',
  min: null,
  max: null,
  obrigatorio: true,
  observacao: '',
  materiais: [],
});

const TURNOS_ITEM = [
  { id: 'normal' as const, label: 'Turno único' },
  { id: 'a' as const, label: 'Turno 1' },
  { id: 'b' as const, label: 'Turno 2' },
  { id: 'c' as const, label: 'Turno 3' },
];

/**
 * Cadastro do plano. Plano que já tem ordem não pode mudar: abre como nova revisão, com os mesmos itens.
 */
export function PlanoModal({ apoio, plano, planos, onClose, onSalvo }: {
  apoio: ApoioManut;
  plano: PlanoManutDetalhe | null;
  planos: PlanoManutLinha[];
  onClose: () => void;
  onSalvo: () => void;
}) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const novaRevisao = Boolean(plano && !plano.pode_Alterar);
  const [salvando, setSalvando] = useState(false);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [form, setForm] = useState({
    material: plano?.codigo_Material ?? '',
    tipo: String(plano?.codigo_Tipo_Plano_Manut ?? ''),
    horas: plano?.qtd_Horas_Manut ?? null,
    creditos: plano ? String(plano.creditos_Uso) : '',
    ativo: plano ? plano.situacao_Plano === 3 || novaRevisao : true,
    observacao: plano?.observacao_Plano ?? '',
  });
  const [itens, setItens] = useState<LinhaItem[]>(() =>
    plano
      ? plano.itens.map((i) => ({
          chave: proxima++,
          atividade: String(i.codigo_Atividade),
          descricao: i.descricao_Item ?? '',
          turnos: { normal: i.turno_Normal, a: i.turno_A, b: i.turno_B, c: i.turno_C },
          posicao: String(i.posicao_Item ?? 1),
          min: i.valor_Regulagem_Min,
          max: i.valor_Regulagem_Max,
          obrigatorio: i.apont_Controlado,
          observacao: i.observacao_Item ?? '',
          materiais: i.materiais.map((m) => ({ chave: proxima++, codigo: m.codigo_Material, descricao: m.descricao_Portug, quantidade: m.qtd_Material, unidade: m.unidade_Medida ?? '' })),
        }))
      : [itemNovo()],
  );
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const mudarItem = (chave: number, parte: Partial<LinhaItem>) => setItens((l) => l.map((i) => (i.chave === chave ? { ...i, ...parte } : i)));
  const mudarMaterial = (item: LinhaItem, chave: number, parte: Partial<LinhaMaterial>) =>
    mudarItem(item.chave, { materiais: item.materiais.map((m) => (m.chave === chave ? { ...m, ...parte } : m)) });
  const mover = (indice: number, passo: number) =>
    setItens((l) => {
      const novo = [...l];
      const [item] = novo.splice(indice, 1);
      novo.splice(indice + passo, 0, item);
      return novo;
    });

  const rotineiro = apoio.tipos_Plano.find((t) => String(t.codigo_Tipo_Plano_Manut) === form.tipo)?.tipo_Plano === 2;
  const tipoDaAtividade = (codigo: string) => apoio.atividades.find((a) => String(a.codigo_Atividade) === codigo)?.tipo_Atividade ?? 1;

  const gravar = async (inativar: boolean) => {
    setSalvando(true);
    try {
      const resp = await salvarPlanoManut({
        num_Plano: plano && !novaRevisao ? plano.num_Plano : null,
        codigo_Material: form.material,
        codigo_Tipo_Plano_Manut: Number(form.tipo),
        qtd_Horas_Manut: form.horas ?? 0,
        observacao_Plano: form.observacao,
        situacao_Plano: form.ativo ? 3 : 1,
        creditos_Uso: rotineiro ? 0 : Number(form.creditos || 0),
        inativar_Revisao_Anterior: inativar,
        itens: itens.map((i) => {
          const regulagem = tipoDaAtividade(i.atividade) === 2;
          return {
            codigo_Atividade: Number(i.atividade),
            descricao_Item: i.descricao,
            turno_Normal: rotineiro && i.turnos.normal,
            turno_A: rotineiro && i.turnos.a,
            turno_B: rotineiro && i.turnos.b,
            turno_C: rotineiro && i.turnos.c,
            posicao_Item: rotineiro ? Number(i.posicao) : null,
            valor_Regulagem_Min: regulagem ? i.min : null,
            valor_Regulagem_Max: regulagem ? i.max : null,
            apont_Controlado: i.obrigatorio,
            observacao_Item: i.observacao,
            materiais: i.materiais.map((m) => ({ codigo_Material: m.codigo, qtd_Material: m.quantidade, unidade_Medida: m.unidade || null })),
          };
        }),
      });
      showToast(resp.message, 'success');
      onSalvo();
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando(false);
    }
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.material, form.tipo, form.horas, ...(rotineiro ? [] : [form.creditos]), ...itens.map((i) => i.atividade)])) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    if (itens.some((i) => i.materiais.some((m) => !m.codigo || m.quantidade <= 0))) {
      showToast('Informe o material e a quantidade de cada linha.', 'error');
      return;
    }
    const outra = planos.find(
      (p) =>
        p.situacao_Plano === 3 &&
        p.codigo_Material === form.material &&
        String(p.codigo_Tipo_Plano_Manut) === form.tipo &&
        (novaRevisao || p.num_Plano !== plano?.num_Plano),
    );
    if (form.ativo && outra) {
      setConfirmacao({
        titulo: 'Substituir revisão ativa',
        pergunta: `Deseja inativar a revisão ${outra.num_Revisao} e ativar esta no lugar?`,
        botao: 'Sim, substituir',
        tom: 'warning',
        acao: () => gravar(true),
      });
      return;
    }
    await gravar(false);
  };

  return (
    <>
      <Popup titulo={!plano ? 'Novo plano de manutenção' : novaRevisao ? `Nova revisão do plano ${plano.num_Plano}` : `Plano de manutenção ${plano.num_Plano}`} onClose={onClose} disabled={salvando}>
        <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
          {novaRevisao ? <p className="modulo-ajuda">Este plano já foi usado em ordens. As mudanças são salvas como uma nova revisão.</p> : null}
          <div className="form-grid-3">
            <label className="form-grid-3__span2">
              <span>Material da máquina *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.material)}
                value={form.material}
                displayValue={plano ? `${plano.codigo_Material} - ${plano.descricao_Portug}` : undefined}
                onChange={(v) => mudar({ material: v })}
                options={[SELECIONE, ...opcoesMateriaisMaquina(apoio)]}
                ariaLabel="Material da máquina"
                disabled={Boolean(plano)}
              />
              {obrig.error(form.material)}
            </label>
            <label>
              <span>Tipo de plano *</span>
              <SearchableSelect className={obrig.wrapperClass(form.tipo)} value={form.tipo} onChange={(v) => mudar({ tipo: v })} options={[SELECIONE, ...opcoesTipos(apoio)]} ariaLabel="Tipo de plano" />
              {obrig.error(form.tipo)}
            </label>
            <label>
              <span>Tempo previsto (horas) *</span>
              <DecimalInput className={obrig.inputClass(form.horas)} value={form.horas} onChange={(v) => mudar({ horas: v })} min={0} ariaLabel="Tempo previsto em horas" />
              {obrig.error(form.horas)}
            </label>
            {!rotineiro ? (
              <label>
                <span>Créditos de uso *</span>
                <input className={obrig.inputClass(form.creditos)} inputMode="numeric" value={form.creditos} onChange={(e) => mudar({ creditos: e.target.value.replace(/\D/g, '') })} placeholder="Ex: 500" />
                {obrig.error(form.creditos)}
              </label>
            ) : null}
            <CampoMarcar rotulo="Plano ativo" checked={form.ativo} onChange={(v) => mudar({ ativo: v })} />
            <label className="form-grid-3__full">
              <span>Observação</span>
              <textarea rows={2} value={form.observacao} onChange={(e) => mudar({ observacao: e.target.value })} />
            </label>
          </div>

          <div className="modulo-titulo-secao">
            <h3>Atividades</h3>
            <button type="button" className="secondary-button" onClick={() => setItens((l) => [...l, itemNovo()])}>
              <IoAddOutline size={15} /> Adicionar atividade
            </button>
          </div>
          {itens.map((item, n) => {
            const regulagem = tipoDaAtividade(item.atividade) === 2;
            return (
              <section key={item.chave} className="modulo-bloco" aria-label={`Item ${n + 1}`}>
                <header>
                  <h3>{`Item ${n + 1}`}</h3>
                  <span className="modulo-bloco__acoes">
                    <BotaoLinha titulo="Mover para cima" icone={<IoArrowUpOutline size={16} />} onClick={() => mover(n, -1)} disabled={n === 0} />
                    <BotaoLinha titulo="Mover para baixo" icone={<IoArrowDownOutline size={16} />} onClick={() => mover(n, 1)} disabled={n === itens.length - 1} />
                    <BotaoLinha titulo="Remover atividade" perigo icone={<IoTrashOutline size={16} />} onClick={() => setItens((l) => l.filter((i) => i.chave !== item.chave))} disabled={itens.length === 1} />
                  </span>
                </header>
                <div className="form-grid-3">
                  <label>
                    <span>Atividade *</span>
                    <SearchableSelect className={obrig.wrapperClass(item.atividade)} value={item.atividade} onChange={(v) => mudarItem(item.chave, { atividade: v })} options={[SELECIONE, ...opcoesAtividades(apoio)]} ariaLabel="Atividade" />
                    {obrig.error(item.atividade)}
                  </label>
                  <label className="form-grid-3__span2">
                    <span>O que fazer</span>
                    <input value={item.descricao} onChange={(e) => mudarItem(item.chave, { descricao: e.target.value })} placeholder="Ex: Trocar óleo do cabeçote" />
                  </label>
                  {regulagem ? (
                    <>
                      <label>
                        <span>Valor mínimo *</span>
                        <DecimalInput value={item.min} onChange={(v) => mudarItem(item.chave, { min: v })} decimals={3} minDecimals={0} ariaLabel="Valor mínimo" />
                      </label>
                      <label>
                        <span>Valor máximo *</span>
                        <DecimalInput value={item.max} onChange={(v) => mudarItem(item.chave, { max: v })} decimals={3} minDecimals={0} ariaLabel="Valor máximo" />
                      </label>
                    </>
                  ) : null}
                  {rotineiro ? (
                    <>
                      <label>
                        <span>Quando fazer</span>
                        <SearchableSelect value={item.posicao} onChange={(v) => mudarItem(item.chave, { posicao: v })} options={POSICOES} enableSearch={false} ariaLabel="Quando fazer" />
                      </label>
                      <div className="modulo-turnos form-grid-3__span2" role="group" aria-label="Turnos">
                        {TURNOS_ITEM.map((t) => (
                          <CampoMarcar key={t.id} rotulo={t.label} checked={item.turnos[t.id]} onChange={(v) => mudarItem(item.chave, { turnos: { ...item.turnos, [t.id]: v } })} />
                        ))}
                      </div>
                    </>
                  ) : (
                    <CampoMarcar rotulo="Obrigatório para finalizar" checked={item.obrigatorio} onChange={(v) => mudarItem(item.chave, { obrigatorio: v })} />
                  )}
                  <label className="form-grid-3__full">
                    <span>Observação do item</span>
                    <input value={item.observacao} onChange={(e) => mudarItem(item.chave, { observacao: e.target.value })} />
                  </label>
                </div>
                {!rotineiro ? (
                  <>
                    {item.materiais.map((m) => (
                      <div key={m.chave} className="modulo-linha modulo-linha--plano">
                        <label>
                          <span>Material *</span>
                          <MaterialSelect value={m.codigo} descricao={m.descricao} onChange={(novo) => mudarMaterial(item, m.chave, { codigo: novo.codigo_Material, descricao: novo.descricao_Portug, unidade: novo.unidade_Medida ?? '' })} />
                        </label>
                        <label>
                          <span>Quantidade *</span>
                          <DecimalInput value={m.quantidade} onChange={(v) => mudarMaterial(item, m.chave, { quantidade: v })} decimals={3} minDecimals={0} min={0} ariaLabel="Quantidade" />
                        </label>
                        <label>
                          <span>Unidade</span>
                          <input maxLength={3} value={m.unidade} onChange={(e) => mudarMaterial(item, m.chave, { unidade: e.target.value.toUpperCase() })} />
                        </label>
                        <BotaoLinha titulo="Remover material" perigo icone={<IoTrashOutline size={16} />} onClick={() => mudarItem(item.chave, { materiais: item.materiais.filter((x) => x.chave !== m.chave) })} />
                      </div>
                    ))}
                    <div className="modulo-acoes">
                      <button type="button" className="secondary-button" onClick={() => mudarItem(item.chave, { materiais: [...item.materiais, { chave: proxima++, codigo: '', descricao: '', quantidade: 0, unidade: '' }] })}>
                        <IoAddOutline size={15} /> Material previsto
                      </button>
                    </div>
                  </>
                ) : null}
              </section>
            );
          })}

          <footer className="modal-card__footer">
            <button type="submit" className="primary-button" disabled={salvando}>
              {salvando ? 'Salvando...' : novaRevisao ? 'Salvar revisão' : 'Salvar'}
            </button>
            <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
              Cancelar
            </button>
          </footer>
        </form>
      </Popup>
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}
