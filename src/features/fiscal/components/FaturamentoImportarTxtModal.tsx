import { useId, useRef, useState } from 'react';
import {
  IoCloseOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoFolderOpenOutline,
} from 'react-icons/io5';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { useToast } from '../../../contexts/ToastContext';
import {
  importarTxtNfe,
  toBrDateFromIso,
  verificarArquivoImportado,
} from '../../../services/faturamentoApi';

interface Props {
  open: boolean;
  onClose: () => void;
  onImportado: () => void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function FaturamentoImportarTxtModal({ open, onClose, onImportado }: Props) {
  const { showToast } = useToast();
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [arquivo, setArquivo] = useState<File | null>(null);
  const [acrescentarIIObs, setAcrescentarIIObs] = useState(false);
  const [importando, setImportando] = useState(false);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [resultadoAvisos, setResultadoAvisos] = useState<string[]>([]);

  if (!open) return null;

  const limparEFechar = () => {
    setArquivo(null);
    setAcrescentarIIObs(false);
    setConfirmMsg(null);
    setResultadoAvisos([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  };

  const iniciarVerificacao = async () => {
    if (!arquivo) {
      showToast('Selecione um arquivo TXT para importar!', 'error');
      return;
    }

    setImportando(true);
    setResultadoAvisos([]);
    try {
      const check = await verificarArquivoImportado(arquivo.name);
      if (check.jaImportado) {
        const dtBr = check.dataImportacaoAnterior ? toBrDateFromIso(check.dataImportacaoAnterior) : '';
        setConfirmMsg(
          `Esse arquivo já foi importado${dtBr ? ` em ${dtBr}` : ''}. Deseja importar novamente?`,
        );
      } else {
        setConfirmMsg('Deseja importar o arquivo selecionado?');
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao verificar arquivo importado.', 'error');
    } finally {
      setImportando(false);
    }
  };

  const executarImportacao = async () => {
    if (!arquivo) return;
    setImportando(true);
    try {
      const buf = await arquivo.arrayBuffer();
      const base64 = arrayBufferToBase64(buf);
      const res = await importarTxtNfe({
        nomeArquivo: arquivo.name,
        conteudoTxtBase64: base64,
        acrescentarIIObs,
      });
      setConfirmMsg(null);
      showToast(res.mensagem || `${res.notasImportadas} NF(s) importada(s) com sucesso!`, 'success');
      if (res.avisos && res.avisos.length > 0) {
        setResultadoAvisos(res.avisos);
        onImportado();
      } else {
        onImportado();
        limparEFechar();
      }
    } catch (err: any) {
      setConfirmMsg(null);
      showToast(err?.message || 'Erro ao importar arquivo TXT.', 'error');
    } finally {
      setImportando(false);
    }
  };

  return (
    <section className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <h2 id={titleId}>Importar TXT NF-e (Importação)</h2>
          <ModalHeaderActions onClose={limparEFechar} expandable={false} disabled={importando} />
        </header>

        <div className="module-form fat-modal-body">
          <p className="fat-hint-text">
            Importa o arquivo TXT no layout oficial NF-e (4.00 / 5.00) para a fila de Notas Importadas,
            preenchendo itens, tributações e Declarações de Importação (DI / Adições).
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="fat-hint-text" style={{ textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
              Arquivo TXT *
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.TXT"
              disabled={importando}
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setArquivo(file);
                setConfirmMsg(null);
                setResultadoAvisos([]);
              }}
            />
            <div className="fat-file-picker">
              <button
                type="button"
                className={`fat-file-field${arquivo ? ' has-file' : ''}`}
                disabled={importando}
                onClick={() => fileInputRef.current?.click()}
              >
                <IoDocumentTextOutline size={16} className="fat-file-field__icon" />
                <span className="fat-file-field__name" data-no-translate="">
                  {arquivo ? arquivo.name : 'Nenhum arquivo selecionado...'}
                </span>
                {arquivo && (
                  <span className="fat-file-field__size" data-no-translate="">
                    {`${(arquivo.size / 1024).toFixed(1)} KB`}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={importando}
                onClick={() => fileInputRef.current?.click()}
              >
                <IoFolderOpenOutline size={16} />
                {arquivo ? 'Trocar arquivo' : 'Escolher arquivo'}
              </button>
              {arquivo && (
                <button
                  type="button"
                  className="icon-button"
                  title="Remover arquivo selecionado"
                  aria-label="Remover arquivo selecionado"
                  disabled={importando}
                  onClick={() => {
                    setArquivo(null);
                    setConfirmMsg(null);
                    setResultadoAvisos([]);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  <IoCloseOutline size={16} />
                </button>
              )}
            </div>
          </div>

          <label className="fat-checkbox-row">
            <input
              type="checkbox"
              checked={acrescentarIIObs}
              disabled={importando}
              onChange={(e) => setAcrescentarIIObs(e.target.checked)}
            />
            <span>Acrescentar valores de Imposto de Importação (II) nas observações</span>
          </label>

          {confirmMsg && (
            <div className="fat-warning-box">
              <strong>{confirmMsg}</strong>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  className="primary-button"
                  disabled={importando}
                  onClick={() => void executarImportacao()}
                >
                  {importando ? 'Importando...' : 'Sim, importar agora'}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={importando}
                  onClick={() => setConfirmMsg(null)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {resultadoAvisos.length > 0 && (
            <div className="fat-warning-box">
              <strong>Avisos da importação:</strong>
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                {resultadoAvisos.map((av, idx) => (
                  <li key={idx}>{av}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <footer className="modal-card__footer">
          {!confirmMsg && (
            <button
              type="button"
              className="primary-button"
              disabled={importando || !arquivo}
              onClick={() => void iniciarVerificacao()}
            >
              <IoCloudUploadOutline size={16} />
              {importando ? 'Processando...' : 'Importar TXT'}
            </button>
          )}
          <button type="button" className="secondary-button modal-card__close" onClick={limparEFechar} disabled={importando}>
            Fechar
          </button>
        </footer>
      </article>
    </section>
  );
}
