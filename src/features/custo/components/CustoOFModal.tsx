import { useEffect, useState } from 'react';
import { IoPrintOutline } from 'react-icons/io5';
import { Abas, EstadoLista, Popup } from '../../../components/ModuloUi';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import { obterCustoOF, type CustoOF } from '../../../services/custoApi';
import { mensagemErro, moeda, numero } from '../../../utils/moduloUtils';
import { Resumo } from './CamposCusto';

export function CustoOFModal({ ordem, onClose }: { ordem: number; onClose: () => void }) {
  const { showToast } = useToast();
  const [ordens, setOrdens] = useState<CustoOF[]>([]);
  const [ativa, setAtiva] = useState(String(ordem));
  useEffect(() => {
    let vivo = true;
    obterCustoOF(ordem).then(
      (r) => vivo && setOrdens(r),
      (e: unknown) => {
        if (!vivo) return;
        showToast(mensagemErro(e), 'error');
        onClose();
      },
    );
    return () => {
      vivo = false;
    };
  }, [onClose, ordem, showToast]);
  const of = ordens.find((o) => String(o.num_Ordem) === ativa) ?? ordens[0];
  const imprimir = async () => {
    try {
      (await import('../utils/impressaoCusto')).gerarPdfCustoOF(ordens).save(`custo-of-${ordem}.pdf`);
    } catch (e) {
      showToast(mensagemErro(e, 'Não foi possível gerar o PDF.'), 'error');
    }
  };
  return (
    <Popup titulo={`Custo da ordem de fabricação ${ordem}`} onClose={onClose}>
      <div className="module-form">
        <EstadoLista carregando={!of} textoCarregando="Calculando o custo da ordem..." vazio={false} textoVazio="">
          {of ? (
            <>
              {ordens.length > 1 ? <Abas abas={ordens.map((o) => ({ id: String(o.num_Ordem), label: `OF ${o.num_Ordem}` }))} ativa={ativa} onChange={setAtiva} rotulo="Ordens" /> : null}
              <Resumo
                titulo={`${of.codigo_Produto} - ${of.descricao_Portug}`}
                linha={`Emissão ${of.emissao} · A produzir ${numero(of.qtd_Produzir)} ${of.unidade ?? 'un.'} · Boas ${numero(of.qtd_Produzida)} · Rejeitadas ${numero(of.qtd_Rejeitada)}`}
                selos={<StatusBadge tone={of.real.total > of.teorico.total ? 'danger' : 'success'}>{of.real.total > of.teorico.total ? 'Acima do teórico' : 'Dentro do teórico'}</StatusBadge>}
              />
              <div className="table-scroll">
                <table className="clientes-table modulo-tabela">
                  <thead>
                    <tr>
                      <th>Custo</th>
                      <th className="modulo-num">Teórico</th>
                      <th className="modulo-num">Real</th>
                      <th className="modulo-num">Diferença</th>
                      <th className="modulo-num">Teórico por peça</th>
                      <th className="modulo-num">Real por peça</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        ['Transformação', of.teorico.transformacao, of.real.transformacao, of.teorico.transformacao_Unitario, of.real.transformacao_Unitario],
                        ['Materiais', of.teorico.materiais, of.real.materiais, of.teorico.materiais_Unitario, of.real.materiais_Unitario],
                        ['Total', of.teorico.total, of.real.total, of.teorico.total_Unitario, of.real.total_Unitario],
                      ] as Array<[string, number, number, number, number]>
                    ).map(([nome, teorico, real, teoricoUn, realUn]) => (
                      <tr key={nome}>
                        <td>{nome === 'Total' ? <strong>{nome}</strong> : nome}</td>
                        <td className="modulo-num">{moeda(teorico)}</td>
                        <td className="modulo-num">{moeda(real)}</td>
                        <td className="modulo-num">{`${moeda(real - teorico)}${teorico ? ` (${numero(((real - teorico) / teorico) * 100, 1)}%)` : ''}`}</td>
                        <td className="modulo-num">{moeda(teoricoUn)}</td>
                        <td className="modulo-num">{moeda(realUn)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="modulo-titulo-secao">
                <h3>Operações</h3>
              </div>
              <EstadoLista carregando={false} textoCarregando="" vazio={of.operacoes.length === 0} textoVazio="Nenhuma operação encontrada.">
                <div className="table-scroll">
                  <table className="clientes-table modulo-tabela">
                    <thead>
                      <tr>
                        <th>Operação</th>
                        <th className="modulo-num">Boas / rejeitadas</th>
                        <th className="modulo-num">Horas teóricas</th>
                        <th className="modulo-num">Horas reais</th>
                        <th className="modulo-num">Preparação (h)</th>
                        <th className="modulo-num">Teórico</th>
                        <th className="modulo-num">Real</th>
                      </tr>
                    </thead>
                    <tbody>
                      {of.operacoes.map((o) => (
                        <tr key={o.num_Operacao}>
                          <td>
                            {`${o.num_Operacao} - ${o.descricao_Operacao ?? ''}`}
                            {!o.apontada ? <small>Sem apontamento próprio</small> : null}
                          </td>
                          <td className="modulo-num">{`${numero(o.qtd_Produzida)} / ${numero(o.qtd_Rejeitada)}`}</td>
                          <td className="modulo-num">{numero(o.horas_Teoricas, 2)}</td>
                          <td className="modulo-num">{numero(o.horas_Reais, 2)}</td>
                          <td className="modulo-num">{numero(o.horas_Preparacao, 2)}</td>
                          <td className="modulo-num">{moeda(o.custo_Teorico)}</td>
                          <td className="modulo-num">{moeda(o.custo_Real)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </EstadoLista>
              <div className="modulo-titulo-secao">
                <h3>Materiais consumidos</h3>
              </div>
              <EstadoLista carregando={false} textoCarregando="" vazio={of.materiais.length === 0} textoVazio="Nenhum material consumido.">
                <div className="table-scroll">
                  <table className="clientes-table modulo-tabela">
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Lote</th>
                        <th className="modulo-num">Quantidade</th>
                        <th className="modulo-num">Custo médio</th>
                        <th className="modulo-num">Custo real</th>
                      </tr>
                    </thead>
                    <tbody>
                      {of.materiais.map((m) => (
                        <tr key={`${m.codigo_Material}|${m.codigo_Lote}|${m.unidade}`}>
                          <td>
                            <strong translate="no">{m.codigo_Material}</strong> {m.descricao_Portug}
                            <small>{`${m.descricao_Tipo} · ${m.procedencia}`}</small>
                          </td>
                          <td>
                            <span translate="no">{m.codigo_Lote || '-'}</span>
                            {m.oF_Origem ? <small>{`Produzido na OF ${m.oF_Origem}`}</small> : null}
                          </td>
                          <td className="modulo-num">{`${numero(m.quantidade)} ${m.unidade}`}</td>
                          <td className="modulo-num">{moeda(m.custo_Medio)}</td>
                          <td className="modulo-num">{moeda(m.custo_Real)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </EstadoLista>
            </>
          ) : null}
        </EstadoLista>
        <footer className="modal-card__footer">
          <button type="button" className="primary-button" onClick={() => void imprimir()} disabled={!of}>
            <IoPrintOutline size={15} /> Imprimir
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </div>
    </Popup>
  );
}
