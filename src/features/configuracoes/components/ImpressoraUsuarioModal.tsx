import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IoCheckmarkDoneOutline,
  IoPrintOutline,
  IoRefreshOutline,
  IoSettingsOutline,
  IoStar,
  IoStarOutline,
  IoWifiOutline,
} from 'react-icons/io5';
import { DataList, DataListItem } from '../../../components/DataList';
import { ListSearchField } from '../../../components/ListSearchField';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { StatusBadge } from '../../../components/StatusBadge';
import { useToast } from '../../../contexts/ToastContext';
import {
  definirImpressoraPadraoUsuario,
  obterImpressorasUsuario,
  testarImpressora,
  type ImpressoraDto,
  type ImpressorasUsuarioResponse,
} from '../../../services/impressorasApi';

export function ImpressoraUsuarioModal({
  open,
  onClose,
  onOpenCadastroImpressoras,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onOpenCadastroImpressoras?: () => void;
  onChanged?: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [dados, setDados] = useState<ImpressorasUsuarioResponse | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await obterImpressorasUsuario();
      setDados(res);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar impressoras do usuário.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showAlert]);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    void carregar();
  }, [open, carregar]);

  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = dados?.impressoras ?? [];
    if (!q) return list;
    return list.filter(
      (i) =>
        i.nomeImpressora.toLowerCase().includes(q) ||
        i.caminhoRede.toLowerCase().includes(q) ||
        i.modeloDescricao.toLowerCase().includes(q),
    );
  }, [dados, search]);

  if (!open) return null;

  const padraoA4 = dados?.impressoras.find((i) => i.idImpressora === dados.padraoA4Id);
  const padraoEtq = dados?.impressoras.find((i) => i.idImpressora === dados.padraoEtiquetaId);

  const handleMarcarPadrao = async (imp: ImpressoraDto) => {
    setSavingId(imp.idImpressora);
    try {
      const msg = await definirImpressoraPadraoUsuario(imp.idImpressora);
      showToast(msg, 'success');
      await carregar();
      onChanged?.();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao definir impressora padrão.', { variant: 'error' });
    } finally {
      setSavingId(null);
    }
  };

  const handleTestar = async (imp: ImpressoraDto) => {
    setTestingId(imp.idImpressora);
    try {
      const msg = await testarImpressora({
        idImpressora: imp.idImpressora,
        caminhoRede: imp.caminhoRede,
        nomeImpressora: imp.nomeImpressora,
      });
      showToast(msg, 'success');
    } catch (err: any) {
      showAlert(err?.message || 'Não foi possível acessar a impressora.', { variant: 'warning' });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Configurar impressora padrão">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>
              <IoPrintOutline size={18} /> Impressora padrão do usuário
            </h2>
            <p className="fat-hint-text">
              Marque sua impressora padrão de relatórios (A4) e de etiquetas (Argox / Zebra). Se a padrão falhar, troque aqui com um clique.
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} expandable={false}>
            <button
              type="button"
              className="icon-button modal-card__header-button"
              title="Atualizar lista"
              aria-label="Atualizar lista"
              disabled={loading}
              onClick={() => void carregar()}
            >
              <IoRefreshOutline size={17} />
            </button>
          </ModalHeaderActions>
        </header>

        <div className="fat-modal-body module-form">
          <div className="form-grid-2">
            <div className="fat-summary-box">
              <span className="fat-hint-text">Padrão A4 (Relatórios)</span>
              <strong>{padraoA4 ? `${padraoA4.nomeImpressora} (${padraoA4.caminhoRede})` : 'Nenhuma definida'}</strong>
            </div>
            <div className="fat-summary-box">
              <span className="fat-hint-text">Padrão Etiquetas (Argox / Zebra)</span>
              <strong>{padraoEtq ? `${padraoEtq.nomeImpressora} (${padraoEtq.caminhoRede})` : 'Nenhuma definida'}</strong>
            </div>
          </div>

          <div className="clientes-panel__top">
            <div className="clientes-panel__summary">
              <strong>{filtradas.length} impressora(s) disponível(is)</strong>
            </div>
            <ListSearchField
              value={search}
              onChange={setSearch}
              placeholder="Filtrar impressoras..."
            />
          </div>

          {loading ? (
            <p className="module-empty">Carregando impressoras...</p>
          ) : filtradas.length === 0 ? (
            <p className="module-empty">
              Nenhuma impressora ativa cadastrada para esta empresa.
            </p>
          ) : (
            <DataList ariaLabel="Impressoras disponíveis para o usuário">
              {filtradas.map((imp) => (
                <DataListItem
                  key={imp.idImpressora}
                  code={`#${String(imp.idImpressora).padStart(3, '0')}`}
                  title={imp.nomeImpressora}
                  subtitle={`${imp.modeloDescricao} • ${imp.caminhoRede}`}
                  status={
                    imp.padraoUsuario ? (
                      <StatusBadge
                        label={imp.ehEtiqueta ? 'Padrão Etiquetas' : 'Padrão A4'}
                        tone="success"
                      />
                    ) : (
                      <StatusBadge label="Disponível" tone="neutral" />
                    )
                  }
                  actions={
                    <>
                      <button
                        type="button"
                        className="icon-button"
                        title="Testar conexão"
                        aria-label="Testar conexão"
                        disabled={testingId === imp.idImpressora}
                        onClick={() => void handleTestar(imp)}
                      >
                        <IoWifiOutline size={16} />
                      </button>
                      <button
                        type="button"
                        className={imp.padraoUsuario ? 'secondary-button' : 'primary-button'}
                        disabled={imp.padraoUsuario || savingId === imp.idImpressora}
                        onClick={() => void handleMarcarPadrao(imp)}
                      >
                        {imp.padraoUsuario ? <IoStar size={16} /> : <IoStarOutline size={16} />}
                        {imp.padraoUsuario ? 'Padrão atual' : 'Definir padrão'}
                      </button>
                    </>
                  }
                />
              ))}
            </DataList>
          )}
        </div>

        <footer className="modal-card__footer">
          {onOpenCadastroImpressoras ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                onClose();
                onOpenCadastroImpressoras();
              }}
            >
              <IoSettingsOutline size={16} />
              Cadastrar / gerenciar impressoras
            </button>
          ) : null}
          <button type="button" className="primary-button modal-card__close" onClick={onClose}>
            <IoCheckmarkDoneOutline size={16} />
            Concluir
          </button>
        </footer>
      </article>
    </div>
  );
}
