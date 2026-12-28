import { useState, type FormEvent } from 'react';
import { CampoMarcar, Popup } from '../../../components/ModuloUi';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { atualizarAnalises, duplicarAnalise, type AnaliseResumo } from '../../../services/custoApi';
import { hoje, mensagemErro, validarPeriodo } from '../../../utils/moduloUtils';
import { MaterialCustoSelect } from './CamposCusto';

export function DuplicarAnaliseModal({ analise, onClose, onFeito }: { analise: AnaliseResumo; onClose: () => void; onFeito: (num: number) => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [outro, setOutro] = useState({ codigo: '', descricao: '' });
  const [vigencia, setVigencia] = useState(hoje());
  const [salvando, setSalvando] = useState(false);
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([vigencia])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    setSalvando(true);
    try {
      const r = await duplicarAnalise(analise.num_Analise_Custo, { codigo_Produto: outro.codigo || null, data_Vigencia: vigencia });
      showToast(r.message, 'success');
      onFeito(r.num_Analise_Custo);
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
      setSalvando(false);
    }
  };
  return (
    <Popup titulo={`Duplicar análise ${analise.num_Analise_Custo}`} onClose={onClose} largo={false} disabled={salvando}>
      <form className="module-form form-grid-3 modulo-coluna" onSubmit={(e) => void salvar(e)} noValidate>
        <p className="modulo-ajuda">{`${analise.codigo_Produto} - ${analise.descricao_Portug ?? ''}`}</p>
        <label>
          <span>Duplicar para outro produto</span>
          <MaterialCustoSelect value={outro.codigo} descricao={outro.descricao} onChange={(m) => setOutro({ codigo: m.codigo_Material, descricao: m.descricao_Portug })} />
        </label>
        <p className="modulo-ajuda">Sem escolher, a cópia fica no mesmo produto. Materiais, operações, taxas e investimentos vão junto.</p>
        <label>
          <span>Nova vigência *</span>
          <CustomDatePicker className={obrig.wrapperClass(vigencia)} value={vigencia} onChange={setVigencia} />
          {obrig.error(vigencia)}
        </label>
        <footer className="modal-card__footer form-grid-3__full">
          <button type="submit" className="primary-button" disabled={salvando}>
            {salvando ? 'Processando...' : 'Duplicar'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Cancelar
          </button>
        </footer>
      </form>
    </Popup>
  );
}

/** Traz custos e taxas de hoje para uma análise ou para todas de um período. */
export function AtualizarAnalisesModal({ analise, onClose, onFeito }: { analise: AnaliseResumo | null; onClose: () => void; onFeito: () => void }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [form, setForm] = useState({ base: '1', de: hoje(-365), ate: hoje(), materiais: true, taxas: true, vigencia: hoje(), nova: false });
  const [pergunta, setPergunta] = useState('');
  const [salvando, setSalvando] = useState(false);
  const mudar = (parte: Partial<typeof form>) => {
    setPergunta('');
    setForm((f) => ({ ...f, ...parte }));
  };
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.vigencia])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    const erroPeriodo = analise ? null : validarPeriodo(form.de, form.ate);
    if (erroPeriodo) return showToast(erroPeriodo, 'error');
    if (!form.materiais && !form.taxas) return showToast('Escolha o que atualizar: materiais, taxas ou os dois.', 'error');
    setSalvando(true);
    try {
      const r = await atualizarAnalises({
        num_Analise: analise?.num_Analise_Custo ?? null,
        data_Base: Number(form.base),
        data_De: analise ? null : form.de,
        data_Ate: analise ? null : form.ate,
        atualizar_Taxas: form.taxas,
        atualizar_Materiais: form.materiais,
        data_Vigencia: form.vigencia,
        criar_Nova: form.nova,
        confirmar: Boolean(pergunta),
      });
      if (r.confirmar) {
        setPergunta(r.confirmar);
        setSalvando(false);
        return;
      }
      showToast(r.message ?? '', 'success');
      onFeito();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
      setSalvando(false);
    }
  };
  return (
    <Popup titulo={analise ? `Atualizar análise ${analise.num_Analise_Custo}` : 'Atualizar análises do período'} onClose={onClose} largo={false} disabled={salvando}>
      <form className="module-form form-grid-3 modulo-coluna" onSubmit={(e) => void salvar(e)} noValidate>
        {analise ? (
          <p className="modulo-ajuda">{`${analise.codigo_Produto} - ${analise.descricao_Portug ?? ''}`}</p>
        ) : (
          <>
            <label>
              <span>Escolher as análises pela</span>
              <SearchableSelect
                value={form.base}
                onChange={(v) => mudar({ base: v })}
                options={[
                  { value: '1', label: 'Data de vigência' },
                  { value: '2', label: 'Data da revisão' },
                ]}
                enableSearch={false}
                ariaLabel="Escolher as análises pela"
              />
            </label>
            <div className="modulo-dupla">
              <label>
                <span>Data início</span>
                <CustomDatePicker value={form.de} onChange={(v) => mudar({ de: v })} />
              </label>
              <label>
                <span>Data fim</span>
                <CustomDatePicker value={form.ate} onChange={(v) => mudar({ ate: v })} />
              </label>
            </div>
          </>
        )}
        <CampoMarcar rotulo="Atualizar custo dos materiais" checked={form.materiais} onChange={(v) => mudar({ materiais: v })} />
        <CampoMarcar rotulo="Atualizar taxas dos centros de custo" checked={form.taxas} onChange={(v) => mudar({ taxas: v })} />
        <CampoMarcar rotulo="Criar análises novas e manter as atuais" checked={form.nova} onChange={(v) => mudar({ nova: v })} />
        <label>
          <span>Nova vigência *</span>
          <CustomDatePicker className={obrig.wrapperClass(form.vigencia)} value={form.vigencia} onChange={(v) => mudar({ vigencia: v })} />
          {obrig.error(form.vigencia)}
        </label>
        {pergunta ? <p className="modulo-aviso">{pergunta}</p> : null}
        <footer className="modal-card__footer form-grid-3__full">
          <button type="submit" className={`primary-button${pergunta ? ' primary-button--warning' : ''}`} disabled={salvando}>
            {salvando ? 'Processando...' : pergunta ? 'Atualizar mesmo assim' : 'Atualizar'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Cancelar
          </button>
        </footer>
      </form>
    </Popup>
  );
}
