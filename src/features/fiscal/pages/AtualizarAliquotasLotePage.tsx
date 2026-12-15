import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoArrowBack, IoInformationCircleOutline } from 'react-icons/io5';
import { ROUTES } from '../../../constants/routes';
import { useTransactionAccess } from '../../../hooks/useTransactionAccess';
import { ALIQUOTAS_LOTE_MOCK } from '../../../services/aliquotasLoteApi';
import { AliquotasLoteAlterarTab } from '../components/AliquotasLoteAlterarTab';
import { AliquotasLoteEstornarTab } from '../components/AliquotasLoteEstornarTab';
import { ALIQUOTAS_LOTE_TITULO, ALIQUOTAS_LOTE_TRANSACAO } from '../utils/aliquotasLote';

type Aba = 'alterar' | 'estornar';

/**
 * Fiscal → Atualizar Alíquotas em Lote (FIS001)
 * Escolhe imposto → operação e valor → tabelas atingidas → filtros, vê a prévia,
 * aplica numa transação e pode desfazer (guia Estornar).
 * Não altera documentos (NF, recebimento, pedido, orçamento).
 */
export function AtualizarAliquotasLotePage() {
  const navigate = useNavigate();
  // Acesso só para quem tem a transação FIS001 liberada (mesmo padrão das demais telas).
  const permissao = useTransactionAccess(ALIQUOTAS_LOTE_TRANSACAO, ALIQUOTAS_LOTE_TITULO);
  const [aba, setAba] = useState<Aba>('alterar');

  return (
    <main className="clientes-page list-layout-page aliquotas-lote-page">
      <section className="clientes-page__header">
        <div className="clientes-page__title-wrap">
          <button className="icon-button" type="button" onClick={() => navigate(ROUTES.home)} aria-label="Voltar">
            <IoArrowBack size={18} />
          </button>
          <div>
            <h1>{ALIQUOTAS_LOTE_TITULO}</h1>
            <p>Altera alíquotas de vários cadastros de uma vez, com prévia, histórico e estorno.</p>
          </div>
        </div>
      </section>

      <section className="clientes-panel list-layout-panel aliq-lote-panel">
        {permissao !== 'autorizado' ? (
          <p className="module-empty">Verificando permissão...</p>
        ) : (
          <>
            {ALIQUOTAS_LOTE_MOCK ? (
              <p className="aliq-lote-alert aliq-lote-alert--info">
                <IoInformationCircleOutline size={16} />
                Modo simulado: os dados desta tela não vêm do banco e nada é gravado.
              </p>
            ) : null}

            <div className="contas-receber-tabs aliq-lote-tabs" role="tablist" aria-label="Atualizar alíquotas em lote">
              <button
                type="button"
                role="tab"
                aria-selected={aba === 'alterar'}
                className={`contas-receber-tab${aba === 'alterar' ? ' contas-receber-tab--active' : ''}`}
                onClick={() => setAba('alterar')}
              >
                Alterar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={aba === 'estornar'}
                className={`contas-receber-tab${aba === 'estornar' ? ' contas-receber-tab--active' : ''}`}
                onClick={() => setAba('estornar')}
              >
                Estornar
              </button>
            </div>

            <div className="aliq-lote-body">
              {/* Mantém a guia Alterar montada para não perder a prévia ao trocar de guia */}
              <div hidden={aba !== 'alterar'}>
                <AliquotasLoteAlterarTab />
              </div>
              {aba === 'estornar' ? <AliquotasLoteEstornarTab /> : null}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
