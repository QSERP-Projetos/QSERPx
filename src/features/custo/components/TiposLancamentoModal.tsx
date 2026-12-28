import { useState, type FormEvent } from 'react';
import { IoCreateOutline, IoTrashOutline } from 'react-icons/io5';
import { BotaoLinha, ConfirmacaoPopup, EstadoLista, Popup, type Confirmacao } from '../../../components/ModuloUi';
import { DataList, DataListItem } from '../../../components/DataList';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { excluirTipoLancamento, salvarTipoLancamento, type TipoLancamento } from '../../../services/custoApi';
import { mensagemErro } from '../../../utils/moduloUtils';

export function TiposLancamentoModal({ tipos, onClose, onAlterado }: { tipos: TipoLancamento[]; onClose: () => void; onAlterado: () => Promise<void> }) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [atual, setAtual] = useState<number | null>(null);
  const [descricao, setDescricao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const limpar = () => {
    setAtual(null);
    setDescricao('');
    obrig.reset();
  };
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([descricao])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    setSalvando(true);
    try {
      showToast((await salvarTipoLancamento(atual, descricao)).message, 'success');
      limpar();
      await onAlterado();
    } catch (erro) {
      showToast(mensagemErro(erro), 'error');
    } finally {
      setSalvando(false);
    }
  };
  const excluir = (t: TipoLancamento) =>
    setConfirmacao({
      titulo: 'Excluir tipo de lançamento',
      pergunta: `Deseja excluir o tipo de lançamento ${t.descricao_Lancamento}?`,
      botao: 'Excluir',
      andamento: 'Excluindo...',
      tom: 'danger',
      acao: async () => {
        try {
          showToast((await excluirTipoLancamento(t.codigo_Lancamento)).message, 'success');
          if (atual === t.codigo_Lancamento) limpar();
          await onAlterado();
        } catch (e) {
          showToast(mensagemErro(e), 'error');
        }
      },
    });
  return (
    <>
      <Popup titulo="Tipos de lançamento" onClose={onClose} largo={false} disabled={salvando}>
        <form className="module-form form-grid-3 modulo-coluna" onSubmit={(e) => void salvar(e)} noValidate>
          <label>
            <span>{atual ? 'Descrição *' : 'Novo tipo de lançamento *'}</span>
            <input maxLength={25} className={obrig.inputClass(descricao)} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
            {obrig.error(descricao)}
          </label>
          <div className="modulo-acoes">
            <button type="submit" className="primary-button" disabled={salvando}>
              {salvando ? 'Salvando...' : atual ? 'Salvar' : 'Incluir'}
            </button>
            {atual ? (
              <button type="button" className="secondary-button" onClick={limpar}>
                Cancelar alteração
              </button>
            ) : null}
          </div>
        </form>
        <EstadoLista carregando={false} textoCarregando="" vazio={tipos.length === 0} textoVazio="Nenhum tipo de lançamento cadastrado.">
          <DataList ariaLabel="Tipos de lançamento">
            {tipos.map((t) => (
              <DataListItem
                key={t.codigo_Lancamento}
                title={t.descricao_Lancamento}
                actions={
                  <>
                    <BotaoLinha
                      titulo="Alterar tipo de lançamento"
                      icone={<IoCreateOutline size={16} />}
                      onClick={() => {
                        setAtual(t.codigo_Lancamento);
                        setDescricao(t.descricao_Lancamento);
                      }}
                    />
                    <BotaoLinha titulo="Excluir tipo de lançamento" perigo icone={<IoTrashOutline size={16} />} onClick={() => excluir(t)} />
                  </>
                }
              />
            ))}
          </DataList>
        </EstadoLista>
        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={salvando}>
            Fechar
          </button>
        </footer>
      </Popup>
      <ConfirmacaoPopup dados={confirmacao} onClose={() => setConfirmacao(null)} />
    </>
  );
}
