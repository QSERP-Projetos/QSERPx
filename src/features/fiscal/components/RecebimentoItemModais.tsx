import { useEffect, useState } from 'react';
import { IoSearchOutline } from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { buscaMaterialCall } from '../../../services/apiCalls';
import { GlobalConfig } from '../../../services/globalConfig';
import {
  formatCurrencyBr,
  salvarItemTributacao,
  salvarRecebimentoItem,
  toBrDateFromIso,
  toIsoDateFromBr,
  type NaturezaEntradaDto,
  type RecebimentoCombosDto,
  type RecebimentoItemDto,
  type RecebimentoItemImpostoDto,
} from '../../../services/recebimentoApi';

interface MaterialSearchItem {
  codigo: string;
  descricao: string;
  unidade?: string;
}

export function montarOpcoesCfopItem(
  naturezaAtual?: NaturezaEntradaDto,
  codigoFiscalAtual?: string | null,
) {
  const base = (naturezaAtual?.codigosFiscais || []).map((cf) => ({
    value: cf.codigoFiscal,
    label: cf.cfopRetorno ? `${cf.codigoFiscal} (Retorno)` : cf.codigoFiscal,
  }));
  const cfTrim = (codigoFiscalAtual || '').trim();
  if (cfTrim && base.length > 0 && !base.some((o) => o.value.trim() === cfTrim)) {
    base.push({ value: cfTrim, label: `${cfTrim} (fora da natureza)` });
  }
  return base;
}

/* ============================================================================
 * 1. Modal de Inclusão / Edição de Item do Recebimento
 * ========================================================================== */
