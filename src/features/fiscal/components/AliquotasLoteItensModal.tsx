import { useMemo, useState } from 'react';
import { ListSearchField } from '../../../components/ListSearchField';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import type { LoteItemDto } from '../../../services/aliquotasLoteApi';
import { formatAliquota } from '../utils/aliquotasLote';

type Props = {
  title: string;
  descricao?: string;
  itens: LoteItemDto[];
  loading?: boolean;
  /** Mostra a coluna "Atual" (valor gravado hoje). */
  mostrarAtual?: boolean;
  onClose: () => void;
};

/** Campo a campo: valor antigo e novo de um lote (ou divergências do estorno). */
export function AliquotasLoteItensModal({ title, descricao, itens, loading = false, mostrarAtual = true, onClose }: Props) {
  const [search, setSearch] = useState('');

  const filtrados = useMemo(() => {
    const termo = search.trim().toLowerCase();
    if (!termo) return itens;
    return itens.filter((it) =>
      [it.tabelaDescricao, it.tabela, it.registroDescricao, it.campoDescricao, it.campo, ...Object.values(it.chave)]
        .join(' ')
        .toLowerCase()
        .includes(termo),
    );
  }, [itens, search]);

  return (
    <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <article className="modal-card modal-card--wide aliq-lote-itens-modal">
        <header className="modal-card__header">
          <h2>{title}</h2>
          <ModalHeaderActions onClose={onClose} />
        </header>

        {descricao ? <p className="aliq-lote-hint">{descricao}</p> : null}

        <ListSearchField
          value={search}
          onChange={setSearch}
          mobileLabel="Itens"
          placeholder="Pesquisar tabela, registro ou campo"
        />

        {loading ? (
          <p className="module-empty">Carregando itens...</p>
        ) : filtrados.length === 0 ? (
          <p className="module-empty">Nenhum item encontrado.</p>
        ) : (
          <div className="table-scroll">
            <table className="clientes-table aliq-lote-itens-table">
              <thead>
                <tr>
                  <th>Tabela</th>
                  <th>Registro</th>
                  <th>Campo</th>
                  <th className="aliq-lote-num">Antigo</th>
                  <th className="aliq-lote-num">Novo</th>
                  {mostrarAtual ? <th className="aliq-lote-num">Atual</th> : null}
                </tr>
              </thead>
              <tbody>
                {filtrados.map((it, idx) => {
                  const mudouDepois = it.valorAtual != null && it.valorAtual !== it.valorNovo;
                  return (
                    <tr key={`${it.tabela}-${it.campo}-${JSON.stringify(it.chave)}-${idx}`}>
                      <td>{it.tabelaDescricao}</td>
                      <td data-no-translate>{it.registroDescricao}</td>
                      <td>{it.campoDescricao}</td>
                      <td className="aliq-lote-num" data-no-translate>{formatAliquota(it.valorAntigo)}</td>
                      <td className="aliq-lote-num" data-no-translate>{formatAliquota(it.valorNovo)}</td>
                      {mostrarAtual ? (
                        <td
                          className={`aliq-lote-num${mudouDepois ? ' aliq-lote-num--diverge' : ''}`}
                          data-no-translate
                          title={mudouDepois ? 'Alterado depois do lote' : undefined}
                        >
                          {it.valorAtual != null ? formatAliquota(it.valorAtual) : '-'}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </section>
  );
}
