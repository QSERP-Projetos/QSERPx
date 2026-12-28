import { useState, type FormEvent } from 'react';
import { IoCreateOutline, IoTrashOutline } from 'react-icons/io5';
import { BotaoLinha, ConfirmacaoPopup, Popup, type Confirmacao } from '../../../components/ModuloUi';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { duplicarTaxas, excluirTaxa, salvarTaxa, type TaxaCentro, type TaxaMes } from '../../../services/custoApi';
import { mensagemErro } from '../../../utils/moduloUtils';
import { custo, deNumero, mascaraMes, mesAtual, mesValido, paraNumero } from '../utils/custoUtils';
import { Resumo } from './CamposCusto';

const TAXAS = [
  { campo: 'mod', rotulo: 'Mão de obra direta' },
  { campo: 'moi', rotulo: 'Mão de obra indireta' },
  { campo: 'dgf', rotulo: 'Despesas gerais' },
  { campo: 'maquina', rotulo: 'Depreciação da máquina' },
] as const;
type Valores = Record<(typeof TAXAS)[number]['campo'], string>;
const valores = (t: Omit<TaxaMes, 'mes_Ano'> | null): Valores => ({ mod: deNumero(t?.taxa_MOD), moi: deNumero(t?.taxa_MOI), dgf: deNumero(t?.taxa_DGF), maquina: deNumero(t?.taxa_Deprec_Maq) });