export function RecebimentoItemModal({
  open,
  numReceb,
  naturezaAtual,
  combos,
  itemEditar,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  naturezaAtual?: NaturezaEntradaDto;
  combos: RecebimentoCombosDto;
  itemEditar?: RecebimentoItemDto | null;
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const obrig = useRequiredFields();
  const [saving, setSaving] = useState(false);
  const [confirmPrompt, setConfirmPrompt] = useState<{ msg: string; tipo: 'mat' | 'ipi' } | null>(null);

  const [buscaMat, setBuscaMat] = useState('');
  const [materiaisOpcoes, setMateriaisOpcoes] = useState<MaterialSearchItem[]>([]);
  const [buscandoMat, setBuscandoMat] = useState(false);

  const [form, setForm] = useState({
    codigoMaterial: '',
    descricaoComplem: '',
    unidadeMedida: 'UN',
    qtdNotaFiscal: 1,
    qtdRecebida: 1,
    qtdVolumes: 1,
    valorUnitario: 0,
    codigoFiscal: '',
    classificacaoFiscal: '',
    aliquotaIcms: 0,
    aliquotaIpi: 0,
    valorIpi: 0,
    valorFrete: 0,
    valorSeguro: 0,
    valorOutrasDesp: 0,
    valorDesconto: 0,
    numLoteForn: '',
    dataValidadeBr: '',
    recalcularTributacao: true,
  });

  useEffect(() => {
    if (!open) return;
    obrig.reset();
    setConfirmPrompt(null);
    if (itemEditar) {
      setForm({
        codigoMaterial: itemEditar.codigoMaterial,
        descricaoComplem: itemEditar.descricaoComplem || '',
        unidadeMedida: itemEditar.unidadeMedida || 'UN',
        qtdNotaFiscal: itemEditar.qtdNotaFiscal,
        qtdRecebida: itemEditar.qtdRecebida > 0 ? itemEditar.qtdRecebida : itemEditar.qtdNotaFiscal,
        qtdVolumes: itemEditar.qtdVolumes > 0 ? itemEditar.qtdVolumes : 1,
        valorUnitario: itemEditar.valorUnitario,
        codigoFiscal: itemEditar.codigoFiscal || naturezaAtual?.codigosFiscais?.[0]?.codigoFiscal || '',
        classificacaoFiscal: itemEditar.classificacaoFiscal || '',
        aliquotaIcms: itemEditar.aliquotaIcms,
        aliquotaIpi: itemEditar.aliquotaIpi,
        valorIpi: itemEditar.valorIpi,
        valorFrete: itemEditar.valorFrete,
        valorSeguro: itemEditar.valorSeguro,
        valorOutrasDesp: itemEditar.valorOutrasDesp,
        valorDesconto: itemEditar.valorDesconto,
        numLoteForn: itemEditar.numLoteForn || '',
        dataValidadeBr: toBrDateFromIso(itemEditar.dataValidade),
        recalcularTributacao: false,
      });
    } else {
      setForm({
        codigoMaterial: '',
        descricaoComplem: '',
        unidadeMedida: 'UN',
        qtdNotaFiscal: 1,
        qtdRecebida: 1,
        qtdVolumes: 1,
        valorUnitario: 0,
        codigoFiscal: naturezaAtual?.codigosFiscais?.[0]?.codigoFiscal || '',
        classificacaoFiscal: '',
        aliquotaIcms: 0,
        aliquotaIpi: 0,
        valorIpi: 0,
        valorFrete: 0,
        valorSeguro: 0,
        valorOutrasDesp: 0,
        valorDesconto: 0,
        numLoteForn: '',
        dataValidadeBr: '',
        recalcularTributacao: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, itemEditar]);

  if (!open) return null;

  const pesquisarMateriais = async () => {
    setBuscandoMat(true);
    try {
      const resp = await buscaMaterialCall(GlobalConfig.getBaseUrl(), GlobalConfig.getJwToken(), buscaMat);
      const raw = (resp.jsonBody ?? resp.data) as any;
      const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : Array.isArray(raw?.materiais) ? raw.materiais : [];
      const mapped: MaterialSearchItem[] = arr.slice(0, 60).map((m: any) => ({
        codigo: String(m.codigo_Material ?? m.Codigo_Material ?? m.codigo ?? m.Codigo ?? '').trim(),
        descricao: String(m.descricao_Portug ?? m.Descricao_Portug ?? m.descricao ?? m.Descricao ?? '').trim(),
        unidade: String(m.unid_Medida ?? m.Unid_Medida ?? m.unidade ?? 'UN').trim() || 'UN',
      }));
      setMateriaisOpcoes(mapped.filter((x) => x.codigo));
    } catch {
      showAlert('Não foi possível consultar a lista de materiais.', { variant: 'error' });
    } finally {
      setBuscandoMat(false);
    }
  };

  const valorTotal = Math.round(form.qtdNotaFiscal * form.valorUnitario * 100) / 100;

  const handleSave = async (confirmarDuplicidadeMaterial = false, confirmarDiferencaIpi = false) => {
    if (!obrig.validate([form.codigoMaterial, form.unidadeMedida, form.qtdNotaFiscal > 0 ? form.qtdNotaFiscal : ''])) {
      showAlert(REQUIRED_FIELDS_MESSAGE, { variant: 'warning' });
      return;
    }

    setSaving(true);
    try {
      const res = await salvarRecebimentoItem({
        numReceb,
        numItem: itemEditar?.numItem ?? null,
        codigoMaterial: form.codigoMaterial,
        descricaoComplem: form.descricaoComplem || null,
        unidadeMedida: form.unidadeMedida,
        qtdNotaFiscal: form.qtdNotaFiscal,
        qtdRecebida: form.qtdRecebida,
        qtdVolumes: form.qtdVolumes,
        valorUnitario: form.valorUnitario,
        codigoFiscal: form.codigoFiscal || null,
        classificacaoFiscal: form.classificacaoFiscal || null,
        aliquotaIcms: form.aliquotaIcms,
        aliquotaIpi: form.aliquotaIpi,
        valorIpi: form.valorIpi,
        valorFrete: form.valorFrete,
        valorSeguro: form.valorSeguro,
        valorOutrasDesp: form.valorOutrasDesp,
        valorDesconto: form.valorDesconto,
        numLoteForn: form.numLoteForn || null,
        dataValidade: toIsoDateFromBr(form.dataValidadeBr) ?? null,
        recalcularTributacao: form.recalcularTributacao,
        confirmarDuplicidadeMaterial,
        confirmarDiferencaIpi,
      });

      if (res.requerConfirmacao) {
        setConfirmPrompt({
          msg: res.mensagem,
          tipo: res.mensagem.toLowerCase().includes('ipi') ? 'ipi' : 'mat',
        });
        return;
      }

      showToast(res.mensagem || 'Item salvo com sucesso.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar item.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const cfOptions = montarOpcoesCfopItem(naturezaAtual, form.codigoFiscal);

  const unidOptions = combos.unidadesMedida.map((u) => ({
    value: u.codigoUnidade,
    label: `${u.codigoUnidade} - ${u.descricaoUnidade}`,
  }));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Item do recebimento">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <h2>{itemEditar ? `Editar item ${String(itemEditar.numItem).padStart(2, '0')}` : 'Novo item do recebimento'}</h2>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="fat-modal-body module-form">
          {confirmPrompt ? (
            <div className="module-alert module-alert--warning">
              <p>{confirmPrompt.msg}</p>
              <div className="modal-card__header-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={saving}
                  onClick={() =>
                    void handleSave(
                      confirmPrompt.tipo === 'mat' || confirmPrompt.tipo === 'ipi',
                      confirmPrompt.tipo === 'ipi',
                    )
                  }
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={saving}
                  onClick={() => setConfirmPrompt(null)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : null}

          {!itemEditar ? (
            <div className="form-grid-2">
              <div className="fat-field">
                <span>Pesquisar material no catálogo</span>
                <div className="clientes-cep-input">
                  <input
                    type="text"
                    placeholder="Código ou descrição..."
                    value={buscaMat}
                    disabled={readOnly || saving}
                    onChange={(e) => setBuscaMat(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void pesquisarMateriais();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="icon-button clientes-cep-search"
                    aria-label="Pesquisar material"
                    title="Pesquisar material"
                    disabled={buscandoMat}
                    onClick={() => void pesquisarMateriais()}
                  >
                    <IoSearchOutline size={16} />
                  </button>
                </div>
              </div>

              {materiaisOpcoes.length > 0 ? (
                <label>
                  <span>Selecionar material encontrado</span>
                  <SearchableSelect
                    options={materiaisOpcoes.map((m) => ({
                      value: m.codigo,
                      label: `${m.codigo} - ${m.descricao}`,
                    }))}
                    value={form.codigoMaterial}
                    onChange={(val) => {
                      const chosen = materiaisOpcoes.find((m) => m.codigo === val);
                      setForm((prev) => ({
                        ...prev,
                        codigoMaterial: val,
                        unidadeMedida: chosen?.unidade || prev.unidadeMedida,
                      }));
                    }}
                  />
                </label>
              ) : null}
            </div>
          ) : null}

          <div className="form-grid-3">
            <label>
              <span>Código do material *</span>
              <input
                type="text"
                maxLength={10}
                value={form.codigoMaterial}
                disabled={readOnly || saving || Boolean(itemEditar)}
                className={obrig.inputClass(form.codigoMaterial)}
                onChange={(e) => setForm((p) => ({ ...p, codigoMaterial: e.target.value.toUpperCase() }))}
              />
              {obrig.error(form.codigoMaterial)}
            </label>

            <label>
              <span>Unidade de medida *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.unidadeMedida)}
                options={unidOptions.length > 0 ? unidOptions : [{ value: form.unidadeMedida, label: form.unidadeMedida }]}
                value={form.unidadeMedida}
                disabled={readOnly || saving}
                onChange={(val) => setForm((p) => ({ ...p, unidadeMedida: val }))}
              />
              {obrig.error(form.unidadeMedida)}
            </label>

            <label>
              <span>Código fiscal (CFOP do item)</span>
              {cfOptions.length > 0 ? (
                <SearchableSelect
                  options={cfOptions}
                  value={form.codigoFiscal}
                  disabled={readOnly || saving}
                  onChange={(val) => setForm((p) => ({ ...p, codigoFiscal: val }))}
                />
              ) : (
                <input
                  type="text"
                  maxLength={4}
                  value={form.codigoFiscal}
                  disabled={readOnly || saving}
                  onChange={(e) => setForm((p) => ({ ...p, codigoFiscal: e.target.value }))}
                />
              )}
            </label>

            <label>
              <span>Quantidade NF *</span>
              <input
                type="number"
                step="0.001"
                value={form.qtdNotaFiscal}
                disabled={readOnly || saving}
                className={obrig.inputClass(form.qtdNotaFiscal > 0 ? form.qtdNotaFiscal : '')}
                onChange={(e) => {
                  const q = Number(e.target.value) || 0;
                  setForm((p) => ({
                    ...p,
                    qtdNotaFiscal: q,
                    qtdRecebida: p.qtdRecebida === p.qtdNotaFiscal ? q : p.qtdRecebida,
                  }));
                }}
              />
              {obrig.error(form.qtdNotaFiscal > 0 ? form.qtdNotaFiscal : '')}
            </label>

            <label>
              <span>Quantidade recebida</span>
              <input
                type="number"
                step="0.001"
                value={form.qtdRecebida}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, qtdRecebida: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Volumes</span>
              <input
                type="number"
                min={1}
                value={form.qtdVolumes}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, qtdVolumes: Number(e.target.value) || 1 }))}
              />
            </label>

            <label>
              <span>Valor unitário</span>
              <input
                type="number"
                step="0.0001"
                value={form.valorUnitario}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorUnitario: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Valor total do item</span>
              <input type="text" readOnly value={formatCurrencyBr(valorTotal)} />
            </label>

            <label>
              <span>NCM (Classificação fiscal)</span>
              <input
                type="text"
                maxLength={10}
                value={form.classificacaoFiscal}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, classificacaoFiscal: e.target.value }))}
              />
            </label>

            <label>
              <span>Alíquota ICMS (%)</span>
              <input
                type="number"
                step="0.01"
                value={form.aliquotaIcms}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, aliquotaIcms: Number(e.target.value) || 0 }))}
              />
            </label>

            <div className="fat-field">
              <span>Alíquota IPI (%) / Valor IPI</span>
              <div className="form-grid-2">
                <input
                  type="number"
                  step="0.01"
                  value={form.aliquotaIpi}
                  disabled={readOnly || saving}
                  onChange={(e) => {
                    const aliq = Number(e.target.value) || 0;
                    setForm((p) => ({
                      ...p,
                      aliquotaIpi: aliq,
                      valorIpi: Math.round(valorTotal * (aliq / 100) * 100) / 100,
                    }));
                  }}
                />
                <input
                  type="number"
                  step="0.01"
                  value={form.valorIpi}
                  disabled={readOnly || saving}
                  onChange={(e) => setForm((p) => ({ ...p, valorIpi: Number(e.target.value) || 0 }))}
                />
              </div>
            </div>

            <label>
              <span>Frete do item</span>
              <input
                type="number"
                step="0.01"
                value={form.valorFrete}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorFrete: Number(e.target.value) || 0 }))}
              />
            </label>

            <label>
              <span>Seguro do item</span>
              <input
                type="number"
                step="0.01"
                value={form.valorSeguro}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, valorSeguro: Number(e.target.value) || 0 }))}
              />
            </label>

            <div className="fat-field">
              <span>Outras despesas / Desconto</span>
              <div className="form-grid-2">
                <input
                  type="number"
                  step="0.01"
                  title="Outras despesas"
                  value={form.valorOutrasDesp}
                  disabled={readOnly || saving}
                  onChange={(e) => setForm((p) => ({ ...p, valorOutrasDesp: Number(e.target.value) || 0 }))}
                />
                <input
                  type="number"
                  step="0.01"
                  title="Desconto"
                  value={form.valorDesconto}
                  disabled={readOnly || saving}
                  onChange={(e) => setForm((p) => ({ ...p, valorDesconto: Number(e.target.value) || 0 }))}
                />
              </div>
            </div>

            <label>
              <span>Lote do fornecedor</span>
              <input
                type="text"
                maxLength={20}
                value={form.numLoteForn}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, numLoteForn: e.target.value }))}
              />
            </label>

            <label>
              <span>Data de validade</span>
              <CustomDatePicker
                value={form.dataValidadeBr}
                disabled={readOnly || saving}
                onChange={(val) => setForm((p) => ({ ...p, dataValidadeBr: val }))}
              />
            </label>

            <label className="form-grid-3__span2">
              <span>Descrição complementar</span>
              <input
                type="text"
                maxLength={120}
                value={form.descricaoComplem}
                disabled={readOnly || saving}
                onChange={(e) => setForm((p) => ({ ...p, descricaoComplem: e.target.value }))}
              />
            </label>
          </div>

          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={form.recalcularTributacao}
              disabled={readOnly || saving}
              onChange={(e) => setForm((p) => ({ ...p, recalcularTributacao: e.target.checked }))}
            />
            Recalcular tributação automática pela Natureza de Operação ao salvar
          </label>
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar item'}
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
 * 2. Modal de Tributação Completa do Item (Clássicos + IBS / CBS / IS)
 * ========================================================================== */
