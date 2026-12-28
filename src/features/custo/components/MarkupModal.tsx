import { useState, type FormEvent } from 'react';
import { Popup } from '../../../components/ModuloUi';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { salvarMarkup, type MarkupCliente } from '../../../services/custoApi';
import { mensagemErro } from '../../../utils/moduloUtils';
import { markupEnvio, markupTexto } from '../utils/custoUtils';
import { CamposMarkup } from './CamposMarkup';

export function MarkupModal({ cliente, clientes, onClose, onSalvo }: { cliente: MarkupCliente; clientes: MarkupCliente[]; onClose: () => void; onSalvo: () => void }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(() => markupTexto(cliente.markup));
  const [copiado, setCopiado] = useState('');
  const [salvando, setSalvando] = useState(false);
  const outros = clientes.filter((c) => c.markup && c.codigo_Cliente !== cliente.codigo_Cliente);
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      showToast((await salvarMarkup(cliente.codigo_Cliente, markupEnvio(form))).message, 'success');
      onSalvo();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
      setSalvando(false);
    }
  };
  return (
    <Popup titulo={`Mark-up de ${cliente.nome_Fantasia}`} onClose={onClose} disabled={salvando}>
      <form className="module-form" onSubmit={(e) => void salvar(e)} noValidate>
        <div className="form-grid-3">
          {outros.length ? (
            <>
              <label>
                <span>Copiar de outro cliente</span>
                <SearchableSelect
                  value={copiado}
                  onChange={(v) => {
                    setCopiado(v);
                    const origem = outros.find((c) => String(c.codigo_Cliente) === v);
                    if (origem) setForm(markupTexto(origem.markup));
                  }}
                  options={[{ value: '', label: 'Selecione' }, ...outros.map((c) => ({ value: String(c.codigo_Cliente), label: c.nome_Fantasia }))]}
                  ariaLabel="Copiar de outro cliente"
                />
              </label>
              <span className="modulo-quebra" />
            </>
          ) : null}
          <CamposMarkup valor={form} onChange={setForm} />
        </div>
        <p className="modulo-ajuda">Estes percentuais entram nas análises novas deste cliente. As análises já gravadas não mudam.</p>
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