/** Taxas de um centro de custo: grava um mês e mostra o histórico no mesmo popup. */
export function TaxaModal({ centro, onClose, onAlterada }: { centro: TaxaCentro; onClose: () => void; onAlterada: () => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [mes, setMes] = useState(mesAtual());
  const [form, setForm] = useState<Valores>(() => valores(centro.mes_Ano ? centro : null));
  const [salvando, setSalvando] = useState(false);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const existe = centro.historico.some((h) => h.mes_Ano === mes);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([mes, ...Object.values(form)])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    if (!mesValido(mes)) return showToast('Informe o mês no formato MM/AAAA.', 'error');
    setSalvando(true);
    try {
      const r = await salvarTaxa({ iD_CCusto: centro.iD_CCusto, mes_Ano: mes, taxa_MOD: paraNumero(form.mod), taxa_MOI: paraNumero(form.moi), taxa_DGF: paraNumero(form.dgf), taxa_Deprec_Maq: paraNumero(form.maquina) });
      showToast(r.message, 'success');
      onAlterada();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };
  const excluir = (h: TaxaMes) =>
    setConfirmacao({
      titulo: 'Excluir taxa',
      pergunta: `Deseja excluir a taxa de ${h.mes_Ano} do centro ${centro.descricao_CCusto}?`,
      botao: 'Excluir',
      andamento: 'Excluindo...',
      tom: 'danger',
      acao: async () => {
        try {
          showToast((await excluirTaxa(centro.iD_CCusto, h.mes_Ano)).message, 'success');
          onAlterada();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });

  return (
    <>
      <Popup titulo="Taxas do centro de custo" onClose={onClose} disabled={salvando}>
        <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
          <Resumo titulo={`${centro.codigo_CCusto} - ${centro.descricao_CCusto}`} linha="Valores por hora. A taxa vale do mês informado até a próxima cadastrada." />
          <div className="form-grid-3">
            <label>
              <span>Mês de vigência *</span>
              <input inputMode="numeric" placeholder="MM/AAAA" className={obrig.inputClass(mes)} value={mes} onChange={(e) => setMes(mascaraMes(e.target.value))} />
              {obrig.error(mes)}
            </label>
            {TAXAS.map(({ campo, rotulo }) => (
              <label key={campo}>
                <span>{`${rotulo} *`}</span>
                <input inputMode="decimal" className={obrig.inputClass(form[campo])} value={form[campo]} onChange={(e) => setForm((f) => ({ ...f, [campo]: e.target.value }))} />
                {obrig.error(form[campo])}
              </label>
            ))}
          </div>
          {existe ? <p className="modulo-aviso">{`Já há taxa em ${mes}. Ao salvar, ela será substituída.`}</p> : null}
          {centro.historico.length ? (
            <div className="table-scroll">
              <table className="clientes-table modulo-tabela">
                <thead>
                  <tr>
                    <th>Vigência</th>
                    {TAXAS.map((t) => (
                      <th key={t.campo} className="modulo-num">
                        {t.rotulo}
                      </th>
                    ))}
                    <th aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {centro.historico.map((h) => (
                    <tr key={h.mes_Ano}>
                      <td>{h.mes_Ano}</td>
                      <td className="modulo-num">{custo(h.taxa_MOD)}</td>
                      <td className="modulo-num">{custo(h.taxa_MOI)}</td>
                      <td className="modulo-num">{custo(h.taxa_DGF)}</td>
                      <td className="modulo-num">{custo(h.taxa_Deprec_Maq)}</td>
                      <td>
                        <span className="modulo-bloco__acoes">
                          <BotaoLinha
                            titulo="Alterar taxa"
                            icone={<IoCreateOutline size={16} />}
                            onClick={() => {
                              setMes(h.mes_Ano);
                              setForm(valores(h));
                            }}
                          />
                          <BotaoLinha titulo="Excluir taxa" perigo icone={<IoTrashOutline size={16} />} onClick={() => excluir(h)} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <footer className="modal-card__footer">
            <button type="submit" className="primary-button" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
            <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
              Fechar
            </button>
          </footer>
        </form>
      </Popup>
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}

/** Copia as taxas de um mês para outro, com reajuste opcional. */
export function DuplicarTaxasModal({ mesOrigem, onClose, onFeito }: { mesOrigem: string; onClose: () => void; onFeito: (mes: string) => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [de, setDe] = useState(mesOrigem);
  const [para, setPara] = useState('');
  const [form, setForm] = useState<Valores>({ mod: '0', moi: '0', dgf: '0', maquina: '0' });
  const [pergunta, setPergunta] = useState('');
  const [salvando, setSalvando] = useState(false);
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([de, para])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    if (!mesValido(de) || !mesValido(para)) return showToast('Informe o mês no formato MM/AAAA.', 'error');
    setSalvando(true);
    try {
      const r = await duplicarTaxas({ mes_De: de, mes_Para: para, perc_MOD: paraNumero(form.mod), perc_MOI: paraNumero(form.moi), perc_DGF: paraNumero(form.dgf), perc_Deprec: paraNumero(form.maquina), confirmar: Boolean(pergunta) });
      if (r.confirmar) {
        setPergunta(r.confirmar);
        setSalvando(false);
        return;
      }
      showToast(r.message ?? '', 'success');
      onFeito(para);
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
      setSalvando(false);
    }
  };
  return (
    <Popup titulo="Duplicar taxas" onClose={onClose} largo={false} disabled={salvando}>
      <form className="module-form form-grid-3 modulo-coluna" onSubmit={(e) => void salvar(e)} noValidate>
        <p className="modulo-ajuda">Copia as taxas cadastradas no mês de origem, de todos os centros de custo.</p>
        <div className="modulo-dupla">
          <label>
            <span>Do mês *</span>
            <input inputMode="numeric" placeholder="MM/AAAA" className={obrig.inputClass(de)} value={de} onChange={(e) => setDe(mascaraMes(e.target.value))} />
            {obrig.error(de)}
          </label>
          <label>
            <span>Para o mês *</span>
            <input
              inputMode="numeric"
              placeholder="MM/AAAA"
              className={obrig.inputClass(para)}
              value={para}
              onChange={(e) => {
                setPergunta('');
                setPara(mascaraMes(e.target.value));
              }}
            />
            {obrig.error(para)}
          </label>
        </div>
        <p className="modulo-ajuda">Reajuste em %. Use valor negativo para reduzir.</p>
        <div className="modulo-dupla">
          {TAXAS.map(({ campo, rotulo }) => (
            <label key={campo}>
              <span>{rotulo}</span>
              <input inputMode="decimal" value={form[campo]} onChange={(e) => setForm((f) => ({ ...f, [campo]: e.target.value }))} />
            </label>
          ))}
        </div>
        {pergunta ? <p className="modulo-aviso">{pergunta}</p> : null}
        <footer className="modal-card__footer form-grid-3__full">
          <button type="submit" className={`primary-button${pergunta ? ' primary-button--warning' : ''}`} disabled={salvando}>
            {salvando ? 'Processando...' : pergunta ? 'Substituir' : 'Duplicar'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Cancelar
          </button>
        </footer>
      </form>
    </Popup>
  );
}
