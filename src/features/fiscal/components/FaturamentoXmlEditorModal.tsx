import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  IoAddOutline,
  IoCalculatorOutline,
  IoCheckmarkOutline,
  IoKeyOutline,
  IoSendOutline,
  IoSyncOutline,
  IoTrashOutline,
  IoWarningOutline,
} from 'react-icons/io5';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  salvarXmlNotaFiscal,
  sincronizarXmlNotaFiscal,
  transmitirXmlProntoNotaFiscal,
  type NotaFiscalGerenciadorItemDto,
} from '../../../services/faturamentoApi';
import {
  cstPermiteGIbsCbs,
  parseNFeXml,
  recalcularChaveNFe,
  recalcularTotaisNFe,
  serializeNFeModelToXml,
  type NFeDetModel,
  type NFeEnderecoModel,
  type NFeIcmsModel,
  type NFePisCofinsModel,
  type NFeXmlDocumentModel,
} from '../utils/nfeXmlModel';

type XmlEditorTab =
  | 'ide'
  | 'emitDest'
  | 'itens'
  | 'totais'
  | 'transp'
  | 'cobrPag'
  | 'infAdic'
  | 'preview';

type ItemSubTab = 'prod' | 'icms' | 'outrosTrib' | 'ibsCbs';

const ICMS_GRUPOS = [
  'ICMS00',
  'ICMS10',
  'ICMS20',
  'ICMS30',
  'ICMS40',
  'ICMS51',
  'ICMS60',
  'ICMS70',
  'ICMS90',
  'ICMSSN101',
  'ICMSSN102',
  'ICMSSN201',
  'ICMSSN202',
  'ICMSSN500',
  'ICMSSN900',
];

const SIM_NAO_OPTS = [
  { value: '1', label: '1 - Sim' },
  { value: '0', label: '0 - Não' },
];

const EDITOR_TABS: Array<{ id: XmlEditorTab; label: string }> = [
  { id: 'ide', label: 'Identificação' },
  { id: 'emitDest', label: 'Emitente e Destinatário' },
  { id: 'itens', label: 'Itens e Tributos' },
  { id: 'totais', label: 'Totais' },
  { id: 'transp', label: 'Transporte' },
  { id: 'cobrPag', label: 'Cobrança e Pagamento' },
  { id: 'infAdic', label: 'Informações Adicionais' },
  { id: 'preview', label: 'Prévia do XML' },
];

interface XmlEditorModalProps {
  open: boolean;
  nota: NotaFiscalGerenciadorItemDto | null;
  xmlInicial: string;
  onClose: () => void;
  onSaved: (novoXml: string) => void;
  onTransmitted: (info: { autorizada: boolean; protocolo?: string | null; chave?: string | null }) => void;
}

function XmlField({
  label,
  value,
  onChange,
  span2 = false,
  full = false,
  readOnly = false,
  placeholder,
  inputClassName,
  errorNode,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  span2?: boolean;
  full?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  inputClassName?: string;
  errorNode?: React.ReactNode;
}) {
  const cls = full ? 'form-grid-3__full' : span2 ? 'form-grid-3__span2' : undefined;
  return (
    <label className={cls}>
      <span>{label}</span>
      <input
        type="text"
        className={inputClassName}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        data-no-translate=""
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
      {errorNode}
    </label>
  );
}

function XmlSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span>{label}</span>
      <SearchableSelect
        value={value}
        onChange={onChange}
        options={options}
        searchPlaceholder="Pesquisar..."
      />
    </label>
  );
}

function EnderecoEditor({
  titulo,
  end,
  onChange,
}: {
  titulo: string;
  end: NFeEnderecoModel;
  onChange: (next: NFeEnderecoModel) => void;
}) {
  const upd = (field: keyof NFeEnderecoModel, value: string) => onChange({ ...end, [field]: value });
  return (
    <div className="fat-subpanel">
      <div className="fat-subpanel__head">
        <strong>{titulo}</strong>
      </div>
      <div className="form-grid-3">
        <XmlField label="Logradouro (xLgr)" value={end.xLgr} onChange={(v) => upd('xLgr', v)} span2 />
        <XmlField label="Número (nro)" value={end.nro} onChange={(v) => upd('nro', v)} />
        <XmlField label="Complemento (xCpl)" value={end.xCpl} onChange={(v) => upd('xCpl', v)} />
        <XmlField label="Bairro (xBairro)" value={end.xBairro} onChange={(v) => upd('xBairro', v)} />
        <XmlField label="CEP" value={end.CEP} onChange={(v) => upd('CEP', v)} />
        <XmlField label="Cód. Município (cMun)" value={end.cMun} onChange={(v) => upd('cMun', v)} />
        <XmlField label="Município (xMun)" value={end.xMun} onChange={(v) => upd('xMun', v)} />
        <XmlField label="UF" value={end.UF} onChange={(v) => upd('UF', v)} />
        <XmlField label="Cód. País (cPais)" value={end.cPais} onChange={(v) => upd('cPais', v)} />
        <XmlField label="País (xPais)" value={end.xPais} onChange={(v) => upd('xPais', v)} />
        <XmlField label="Telefone (fone)" value={end.fone} onChange={(v) => upd('fone', v)} />
      </div>
    </div>
  );
}

