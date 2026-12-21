import { useEffect, useState, type ChangeEvent } from 'react';
import {
  IoAddOutline,
  IoCloudUploadOutline,
  IoDownloadOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { DataList, DataListItem } from '../../../components/DataList';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import {
  abrirBlobPdf,
  downloadCertificado,
  excluirCertificadoItem,
  excluirCteComponente,
  excluirCteQuantidade,
  formatCurrencyBr,
  listarCertificadosItem,
  salvarCteComponente,
  salvarCteQuantidade,
  salvarDrContasRecebimento,
  salvarObservacoesRecebimento,
  salvarRecebimentoServico,
  salvarRetencoesRecebimento,
  toBrDateFromIso,
  uploadCertificadoItem,
  type CertificadoArquivoDto,
  type ContaFinanceiraDto,
  type EmitenteLookupDto,
  type RecebimentoCteComponenteDto,
  type RecebimentoCteQuantidadeDto,
  type RecebimentoDetalheDto,
  type RecebimentoDrContaDto,
  type RecebimentoServicoDto,
} from '../../../services/recebimentoApi';

/* ============================================================================
 * 1. Seleção de CNPJ duplicado (Recebimento - CNPJ)
 * ========================================================================== */
export function RecebimentoCnpjModal({
  open,
  candidatos,
  onSelect,
  onClose,
}: {
  open: boolean;
  candidatos: EmitenteLookupDto[];
  onSelect: (emitente: EmitenteLookupDto) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Selecionar emitente do CNPJ">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Múltiplos cadastros encontrados para este CNPJ</h2>
            <p className="fat-hint-text">Selecione o fornecedor ou cliente correspondente à nota fiscal.</p>
          </div>
          <ModalHeaderActions onClose={onClose} expandable={false} />
        </header>

        <div className="fat-modal-body module-form">
          <DataList ariaLabel="Candidatos para o CNPJ informado">
            {candidatos.map((c) => (
              <DataListItem
                key={`${c.tipoEmitente}-${c.codigoEmitente}`}
                code={`${c.tipoEmitente === 'F' ? 'Forn.' : 'Cli.'} #${c.codigoEmitente}`}
                title={c.nomeFantasia}
                subtitle={c.razaoSocial}
                details={[
                  { label: 'CNPJ/CPF', value: c.cnpjCpf || '-' },
                  { label: 'UF', value: c.uf || '-' },
                  { label: 'Situação', value: c.ativo ? 'Ativo' : 'Inativo' },
                ]}
                onOpen={() => onSelect(c)}
              />
            ))}
          </DataList>
        </div>

        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}


/* ============================================================================
 * 2. Observações do Recebimento ou do Item
 * ========================================================================== */
export function RecebimentoObsModal({
  open,
  numReceb,
  numItem,
  observacaoInicial,
  observacaoFinanceiroInicial,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  numItem?: number | null;
  observacaoInicial: string;
  observacaoFinanceiroInicial?: string;
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [obs, setObs] = useState('');
  const [obsFin, setObsFin] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setObs(observacaoInicial || '');
      setObsFin(observacaoFinanceiroInicial || '');
    }
  }, [open, observacaoInicial, observacaoFinanceiroInicial]);

  if (!open) return null;

  const isItem = Boolean(numItem && numItem > 0);

  const handleSave = async () => {
    setSaving(true);
    try {
      await salvarObservacoesRecebimento({
        numReceb,
        numItem: isItem ? numItem : null,
        observacao: obs,
        observacaoFinanceiro: isItem ? null : obsFin,
      });
      showToast('Observações salvas com sucesso.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar observações.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Observações do recebimento">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <h2>{isItem ? `Observação do item ${String(numItem).padStart(2, '0')}` : 'Observações do recebimento'}</h2>
          <ModalHeaderActions onClose={onClose} disabled={saving} expandable={false} />
        </header>

        <div className="fat-modal-body module-form">
          <div className="form-grid-2">
            <label className="form-grid-2__full" htmlFor="rec-obs-geral">
              <span>{isItem ? 'Observação do item' : 'Observação geral / fiscal'}</span>
              <textarea
                id="rec-obs-geral"
                rows={5}
                placeholder="Digite a observação..."
                value={obs}
                disabled={readOnly || saving}
                onChange={(e) => setObs(e.target.value)}
              />
            </label>

            {!isItem ? (
              <label className="form-grid-2__full" htmlFor="rec-obs-fin">
                <span>Observação financeira</span>
                <textarea
                  id="rec-obs-fin"
                  rows={4}
                  placeholder="Digite a observação financeira..."
                  value={obsFin}
                  disabled={readOnly || saving}
                  onChange={(e) => setObsFin(e.target.value)}
                />
              </label>
            ) : null}
          </div>
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar observações'}
            </button>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 3. Retenções na Fonte (IRRF / ISS / CSLL / INSS / PIS / COFINS)
 * ========================================================================== */
export function RecebimentoRetencoesModal({
  open,
  detalhe,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  detalhe: RecebimentoDetalheDto;
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [saving, setSaving] = useState(false);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);

  const basePadrao =
    detalhe.totalItens +
    detalhe.valorFrete +
    detalhe.valorSeguro +
    detalhe.valorOutrasDesp -
    detalhe.valorDesconto;

  const [form, setForm] = useState({
    baseCalcIrrf: 0,
    aliquotaIr: 0,
    valorIrrf: 0,
    baseCalcIss: 0,
    aliquotaIss: 0,
    valorIss: 0,
    baseCalcCsll: 0,
    aliquotaCsll: 0,
    valorCsll: 0,
    valorInss: 0,
    baseCalcPisRetido: 0,
    aliquotaPisRetido: 0,
    valorPisRetido: 0,
    baseCalcCofinsRetido: 0,
    aliquotaCofinsRetido: 0,
    valorCofinsRetido: 0,
  });

  useEffect(() => {
    if (open) {
      setConfirmMsg(null);
      setForm({
        baseCalcIrrf: detalhe.baseCalcIrrf || basePadrao,
        aliquotaIr: detalhe.aliquotaIr,
        valorIrrf: detalhe.valorIrrf,
        baseCalcIss: detalhe.baseCalcIss || basePadrao,
        aliquotaIss: detalhe.aliquotaIss,
        valorIss: detalhe.valorIss,
        baseCalcCsll: detalhe.baseCalcCsll || basePadrao,
        aliquotaCsll: detalhe.aliquotaCsll,
        valorCsll: detalhe.valorCsll,
        valorInss: detalhe.valorInss,
        baseCalcPisRetido: detalhe.baseCalcPisRetido || basePadrao,
        aliquotaPisRetido: detalhe.aliquotaPisRetido,
        valorPisRetido: detalhe.valorPisRetido,
        baseCalcCofinsRetido: detalhe.baseCalcCofinsRetido || basePadrao,
        aliquotaCofinsRetido: detalhe.aliquotaCofinsRetido,
        valorCofinsRetido: detalhe.valorCofinsRetido,
      });
    }
  }, [open, detalhe, basePadrao]);

  if (!open) return null;

  const recalcular = (
    baseField: keyof typeof form,
    aliqField: keyof typeof form,
    valField: keyof typeof form,
    newVal: number,
    changed: 'base' | 'aliq',
  ) => {
    setForm((prev) => {
      const next = { ...prev, [changed === 'base' ? baseField : aliqField]: newVal };
      const b = next[baseField];
      const a = next[aliqField];
      next[valField] = Math.round(b * (a / 100) * 100) / 100;
      return next;
    });
  };

  const enviar = async (confirmarDivergencias = false) => {
    setSaving(true);
    try {
      const res = await salvarRetencoesRecebimento({
        numReceb: detalhe.numReceb,
        ...form,
        confirmarDivergencias,
      });
      if (res.requerConfirmacao) {
        setConfirmMsg(res.mensagem);
        return;
      }
      showToast(res.mensagem || 'Retenções atualizadas com sucesso.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar retenções.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const totalRet =
    form.valorIrrf +
    form.valorIss +
    form.valorCsll +
    form.valorInss +
    form.valorPisRetido +
    form.valorCofinsRetido;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Retenções na fonte">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Retenções tributárias</h2>
            <p className="fat-hint-text">Base padrão da nota: {formatCurrencyBr(basePadrao)}</p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="fat-modal-body module-form">
          {confirmMsg ? (
            <div className="module-alert module-alert--warning">
              <p>{confirmMsg}</p>
              <div className="modal-card__header-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={saving}
                  onClick={() => void enviar(true)}
                >
                  Confirmar mesmo assim
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={saving}
                  onClick={() => setConfirmMsg(null)}
                >
                  Revisar valores
                </button>
              </div>
            </div>
          ) : null}

          <div className="form-grid-3">
            <label>
              <span>Base IRRF</span>
              <input
                type="number"
                step="0.01"
                value={form.baseCalcIrrf}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcIrrf', 'aliquotaIr', 'valorIrrf', Number(e.target.value) || 0, 'base')}
              />
            </label>
            <label>
              <span>Alíquota IR (%)</span>
              <input
                type="number"
                step="0.01"
                value={form.aliquotaIr}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcIrrf', 'aliquotaIr', 'valorIrrf', Number(e.target.value) || 0, 'aliq')}
              />
            </label>
            <label>
              <span>Valor IRRF</span>
              <input
                type="number"
                step="0.01"
                value={form.valorIrrf}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorIrrf: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Base ISS</span>
              <input
                type="number"
                step="0.01"
                value={form.baseCalcIss}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcIss', 'aliquotaIss', 'valorIss', Number(e.target.value) || 0, 'base')}
              />
            </label>
            <label>
              <span>Alíquota ISS (%)</span>
              <input
                type="number"
                step="0.01"
                value={form.aliquotaIss}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcIss', 'aliquotaIss', 'valorIss', Number(e.target.value) || 0, 'aliq')}
              />
            </label>
            <label>
              <span>Valor ISS</span>
              <input
                type="number"
                step="0.01"
                value={form.valorIss}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorIss: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Base CSLL</span>
              <input
                type="number"
                step="0.01"
                value={form.baseCalcCsll}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcCsll', 'aliquotaCsll', 'valorCsll', Number(e.target.value) || 0, 'base')}
              />
            </label>
            <label>
              <span>Alíquota CSLL (%)</span>
              <input
                type="number"
                step="0.01"
                value={form.aliquotaCsll}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcCsll', 'aliquotaCsll', 'valorCsll', Number(e.target.value) || 0, 'aliq')}
              />
            </label>
            <label>
              <span>Valor CSLL</span>
              <input
                type="number"
                step="0.01"
                value={form.valorCsll}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorCsll: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Base PIS Retido</span>
              <input
                type="number"
                step="0.01"
                value={form.baseCalcPisRetido}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcPisRetido', 'aliquotaPisRetido', 'valorPisRetido', Number(e.target.value) || 0, 'base')}
              />
            </label>
            <label>
              <span>Alíquota PIS Ret. (%)</span>
              <input
                type="number"
                step="0.01"
                value={form.aliquotaPisRetido}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcPisRetido', 'aliquotaPisRetido', 'valorPisRetido', Number(e.target.value) || 0, 'aliq')}
              />
            </label>
            <label>
              <span>Valor PIS Retido</span>
              <input
                type="number"
                step="0.01"
                value={form.valorPisRetido}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorPisRetido: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Base COFINS Retido</span>
              <input
                type="number"
                step="0.01"
                value={form.baseCalcCofinsRetido}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcCofinsRetido', 'aliquotaCofinsRetido', 'valorCofinsRetido', Number(e.target.value) || 0, 'base')}
              />
            </label>
            <label>
              <span>Alíquota COFINS Ret. (%)</span>
              <input
                type="number"
                step="0.01"
                value={form.aliquotaCofinsRetido}
                disabled={readOnly || saving}
                onChange={(e) => recalcular('baseCalcCofinsRetido', 'aliquotaCofinsRetido', 'valorCofinsRetido', Number(e.target.value) || 0, 'aliq')}
              />
            </label>
            <label>
              <span>Valor COFINS Retido</span>
              <input
                type="number"
                step="0.01"
                value={form.valorCofinsRetido}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorCofinsRetido: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Valor INSS Retido</span>
              <input
                type="number"
                step="0.01"
                value={form.valorInss}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorInss: Number(e.target.value) || 0 }))}
              />
            </label>
            <label>
              <span>Total Retenções</span>
              <input type="text" readOnly value={formatCurrencyBr(totalRet)} />
            </label>
          </div>
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void enviar(false)} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar retenções'}
            </button>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 4. Demonstrativo de Resultado (Contas Financeiras do Recebimento)
 * ========================================================================== */
export function RecebimentoDrModal({
  open,
  numReceb,
  valorNota,
  contasDisponiveis,
  contasAtuais,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  valorNota: number;
  contasDisponiveis: ContaFinanceiraDto[];
  contasAtuais: RecebimentoDrContaDto[];
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [linhas, setLinhas] = useState<Array<{ contaFinanceira: number; valorLanc: number }>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setLinhas(contasAtuais.map((c) => ({ contaFinanceira: c.contaFinanceira, valorLanc: c.valorLanc })));
    }
  }, [open, contasAtuais]);

  if (!open) return null;

  const totalRateado = linhas.reduce((acc, l) => acc + (Number(l.valorLanc) || 0), 0);

  const options = contasDisponiveis.map((c) => ({
    value: String(c.contaFinanceira),
    label: `${c.contaFinanceira} - ${c.descricaoConta}`,
  }));

  const handleAdd = () => {
    const firstAvailable = contasDisponiveis.find(
      (c) => !linhas.some((l) => l.contaFinanceira === c.contaFinanceira),
    );
    const restante = Math.max(0, Math.round((valorNota - totalRateado) * 100) / 100);
    setLinhas((prev) => [
      ...prev,
      { contaFinanceira: firstAvailable?.contaFinanceira ?? 0, valorLanc: restante },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await salvarDrContasRecebimento(numReceb, linhas);
      showToast('Contas do Demonstrativo de Resultado atualizadas.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar contas financeiras.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Demonstrativo de resultado">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Demonstrativo de resultado financeiro</h2>
            <p className="fat-hint-text">
              Total da nota: {formatCurrencyBr(valorNota)} • Rateado: {formatCurrencyBr(totalRateado)}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="fat-modal-body module-form">
          {!readOnly ? (
            <div>
              <button type="button" className="secondary-button" onClick={handleAdd} disabled={saving}>
                <IoAddOutline size={16} />
                Adicionar conta financeira
              </button>
            </div>
          ) : null}

          {linhas.length === 0 ? (
            <p className="module-empty">Nenhuma conta financeira vinculada ao recebimento.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Conta financeira</th>
                    <th>Valor</th>
                    {!readOnly ? <th>Ações</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((linha, idx) => (
                    <tr key={`${idx}-${linha.contaFinanceira}`}>
                      <td>
                        <SearchableSelect
                          options={options}
                          value={linha.contaFinanceira ? String(linha.contaFinanceira) : ''}
                          disabled={readOnly || saving}
                          onChange={(val) =>
                            setLinhas((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, contaFinanceira: Number(val) || 0 } : item,
                              ),
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={linha.valorLanc}
                          disabled={readOnly || saving}
                          onChange={(e) =>
                            setLinhas((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, valorLanc: Number(e.target.value) || 0 } : item,
                              ),
                            )
                          }
                        />
                      </td>
                      {!readOnly ? (
                        <td>
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            aria-label="Remover conta"
                            title="Remover conta"
                            onClick={() => setLinhas((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <IoTrashOutline size={16} />
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar rateio'}
            </button>
          ) : null}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={saving}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 5. Certificados de Qualidade - Arquivos
 * ========================================================================== */
export function RecebimentoCertificadosModal({
  open,
  numReceb,
  numItem,
  codigoMaterial,
  possuiPlanoInspecao,
  onChanged,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  numItem: number;
  codigoMaterial: string;
  possuiPlanoInspecao: boolean;
  onChanged: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [arquivos, setArquivos] = useState<CertificadoArquivoDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const carregar = async () => {
    setLoading(true);
    try {
      const lista = await listarCertificadosItem(numReceb, numItem);
      setArquivos(lista);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar certificados.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, numReceb, numItem]);

  if (!open) return null;

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!possuiPlanoInspecao) {
      showAlert('Só é possível anexar certificado para materiais com plano de inspeção ativo.', { variant: 'warning' });
      return;
    }

    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await uploadCertificadoItem(numReceb, numItem, file.name, base64);
      showToast('Certificado anexado com sucesso.', 'success');
      await carregar();
      onChanged();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao anexar arquivo.', { variant: 'error' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (codArquivo: number) => {
    try {
      const blob = await downloadCertificado(codArquivo);
      abrirBlobPdf(blob);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao abrir arquivo.', { variant: 'error' });
    }
  };

  const handleDelete = async (codArquivo: number) => {
    try {
      await excluirCertificadoItem(numReceb, numItem, codArquivo);
      showToast('Certificado excluído.', 'success');
      await carregar();
      onChanged();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao excluir certificado.', { variant: 'error' });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Certificados de qualidade">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Certificados de qualidade</h2>
            <p className="fat-hint-text">
              Item {String(numItem).padStart(2, '0')} • Material {codigoMaterial}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={uploading} />
        </header>

        <div className="fat-modal-body module-form">
          {!possuiPlanoInspecao ? (
            <p className="fat-hint-text">
              Este material não possui plano de inspeção ativo; apenas visualização está disponível.
            </p>
          ) : (
            <div>
              <label className="secondary-button">
                <IoCloudUploadOutline size={16} />
                {uploading ? 'Enviando...' : 'Anexar certificado'}
                <input type="file" hidden disabled={uploading} onChange={(e) => void handleUpload(e)} />
              </label>
            </div>
          )}

          {loading ? (
            <p className="module-empty">Carregando certificados...</p>
          ) : arquivos.length === 0 ? (
            <p className="module-empty">Nenhum certificado anexado para este item.</p>
          ) : (
            <DataList ariaLabel="Certificados anexados">
              {arquivos.map((a) => (
                <DataListItem
                  key={a.codigoArquivo}
                  code={`#${a.codigoArquivo}`}
                  title={a.nomeArquivo}
                  details={[
                    { label: 'Data', value: toBrDateFromIso(a.dataArquivoInspecao) || '-' },
                    { label: 'Usuário', value: a.codigoUsuario || '-' },
                  ]}
                  actions={
                    <>
                      <button
                        type="button"
                        className="icon-button"
                        title="Abrir / Baixar certificado"
                        aria-label="Abrir / Baixar certificado"
                        onClick={() => void handleDownload(a.codigoArquivo)}
                      >
                        <IoDownloadOutline size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button--danger"
                        title="Excluir certificado"
                        aria-label="Excluir certificado"
                        onClick={() => void handleDelete(a.codigoArquivo)}
                      >
                        <IoTrashOutline size={16} />
                      </button>
                    </>
                  }
                />
              ))}
            </DataList>
          )}
        </div>

        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 7. Tributação de Item de Serviço / Documento (PIS, COFINS, INSS, NBS & RTC)
 * ========================================================================== */
const CST_PIS_COFINS_OPTS = [
  { value: '', label: 'Selecione' },
  { value: '01', label: '01 - Operação Tributável (Alíquota Básica)' },
  { value: '02', label: '02 - Operação Tributável (Alíquota Diferenciada)' },
  { value: '04', label: '04 - Tributação Monofásica (Alíquota Zero)' },
  { value: '06', label: '06 - Alíquota Zero' },
  { value: '07', label: '07 - Isenta da Contribuição' },
  { value: '08', label: '08 - Sem Incidência da Contribuição' },
  { value: '09', label: '09 - Suspensão da Contribuição' },
  { value: '49', label: '49 - Outras Operações de Saída' },
  { value: '50', label: '50 - Crédito Vinculado a Rec. Tributada (MI)' },
  { value: '70', label: '70 - Aquisição sem Direito a Crédito' },
  { value: '71', label: '71 - Aquisição com Isenção' },
  { value: '72', label: '72 - Aquisição com Suspensão' },
  { value: '73', label: '73 - Aquisição a Alíquota Zero' },
  { value: '74', label: '74 - Aquisição sem Incidência' },
  { value: '75', label: '75 - Aquisição por Substituição Tributária' },
  { value: '98', label: '98 - Outras Operações de Entrada' },
  { value: '99', label: '99 - Outras Operações' },
];

export function RecebimentoServicoTribModal({
  open,
  numReceb,
  servico,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  servico: RecebimentoServicoDto | null;
  readOnly: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [tab, setTab] = useState<'tributos' | 'rtc'>('tributos');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tributacaoPis: '',
    valorBasePis: '0',
    aliquotaPis: '0',
    tributacaoCofins: '',
    valorBaseCofins: '0',
    aliquotaCofins: '0',
    valorBaseInss: '0',
    aliquotaInss: '0',
    valorInss: '0',
    valorInssSub: '0',
    valorInssNaoRetido: '0',
    valorServ15: '0',
    valorServ20: '0',
    valorServ25: '0',
    valorInssAdic: '0',
    valorInssAdicNaoRetido: '0',
    codNbs: '',
    cstIs: '',
    classTribIs: '',
    valorBaseIs: '0',
    aliquotaIs: '0',
    valorIs: '0',
    cstIbsCbs: '',
    classTribIbsCbs: '',
    valorBaseIbsCbs: '0',
    aliquotaIbsUf: '0',
    difUf: '0',
    devTribUf: '0',
    reducaoAliqUf: '0',
    reducaoAliqEfetivaUf: '0',
    valorIbsUf: '0',
    aliquotaIbsMun: '0',
    difMun: '0',
    devTribMun: '0',
    reducaoAliqMun: '0',
    reducaoAliqEfetivaMun: '0',
    valorIbsMun: '0',
    aliquotaCbs: '0',
    difCbs: '0',
    devTribCbs: '0',
    reducaoCbs: '0',
    reducaoCbsEfetiva: '0',
    valorCbs: '0',
  });

  useEffect(() => {
    if (!open || !servico) return;
    setTab('tributos');
    setForm({
      tributacaoPis: servico.tributacaoPis || '',
      valorBasePis: String(servico.valorBasePis ?? 0),
      aliquotaPis: String(servico.aliquotaPis ?? 0),
      tributacaoCofins: servico.tributacaoCofins || '',
      valorBaseCofins: String(servico.valorBaseCofins ?? 0),
      aliquotaCofins: String(servico.aliquotaCofins ?? 0),
      valorBaseInss: String(servico.valorBaseInss ?? 0),
      aliquotaInss: String(servico.aliquotaInss ?? 0),
      valorInss: String(servico.valorInss ?? 0),
      valorInssSub: String(servico.valorInssSub ?? 0),
      valorInssNaoRetido: String(servico.valorInssNaoRetido ?? 0),
      valorServ15: String(servico.valorServ15 ?? 0),
      valorServ20: String(servico.valorServ20 ?? 0),
      valorServ25: String(servico.valorServ25 ?? 0),
      valorInssAdic: String(servico.valorInssAdic ?? 0),
      valorInssAdicNaoRetido: String(servico.valorInssAdicNaoRetido ?? 0),
      codNbs: servico.codNbs || '',
      cstIs: servico.cstIs || '',
      classTribIs: servico.classTribIs || '',
      valorBaseIs: String(servico.valorBaseIs ?? 0),
      aliquotaIs: String(servico.aliquotaIs ?? 0),
      valorIs: String(servico.valorIs ?? 0),
      cstIbsCbs: servico.cstIbsCbs || '',
      classTribIbsCbs: servico.classTribIbsCbs || '',
      valorBaseIbsCbs: String(servico.valorBaseIbsCbs ?? 0),
      aliquotaIbsUf: String(servico.aliquotaIbsUf ?? 0),
      difUf: String(servico.difUf ?? 0),
      devTribUf: String(servico.devTribUf ?? 0),
      reducaoAliqUf: String(servico.reducaoAliqUf ?? 0),
      reducaoAliqEfetivaUf: String(servico.reducaoAliqEfetivaUf ?? 0),
      valorIbsUf: String(servico.valorIbsUf ?? 0),
      aliquotaIbsMun: String(servico.aliquotaIbsMun ?? 0),
      difMun: String(servico.difMun ?? 0),
      devTribMun: String(servico.devTribMun ?? 0),
      reducaoAliqMun: String(servico.reducaoAliqMun ?? 0),
      reducaoAliqEfetivaMun: String(servico.reducaoAliqEfetivaMun ?? 0),
      valorIbsMun: String(servico.valorIbsMun ?? 0),
      aliquotaCbs: String(servico.aliquotaCbs ?? 0),
      difCbs: String(servico.difCbs ?? 0),
      devTribCbs: String(servico.devTribCbs ?? 0),
      reducaoCbs: String(servico.reducaoCbs ?? 0),
      reducaoCbsEfetiva: String(servico.reducaoCbsEfetiva ?? 0),
      valorCbs: String(servico.valorCbs ?? 0),
    });
  }, [open, servico]);

  if (!open || !servico) return null;

  const num = (v: string) => Number(String(v).replace(',', '.')) || 0;
  const setField = (key: keyof typeof form, val: string) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const valorPisCalc = (num(form.valorBasePis) * num(form.aliquotaPis)) / 100;
  const valorCofinsCalc = (num(form.valorBaseCofins) * num(form.aliquotaCofins)) / 100;

  const handleSave = async () => {
    setSaving(true);
    try {
      await salvarRecebimentoServico({
        numReceb,
        numItem: servico.numItem,
        codigoServico: servico.codigoServico,
        qtdNotaFiscal: servico.qtdNotaFiscal,
        unidadeMedida: servico.unidadeMedida,
        valorUnitario: servico.valorUnitario,
        tributacaoPis: form.tributacaoPis || null,
        valorBasePis: num(form.valorBasePis),
        aliquotaPis: num(form.aliquotaPis),
        tributacaoCofins: form.tributacaoCofins || null,
        valorBaseCofins: num(form.valorBaseCofins),
        aliquotaCofins: num(form.aliquotaCofins),
        valorBaseInss: num(form.valorBaseInss),
        aliquotaInss: num(form.aliquotaInss),
        valorInss: num(form.valorInss),
        valorInssSub: num(form.valorInssSub),
        valorInssNaoRetido: num(form.valorInssNaoRetido),
        valorServ15: num(form.valorServ15),
        valorServ20: num(form.valorServ20),
        valorServ25: num(form.valorServ25),
        valorInssAdic: num(form.valorInssAdic),
        valorInssAdicNaoRetido: num(form.valorInssAdicNaoRetido),
        codNbs: form.codNbs.trim() || null,
        cstIs: form.cstIs.trim() || null,
        classTribIs: form.classTribIs.trim() || null,
        valorBaseIs: num(form.valorBaseIs),
        aliquotaIs: num(form.aliquotaIs),
        valorIs: num(form.valorIs),
        cstIbsCbs: form.cstIbsCbs.trim() || null,
        classTribIbsCbs: form.classTribIbsCbs.trim() || null,
        valorBaseIbsCbs: num(form.valorBaseIbsCbs),
        aliquotaIbsUf: num(form.aliquotaIbsUf),
        difUf: num(form.difUf),
        devTribUf: num(form.devTribUf),
        reducaoAliqUf: num(form.reducaoAliqUf),
        reducaoAliqEfetivaUf: num(form.reducaoAliqEfetivaUf),
        valorIbsUf: num(form.valorIbsUf),
        aliquotaIbsMun: num(form.aliquotaIbsMun),
        difMun: num(form.difMun),
        devTribMun: num(form.devTribMun),
        reducaoAliqMun: num(form.reducaoAliqMun),
        reducaoAliqEfetivaMun: num(form.reducaoAliqEfetivaMun),
        valorIbsMun: num(form.valorIbsMun),
        aliquotaCbs: num(form.aliquotaCbs),
        difCbs: num(form.difCbs),
        devTribCbs: num(form.devTribCbs),
        reducaoCbs: num(form.reducaoCbs),
        reducaoCbsEfetiva: num(form.reducaoCbsEfetiva),
        valorCbs: num(form.valorCbs),
      });
      showToast('Tributação do serviço atualizada.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar tributação do serviço.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Tributação do Serviço">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Tributação do Item de Serviço {String(servico.numItem).padStart(2, '0')}</h2>
            <p className="fat-hint-text">
              {servico.codigoServico} - {servico.descrServico} • Valor total: {formatCurrencyBr(servico.valorTotal)}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="contas-receber-tabs fat-modal-tabs" role="tablist" aria-label="Abas de tributação do serviço">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tributos'}
            className={`contas-receber-tab${tab === 'tributos' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setTab('tributos')}
          >
            PIS / COFINS / INSS
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rtc'}
            className={`contas-receber-tab${tab === 'rtc' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setTab('rtc')}
          >
            NBS &amp; Reforma Tributária (IBS / CBS / IS)
          </button>
        </div>

        <div className="fat-modal-body module-form">
          {tab === 'tributos' && (
            <>
              <div className="form-grid-4">
                <label className="grid-span-2">
                  <span>Tributação PIS</span>
                  <SearchableSelect
                    options={CST_PIS_COFINS_OPTS}
                    value={form.tributacaoPis}
                    onChange={(v) => setField('tributacaoPis', v)}
                    disabled={readOnly}
                    searchPlaceholder="Pesquisar CST..."
                  />
                </label>
                <label>
                  <span>Base Cálc. PIS</span>
                  <input type="number" step="0.01" value={form.valorBasePis} disabled={readOnly} onChange={(e) => setField('valorBasePis', e.target.value)} />
                </label>
                <div className="fat-field">
                  <span>Alíq. PIS (%) / Valor</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.aliquotaPis} disabled={readOnly} onChange={(e) => setField('aliquotaPis', e.target.value)} />
                    <input type="text" readOnly value={formatCurrencyBr(valorPisCalc)} />
                  </div>
                </div>
              </div>

              <div className="form-grid-4">
                <label className="grid-span-2">
                  <span>Tributação COFINS</span>
                  <SearchableSelect
                    options={CST_PIS_COFINS_OPTS}
                    value={form.tributacaoCofins}
                    onChange={(v) => setField('tributacaoCofins', v)}
                    disabled={readOnly}
                    searchPlaceholder="Pesquisar CST..."
                  />
                </label>
                <label>
                  <span>Base Cálc. COFINS</span>
                  <input type="number" step="0.01" value={form.valorBaseCofins} disabled={readOnly} onChange={(e) => setField('valorBaseCofins', e.target.value)} />
                </label>
                <div className="fat-field">
                  <span>Alíq. COFINS (%) / Valor</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.aliquotaCofins} disabled={readOnly} onChange={(e) => setField('aliquotaCofins', e.target.value)} />
                    <input type="text" readOnly value={formatCurrencyBr(valorCofinsCalc)} />
                  </div>
                </div>
              </div>

              <p className="fat-hint-text" style={{ marginTop: 6, marginBottom: 4, fontWeight: 600 }}>
                INSS Detalhado
              </p>
              <div className="form-grid-4">
                <label>
                  <span>Base Cálc. INSS</span>
                  <input type="number" step="0.01" value={form.valorBaseInss} disabled={readOnly} onChange={(e) => setField('valorBaseInss', e.target.value)} />
                </label>
                <label>
                  <span>Alíquota INSS (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaInss} disabled={readOnly} onChange={(e) => setField('aliquotaInss', e.target.value)} />
                </label>
                <label>
                  <span>Valor INSS Retido</span>
                  <input type="number" step="0.01" value={form.valorInss} disabled={readOnly} onChange={(e) => setField('valorInss', e.target.value)} />
                </label>
                <label>
                  <span>INSS Subcontratado</span>
                  <input type="number" step="0.01" value={form.valorInssSub} disabled={readOnly} onChange={(e) => setField('valorInssSub', e.target.value)} />
                </label>
                <label>
                  <span>INSS Não Retido</span>
                  <input type="number" step="0.01" value={form.valorInssNaoRetido} disabled={readOnly} onChange={(e) => setField('valorInssNaoRetido', e.target.value)} />
                </label>
                <label>
                  <span>Serviços 15 Anos</span>
                  <input type="number" step="0.01" value={form.valorServ15} disabled={readOnly} onChange={(e) => setField('valorServ15', e.target.value)} />
                </label>
                <label>
                  <span>Serviços 20 Anos</span>
                  <input type="number" step="0.01" value={form.valorServ20} disabled={readOnly} onChange={(e) => setField('valorServ20', e.target.value)} />
                </label>
                <label>
                  <span>Serviços 25 Anos</span>
                  <input type="number" step="0.01" value={form.valorServ25} disabled={readOnly} onChange={(e) => setField('valorServ25', e.target.value)} />
                </label>
                <label>
                  <span>INSS Adicional</span>
                  <input type="number" step="0.01" value={form.valorInssAdic} disabled={readOnly} onChange={(e) => setField('valorInssAdic', e.target.value)} />
                </label>
                <label>
                  <span>INSS Adic. Não Retido</span>
                  <input type="number" step="0.01" value={form.valorInssAdicNaoRetido} disabled={readOnly} onChange={(e) => setField('valorInssAdicNaoRetido', e.target.value)} />
                </label>
              </div>
            </>
          )}

          {tab === 'rtc' && (
            <>
              <div className="form-grid-4">
                <label>
                  <span>Código NBS</span>
                  <input type="text" maxLength={20} value={form.codNbs} disabled={readOnly} onChange={(e) => setField('codNbs', e.target.value)} />
                </label>
                <label>
                  <span>CST IS</span>
                  <input type="text" maxLength={5} value={form.cstIs} disabled={readOnly} onChange={(e) => setField('cstIs', e.target.value)} />
                </label>
                <label>
                  <span>Class. Trib. IS</span>
                  <input type="text" maxLength={10} value={form.classTribIs} disabled={readOnly} onChange={(e) => setField('classTribIs', e.target.value)} />
                </label>
                <div className="fat-field">
                  <span>Base / Alíq % / Valor IS</span>
                  <div className="form-grid-3">
                    <input type="number" step="0.01" value={form.valorBaseIs} disabled={readOnly} onChange={(e) => setField('valorBaseIs', e.target.value)} />
                    <input type="number" step="0.01" value={form.aliquotaIs} disabled={readOnly} onChange={(e) => setField('aliquotaIs', e.target.value)} />
                    <input type="number" step="0.01" value={form.valorIs} disabled={readOnly} onChange={(e) => setField('valorIs', e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="form-grid-3">
                <label>
                  <span>CST IBS / CBS</span>
                  <input type="text" maxLength={5} value={form.cstIbsCbs} disabled={readOnly} onChange={(e) => setField('cstIbsCbs', e.target.value)} />
                </label>
                <label>
                  <span>Class. Trib. IBS / CBS</span>
                  <input type="text" maxLength={10} value={form.classTribIbsCbs} disabled={readOnly} onChange={(e) => setField('classTribIbsCbs', e.target.value)} />
                </label>
                <label>
                  <span>Base de Cálculo IBS / CBS</span>
                  <input type="number" step="0.01" value={form.valorBaseIbsCbs} disabled={readOnly} onChange={(e) => setField('valorBaseIbsCbs', e.target.value)} />
                </label>
              </div>

              <p className="fat-hint-text" style={{ marginTop: 4, marginBottom: 4, fontWeight: 600 }}>IBS Estadual (UF)</p>
              <div className="form-grid-4">
                <label>
                  <span>Alíquota UF (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaIbsUf} disabled={readOnly} onChange={(e) => setField('aliquotaIbsUf', e.target.value)} />
                </label>
                <div className="fat-field">
                  <span>% Diferimento / Dev. Trib.</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.difUf} disabled={readOnly} onChange={(e) => setField('difUf', e.target.value)} />
                    <input type="number" step="0.01" value={form.devTribUf} disabled={readOnly} onChange={(e) => setField('devTribUf', e.target.value)} />
                  </div>
                </div>
                <div className="fat-field">
                  <span>% Red. Alíq. / Efetiva</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.reducaoAliqUf} disabled={readOnly} onChange={(e) => setField('reducaoAliqUf', e.target.value)} />
                    <input type="number" step="0.01" value={form.reducaoAliqEfetivaUf} disabled={readOnly} onChange={(e) => setField('reducaoAliqEfetivaUf', e.target.value)} />
                  </div>
                </div>
                <label>
                  <span>Valor IBS UF</span>
                  <input type="number" step="0.01" value={form.valorIbsUf} disabled={readOnly} onChange={(e) => setField('valorIbsUf', e.target.value)} />
                </label>
              </div>

              <p className="fat-hint-text" style={{ marginTop: 4, marginBottom: 4, fontWeight: 600 }}>IBS Municipal</p>
              <div className="form-grid-4">
                <label>
                  <span>Alíquota Mun. (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaIbsMun} disabled={readOnly} onChange={(e) => setField('aliquotaIbsMun', e.target.value)} />
                </label>
                <div className="fat-field">
                  <span>% Diferimento / Dev. Trib.</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.difMun} disabled={readOnly} onChange={(e) => setField('difMun', e.target.value)} />
                    <input type="number" step="0.01" value={form.devTribMun} disabled={readOnly} onChange={(e) => setField('devTribMun', e.target.value)} />
                  </div>
                </div>
                <div className="fat-field">
                  <span>% Red. Alíq. / Efetiva</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.reducaoAliqMun} disabled={readOnly} onChange={(e) => setField('reducaoAliqMun', e.target.value)} />
                    <input type="number" step="0.01" value={form.reducaoAliqEfetivaMun} disabled={readOnly} onChange={(e) => setField('reducaoAliqEfetivaMun', e.target.value)} />
                  </div>
                </div>
                <label>
                  <span>Valor IBS Mun.</span>
                  <input type="number" step="0.01" value={form.valorIbsMun} disabled={readOnly} onChange={(e) => setField('valorIbsMun', e.target.value)} />
                </label>
              </div>

              <p className="fat-hint-text" style={{ marginTop: 4, marginBottom: 4, fontWeight: 600 }}>CBS</p>
              <div className="form-grid-4">
                <label>
                  <span>Alíquota CBS (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaCbs} disabled={readOnly} onChange={(e) => setField('aliquotaCbs', e.target.value)} />
                </label>
                <div className="fat-field">
                  <span>% Diferimento / Dev. Trib.</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.difCbs} disabled={readOnly} onChange={(e) => setField('difCbs', e.target.value)} />
                    <input type="number" step="0.01" value={form.devTribCbs} disabled={readOnly} onChange={(e) => setField('devTribCbs', e.target.value)} />
                  </div>
                </div>
                <div className="fat-field">
                  <span>% Red. Alíq. / Efetiva</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={form.reducaoCbs} disabled={readOnly} onChange={(e) => setField('reducaoCbs', e.target.value)} />
                    <input type="number" step="0.01" value={form.reducaoCbsEfetiva} disabled={readOnly} onChange={(e) => setField('reducaoCbsEfetiva', e.target.value)} />
                  </div>
                </div>
                <label>
                  <span>Valor CBS</span>
                  <input type="number" step="0.01" value={form.valorCbs} disabled={readOnly} onChange={(e) => setField('valorCbs', e.target.value)} />
                </label>
              </div>
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          {!readOnly && (
            <button type="button" className="primary-button" disabled={saving} onClick={() => void handleSave()}>
              {saving ? 'Salvando...' : 'Salvar tributação'}
            </button>
          )}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}

/* ============================================================================
 * 8. Componentes do Transporte & Quantidades da Carga (CT-e)
 * ========================================================================== */
const CTE_UNIDADE_MEDIDA_OPTS = [
  { value: '00', label: '00 - M3' },
  { value: '01', label: '01 - KG' },
  { value: '02', label: '02 - TON' },
  { value: '03', label: '03 - UNIDADE' },
  { value: '04', label: '04 - LITROS' },
  { value: '05', label: '05 - MMBTU' },
];

export function RecebimentoCteTranspModal({
  open,
  numReceb,
  initialTab = 'componentes',
  componentes,
  quantidades,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  initialTab?: 'componentes' | 'quantidades';
  componentes: RecebimentoCteComponenteDto[];
  quantidades: RecebimentoCteQuantidadeDto[];
  readOnly: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [tab, setTab] = useState<'componentes' | 'quantidades'>(initialTab);
  const [saving, setSaving] = useState(false);

  const [nomeComponente, setNomeComponente] = useState('');
  const [valorComponente, setValorComponente] = useState('');
  const [unidadeMedida, setUnidadeMedida] = useState('01');
  const [tipoMedida, setTipoMedida] = useState('');
  const [qtdCarga, setQtdCarga] = useState('');

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const handleAddComponente = async () => {
    if (!nomeComponente.trim()) {
      showAlert('Informe o nome do componente.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await salvarCteComponente(numReceb, nomeComponente.trim(), Number(String(valorComponente).replace(',', '.')) || 0);
      showToast('Componente salvo com sucesso.', 'success');
      setNomeComponente('');
      setValorComponente('');
      onSaved();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar componente.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteComponente = async (nome: string) => {
    setSaving(true);
    try {
      await excluirCteComponente(numReceb, nome);
      showToast('Componente removido.', 'success');
      onSaved();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao remover componente.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddQuantidade = async () => {
    if (!unidadeMedida.trim() || !tipoMedida.trim()) {
      showAlert('Informe a unidade de medida e o tipo de medida.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await salvarCteQuantidade(numReceb, unidadeMedida, tipoMedida.trim(), Number(String(qtdCarga).replace(',', '.')) || 0);
      showToast('Quantidade da carga salva com sucesso.', 'success');
      setTipoMedida('');
      setQtdCarga('');
      onSaved();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar quantidade da carga.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuantidade = async (un: string, tp: string) => {
    setSaving(true);
    try {
      await excluirCteQuantidade(numReceb, un, tp);
      showToast('Quantidade removida.', 'success');
      onSaved();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao remover quantidade.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Dados do Transporte CT-e">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>CT-e — Transporte e Carga</h2>
            <p className="fat-hint-text">NR {numReceb}</p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="contas-receber-tabs fat-modal-tabs" role="tablist" aria-label="Abas de transporte CT-e">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'componentes'}
            className={`contas-receber-tab${tab === 'componentes' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setTab('componentes')}
          >
            Componentes do Transporte ({componentes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quantidades'}
            className={`contas-receber-tab${tab === 'quantidades' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setTab('quantidades')}
          >
            Quantidades da Carga ({quantidades.length})
          </button>
        </div>

        <div className="fat-modal-body module-form">
          {tab === 'componentes' && (
            <>
              {!readOnly && (
                <div className="form-grid-4">
                  <label className="grid-span-2">
                    <span>Nome do Componente *</span>
                    <input
                      type="text"
                      maxLength={30}
                      placeholder="Ex: FRETE PESO, PEDAGIO, ADEME..."
                      value={nomeComponente}
                      onChange={(e) => setNomeComponente(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Valor do Componente *</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0,00"
                      value={valorComponente}
                      onChange={(e) => setValorComponente(e.target.value)}
                    />
                  </label>
                  <div className="fat-field">
                    <span>&nbsp;</span>
                    <button type="button" className="secondary-button" disabled={saving} onClick={() => void handleAddComponente()}>
                      <IoAddOutline size={16} />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>
              )}

              {componentes.length === 0 ? (
                <p className="fat-hint-text">Nenhum componente cadastrado para este CT-e.</p>
              ) : (
                <DataList ariaLabel="Componentes do transporte CT-e">
                  {componentes.map((c) => (
                    <DataListItem
                      key={c.nomeComponente}
                      title={c.nomeComponente}
                      details={[{ label: 'Valor', value: formatCurrencyBr(c.valorComponente) }]}
                      actions={
                        !readOnly && (
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            title="Remover componente"
                            aria-label="Remover componente"
                            disabled={saving}
                            onClick={() => void handleDeleteComponente(c.nomeComponente)}
                          >
                            <IoTrashOutline size={16} />
                          </button>
                        )
                      }
                    />
                  ))}
                </DataList>
              )}
            </>
          )}

          {tab === 'quantidades' && (
            <>
              {!readOnly && (
                <div className="form-grid-4">
                  <label>
                    <span>Unidade de Medida *</span>
                    <SearchableSelect
                      options={CTE_UNIDADE_MEDIDA_OPTS}
                      value={unidadeMedida}
                      onChange={setUnidadeMedida}
                      enableSearch={false}
                      searchPlaceholder="Pesquisar..."
                    />
                  </label>
                  <label>
                    <span>Tipo de Medida *</span>
                    <input
                      type="text"
                      maxLength={30}
                      placeholder="Ex: PESO BRUTO, PESO BASE"
                      value={tipoMedida}
                      onChange={(e) => setTipoMedida(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Quantidade da Carga *</span>
                    <input
                      type="number"
                      step="0.0001"
                      placeholder="0,0000"
                      value={qtdCarga}
                      onChange={(e) => setQtdCarga(e.target.value)}
                    />
                  </label>
                  <div className="fat-field">
                    <span>&nbsp;</span>
                    <button type="button" className="secondary-button" disabled={saving} onClick={() => void handleAddQuantidade()}>
                      <IoAddOutline size={16} />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>
              )}

              {quantidades.length === 0 ? (
                <p className="fat-hint-text">Nenhuma quantidade de carga cadastrada para este CT-e.</p>
              ) : (
                <DataList ariaLabel="Quantidades da carga CT-e">
                  {quantidades.map((q) => (
                    <DataListItem
                      key={`${q.unidadeMedida}-${q.tipoMedida}`}
                      code={CTE_UNIDADE_MEDIDA_OPTS.find((o) => o.value === q.unidadeMedida)?.label || q.unidadeMedida}
                      title={q.tipoMedida}
                      details={[
                        {
                          label: 'Quantidade',
                          value: q.qtdCarga.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
                        },
                      ]}
                      actions={
                        !readOnly && (
                          <button
                            type="button"
                            className="icon-button icon-button--danger"
                            title="Remover quantidade"
                            aria-label="Remover quantidade"
                            disabled={saving}
                            onClick={() => void handleDeleteQuantidade(q.unidadeMedida, q.tipoMedida)}
                          >
                            <IoTrashOutline size={16} />
                          </button>
                        )
                      }
                    />
                  ))}
                </DataList>
              )}
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </article>
    </div>
  );
}
