import { useEffect, useMemo, useState } from 'react';
import { IoEyeOutline, IoPrintOutline, IoRefreshOutline } from 'react-icons/io5';
import { ModalHeaderActions } from './ModalHeaderActions';
import { SearchableSelect } from './SearchableSelect';
import { useToast } from '../contexts/ToastContext';
import {
  obterImpressorasUsuario,
  type ImpressoraDto,
} from '../services/impressorasApi';

export function PrintChoiceModal({
  open,
  tituloDocumento,
  categoria,
  visualizarDisabledReason,
  onVisualizarTela,
  onImprimirDireto,
  onClose,
}: {
  open: boolean;
  tituloDocumento: string;
  categoria: 'A4' | 'ETIQUETA';
  visualizarDisabledReason?: string | null;
  onVisualizarTela: () => Promise<void>;
  onImprimirDireto: (idImpressora: number) => Promise<void>;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'tela' | 'direto' | null>(null);
  const [impressoras, setImpressoras] = useState<ImpressoraDto[]>([]);
  const [padraoId, setPadraoId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [erroImpressao, setErroImpressao] = useState<string | null>(null);

  const carregarImpressoras = async () => {
    setLoading(true);
    try {
      const res = await obterImpressorasUsuario();
      const lista = res.impressoras || [];
      setImpressoras(lista);

      const defId = categoria === 'A4' ? (res.padraoA4Id ?? null) : (res.padraoEtiquetaId ?? null);
      setPadraoId(defId);

      if (defId && lista.some((i) => i.idImpressora === defId)) {
        setSelectedId(String(defId));
      } else {
        const compativel = lista.find((i) => (categoria === 'A4' ? !i.ehEtiqueta : i.ehEtiqueta));
        setSelectedId(compativel ? String(compativel.idImpressora) : '');
      }
    } catch {
      setImpressoras([]);
      setPadraoId(null);
      setSelectedId('');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setBusy(null);
    setErroImpressao(null);
    void carregarImpressoras();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, categoria]);

  const opcoes = useMemo(() => {
    const filtradas = impressoras.filter((i) => (categoria === 'A4' ? !i.ehEtiqueta : i.ehEtiqueta));
    const base = filtradas.length > 0 ? filtradas : impressoras;
    return base.map((i) => ({
      value: String(i.idImpressora),
      label: `${i.nomeImpressora} (${i.modeloDescricao}) — ${i.caminhoRede}${i.idImpressora === padraoId ? ' [Padrão]' : ''}`,
    }));
  }, [impressoras, categoria, padraoId]);

  if (!open) return null;

  const selectedNum = Number(selectedId) || 0;
  const selectedImp = impressoras.find((i) => i.idImpressora === selectedNum);
  const usandoPadrao = Boolean(padraoId && selectedNum === padraoId);

  const handleTela = async () => {
    if (visualizarDisabledReason) {
      showAlert(visualizarDisabledReason, { variant: 'info', title: 'Sem visualização em PDF' });
      return;
    }
    setBusy('tela');
    setErroImpressao(null);
    try {
      await onVisualizarTela();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || `Erro ao gerar visualização de ${tituloDocumento}.`, { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const handleDireto = async () => {
    if (selectedNum <= 0) {
      showAlert(
        `Nenhuma impressora ${categoria === 'A4' ? 'A4' : 'de etiquetas'} selecionada. Cadastre em Configurações > Impressoras ou marque sua padrão em Configurações > Impressora.`,
        { variant: 'warning' },
      );
      return;
    }

    setBusy('direto');
    setErroImpressao(null);
    try {
      await onImprimirDireto(selectedNum);
      showToast(`${tituloDocumento} enviado para '${selectedImp?.nomeImpressora || 'impressora'}'.`, 'success');
      onClose();
    } catch (err: any) {
      const msg = err?.message || `Não foi possível acessar a impressora '${selectedImp?.nomeImpressora || ''}'.`;
      setErroImpressao(msg);
      showAlert(msg, { variant: 'error', title: 'Impressora indisponível' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Imprimir ${tituloDocumento}`}>
      <article className="modal-card modal-card--wide print-choice-modal">
        <header className="modal-card__header">
          <div>
            <h2>
              <IoPrintOutline size={18} /> Deseja imprimir {tituloDocumento}?
            </h2>
            <p className="fat-hint-text">
              Escolha entre enviar direto para a impressora ou visualizar na tela.
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={Boolean(busy)} expandable={false}>
            <button
              type="button"
              className="icon-button modal-card__header-button"
              title="Recarregar impressoras"
              aria-label="Recarregar impressoras"
              disabled={loading || Boolean(busy)}
              onClick={() => void carregarImpressoras()}
            >
              <IoRefreshOutline size={17} />
            </button>
          </ModalHeaderActions>
        </header>

        <div className="print-choice-modal__body">
          {erroImpressao ? (
            <div className="module-alert module-alert--danger">
              <strong>Falha na impressão direta:</strong> {erroImpressao}
              <div className="fat-hint-text">
                Selecione outra impressora abaixo caso a padrão não esteja funcionando, ou escolha visualizar na tela.
              </div>
            </div>
          ) : null}

          <label className="print-choice-modal__field">
            <span>
              Impressora destino ({categoria === 'A4' ? 'A4 / Relatórios' : 'Etiquetas'})
              {usandoPadrao ? ' • Padrão do usuário' : ''}
            </span>
            <SearchableSelect
              options={opcoes}
              value={selectedId}
              disabled={loading || Boolean(busy)}
              placeholder={loading ? 'Carregando impressoras...' : 'Selecione uma impressora...'}
              searchPlaceholder="Buscar impressora..."
              onChange={(val) => {
                setSelectedId(val);
                setErroImpressao(null);
              }}
            />
          </label>

          {!loading && opcoes.length === 0 ? (
            <div className="module-alert module-alert--warning">
              Nenhuma impressora cadastrada para esta empresa. Cadastre uma em Configurações &gt; Impressoras para habilitar a impressão direta.
            </div>
          ) : null}
        </div>

        <footer className="modal-card__footer">
          <button
            type="button"
            className="primary-button"
            disabled={loading || Boolean(busy) || selectedNum <= 0}
            onClick={() => void handleDireto()}
          >
            <IoPrintOutline size={16} />
            {busy === 'direto' ? 'Enviando...' : 'Direto na impressora'}
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={Boolean(busy)}
            onClick={() => void handleTela()}
          >
            <IoEyeOutline size={16} />
            {busy === 'tela' ? 'Gerando PDF...' : 'Visualizar na tela'}
          </button>
          <button
            type="button"
            className="secondary-button modal-card__close"
            disabled={Boolean(busy)}
            onClick={onClose}
          >
            Cancelar
          </button>
        </footer>
      </article>
    </div>
  );
}