const emptyImpostoRtc = (): RecebimentoItemImpostoDto => ({
  cstIs: '',
  classTribIs: '',
  valorBaseIs: 0,
  aliquotaIs: 0,
  valorIs: 0,
  memoriaCalculoIs: '',
  cstIbsCbs: '',
  classTribIbsCbs: '',
  valorBaseIbsCbs: 0,
  aliquotaIbsUf: 0,
  difUf: 0,
  devTribUf: 0,
  reducaoAliqUf: 0,
  reducaoAliqEfetivaUf: 0,
  valorIbsUf: 0,
  memoriaCalculoUf: '',
  aliquotaIbsMun: 0,
  difMun: 0,
  devTribMun: 0,
  reducaoAliqMun: 0,
  reducaoAliqEfetivaMun: 0,
  valorIbsMun: 0,
  memoriaCalculoMun: '',
  aliquotaCbs: 0,
  difCbs: 0,
  devTribCbs: 0,
  reducaoCbs: 0,
  reducaoCbsEfetiva: 0,
  valorCbs: 0,
  memoriaCalculoCbs: '',
});

export function RecebimentoTributosModal({
  open,
  numReceb,
  item,
  naturezaAtual,
  layoutReforma,
  readOnly,
  onSaved,
  onClose,
}: {
  open: boolean;
  numReceb: number;
  item: RecebimentoItemDto;
  naturezaAtual?: NaturezaEntradaDto;
  layoutReforma: boolean;
  readOnly?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { showToast, showAlert } = useToast();
  const [aba, setAba] = useState<'classicos' | 'reforma'>('classicos');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    codigoFiscal: '',
    classificacaoFiscal: '',
    origemMercadoria: '0',
    tributacaoIcms: '',
    codigoCsosn: '',
    tributacaoIpi: '',
    tributacaoPis: '',
    tributacaoCofins: '',
    codigoEnqIpi: '',
    codigoCest: '',
    valorBaseIcms: 0,
    aliquotaIcms: 0,
    valorIcms: 0,
    valorBaseIcmsSt: 0,
    aliquotaIcmsSt: 0,
    valorIcmsStRetido: 0,
    valorBaseIpi: 0,
    aliquotaIpi: 0,
    valorIpi: 0,
    valorBasePis: 0,
    aliquotaPis: 0,
    valorPis: 0,
    valorBasePisSt: 0,
    aliquotaPisSt: 0,
    valorPisSt: 0,
    valorBaseCofins: 0,
    aliquotaCofins: 0,
    valorCofins: 0,
    valorBaseCofinsSt: 0,
    aliquotaCofinsSt: 0,
    valorCofinsSt: 0,
  });

  const [rtc, setRtc] = useState<RecebimentoItemImpostoDto>(emptyImpostoRtc());

  useEffect(() => {
    if (!open) return;
    setAba('classicos');
    setForm({
      codigoFiscal: item.codigoFiscal || '',
      classificacaoFiscal: item.classificacaoFiscal || '',
      origemMercadoria: item.origemMercadoria || '0',
      tributacaoIcms: item.tributacaoIcms || '',
      codigoCsosn: item.codigoCsosn || '',
      tributacaoIpi: item.tributacaoIpi || '',
      tributacaoPis: item.tributacaoPis || '',
      tributacaoCofins: item.tributacaoCofins || '',
      codigoEnqIpi: item.codigoEnqIpi || '',
      codigoCest: item.codigoCest || '',
      valorBaseIcms: item.valorBaseIcms,
      aliquotaIcms: item.aliquotaIcms,
      valorIcms: item.valorIcms,
      valorBaseIcmsSt: item.valorBaseIcmsSt,
      aliquotaIcmsSt: item.aliquotaIcmsSt,
      valorIcmsStRetido: item.valorIcmsStRetido,
      valorBaseIpi: item.valorBaseIpi,
      aliquotaIpi: item.aliquotaIpi,
      valorIpi: item.valorIpi,
      valorBasePis: item.valorBasePis,
      aliquotaPis: item.aliquotaPis,
      valorPis: item.valorPis,
      valorBasePisSt: item.valorBasePisSt,
      aliquotaPisSt: item.aliquotaPisSt,
      valorPisSt: item.valorPisSt,
      valorBaseCofins: item.valorBaseCofins,
      aliquotaCofins: item.aliquotaCofins,
      valorCofins: item.valorCofins,
      valorBaseCofinsSt: item.valorBaseCofinsSt,
      aliquotaCofinsSt: item.aliquotaCofinsSt,
      valorCofinsSt: item.valorCofinsSt,
    });
    setRtc(item.impostoRtc ? { ...item.impostoRtc } : emptyImpostoRtc());
  }, [open, item]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await salvarItemTributacao({
        numReceb,
        numItem: item.numItem,
        ...form,
        impostoRtc: rtc,
      });
      if (!res.sucesso) {
        showAlert(res.mensagem || 'Verifique os valores tributários informados.', { variant: 'error' });
        return;
      }
      showToast(res.mensagem || 'Tributação do item atualizada.', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar tributação do item.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const cfOptions = montarOpcoesCfopItem(naturezaAtual, form.codigoFiscal);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Tributação do item">
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2>Tributação do item {String(item.numItem).padStart(2, '0')}</h2>
            <p className="fat-hint-text">
              {item.codigoMaterial} - {item.descricaoMaterial} • Valor item: {formatCurrencyBr(item.valorTotalItem)}
            </p>
          </div>
          <ModalHeaderActions onClose={onClose} disabled={saving} />
        </header>

        <div className="contas-receber-tabs fat-modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'classicos'}
            className={`contas-receber-tab${aba === 'classicos' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setAba('classicos')}
          >
            ICMS / IPI / PIS / COFINS
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'reforma'}
            className={`contas-receber-tab${aba === 'reforma' ? ' contas-receber-tab--active' : ''}`}
            onClick={() => setAba('reforma')}
          >
            Reforma Tributária (IBS / CBS / IS)
          </button>
        </div>

        <div className="fat-modal-body module-form">
          {aba === 'classicos' ? (
            <>
              <div className="form-grid-4">
                <label>
                  <span>CFOP Item</span>
                  {cfOptions.length > 0 ? (
                    <SearchableSelect
                      options={cfOptions}
                      value={form.codigoFiscal}
                      disabled={readOnly || saving}
                      searchPlaceholder="Pesquisar CFOP..."
                      onChange={(val) => setForm((p) => ({ ...p, codigoFiscal: val }))}
                    />
                  ) : (
                    <input
                      type="text"
                      maxLength={4}
                      value={form.codigoFiscal}
                      disabled={readOnly || saving}
                      onChange={(e) => setForm((p) => ({ ...p, codigoFiscal: e.target.value }))}
                    />
                  )}
                </label>
                <label>
                  <span>NCM</span>
                  <input type="text" maxLength={10} value={form.classificacaoFiscal} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, classificacaoFiscal: e.target.value }))} />
                </label>
                <label>
                  <span>Origem</span>
                  <input type="text" maxLength={1} value={form.origemMercadoria} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, origemMercadoria: e.target.value }))} />
                </label>
                <label>
                  <span>CEST</span>
                  <input type="text" maxLength={7} value={form.codigoCest} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, codigoCest: e.target.value }))} />
                </label>

                <label>
                  <span>CST ICMS</span>
                  <input type="text" maxLength={2} value={form.tributacaoIcms} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, tributacaoIcms: e.target.value }))} />
                </label>
                <label>
                  <span>CSOSN</span>
                  <input type="text" maxLength={3} value={form.codigoCsosn} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, codigoCsosn: e.target.value }))} />
                </label>
                <div className="fat-field">
                  <span>CST IPI / Enquadramento</span>
                  <div className="form-grid-2">
                    <input type="text" maxLength={2} value={form.tributacaoIpi} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, tributacaoIpi: e.target.value }))} />
                    <input type="text" maxLength={3} value={form.codigoEnqIpi} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, codigoEnqIpi: e.target.value }))} />
                  </div>
                </div>
                <div className="fat-field">
                  <span>CST PIS / COFINS</span>
                  <div className="form-grid-2">
                    <input type="text" maxLength={2} value={form.tributacaoPis} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, tributacaoPis: e.target.value }))} />
                    <input type="text" maxLength={2} value={form.tributacaoCofins} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, tributacaoCofins: e.target.value }))} />
                  </div>
                </div>
              </div>

              <div className="form-grid-3">
                <label>
                  <span>Base ICMS</span>
                  <input type="number" step="0.01" value={form.valorBaseIcms} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBaseIcms: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota ICMS (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaIcms} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaIcms: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor ICMS</span>
                  <input type="number" step="0.01" value={form.valorIcms} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorIcms: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Base ICMS ST</span>
                  <input type="number" step="0.01" value={form.valorBaseIcmsSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBaseIcmsSt: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota ICMS ST (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaIcmsSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaIcmsSt: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor ICMS ST Retido</span>
                  <input type="number" step="0.01" value={form.valorIcmsStRetido} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorIcmsStRetido: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Base IPI</span>
                  <input type="number" step="0.01" value={form.valorBaseIpi} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBaseIpi: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota IPI (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaIpi} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaIpi: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor IPI</span>
                  <input type="number" step="0.01" value={form.valorIpi} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorIpi: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Base PIS</span>
                  <input type="number" step="0.01" value={form.valorBasePis} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBasePis: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota PIS (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaPis} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaPis: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor PIS</span>
                  <input type="number" step="0.01" value={form.valorPis} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorPis: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Base COFINS</span>
                  <input type="number" step="0.01" value={form.valorBaseCofins} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBaseCofins: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota COFINS (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaCofins} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaCofins: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor COFINS</span>
                  <input type="number" step="0.01" value={form.valorCofins} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorCofins: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Base PIS ST</span>
                  <input type="number" step="0.01" value={form.valorBasePisSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBasePisSt: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota PIS ST (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaPisSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaPisSt: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor PIS ST</span>
                  <input type="number" step="0.01" value={form.valorPisSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorPisSt: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Base COFINS ST</span>
                  <input type="number" step="0.01" value={form.valorBaseCofinsSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorBaseCofinsSt: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Alíquota COFINS ST (%)</span>
                  <input type="number" step="0.01" value={form.aliquotaCofinsSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, aliquotaCofinsSt: Number(e.target.value) || 0 }))} />
                </label>
                <label>
                  <span>Valor COFINS ST</span>
                  <input type="number" step="0.01" value={form.valorCofinsSt} disabled={readOnly || saving} onChange={(e) => setForm((p) => ({ ...p, valorCofinsSt: Number(e.target.value) || 0 }))} />
                </label>
              </div>
            </>
          ) : (
            <>
              {!layoutReforma ? (
                <p className="fat-hint-text">
                  Layout da Reforma Tributária está desativado nos parâmetros desta empresa, mas os valores podem ser consultados ou informados caso necessário.
                </p>
              ) : null}
              <div className="form-grid-3">
                <label>
                  <span>CST IBS/CBS</span>
                  <input type="text" maxLength={3} value={rtc.cstIbsCbs || ''} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, cstIbsCbs: e.target.value }))} />
                </label>
                <label>
                  <span>Classificação Tributária IBS/CBS</span>
                  <input type="text" maxLength={6} value={rtc.classTribIbsCbs || ''} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, classTribIbsCbs: e.target.value }))} />
                </label>
                <label>
                  <span>Base IBS/CBS</span>
                  <input type="number" step="0.01" value={rtc.valorBaseIbsCbs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, valorBaseIbsCbs: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Alíquota IBS UF (%)</span>
                  <input type="number" step="0.01" value={rtc.aliquotaIbsUf} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, aliquotaIbsUf: Number(e.target.value) || 0 }))} />
                </label>
                <div className="fat-field">
                  <span>Redução / Efetiva UF (%)</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={rtc.reducaoAliqUf} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, reducaoAliqUf: Number(e.target.value) || 0 }))} />
                    <input type="number" step="0.01" value={rtc.reducaoAliqEfetivaUf} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, reducaoAliqEfetivaUf: Number(e.target.value) || 0 }))} />
                  </div>
                </div>
                <label>
                  <span>Valor IBS UF</span>
                  <input type="number" step="0.01" value={rtc.valorIbsUf} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, valorIbsUf: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Alíquota IBS Mun (%)</span>
                  <input type="number" step="0.01" value={rtc.aliquotaIbsMun} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, aliquotaIbsMun: Number(e.target.value) || 0 }))} />
                </label>
                <div className="fat-field">
                  <span>Redução / Efetiva Mun (%)</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={rtc.reducaoAliqMun} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, reducaoAliqMun: Number(e.target.value) || 0 }))} />
                    <input type="number" step="0.01" value={rtc.reducaoAliqEfetivaMun} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, reducaoAliqEfetivaMun: Number(e.target.value) || 0 }))} />
                  </div>
                </div>
                <label>
                  <span>Valor IBS Mun</span>
                  <input type="number" step="0.01" value={rtc.valorIbsMun} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, valorIbsMun: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>Alíquota CBS (%)</span>
                  <input type="number" step="0.01" value={rtc.aliquotaCbs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, aliquotaCbs: Number(e.target.value) || 0 }))} />
                </label>
                <div className="fat-field">
                  <span>Redução / Efetiva CBS (%)</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={rtc.reducaoCbs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, reducaoCbs: Number(e.target.value) || 0 }))} />
                    <input type="number" step="0.01" value={rtc.reducaoCbsEfetiva} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, reducaoCbsEfetiva: Number(e.target.value) || 0 }))} />
                  </div>
                </div>
                <label>
                  <span>Valor CBS</span>
                  <input type="number" step="0.01" value={rtc.valorCbs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, valorCbs: Number(e.target.value) || 0 }))} />
                </label>

                <label>
                  <span>CST Imposto Seletivo (IS)</span>
                  <input type="text" maxLength={3} value={rtc.cstIs || ''} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, cstIs: e.target.value }))} />
                </label>
                <div className="fat-field">
                  <span>ClassTrib IS / Alíquota (%)</span>
                  <div className="form-grid-2">
                    <input type="text" maxLength={6} value={rtc.classTribIs || ''} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, classTribIs: e.target.value }))} />
                    <input type="number" step="0.01" value={rtc.aliquotaIs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, aliquotaIs: Number(e.target.value) || 0 }))} />
                  </div>
                </div>
                <div className="fat-field">
                  <span>Base IS / Valor IS</span>
                  <div className="form-grid-2">
                    <input type="number" step="0.01" value={rtc.valorBaseIs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, valorBaseIs: Number(e.target.value) || 0 }))} />
                    <input type="number" step="0.01" value={rtc.valorIs} disabled={readOnly || saving} onChange={(e) => setRtc((p) => ({ ...p, valorIs: Number(e.target.value) || 0 }))} />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <footer className="modal-card__footer">
          {!readOnly ? (
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar tributação'}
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