function PisCofinsEditor({
  titulo,
  model,
  onChange,
}: {
  titulo: 'PIS' | 'COFINS';
  model: NFePisCofinsModel;
  onChange: (next: NFePisCofinsModel) => void;
}) {
  const upd = (field: keyof NFePisCofinsModel, value: string) => onChange({ ...model, [field]: value });
  return (
    <div className="fat-subpanel">
      <div className="fat-subpanel__head">
        <strong>{`Tributação de ${titulo}`}</strong>
      </div>
      <div className="form-grid-3">
        <XmlSelect
          label={`Grupo ${titulo}`}
          value={model.grupo}
          onChange={(v) => onChange({ ...model, grupo: v as NFePisCofinsModel['grupo'] })}
          options={[
            { value: 'Aliq', label: `${titulo}Aliq - Alíquota` },
            { value: 'Outr', label: `${titulo}Outr - Outras Operações` },
            { value: 'NT', label: `${titulo}NT - Não Tributado` },
            { value: 'Qtde', label: `${titulo}Qtde - Por Quantidade` },
          ]}
        />
        <XmlField label={`CST ${titulo}`} value={model.CST} onChange={(v) => upd('CST', v)} />
        {model.grupo !== 'NT' && (
          <>
            <XmlField label="Base de Cálculo (vBC)" value={model.vBC} onChange={(v) => upd('vBC', v)} />
            <XmlField label={`Alíquota (p${titulo})`} value={model.pAliq} onChange={(v) => upd('pAliq', v)} />
            <XmlField label={`Valor (v${titulo})`} value={model.vValor} onChange={(v) => upd('vValor', v)} />
            {(model.grupo === 'Qtde' || model.qBCProd !== '') && (
              <>
                <XmlField label="Quantidade Base (qBCProd)" value={model.qBCProd} onChange={(v) => upd('qBCProd', v)} />
                <XmlField label="Alíquota em Reais (vAliqProd)" value={model.vAliqProd} onChange={(v) => upd('vAliqProd', v)} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function FaturamentoXmlEditorModal({
  open,
  nota,
  xmlInicial,
  onClose,
  onSaved,
  onTransmitted,
}: XmlEditorModalProps) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const titleId = useId();
  const confirmTransmitTitleId = useId();
  const formId = useId();
  const [aba, setAba] = useState<XmlEditorTab>('ide');
  const [itemIdx, setItemIdx] = useState(0);
  const [itemSubTab, setItemSubTab] = useState<ItemSubTab>('prod');
  const [model, setModel] = useState<NFeXmlDocumentModel | null>(null);
  const [parseErro, setParseErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [transmitindo, setTransmitindo] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [confirmTransmitOpen, setConfirmTransmitOpen] = useState(false);

  useEffect(() => {
    if (!open || !xmlInicial) return;
    obrig.reset();
    setConfirmTransmitOpen(false);
    setAba('ide');
    setItemIdx(0);
    setItemSubTab('prod');
    try {
      setModel(parseNFeXml(xmlInicial));
      setParseErro('');
    } catch (err: any) {
      setModel(null);
      setParseErro(err?.message || 'Erro ao interpretar XML da NF-e.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, xmlInicial]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !salvando && !transmitindo && !sincronizando) {
        if (confirmTransmitOpen) {
          setConfirmTransmitOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, salvando, transmitindo, sincronizando, confirmTransmitOpen, onClose]);

  const xmlPreview = useMemo(() => {
    if (!model || aba !== 'preview') return '';
    try {
      return serializeNFeModelToXml(model);
    } catch (err: any) {
      return `Erro ao gerar prévia do XML: ${err?.message || 'estrutura inválida'}`;
    }
  }, [model, aba]);

  if (!open || !nota) return null;

  const ocupado = salvando || transmitindo || sincronizando;
  const bloqueadaEdicao = Boolean(
    nota.autorizada ||
      nota.situacaoNota === 1 ||
      nota.situacaoNota === 9 ||
      (nota.autorizacaoNfe && nota.autorizacaoNfe.trim().length > 0),
  );
  const itemAtual: NFeDetModel | null = model && model.det[itemIdx] ? model.det[itemIdx] : null;

  const updateItem = (updater: (item: NFeDetModel) => NFeDetModel) => {
    setModel((prev) => {
      if (!prev || !prev.det[itemIdx]) return prev;
      const det = prev.det.map((d, i) => (i === itemIdx ? updater(d) : d));
      return { ...prev, det };
    });
  };

  const updateIcms = (field: keyof NFeIcmsModel, value: string) => {
    updateItem((item) => {
      const next = { ...item.imposto.ICMS, [field]: value };
      if (field === 'grupo') {
        if (value.startsWith('ICMSSN')) next.CSOSN = value.replace('ICMSSN', '');
        else next.CST = value.replace('ICMS', '');
      }
      return { ...item, imposto: { ...item.imposto, ICMS: next } };
    });
  };

  const handleRecalcularTotais = () => {
    setModel((prev) => (prev ? recalcularTotaisNFe(prev) : prev));
    showToast('Totais recalculados com base nos itens.', 'info');
  };

  const handleRecalcularChave = () => {
    setModel((prev) => (prev ? recalcularChaveNFe(prev) : prev));
    showToast('Chave de acesso e dígito verificador recalculados.', 'info');
  };

  const validarObrigatorios = (doc: NFeXmlDocumentModel): boolean => {
    const ok = obrig.validate([
      doc.idInfNFe,
      doc.ide.natOp,
      doc.ide.serie,
      doc.ide.nNF,
      doc.ide.dhEmi,
      doc.emit.documento,
      doc.emit.xNome,
      doc.dest.xNome,
      doc.total.ICMSTot.vNF,
    ]);
    if (!ok) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return false;
    }
    return true;
  };

  const handleSalvar = async (e?: FormEvent): Promise<string | null> => {
    e?.preventDefault();
    if (!model || bloqueadaEdicao) return null;
    if (!validarObrigatorios(model)) return null;

    setSalvando(true);
    try {
      const xmlFinal = serializeNFeModelToXml(model);
      const res = await salvarXmlNotaFiscal(nota.numNotaFiscal, nota.serNotaFiscal, xmlFinal);
      if (res.schemaErro) {
        showToast(`${res.mensagem || 'XML salvo com sucesso.'} Aviso de schema: ${res.schemaErro}`, 'info', 5500);
      } else {
        showToast(res.mensagem || 'XML salvo com sucesso.', 'success');
      }
      onSaved(xmlFinal);
      return xmlFinal;
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar XML.', 'error');
      return null;
    } finally {
      setSalvando(false);
    }
  };

  const handleAtualizarNotaFiscal = async () => {
    if (!model || bloqueadaEdicao) return;
    if (!validarObrigatorios(model)) return;

    setSincronizando(true);
    try {
      const xmlFinal = serializeNFeModelToXml(model);
      const res = await sincronizarXmlNotaFiscal(nota.numNotaFiscal, nota.serNotaFiscal, xmlFinal);
      if (res.schemaErro) {
        showToast(`${res.mensagem || 'Nota fiscal sincronizada.'} Aviso de schema: ${res.schemaErro}`, 'info', 6000);
      } else if (res.alertas && res.alertas.length > 0) {
        showToast(`${res.mensagem} ${res.alertas.join(' ')}`, 'info', 6500);
      } else {
        showToast(res.mensagem || 'Nota fiscal atualizada a partir do XML.', 'success');
      }
      onSaved(xmlFinal);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar nota fiscal a partir do XML.', 'error');
    } finally {
      setSincronizando(false);
    }
  };

  const handleSolicitarSalvarETransmitir = () => {
    if (!model || bloqueadaEdicao || ocupado) return;
    if (!validarObrigatorios(model)) return;
    setConfirmTransmitOpen(true);
  };

  const handleSalvarETransmitir = async () => {
    setConfirmTransmitOpen(false);
    if (!model) return;
    const xmlFinal = await handleSalvar();
    if (!xmlFinal) return;

    setTransmitindo(true);
    try {
      const res = await transmitirXmlProntoNotaFiscal(
        nota.numNotaFiscal,
        nota.serNotaFiscal,
        nota.situacaoNota === 5,
      );
      showToast(res.mensagem || 'XML transmitido com sucesso.', res.autorizada ? 'success' : 'info');
      onTransmitted({ autorizada: res.autorizada, protocolo: res.protocolo, chave: res.chave });
    } catch (err: any) {
      showToast(err?.message || 'Erro ao transmitir XML para SEFAZ.', 'error');
    } finally {
      setTransmitindo(false);
    }
  };

  return (
    <>
    <section className="modal-backdrop modal-backdrop--nested" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <article className="modal-card modal-card--wide">
        <header className="modal-card__header">
          <div>
            <h2 id={titleId}>{`Editar XML - NF ${nota.numNotaFiscal}/${nota.serNotaFiscal}`}</h2>
            {model?.idInfNFe && (
              <p className="fat-hint-text" data-no-translate="">
                {`Chave: ${model.idInfNFe.replace(/^NFe/i, '')} • Versão ${model.versao}`}
              </p>
            )}
          </div>
          <ModalHeaderActions onClose={onClose} disabled={ocupado} />
        </header>

        <div className="fat-modal-tabs" role="tablist" aria-label="Blocos do XML da NF-e">
          {EDITOR_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={aba === tab.id}
              className={`contas-receber-tab${aba === tab.id ? ' contas-receber-tab--active' : ''}`}
              onClick={() => setAba(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form id={formId} className="module-form fat-modal-body" onSubmit={(e) => void handleSalvar(e)} noValidate>
          {parseErro || !model ? (
            <p className="module-empty">{parseErro || 'XML indisponível para edição.'}</p>
          ) : (
            <div className="fat-stack">
              {aba === 'ide' && (
                <>
                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Chave e Identificação (&lt;ide&gt;)</strong>
                      <button type="button" className="secondary-button" onClick={handleRecalcularChave}>
                        <IoKeyOutline size={16} />
                        Recalcular chave
                      </button>
                    </div>
                    <div className="form-grid-3">
                      <XmlField
                        label="Identificador (Id infNFe) *"
                        value={model.idInfNFe}
                        onChange={(v) => setModel({ ...model, idInfNFe: v })}
                        inputClassName={obrig.inputClass(model.idInfNFe)}
                        errorNode={obrig.error(model.idInfNFe)}
                        span2
                      />
                      <XmlField
                        label="Versão (versao)"
                        value={model.versao}
                        onChange={(v) => setModel({ ...model, versao: v })}
                      />
                      <XmlField
                        label="Código UF (cUF)"
                        value={model.ide.cUF}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, cUF: v } })}
                      />
                      <XmlField
                        label="Código Numérico (cNF)"
                        value={model.ide.cNF}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, cNF: v } })}
                      />
                      <XmlField
                        label="Dígito Verificador (cDV)"
                        value={model.ide.cDV}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, cDV: v } })}
                      />
                      <XmlField
                        label="Natureza da Operação (natOp) *"
                        value={model.ide.natOp}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, natOp: v } })}
                        inputClassName={obrig.inputClass(model.ide.natOp)}
                        errorNode={obrig.error(model.ide.natOp)}
                        span2
                      />
                      <XmlField
                        label="Modelo (mod)"
                        value={model.ide.mod}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, mod: v } })}
                      />
                      <XmlField
                        label="Série (serie) *"
                        value={model.ide.serie}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, serie: v } })}
                        inputClassName={obrig.inputClass(model.ide.serie)}
                        errorNode={obrig.error(model.ide.serie)}
                      />
                      <XmlField
                        label="Número da NF (nNF) *"
                        value={model.ide.nNF}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, nNF: v } })}
                        inputClassName={obrig.inputClass(model.ide.nNF)}
                        errorNode={obrig.error(model.ide.nNF)}
                      />
                      <XmlField
                        label="Município Fato Gerador (cMunFG)"
                        value={model.ide.cMunFG}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, cMunFG: v } })}
                      />
                      <XmlField
                        label="Data e Hora Emissão (dhEmi) *"
                        value={model.ide.dhEmi}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, dhEmi: v } })}
                        inputClassName={obrig.inputClass(model.ide.dhEmi)}
                        errorNode={obrig.error(model.ide.dhEmi)}
                      />
                      <XmlField
                        label="Data e Hora Saída (dhSaiEnt)"
                        value={model.ide.dhSaiEnt}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, dhSaiEnt: v } })}
                      />
                      <XmlSelect
                        label="Tipo de Operação (tpNF)"
                        value={model.ide.tpNF}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, tpNF: v } })}
                        options={[
                          { value: '0', label: '0 - Entrada' },
                          { value: '1', label: '1 - Saída' },
                        ]}
                      />
                      <XmlSelect
                        label="Destino Operação (idDest)"
                        value={model.ide.idDest}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, idDest: v } })}
                        options={[
                          { value: '1', label: '1 - Operação interna' },
                          { value: '2', label: '2 - Operação interestadual' },
                          { value: '3', label: '3 - Operação com exterior' },
                        ]}
                      />
                      <XmlSelect
                        label="Finalidade (finNFe)"
                        value={model.ide.finNFe}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, finNFe: v } })}
                        options={[
                          { value: '1', label: '1 - NF-e normal' },
                          { value: '2', label: '2 - NF-e complementar' },
                          { value: '3', label: '3 - NF-e de ajuste' },
                          { value: '4', label: '4 - Devolução de mercadoria' },
                          { value: '5', label: '5 - Nota de crédito' },
                        ]}
                      />
                      <XmlField
                        label="Tipo NF Crédito (tpNFCredito)"
                        value={model.ide.tpNFCredito}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, tpNFCredito: v } })}
                      />
                      <XmlSelect
                        label="Ambiente (tpAmb)"
                        value={model.ide.tpAmb}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, tpAmb: v } })}
                        options={[
                          { value: '1', label: '1 - Produção' },
                          { value: '2', label: '2 - Homologação' },
                        ]}
                      />
                      <XmlField
                        label="Tipo Emissão (tpEmis)"
                        value={model.ide.tpEmis}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, tpEmis: v } })}
                      />
                      <XmlField
                        label="Formato DANFE (tpImp)"
                        value={model.ide.tpImp}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, tpImp: v } })}
                      />
                      <XmlField
                        label="Consumidor Final (indFinal)"
                        value={model.ide.indFinal}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, indFinal: v } })}
                      />
                      <XmlField
                        label="Indicador Presença (indPres)"
                        value={model.ide.indPres}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, indPres: v } })}
                      />
                      <XmlField
                        label="Intermediador (indIntermed)"
                        value={model.ide.indIntermed}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, indIntermed: v } })}
                      />
                      <XmlField
                        label="Processo Emissão (procEmi)"
                        value={model.ide.procEmi}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, procEmi: v } })}
                      />
                      <XmlField
                        label="Versão Aplicativo (verProc)"
                        value={model.ide.verProc}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, verProc: v } })}
                      />
                      <XmlField
                        label="Data Contingência (dhCont)"
                        value={model.ide.dhCont}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, dhCont: v } })}
                      />
                      <XmlField
                        label="Justificativa Contingência (xJust)"
                        value={model.ide.xJust}
                        onChange={(v) => setModel({ ...model, ide: { ...model.ide, xJust: v } })}
                        span2
                      />
                    </div>
                  </div>

                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>{`Notas Referenciadas (<NFref>) (${model.ide.NFref.length})`}</strong>
                      <div className="fat-fila-toolbar">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setModel({
                              ...model,
                              ide: {
                                ...model.ide,
                                NFref: [
                                  ...model.ide.NFref,
                                  { tipo: 'refNFe', refNFe: '', cUF: '', AAMM: '', CNPJ: '', mod: '55', serie: '', nNF: '' },
                                ],
                              },
                            })
                          }
                        >
                          <IoAddOutline size={16} />
                          Adicionar referência
                        </button>
                        {model.ide.NFref.length > 0 && (
                          <button
                            type="button"
                            className="secondary-button secondary-button--danger"
                            onClick={() =>
                              setModel({
                                ...model,
                                ide: { ...model.ide, NFref: model.ide.NFref.slice(0, -1) },
                              })
                            }
                          >
                            <IoTrashOutline size={16} />
                            Remover última
                          </button>
                        )}
                      </div>
                    </div>
                    {model.ide.NFref.length === 0 ? (
                      <p className="fat-hint-text">Nenhuma nota fiscal referenciada neste XML.</p>
                    ) : (
                      <div className="fat-stack">
                        {model.ide.NFref.map((ref, idx) => (
                          <div className="form-grid-3" key={`nfref-${idx}`}>
                            <XmlSelect
                              label={`Referência #${idx + 1} - Tipo`}
                              value={ref.tipo}
                              onChange={(v) => {
                                const next = [...model.ide.NFref];
                                next[idx] = { ...ref, tipo: v as 'refNFe' | 'refNF' };
                                setModel({ ...model, ide: { ...model.ide, NFref: next } });
                              }}
                              options={[
                                { value: 'refNFe', label: 'Chave NF-e (refNFe)' },
                                { value: 'refNF', label: 'Modelo 01 / Papel (refNF)' },
                              ]}
                            />
                            {ref.tipo === 'refNFe' ? (
                              <XmlField
                                label="Chave Referenciada (refNFe)"
                                value={ref.refNFe}
                                onChange={(v) => {
                                  const next = [...model.ide.NFref];
                                  next[idx] = { ...ref, refNFe: v };
                                  setModel({ ...model, ide: { ...model.ide, NFref: next } });
                                }}
                                span2
                              />
                            ) : (
                              <>
                                <XmlField
                                  label="CNPJ Emitente"
                                  value={ref.CNPJ}
                                  onChange={(v) => {
                                    const next = [...model.ide.NFref];
                                    next[idx] = { ...ref, CNPJ: v };
                                    setModel({ ...model, ide: { ...model.ide, NFref: next } });
                                  }}
                                />
                                <XmlField
                                  label="Número NF (nNF)"
                                  value={ref.nNF}
                                  onChange={(v) => {
                                    const next = [...model.ide.NFref];
                                    next[idx] = { ...ref, nNF: v };
                                    setModel({ ...model, ide: { ...model.ide, NFref: next } });
                                  }}
                                />
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {aba === 'emitDest' && (
                <>
                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Emitente (&lt;emit&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <XmlSelect
                        label="Tipo Documento"
                        value={model.emit.tipoDoc}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, tipoDoc: v as 'CNPJ' | 'CPF' } })}
                        options={[
                          { value: 'CNPJ', label: 'CNPJ' },
                          { value: 'CPF', label: 'CPF' },
                        ]}
                      />
                      <XmlField
                        label="Documento *"
                        value={model.emit.documento}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, documento: v } })}
                        inputClassName={obrig.inputClass(model.emit.documento)}
                        errorNode={obrig.error(model.emit.documento)}
                      />
                      <XmlField
                        label="Regime Tributário (CRT)"
                        value={model.emit.CRT}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, CRT: v } })}
                      />
                      <XmlField
                        label="Razão Social (xNome) *"
                        value={model.emit.xNome}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, xNome: v } })}
                        inputClassName={obrig.inputClass(model.emit.xNome)}
                        errorNode={obrig.error(model.emit.xNome)}
                        span2
                      />
                      <XmlField
                        label="Nome Fantasia (xFant)"
                        value={model.emit.xFant}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, xFant: v } })}
                      />
                      <XmlField
                        label="Inscrição Estadual (IE)"
                        value={model.emit.IE}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, IE: v } })}
                      />
                      <XmlField
                        label="Inscrição Municipal (IM)"
                        value={model.emit.IM}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, IM: v } })}
                      />
                      <XmlField
                        label="CNAE Fiscal"
                        value={model.emit.CNAE}
                        onChange={(v) => setModel({ ...model, emit: { ...model.emit, CNAE: v } })}
                      />
                    </div>
                  </div>
                  <EnderecoEditor
                    titulo="Endereço do Emitente (<enderEmit>)"
                    end={model.emit.enderEmit}
                    onChange={(enderEmit) => setModel({ ...model, emit: { ...model.emit, enderEmit } })}
                  />

                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Destinatário (&lt;dest&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <XmlSelect
                        label="Tipo Documento"
                        value={model.dest.tipoDoc}
                        onChange={(v) =>
                          setModel({
                            ...model,
                            dest: { ...model.dest, tipoDoc: v as 'CNPJ' | 'CPF' | 'idEstrangeiro' },
                          })
                        }
                        options={[
                          { value: 'CNPJ', label: 'CNPJ' },
                          { value: 'CPF', label: 'CPF' },
                          { value: 'idEstrangeiro', label: 'Identificação Exterior' },
                        ]}
                      />
                      <XmlField
                        label="Documento"
                        value={model.dest.documento}
                        onChange={(v) => setModel({ ...model, dest: { ...model.dest, documento: v } })}
                      />
                      <XmlSelect
                        label="Indicador IE (indIEDest)"
                        value={model.dest.indIEDest}
                        onChange={(v) => setModel({ ...model, dest: { ...model.dest, indIEDest: v } })}
                        options={[
                          { value: '1', label: '1 - Contribuinte ICMS' },
                          { value: '2', label: '2 - Isento' },
                          { value: '9', label: '9 - Não Contribuinte' },
                        ]}
                      />
                      <XmlField
                        label="Razão Social (xNome) *"
                        value={model.dest.xNome}
                        onChange={(v) => setModel({ ...model, dest: { ...model.dest, xNome: v } })}
                        inputClassName={obrig.inputClass(model.dest.xNome)}
                        errorNode={obrig.error(model.dest.xNome)}
                        span2
                      />
                      <XmlField
                        label="Inscrição Estadual (IE)"
                        value={model.dest.IE}
                        onChange={(v) => setModel({ ...model, dest: { ...model.dest, IE: v } })}
                      />
                      <XmlField
                        label="Inscrição SUFRAMA (ISUF)"
                        value={model.dest.ISUF}
                        onChange={(v) => setModel({ ...model, dest: { ...model.dest, ISUF: v } })}
                      />
                      <XmlField
                        label="E-mail (email)"
                        value={model.dest.email}
                        onChange={(v) => setModel({ ...model, dest: { ...model.dest, email: v } })}
                        span2
                      />
                    </div>
                  </div>
                  <EnderecoEditor
                    titulo="Endereço do Destinatário (<enderDest>)"
                    end={model.dest.enderDest}
                    onChange={(enderDest) => setModel({ ...model, dest: { ...model.dest, enderDest } })}
                  />
                </>
              )}

              {aba === 'itens' && (
                <>
                  <div className="fat-modal-tabs" role="tablist" aria-label="Selecionar item do XML">
                    {model.det.map((d, idx) => (
                      <button
                        key={`item-btn-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={idx === itemIdx}
                        className={`contas-receber-tab${idx === itemIdx ? ' contas-receber-tab--active' : ''}`}
                        onClick={() => setItemIdx(idx)}
                      >
                        {`#${d.nItem} • ${d.prod.cProd || 'Item'} (${d.prod.vProd || '0.00'})`}
                      </button>
                    ))}
                  </div>

                  {itemAtual && (
                    <>
                      <div className="fat-modal-tabs" role="tablist" aria-label="Sub-blocos do item">
                        {[
                          { id: 'prod', label: 'Produto e DI' },
                          { id: 'icms', label: 'ICMS / FCP / ST' },
                          { id: 'outrosTrib', label: 'IPI / II / PIS / COFINS / DIFAL' },
                          { id: 'ibsCbs', label: 'IBS / CBS / IS e Outros' },
                        ].map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            role="tab"
                            aria-selected={itemSubTab === sub.id}
                            className={`contas-receber-tab${itemSubTab === sub.id ? ' contas-receber-tab--active' : ''}`}
                            onClick={() => setItemSubTab(sub.id as ItemSubTab)}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>

                      {itemSubTab === 'prod' && (
                        <div className="fat-subpanel">
                          <div className="fat-subpanel__head">
                            <strong>{`Produto Item #${itemAtual.nItem} (<prod>)`}</strong>
                          </div>
                          <div className="form-grid-3">
                            <XmlField
                              label="Código Produto (cProd)"
                              value={itemAtual.prod.cProd}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, cProd: v } }))}
                            />
                            <XmlField
                              label="EAN Comercial (cEAN)"
                              value={itemAtual.prod.cEAN}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, cEAN: v } }))}
                            />
                            <XmlField
                              label="EAN Tributável (cEANTrib)"
                              value={itemAtual.prod.cEANTrib}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, cEANTrib: v } }))}
                            />
                            <XmlField
                              label="Descrição do Produto (xProd)"
                              value={itemAtual.prod.xProd}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, xProd: v } }))}
                              full
                            />
                            <XmlField
                              label="NCM"
                              value={itemAtual.prod.NCM}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, NCM: v } }))}
                            />
                            <XmlField
                              label="CFOP"
                              value={itemAtual.prod.CFOP}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, CFOP: v } }))}
                            />
                            <XmlField
                              label="CEST"
                              value={itemAtual.prod.CEST}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, CEST: v } }))}
                            />
                            <XmlField
                              label="Código Benefício (cBenef)"
                              value={itemAtual.prod.cBenef}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, cBenef: v } }))}
                            />
                            <XmlField
                              label="NVE"
                              value={itemAtual.prod.NVE}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, NVE: v } }))}
                            />
                            <XmlField
                              label="Compõe Total (indTot)"
                              value={itemAtual.prod.indTot}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, indTot: v } }))}
                            />
                            <XmlField
                              label="Unidade Comercial (uCom)"
                              value={itemAtual.prod.uCom}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, uCom: v } }))}
                            />
                            <XmlField
                              label="Qtd. Comercial (qCom)"
                              value={itemAtual.prod.qCom}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, qCom: v } }))}
                            />
                            <XmlField
                              label="Vlr. Unitário Com. (vUnCom)"
                              value={itemAtual.prod.vUnCom}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vUnCom: v } }))}
                            />
                            <XmlField
                              label="Unidade Tributável (uTrib)"
                              value={itemAtual.prod.uTrib}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, uTrib: v } }))}
                            />
                            <XmlField
                              label="Qtd. Tributável (qTrib)"
                              value={itemAtual.prod.qTrib}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, qTrib: v } }))}
                            />
                            <XmlField
                              label="Vlr. Unitário Trib. (vUnTrib)"
                              value={itemAtual.prod.vUnTrib}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vUnTrib: v } }))}
                            />
                            <XmlField
                              label="Valor Total Produto (vProd)"
                              value={itemAtual.prod.vProd}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vProd: v } }))}
                            />
                            <XmlField
                              label="Frete Item (vFrete)"
                              value={itemAtual.prod.vFrete}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vFrete: v } }))}
                            />
                            <XmlField
                              label="Seguro Item (vSeg)"
                              value={itemAtual.prod.vSeg}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vSeg: v } }))}
                            />
                            <XmlField
                              label="Desconto Item (vDesc)"
                              value={itemAtual.prod.vDesc}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vDesc: v } }))}
                            />
                            <XmlField
                              label="Outras Despesas (vOutro)"
                              value={itemAtual.prod.vOutro}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, vOutro: v } }))}
                            />
                            <XmlField
                              label="Pedido Compra (xPed)"
                              value={itemAtual.prod.xPed}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, xPed: v } }))}
                            />
                            <XmlField
                              label="Item do Pedido (nItemPed)"
                              value={itemAtual.prod.nItemPed}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, nItemPed: v } }))}
                            />
                            <XmlField
                              label="Número FCI (nFCI)"
                              value={itemAtual.prod.nFCI}
                              onChange={(v) => updateItem((it) => ({ ...it, prod: { ...it.prod, nFCI: v } }))}
                            />
                          </div>

                          {itemAtual.prod.DI.length > 0 && (
                            <div className="fat-stack">
                              {itemAtual.prod.DI.map((di, dIdx) => (
                                <div className="fat-subcard" key={`di-${dIdx}`}>
                                  <div className="fat-subpanel__head">
                                    <strong>{`Declaração de Importação #${dIdx + 1} (<DI>)`}</strong>
                                  </div>
                                  <div className="form-grid-3">
                                    <XmlField
                                      label="Número DI (nDI)"
                                      value={di.nDI}
                                      onChange={(v) =>
                                        updateItem((it) => ({
                                          ...it,
                                          prod: {
                                            ...it.prod,
                                            DI: it.prod.DI.map((d, i) => (i === dIdx ? { ...d, nDI: v } : d)),
                                          },
                                        }))
                                      }
                                    />
                                    <XmlField
                                      label="Data DI (dDI)"
                                      value={di.dDI}
                                      onChange={(v) =>
                                        updateItem((it) => ({
                                          ...it,
                                          prod: {
                                            ...it.prod,
                                            DI: it.prod.DI.map((d, i) => (i === dIdx ? { ...d, dDI: v } : d)),
                                          },
                                        }))
                                      }
                                    />
                                    <XmlField
                                      label="Valor AFRMM (vAFRMM)"
                                      value={di.vAFRMM}
                                      onChange={(v) =>
                                        updateItem((it) => ({
                                          ...it,
                                          prod: {
                                            ...it.prod,
                                            DI: it.prod.DI.map((d, i) => (i === dIdx ? { ...d, vAFRMM: v } : d)),
                                          },
                                        }))
                                      }
                                    />
                                    <XmlField
                                      label="Local Desembaraço (xLocDesemb)"
                                      value={di.xLocDesemb}
                                      onChange={(v) =>
                                        updateItem((it) => ({
                                          ...it,
                                          prod: {
                                            ...it.prod,
                                            DI: it.prod.DI.map((d, i) => (i === dIdx ? { ...d, xLocDesemb: v } : d)),
                                          },
                                        }))
                                      }
                                      span2
                                    />
                                    <XmlField
                                      label="UF Desembaraço"
                                      value={di.UFDesemb}
                                      onChange={(v) =>
                                        updateItem((it) => ({
                                          ...it,
                                          prod: {
                                            ...it.prod,
                                            DI: it.prod.DI.map((d, i) => (i === dIdx ? { ...d, UFDesemb: v } : d)),
                                          },
                                        }))
                                      }
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {itemSubTab === 'icms' && (
                        <div className="fat-subpanel">
                          <div className="fat-subpanel__head">
                            <strong>{`ICMS / FCP / ST - Item #${itemAtual.nItem}`}</strong>
                          </div>
                          <div className="form-grid-3">
                            <XmlSelect
                              label="Grupo ICMS"
                              value={itemAtual.imposto.ICMS.grupo}
                              onChange={(v) => updateIcms('grupo', v)}
                              options={ICMS_GRUPOS.map((g) => ({ value: g, label: g }))}
                            />
                            <XmlField label="Origem Mercadoria (orig)" value={itemAtual.imposto.ICMS.orig} onChange={(v) => updateIcms('orig', v)} />
                            {itemAtual.imposto.ICMS.grupo.startsWith('ICMSSN') ? (
                              <XmlField label="CSOSN" value={itemAtual.imposto.ICMS.CSOSN} onChange={(v) => updateIcms('CSOSN', v)} />
                            ) : (
                              <XmlField label="CST ICMS" value={itemAtual.imposto.ICMS.CST} onChange={(v) => updateIcms('CST', v)} />
                            )}
                            <XmlField label="Modalidade BC (modBC)" value={itemAtual.imposto.ICMS.modBC} onChange={(v) => updateIcms('modBC', v)} />
                            <XmlField label="% Redução BC (pRedBC)" value={itemAtual.imposto.ICMS.pRedBC} onChange={(v) => updateIcms('pRedBC', v)} />
                            <XmlField label="Base ICMS (vBC)" value={itemAtual.imposto.ICMS.vBC} onChange={(v) => updateIcms('vBC', v)} />
                            <XmlField label="Alíquota ICMS (pICMS)" value={itemAtual.imposto.ICMS.pICMS} onChange={(v) => updateIcms('pICMS', v)} />
                            <XmlField label="Valor ICMS (vICMS)" value={itemAtual.imposto.ICMS.vICMS} onChange={(v) => updateIcms('vICMS', v)} />
                            <XmlField label="Total Tributos Item (vTotTrib)" value={itemAtual.imposto.vTotTrib} onChange={(v) => updateItem((it) => ({ ...it, imposto: { ...it.imposto, vTotTrib: v } }))} />
                            <XmlField label="ICMS Operação (vICMSOp)" value={itemAtual.imposto.ICMS.vICMSOp} onChange={(v) => updateIcms('vICMSOp', v)} />
                            <XmlField label="% Diferimento (pDif)" value={itemAtual.imposto.ICMS.pDif} onChange={(v) => updateIcms('pDif', v)} />
                            <XmlField label="ICMS Diferido (vICMSDif)" value={itemAtual.imposto.ICMS.vICMSDif} onChange={(v) => updateIcms('vICMSDif', v)} />
                            <XmlField label="Base FCP (vBCFCP)" value={itemAtual.imposto.ICMS.vBCFCP} onChange={(v) => updateIcms('vBCFCP', v)} />
                            <XmlField label="% FCP (pFCP)" value={itemAtual.imposto.ICMS.pFCP} onChange={(v) => updateIcms('pFCP', v)} />
                            <XmlField label="Valor FCP (vFCP)" value={itemAtual.imposto.ICMS.vFCP} onChange={(v) => updateIcms('vFCP', v)} />
                            <XmlField label="Modalidade BC ST (modBCST)" value={itemAtual.imposto.ICMS.modBCST} onChange={(v) => updateIcms('modBCST', v)} />
                            <XmlField label="% MVA ST (pMVAST)" value={itemAtual.imposto.ICMS.pMVAST} onChange={(v) => updateIcms('pMVAST', v)} />
                            <XmlField label="Base ICMS ST (vBCST)" value={itemAtual.imposto.ICMS.vBCST} onChange={(v) => updateIcms('vBCST', v)} />
                            <XmlField label="Alíq. ICMS ST (pICMSST)" value={itemAtual.imposto.ICMS.pICMSST} onChange={(v) => updateIcms('pICMSST', v)} />
                            <XmlField label="Valor ICMS ST (vICMSST)" value={itemAtual.imposto.ICMS.vICMSST} onChange={(v) => updateIcms('vICMSST', v)} />
                            <XmlField label="Valor FCP ST (vFCPST)" value={itemAtual.imposto.ICMS.vFCPST} onChange={(v) => updateIcms('vFCPST', v)} />
                            <XmlField label="Base ST Retido (vBCSTRet)" value={itemAtual.imposto.ICMS.vBCSTRet} onChange={(v) => updateIcms('vBCSTRet', v)} />
                            <XmlField label="Alíquota ST Ret. (pST)" value={itemAtual.imposto.ICMS.pST} onChange={(v) => updateIcms('pST', v)} />
                            <XmlField label="Valor ST Retido (vICMSSTRet)" value={itemAtual.imposto.ICMS.vICMSSTRet} onChange={(v) => updateIcms('vICMSSTRet', v)} />
                            <XmlField label="ICMS Desonerado (vICMSDeson)" value={itemAtual.imposto.ICMS.vICMSDeson} onChange={(v) => updateIcms('vICMSDeson', v)} />
                            <XmlField label="Motivo Deson. (motDesICMS)" value={itemAtual.imposto.ICMS.motDesICMS} onChange={(v) => updateIcms('motDesICMS', v)} />
                            <XmlField label="Deduz Deson. (indDeduzDeson)" value={itemAtual.imposto.ICMS.indDeduzDeson} onChange={(v) => updateIcms('indDeduzDeson', v)} />
                            <XmlField label="% Crédito SN (pCredSN)" value={itemAtual.imposto.ICMS.pCredSN} onChange={(v) => updateIcms('pCredSN', v)} />
                            <XmlField label="Valor Crédito SN (vCredICMSSN)" value={itemAtual.imposto.ICMS.vCredICMSSN} onChange={(v) => updateIcms('vCredICMSSN', v)} />
                          </div>
                        </div>
                      )}

                      {itemSubTab === 'outrosTrib' && (
                        <>
                          <div className="fat-subpanel">
                            <div className="fat-subpanel__head">
                              <strong>IPI (&lt;IPI&gt;)</strong>
                            </div>
                            <div className="form-grid-3">
                              <XmlSelect
                                label="Emitir IPI no item"
                                value={itemAtual.imposto.IPI.presente ? '1' : '0'}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    imposto: { ...it.imposto, IPI: { ...it.imposto.IPI, presente: v === '1' } },
                                  }))
                                }
                                options={SIM_NAO_OPTS}
                              />
                              {itemAtual.imposto.IPI.presente && (
                                <>
                                  <XmlSelect
                                    label="Grupo IPI"
                                    value={itemAtual.imposto.IPI.grupo}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          IPI: { ...it.imposto.IPI, grupo: v as 'IPITrib' | 'IPINT' },
                                        },
                                      }))
                                    }
                                    options={[
                                      { value: 'IPITrib', label: 'IPITrib - Tributado' },
                                      { value: 'IPINT', label: 'IPINT - Não Tributado' },
                                    ]}
                                  />
                                  <XmlField
                                    label="Enquadramento (cEnq)"
                                    value={itemAtual.imposto.IPI.cEnq}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, IPI: { ...it.imposto.IPI, cEnq: v } },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="CST IPI"
                                    value={itemAtual.imposto.IPI.CST}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, IPI: { ...it.imposto.IPI, CST: v } },
                                      }))
                                    }
                                  />
                                  {itemAtual.imposto.IPI.grupo === 'IPITrib' && (
                                    <>
                                      <XmlField
                                        label="Base IPI (vBC)"
                                        value={itemAtual.imposto.IPI.vBC}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IPI: { ...it.imposto.IPI, vBC: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Alíquota IPI (pIPI)"
                                        value={itemAtual.imposto.IPI.pIPI}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IPI: { ...it.imposto.IPI, pIPI: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Valor IPI (vIPI)"
                                        value={itemAtual.imposto.IPI.vIPI}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IPI: { ...it.imposto.IPI, vIPI: v } },
                                          }))
                                        }
                                      />
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <div className="fat-subpanel">
                            <div className="fat-subpanel__head">
                              <strong>Imposto de Importação (&lt;II&gt;)</strong>
                            </div>
                            <div className="form-grid-3">
                              <XmlSelect
                                label="Emitir II no item"
                                value={itemAtual.imposto.II.presente ? '1' : '0'}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    imposto: { ...it.imposto, II: { ...it.imposto.II, presente: v === '1' } },
                                  }))
                                }
                                options={SIM_NAO_OPTS}
                              />
                              {itemAtual.imposto.II.presente && (
                                <>
                                  <XmlField
                                    label="Base II (vBC)"
                                    value={itemAtual.imposto.II.vBC}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, II: { ...it.imposto.II, vBC: v } },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Despesas Aduaneiras (vDespAdu)"
                                    value={itemAtual.imposto.II.vDespAdu}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, II: { ...it.imposto.II, vDespAdu: v } },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Valor II (vII)"
                                    value={itemAtual.imposto.II.vII}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, II: { ...it.imposto.II, vII: v } },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Valor IOF (vIOF)"
                                    value={itemAtual.imposto.II.vIOF}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, II: { ...it.imposto.II, vIOF: v } },
                                      }))
                                    }
                                  />
                                </>
                              )}
                            </div>
                          </div>

                          <PisCofinsEditor
                            titulo="PIS"
                            model={itemAtual.imposto.PIS}
                            onChange={(PIS) => updateItem((it) => ({ ...it, imposto: { ...it.imposto, PIS } }))}
                          />

                          <PisCofinsEditor
                            titulo="COFINS"
                            model={itemAtual.imposto.COFINS}
                            onChange={(COFINS) => updateItem((it) => ({ ...it, imposto: { ...it.imposto, COFINS } }))}
                          />

                          <div className="fat-subpanel">
                            <div className="fat-subpanel__head">
                              <strong>DIFAL / ICMS UF Destino (&lt;ICMSUFDest&gt;)</strong>
                            </div>
                            <div className="form-grid-3">
                              <XmlSelect
                                label="Emitir ICMSUFDest"
                                value={itemAtual.imposto.ICMSUFDest.presente ? '1' : '0'}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    imposto: {
                                      ...it.imposto,
                                      ICMSUFDest: { ...it.imposto.ICMSUFDest, presente: v === '1' },
                                    },
                                  }))
                                }
                                options={SIM_NAO_OPTS}
                              />
                              {itemAtual.imposto.ICMSUFDest.presente && (
                                <>
                                  <XmlField
                                    label="Base UF Destino (vBCUFDest)"
                                    value={itemAtual.imposto.ICMSUFDest.vBCUFDest}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, vBCUFDest: v },
                                        },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Alíq. UF Destino (pICMSUFDest)"
                                    value={itemAtual.imposto.ICMSUFDest.pICMSUFDest}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, pICMSUFDest: v },
                                        },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Alíq. Interestadual (pICMSInter)"
                                    value={itemAtual.imposto.ICMSUFDest.pICMSInter}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, pICMSInter: v },
                                        },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="% Partilha (pICMSInterPart)"
                                    value={itemAtual.imposto.ICMSUFDest.pICMSInterPart}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, pICMSInterPart: v },
                                        },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="FCP UF Destino (vFCPUFDest)"
                                    value={itemAtual.imposto.ICMSUFDest.vFCPUFDest}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, vFCPUFDest: v },
                                        },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="ICMS UF Destino (vICMSUFDest)"
                                    value={itemAtual.imposto.ICMSUFDest.vICMSUFDest}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, vICMSUFDest: v },
                                        },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="ICMS UF Remetente (vICMSUFRemet)"
                                    value={itemAtual.imposto.ICMSUFDest.vICMSUFRemet}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: {
                                          ...it.imposto,
                                          ICMSUFDest: { ...it.imposto.ICMSUFDest, vICMSUFRemet: v },
                                        },
                                      }))
                                    }
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      {itemSubTab === 'ibsCbs' && (
                        <>
                          <div className="fat-subpanel">
                            <div className="fat-subpanel__head">
                              <strong>Reforma Tributária - IBS / CBS (&lt;IBSCBS&gt;)</strong>
                            </div>
                            <div className="form-grid-3">
                              <XmlSelect
                                label="Emitir IBSCBS no item"
                                value={itemAtual.imposto.IBSCBS.presente ? '1' : '0'}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    imposto: {
                                      ...it.imposto,
                                      IBSCBS: { ...it.imposto.IBSCBS, presente: v === '1' },
                                    },
                                  }))
                                }
                                options={SIM_NAO_OPTS}
                              />
                              {itemAtual.imposto.IBSCBS.presente && (
                                <>
                                  <XmlField
                                    label="CST IBS/CBS"
                                    value={itemAtual.imposto.IBSCBS.CST}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, CST: v } },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Classificação Trib. (cClassTrib)"
                                    value={itemAtual.imposto.IBSCBS.cClassTrib}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, cClassTrib: v } },
                                      }))
                                    }
                                  />
                                  {cstPermiteGIbsCbs(itemAtual.imposto.IBSCBS.CST) ? (
                                    <>
                                      <XmlField
                                        label="Base IBS/CBS (vBC)"
                                        value={itemAtual.imposto.IBSCBS.vBC}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, vBC: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Alíq. IBS UF (pIBSUF)"
                                        value={itemAtual.imposto.IBSCBS.pIBSUF}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, pIBSUF: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Valor IBS UF (vIBSUF)"
                                        value={itemAtual.imposto.IBSCBS.vIBSUF}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, vIBSUF: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Alíq. IBS Mun. (pIBSMun)"
                                        value={itemAtual.imposto.IBSCBS.pIBSMun}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, pIBSMun: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Valor IBS Mun. (vIBSMun)"
                                        value={itemAtual.imposto.IBSCBS.vIBSMun}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, vIBSMun: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Total IBS Item (vIBS)"
                                        value={itemAtual.imposto.IBSCBS.vIBS}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, vIBS: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Alíquota CBS (pCBS)"
                                        value={itemAtual.imposto.IBSCBS.pCBS}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, pCBS: v } },
                                          }))
                                        }
                                      />
                                      <XmlField
                                        label="Valor CBS (vCBS)"
                                        value={itemAtual.imposto.IBSCBS.vCBS}
                                        onChange={(v) =>
                                          updateItem((it) => ({
                                            ...it,
                                            imposto: { ...it.imposto, IBSCBS: { ...it.imposto.IBSCBS, vCBS: v } },
                                          }))
                                        }
                                      />
                                    </>
                                  ) : (
                                    <div className="field-span-3" style={{ fontSize: 12, color: 'var(--text-muted, #64748b)' }}>
                                      Para o CST {itemAtual.imposto.IBSCBS.CST}, o grupo &lt;gIBSCBS&gt; é omitido no XML (envia apenas CST e cClassTrib).
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <div className="fat-subpanel">
                            <div className="fat-subpanel__head">
                              <strong>Outros Dados do Item</strong>
                            </div>
                            <div className="form-grid-3">
                              <XmlField
                                label="Informações Adicionais Produto (infAdProd)"
                                value={itemAtual.infAdProd}
                                onChange={(v) => updateItem((it) => ({ ...it, infAdProd: v }))}
                                full
                              />
                              <XmlSelect
                                label="Imposto Devolvido (impostoDevol)"
                                value={itemAtual.impostoDevol.presente ? '1' : '0'}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    impostoDevol: { ...it.impostoDevol, presente: v === '1' },
                                  }))
                                }
                                options={SIM_NAO_OPTS}
                              />
                              {itemAtual.impostoDevol.presente && (
                                <>
                                  <XmlField
                                    label="% Devolução (pDevol)"
                                    value={itemAtual.impostoDevol.pDevol}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        impostoDevol: { ...it.impostoDevol, pDevol: v },
                                      }))
                                    }
                                  />
                                  <XmlField
                                    label="Valor IPI Devolvido (vIPIDevol)"
                                    value={itemAtual.impostoDevol.vIPIDevol}
                                    onChange={(v) =>
                                      updateItem((it) => ({
                                        ...it,
                                        impostoDevol: { ...it.impostoDevol, vIPIDevol: v },
                                      }))
                                    }
                                  />
                                </>
                              )}
                              <XmlField
                                label="Chave DFe Referenciado (chaveAcesso)"
                                value={itemAtual.DFeReferenciado.chaveAcesso}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    DFeReferenciado: {
                                      ...it.DFeReferenciado,
                                      presente: v.trim() !== '',
                                      chaveAcesso: v,
                                    },
                                  }))
                                }
                                span2
                              />
                              <XmlField
                                label="Item DFe Referenciado (nItem)"
                                value={itemAtual.DFeReferenciado.nItem}
                                onChange={(v) =>
                                  updateItem((it) => ({
                                    ...it,
                                    DFeReferenciado: { ...it.DFeReferenciado, nItem: v },
                                  }))
                                }
                              />
                            </div>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </>
              )}

              {aba === 'totais' && (
                <>
                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Totais ICMS e Produtos (&lt;ICMSTot&gt;)</strong>
                      <button type="button" className="secondary-button" onClick={handleRecalcularTotais}>
                        <IoCalculatorOutline size={16} />
                        Recalcular totais
                      </button>
                    </div>
                    <div className="form-grid-3">
                      {(
                        [
                          ['vBC', 'Base ICMS (vBC)'],
                          ['vICMS', 'Valor ICMS (vICMS)'],
                          ['vICMSDeson', 'ICMS Desoneração (vICMSDeson)'],
                          ['vFCP', 'Valor FCP (vFCP)'],
                          ['vBCST', 'Base ST (vBCST)'],
                          ['vST', 'Valor ST (vST)'],
                          ['vFCPST', 'Valor FCP ST (vFCPST)'],
                          ['vFCPSTRet', 'Valor FCP ST Ret. (vFCPSTRet)'],
                          ['vProd', 'Total Produtos (vProd)'],
                          ['vFrete', 'Total Frete (vFrete)'],
                          ['vSeg', 'Total Seguro (vSeg)'],
                          ['vDesc', 'Total Desconto (vDesc)'],
                          ['vII', 'Total Imposto Imp. (vII)'],
                          ['vIPI', 'Total IPI (vIPI)'],
                          ['vIPIDevol', 'Total IPI Devol. (vIPIDevol)'],
                          ['vPIS', 'Total PIS (vPIS)'],
                          ['vCOFINS', 'Total COFINS (vCOFINS)'],
                          ['vOutro', 'Outras Despesas (vOutro)'],
                          ['vTotTrib', 'Total Tributos (vTotTrib)'],
                          ['vFCPUFDest', 'FCP UF Destino (vFCPUFDest)'],
                          ['vICMSUFDest', 'ICMS UF Destino (vICMSUFDest)'],
                          ['vICMSUFRemet', 'ICMS UF Remet. (vICMSUFRemet)'],
                        ] as const
                      ).map(([field, label]) => (
                        <XmlField
                          key={field}
                          label={label}
                          value={model.total.ICMSTot[field]}
                          onChange={(v) =>
                            setModel({
                              ...model,
                              total: {
                                ...model.total,
                                ICMSTot: { ...model.total.ICMSTot, [field]: v },
                              },
                            })
                          }
                        />
                      ))}
                      <XmlField
                        label="Total da NF-e (vNF) *"
                        value={model.total.ICMSTot.vNF}
                        inputClassName={obrig.inputClass(model.total.ICMSTot.vNF)}
                        errorNode={obrig.error(model.total.ICMSTot.vNF)}
                        onChange={(v) =>
                          setModel({
                            ...model,
                            total: {
                              ...model.total,
                              ICMSTot: { ...model.total.ICMSTot, vNF: v },
                            },
                          })
                        }
                      />
                      <XmlField
                        label="Total Geral NT (vNFTot)"
                        value={model.total.vNFTot}
                        onChange={(v) => setModel({ ...model, total: { ...model.total, vNFTot: v } })}
                      />
                    </div>
                  </div>

                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Totais IBS / CBS (&lt;IBSCBSTot&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <XmlSelect
                        label="Emitir IBSCBSTot"
                        value={model.total.IBSCBSTot.presente ? '1' : '0'}
                        onChange={(v) =>
                          setModel({
                            ...model,
                            total: {
                              ...model.total,
                              IBSCBSTot: { ...model.total.IBSCBSTot, presente: v === '1' },
                            },
                          })
                        }
                        options={SIM_NAO_OPTS}
                      />
                      {model.total.IBSCBSTot.presente && (
                        <>
                          <XmlField
                            label="Base IBS/CBS (vBCIBSCBS)"
                            value={model.total.IBSCBSTot.vBCIBSCBS}
                            onChange={(v) =>
                              setModel({
                                ...model,
                                total: {
                                  ...model.total,
                                  IBSCBSTot: { ...model.total.IBSCBSTot, vBCIBSCBS: v },
                                },
                              })
                            }
                          />
                          <XmlField
                            label="Total IBS UF (vIBSUF)"
                            value={model.total.IBSCBSTot.gIBSUF_vIBSUF}
                            onChange={(v) =>
                              setModel({
                                ...model,
                                total: {
                                  ...model.total,
                                  IBSCBSTot: { ...model.total.IBSCBSTot, gIBSUF_vIBSUF: v },
                                },
                              })
                            }
                          />
                          <XmlField
                            label="Total IBS Mun. (vIBSMun)"
                            value={model.total.IBSCBSTot.gIBSMun_vIBSMun}
                            onChange={(v) =>
                              setModel({
                                ...model,
                                total: {
                                  ...model.total,
                                  IBSCBSTot: { ...model.total.IBSCBSTot, gIBSMun_vIBSMun: v },
                                },
                              })
                            }
                          />
                          <XmlField
                            label="Total IBS (vIBS)"
                            value={model.total.IBSCBSTot.vIBS}
                            onChange={(v) =>
                              setModel({
                                ...model,
                                total: {
                                  ...model.total,
                                  IBSCBSTot: { ...model.total.IBSCBSTot, vIBS: v },
                                },
                              })
                            }
                          />
                          <XmlField
                            label="Total CBS (vCBS)"
                            value={model.total.IBSCBSTot.gCBS_vCBS}
                            onChange={(v) =>
                              setModel({
                                ...model,
                                total: {
                                  ...model.total,
                                  IBSCBSTot: { ...model.total.IBSCBSTot, gCBS_vCBS: v },
                                },
                              })
                            }
                          />
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}

              {aba === 'transp' && (
                <>
                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Transporte (&lt;transp&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <XmlSelect
                        label="Modalidade do Frete (modFrete)"
                        value={model.transp.modFrete}
                        onChange={(v) => setModel({ ...model, transp: { ...model.transp, modFrete: v } })}
                        options={[
                          { value: '0', label: '0 - Por conta do Remetente (CIF)' },
                          { value: '1', label: '1 - Por conta do Destinatário (FOB)' },
                          { value: '2', label: '2 - Por conta de Terceiros' },
                          { value: '3', label: '3 - Transporte Próprio Remetente' },
                          { value: '4', label: '4 - Transporte Próprio Destinatário' },
                          { value: '9', label: '9 - Sem Ocorrência de Transporte' },
                        ]}
                      />
                      <XmlField
                        label="Placa do Veículo (placa)"
                        value={model.transp.veicPlaca}
                        onChange={(v) =>
                          setModel({
                            ...model,
                            transp: { ...model.transp, veicPresente: v.trim() !== '', veicPlaca: v },
                          })
                        }
                      />
                      <XmlField
                        label="UF do Veículo (UF)"
                        value={model.transp.veicUF}
                        onChange={(v) => setModel({ ...model, transp: { ...model.transp, veicUF: v } })}
                      />
                      <XmlField
                        label="Nome da Transportadora (xNome)"
                        value={model.transp.transportaNome}
                        onChange={(v) =>
                          setModel({
                            ...model,
                            transp: { ...model.transp, transportaPresente: true, transportaNome: v },
                          })
                        }
                        span2
                      />
                      <XmlField
                        label={`Documento (${model.transp.transportaTipoDoc})`}
                        value={model.transp.transportaDoc}
                        onChange={(v) =>
                          setModel({
                            ...model,
                            transp: { ...model.transp, transportaPresente: true, transportaDoc: v },
                          })
                        }
                      />
                      <XmlField
                        label="Inscrição Estadual (IE)"
                        value={model.transp.transportaIE}
                        onChange={(v) => setModel({ ...model, transp: { ...model.transp, transportaIE: v } })}
                      />
                      <XmlField
                        label="Município Transportadora (xMun)"
                        value={model.transp.transportaMun}
                        onChange={(v) => setModel({ ...model, transp: { ...model.transp, transportaMun: v } })}
                      />
                      <XmlField
                        label="UF Transportadora (UF)"
                        value={model.transp.transportaUF}
                        onChange={(v) => setModel({ ...model, transp: { ...model.transp, transportaUF: v } })}
                      />
                    </div>
                  </div>

                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>{`Volumes (<vol>) (${model.transp.vol.length})`}</strong>
                    </div>
                    {model.transp.vol.length === 0 ? (
                      <p className="fat-hint-text">Nenhum volume informado neste XML.</p>
                    ) : (
                      <div className="fat-stack">
                        {model.transp.vol.map((v, vIdx) => (
                          <div className="form-grid-3" key={`vol-${vIdx}`}>
                            <XmlField
                              label="Quantidade (qVol)"
                              value={v.qVol}
                              onChange={(val) => {
                                const next = [...model.transp.vol];
                                next[vIdx] = { ...v, qVol: val };
                                setModel({ ...model, transp: { ...model.transp, vol: next } });
                              }}
                            />
                            <XmlField
                              label="Espécie (esp)"
                              value={v.esp}
                              onChange={(val) => {
                                const next = [...model.transp.vol];
                                next[vIdx] = { ...v, esp: val };
                                setModel({ ...model, transp: { ...model.transp, vol: next } });
                              }}
                            />
                            <XmlField
                              label="Marca (marca)"
                              value={v.marca}
                              onChange={(val) => {
                                const next = [...model.transp.vol];
                                next[vIdx] = { ...v, marca: val };
                                setModel({ ...model, transp: { ...model.transp, vol: next } });
                              }}
                            />
                            <XmlField
                              label="Numeração (nVol)"
                              value={v.nVol}
                              onChange={(val) => {
                                const next = [...model.transp.vol];
                                next[vIdx] = { ...v, nVol: val };
                                setModel({ ...model, transp: { ...model.transp, vol: next } });
                              }}
                            />
                            <XmlField
                              label="Peso Líquido (pesoL)"
                              value={v.pesoL}
                              onChange={(val) => {
                                const next = [...model.transp.vol];
                                next[vIdx] = { ...v, pesoL: val };
                                setModel({ ...model, transp: { ...model.transp, vol: next } });
                              }}
                            />
                            <XmlField
                              label="Peso Bruto (pesoB)"
                              value={v.pesoB}
                              onChange={(val) => {
                                const next = [...model.transp.vol];
                                next[vIdx] = { ...v, pesoB: val };
                                setModel({ ...model, transp: { ...model.transp, vol: next } });
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {aba === 'cobrPag' && (
                <>
                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Cobrança e Fatura (&lt;cobr&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <XmlSelect
                        label="Emitir Cobrança"
                        value={model.cobr.presente ? '1' : '0'}
                        onChange={(v) => setModel({ ...model, cobr: { ...model.cobr, presente: v === '1' } })}
                        options={SIM_NAO_OPTS}
                      />
                      {model.cobr.presente && (
                        <>
                          <XmlField
                            label="Número Fatura (nFat)"
                            value={model.cobr.nFat}
                            onChange={(v) => setModel({ ...model, cobr: { ...model.cobr, nFat: v } })}
                          />
                          <XmlField
                            label="Valor Original (vOrig)"
                            value={model.cobr.vOrig}
                            onChange={(v) => setModel({ ...model, cobr: { ...model.cobr, vOrig: v } })}
                          />
                          <XmlField
                            label="Valor Desconto (vDesc)"
                            value={model.cobr.vDesc}
                            onChange={(v) => setModel({ ...model, cobr: { ...model.cobr, vDesc: v } })}
                          />
                          <XmlField
                            label="Valor Líquido (vLiq)"
                            value={model.cobr.vLiq}
                            onChange={(v) => setModel({ ...model, cobr: { ...model.cobr, vLiq: v } })}
                          />
                        </>
                      )}
                    </div>
                    {model.cobr.presente && model.cobr.dup.length > 0 && (
                      <div className="fat-stack">
                        {model.cobr.dup.map((dup, dIdx) => (
                          <div className="form-grid-3" key={`dup-${dIdx}`}>
                            <XmlField
                              label={`Duplicata #${dIdx + 1} (nDup)`}
                              value={dup.nDup}
                              onChange={(v) => {
                                const next = [...model.cobr.dup];
                                next[dIdx] = { ...dup, nDup: v };
                                setModel({ ...model, cobr: { ...model.cobr, dup: next } });
                              }}
                            />
                            <XmlField
                              label="Vencimento (dVenc)"
                              value={dup.dVenc}
                              onChange={(v) => {
                                const next = [...model.cobr.dup];
                                next[dIdx] = { ...dup, dVenc: v };
                                setModel({ ...model, cobr: { ...model.cobr, dup: next } });
                              }}
                            />
                            <XmlField
                              label="Valor Parcela (vDup)"
                              value={dup.vDup}
                              onChange={(v) => {
                                const next = [...model.cobr.dup];
                                next[dIdx] = { ...dup, vDup: v };
                                setModel({ ...model, cobr: { ...model.cobr, dup: next } });
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Pagamentos (&lt;pag&gt;)</strong>
                    </div>
                    <div className="fat-stack">
                      {model.pag.detPag.map((dp, pIdx) => (
                        <div className="form-grid-3" key={`pag-${pIdx}`}>
                          <XmlField
                            label={`Meio Pagamento #${pIdx + 1} (tPag)`}
                            value={dp.tPag}
                            onChange={(v) => {
                              const next = [...model.pag.detPag];
                              next[pIdx] = { ...dp, tPag: v };
                              setModel({ ...model, pag: { ...model.pag, detPag: next } });
                            }}
                          />
                          <XmlField
                            label="Descrição Pagamento (xPag)"
                            value={dp.xPag}
                            onChange={(v) => {
                              const next = [...model.pag.detPag];
                              next[pIdx] = { ...dp, xPag: v };
                              setModel({ ...model, pag: { ...model.pag, detPag: next } });
                            }}
                          />
                          <XmlField
                            label="Valor Pago (vPag)"
                            value={dp.vPag}
                            onChange={(v) => {
                              const next = [...model.pag.detPag];
                              next[pIdx] = { ...dp, vPag: v };
                              setModel({ ...model, pag: { ...model.pag, detPag: next } });
                            }}
                          />
                        </div>
                      ))}
                      <div className="form-grid-3">
                        <XmlField
                          label="Troco (vTroco)"
                          value={model.pag.vTroco}
                          onChange={(v) => setModel({ ...model, pag: { ...model.pag, vTroco: v } })}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {aba === 'infAdic' && (
                <>
                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Informações Adicionais (&lt;infAdic&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <label className="form-grid-3__full">
                        <span>Informações Adicionais ao Fisco (infAdFisco)</span>
                        <textarea
                          rows={3}
                          value={model.infAdic.infAdFisco}
                          data-no-translate=""
                          onChange={(e) =>
                            setModel({ ...model, infAdic: { ...model.infAdic, infAdFisco: e.target.value } })
                          }
                        />
                      </label>
                      <label className="form-grid-3__full">
                        <span>Informações Complementares (infCpl)</span>
                        <textarea
                          rows={6}
                          value={model.infAdic.infCpl}
                          data-no-translate=""
                          onChange={(e) =>
                            setModel({ ...model, infAdic: { ...model.infAdic, infCpl: e.target.value } })
                          }
                        />
                      </label>
                    </div>
                  </div>

                  <div className="fat-subpanel">
                    <div className="fat-subpanel__head">
                      <strong>Exportação (&lt;exporta&gt;)</strong>
                    </div>
                    <div className="form-grid-3">
                      <XmlSelect
                        label="Emitir Exportação"
                        value={model.exporta.presente ? '1' : '0'}
                        onChange={(v) =>
                          setModel({ ...model, exporta: { ...model.exporta, presente: v === '1' } })
                        }
                        options={SIM_NAO_OPTS}
                      />
                      {model.exporta.presente && (
                        <>
                          <XmlField
                            label="UF Saída do País"
                            value={model.exporta.UFSaidaPais}
                            onChange={(v) =>
                              setModel({ ...model, exporta: { ...model.exporta, UFSaidaPais: v } })
                            }
                          />
                          <XmlField
                            label="Local Exportação (xLocExporta)"
                            value={model.exporta.xLocExporta}
                            onChange={(v) =>
                              setModel({ ...model, exporta: { ...model.exporta, xLocExporta: v } })
                            }
                          />
                          <XmlField
                            label="Local Despacho (xLocDespacho)"
                            value={model.exporta.xLocDespacho}
                            onChange={(v) =>
                              setModel({ ...model, exporta: { ...model.exporta, xLocDespacho: v } })
                            }
                            span2
                          />
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}

              {aba === 'preview' && (
                <pre className="fat-xml-preview" data-no-translate="">
                  {xmlPreview}
                </pre>
              )}
            </div>
          )}
        </form>

        <footer className="modal-card__footer">
          {model && (
            <>
              <button
                type="button"
                className="primary-button"
                disabled={ocupado || bloqueadaEdicao}
                title={bloqueadaEdicao ? 'Nota fiscal autorizada ou cancelada não pode ser alterada.' : undefined}
                onClick={handleSolicitarSalvarETransmitir}
              >
                <IoSendOutline size={16} />
                {transmitindo ? 'Transmitindo...' : 'Salvar e Transmitir (SEFAZ)'}
              </button>
              <button
                type="submit"
                form={formId}
                className="secondary-button"
                disabled={ocupado || bloqueadaEdicao}
                title={bloqueadaEdicao ? 'Nota fiscal autorizada ou cancelada não pode ser alterada.' : undefined}
              >
                <IoCheckmarkOutline size={16} />
                {salvando ? 'Salvando...' : 'Salvar XML'}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={ocupado || bloqueadaEdicao}
                title={
                  bloqueadaEdicao
                    ? 'Nota fiscal autorizada ou cancelada não pode ser alterada.'
                    : 'Grava o XML e sincroniza os valores editados para as tabelas da Nota Fiscal no banco'
                }
                onClick={() => void handleAtualizarNotaFiscal()}
              >
                <IoSyncOutline size={16} />
                {sincronizando ? 'Atualizando...' : 'Atualizar Nota Fiscal'}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={ocupado || bloqueadaEdicao}
                onClick={handleRecalcularTotais}
              >
                <IoCalculatorOutline size={16} />
                Recalcular totais
              </button>
            </>
          )}
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={ocupado}>
            Fechar
          </button>
        </footer>
      </article>
    </section>

    {confirmTransmitOpen && (
      <section
        className="modal-backdrop modal-backdrop--nested"
        role="dialog"
        aria-modal="true"
        aria-labelledby={confirmTransmitTitleId}
      >
        <article className="modal-card" style={{ maxWidth: 500 }}>
          <header className="modal-card__header">
            <h2 id={confirmTransmitTitleId}>{`Confirmar transmissão - NF ${nota.numNotaFiscal}/${nota.serNotaFiscal}`}</h2>
            <ModalHeaderActions
              onClose={() => setConfirmTransmitOpen(false)}
              expandable={false}
              disabled={ocupado}
            />
          </header>

          <div className="module-form fat-modal-body">
            <div className="fat-danger-box" role="alert">
              <IoWarningOutline size={18} />
              <span>
                Você já realizou a atualização da nota fiscal (botão &quot;Atualizar Nota Fiscal&quot;)? Após a
                autorização na SEFAZ, não será mais possível alterar ou sincronizar os dados da nota fiscal no sistema.
              </span>
            </div>
          </div>

          <footer className="modal-card__footer" style={{ flexWrap: 'nowrap' }}>
            <button
              type="button"
              className="primary-button"
              onClick={() => void handleSalvarETransmitir()}
              disabled={ocupado}
            >
              <IoSendOutline size={16} />
              Sim, transmitir
            </button>
            <button
              type="button"
              className="secondary-button modal-card__close"
              onClick={() => setConfirmTransmitOpen(false)}
              disabled={ocupado}
            >
              Não, voltar
            </button>
          </footer>
        </article>
      </section>
    )}
    </>
  );
}
