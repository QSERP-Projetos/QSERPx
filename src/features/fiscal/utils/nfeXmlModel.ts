const NFE_NAMESPACE = 'http://www.portalfiscal.inf.br/nfe';

export interface NFeRefModel {
  tipo: 'refNFe' | 'refNF';
  refNFe: string;
  cUF: string;
  AAMM: string;
  CNPJ: string;
  mod: string;
  serie: string;
  nNF: string;
}

export interface NFeIdeModel {
  cUF: string;
  cNF: string;
  natOp: string;
  mod: string;
  serie: string;
  nNF: string;
  dhEmi: string;
  dhSaiEnt: string;
  tpNF: string;
  idDest: string;
  cMunFG: string;
  tpImp: string;
  tpEmis: string;
  cDV: string;
  tpAmb: string;
  finNFe: string;
  tpNFCredito: string;
  indFinal: string;
  indPres: string;
  indIntermed: string;
  procEmi: string;
  verProc: string;
  dhCont: string;
  xJust: string;
  NFref: NFeRefModel[];
}

export interface NFeEnderecoModel {
  xLgr: string;
  nro: string;
  xCpl: string;
  xBairro: string;
  cMun: string;
  xMun: string;
  UF: string;
  CEP: string;
  cPais: string;
  xPais: string;
  fone: string;
}

export interface NFeEmitModel {
  tipoDoc: 'CNPJ' | 'CPF';
  documento: string;
  xNome: string;
  xFant: string;
  IE: string;
  IEST: string;
  IM: string;
  CNAE: string;
  CRT: string;
  enderEmit: NFeEnderecoModel;
}

export interface NFeDestModel {
  tipoDoc: 'CNPJ' | 'CPF' | 'idEstrangeiro';
  documento: string;
  xNome: string;
  indIEDest: string;
  IE: string;
  ISUF: string;
  IM: string;
  email: string;
  enderDest: NFeEnderecoModel;
}

export interface NFeAutXmlModel {
  tipoDoc: 'CNPJ' | 'CPF';
  documento: string;
}

export interface NFeAdiModel {
  nAdicao: string;
  nSeqAdic: string;
  cFabricante: string;
  vDescDI: string;
  nDraw: string;
}

export interface NFeDiModel {
  nDI: string;
  dDI: string;
  xLocDesemb: string;
  UFDesemb: string;
  dDesemb: string;
  tpViaTransp: string;
  vAFRMM: string;
  tpIntermedio: string;
  CNPJ: string;
  UFTerceiro: string;
  cExportador: string;
  adi: NFeAdiModel[];
}

export interface NFeProdModel {
  cProd: string;
  cEAN: string;
  xProd: string;
  NCM: string;
  NVE: string;
  CEST: string;
  indEscala: string;
  CNPJFab: string;
  cBenef: string;
  EXTIPI: string;
  CFOP: string;
  uCom: string;
  qCom: string;
  vUnCom: string;
  vProd: string;
  cEANTrib: string;
  uTrib: string;
  qTrib: string;
  vUnTrib: string;
  vFrete: string;
  vSeg: string;
  vDesc: string;
  vOutro: string;
  indTot: string;
  xPed: string;
  nItemPed: string;
  nFCI: string;
  DI: NFeDiModel[];
}

export interface NFeIcmsModel {
  grupo: string;
  orig: string;
  CST: string;
  CSOSN: string;
  modBC: string;
  pRedBC: string;
  vBC: string;
  pICMS: string;
  vICMS: string;
  vICMSOp: string;
  pDif: string;
  vICMSDif: string;
  vBCFCP: string;
  pFCP: string;
  vFCP: string;
  modBCST: string;
  pMVAST: string;
  pRedBCST: string;
  vBCST: string;
  pICMSST: string;
  vICMSST: string;
  vBCFCPST: string;
  pFCPST: string;
  vFCPST: string;
  vBCSTRet: string;
  pST: string;
  vICMSSubstituto: string;
  vICMSSTRet: string;
  vBCFCPSTRet: string;
  pFCPSTRet: string;
  vFCPSTRet: string;
  vICMSDeson: string;
  motDesICMS: string;
  indDeduzDeson: string;
  pCredSN: string;
  vCredICMSSN: string;
}

export interface NFeIpiModel {
  presente: boolean;
  cEnq: string;
  CNPJProd: string;
  cSelo: string;
  qSelo: string;
  grupo: 'IPITrib' | 'IPINT';
  CST: string;
  vBC: string;
  pIPI: string;
  qUnid: string;
  vUnid: string;
  vIPI: string;
}

export interface NFeIiModel {
  presente: boolean;
  vBC: string;
  vDespAdu: string;
  vII: string;
  vIOF: string;
}

export interface NFePisCofinsModel {
  grupo: 'Aliq' | 'Qtde' | 'NT' | 'Outr';
  CST: string;
  vBC: string;
  pAliq: string;
  qBCProd: string;
  vAliqProd: string;
  vValor: string;
}

export interface NFeIcmsUfDestModel {
  presente: boolean;
  vBCUFDest: string;
  vBCFCPUFDest: string;
  pFCPUFDest: string;
  pICMSUFDest: string;
  pICMSInter: string;
  pICMSInterPart: string;
  vFCPUFDest: string;
  vICMSUFDest: string;
  vICMSUFRemet: string;
}

export interface NFeIbsCbsItemModel {
  presente: boolean;
  CST: string;
  cClassTrib: string;
  vBC: string;
  pIBSUF: string;
  vIBSUF: string;
  pIBSMun: string;
  vIBSMun: string;
  vIBS: string;
  pCBS: string;
  vCBS: string;
}

/**
 * CSTs de IBS/CBS cujo grupo `<gIBSCBS>` não existe no schema NF-e (SITR_IND_GIBSCBS = 0).
 * - 400: Isenção (somente CST e cClassTrib)
 * - 410: Imunidade e não incidência (somente CST e cClassTrib, ou gEstornoCred)
 * - 620: Tributação monofásica (usa gIBSCBSMono)
 * - 800: Transferência de crédito (usa gTransfCred)
 * - 810: Ajustes de IBS na ZFM (usa gCredPresIBSZFM)
 * - 811: Ajustes (usa gAjusteCompet)
 * - 820: Tributação em documento específico (somente CST e cClassTrib)
 */
export const CSTS_IBSCBS_SEM_GRUPO = new Set(['400', '410', '620', '800', '810', '811', '820']);

export function cstPermiteGIbsCbs(cst: string): boolean {
  const clean = (cst || '').trim();
  return clean === '' ? true : !CSTS_IBSCBS_SEM_GRUPO.has(clean);
}

export interface NFeIsItemModel {
  presente: boolean;
  CSTIS: string;
  cClassTribIS: string;
  vBCIS: string;
  pIS: string;
  vIS: string;
}

export interface NFeDetModel {
  nItem: string;
  prod: NFeProdModel;
  imposto: {
    vTotTrib: string;
    ICMS: NFeIcmsModel;
    IPI: NFeIpiModel;
    II: NFeIiModel;
    PIS: NFePisCofinsModel;
    COFINS: NFePisCofinsModel;
    ICMSUFDest: NFeIcmsUfDestModel;
    IBSCBS: NFeIbsCbsItemModel;
    IS: NFeIsItemModel;
  };
  impostoDevol: {
    presente: boolean;
    pDevol: string;
    vIPIDevol: string;
  };
  infAdProd: string;
  DFeReferenciado: {
    presente: boolean;
    chaveAcesso: string;
    nItem: string;
  };
}

export interface NFeIcmsTotModel {
  vBC: string;
  vICMS: string;
  vICMSDeson: string;
  vFCPUFDest: string;
  vICMSUFDest: string;
  vICMSUFRemet: string;
  vFCP: string;
  vBCST: string;
  vST: string;
  vFCPST: string;
  vFCPSTRet: string;
  vProd: string;
  vFrete: string;
  vSeg: string;
  vDesc: string;
  vII: string;
  vIPI: string;
  vIPIDevol: string;
  vPIS: string;
  vCOFINS: string;
  vOutro: string;
  vNF: string;
  vTotTrib: string;
}

export interface NFeIbsCbsTotModel {
  presente: boolean;
  vBCIBSCBS: string;
  gIBSUF_vDif: string;
  gIBSUF_vDevTrib: string;
  gIBSUF_vIBSUF: string;
  gIBSMun_vDif: string;
  gIBSMun_vDevTrib: string;
  gIBSMun_vIBSMun: string;
  vIBS: string;
  gIBS_vCredPres: string;
  gIBS_vCredPresCondSus: string;
  gCBS_vDif: string;
  gCBS_vDevTrib: string;
  gCBS_vCBS: string;
  gCBS_vCredPres: string;
  gCBS_vCredPresCondSus: string;
}

export interface NFeVolModel {
  qVol: string;
  esp: string;
  marca: string;
  nVol: string;
  pesoL: string;
  pesoB: string;
}

export interface NFeTranspModel {
  modFrete: string;
  transportaPresente: boolean;
  transportaTipoDoc: 'CNPJ' | 'CPF';
  transportaDoc: string;
  transportaNome: string;
  transportaIE: string;
  transportaEnder: string;
  transportaMun: string;
  transportaUF: string;
  veicPresente: boolean;
  veicPlaca: string;
  veicUF: string;
  veicRNTC: string;
  vol: NFeVolModel[];
}

export interface NFeDupModel {
  nDup: string;
  dVenc: string;
  vDup: string;
}

export interface NFeCobrModel {
  presente: boolean;
  nFat: string;
  vOrig: string;
  vDesc: string;
  vLiq: string;
  dup: NFeDupModel[];
}

export interface NFeDetPagModel {
  indPag: string;
  tPag: string;
  xPag: string;
  vPag: string;
}

export interface NFePagModel {
  detPag: NFeDetPagModel[];
  vTroco: string;
}

export interface NFeInfAdicModel {
  infAdFisco: string;
  infCpl: string;
}

export interface NFeExportaModel {
  presente: boolean;
  UFSaidaPais: string;
  xLocExporta: string;
  xLocDespacho: string;
}

export interface NFeXmlDocumentModel {
  idInfNFe: string;
  versao: string;
  ide: NFeIdeModel;
  emit: NFeEmitModel;
  dest: NFeDestModel;
  autXML: NFeAutXmlModel[];
  det: NFeDetModel[];
  total: {
    ICMSTot: NFeIcmsTotModel;
    IBSCBSTot: NFeIbsCbsTotModel;
    vNFTot: string;
  };
  transp: NFeTranspModel;
  cobr: NFeCobrModel;
  pag: NFePagModel;
  infAdic: NFeInfAdicModel;
  exporta: NFeExportaModel;
  originalXml: string;
}

// ---------------------------------------------------------------------------
// Helpers DOM XML
// ---------------------------------------------------------------------------

function firstChildByLocalName(parent: Element | null | undefined, localName: string): Element | null {
  if (!parent) return null;
  for (let i = 0; i < parent.children.length; i += 1) {
    const child = parent.children[i];
    if (child.localName === localName) return child;
  }
  return null;
}

function childrenByLocalName(parent: Element | null | undefined, localName: string): Element[] {
  if (!parent) return [];
  const list: Element[] = [];
  for (let i = 0; i < parent.children.length; i += 1) {
    const child = parent.children[i];
    if (child.localName === localName) list.push(child);
  }
  return list;
}

function tagText(parent: Element | null | undefined, localName: string): string {
  return firstChildByLocalName(parent, localName)?.textContent?.trim() ?? '';
}

function parseEndereco(el: Element | null): NFeEnderecoModel {
  return {
    xLgr: tagText(el, 'xLgr'),
    nro: tagText(el, 'nro'),
    xCpl: tagText(el, 'xCpl'),
    xBairro: tagText(el, 'xBairro'),
    cMun: tagText(el, 'cMun'),
    xMun: tagText(el, 'xMun'),
    UF: tagText(el, 'UF'),
    CEP: tagText(el, 'CEP'),
    cPais: tagText(el, 'cPais') || '1058',
    xPais: tagText(el, 'xPais') || 'Brasil',
    fone: tagText(el, 'fone'),
  };
}

function parsePisCofins(el: Element | null, prefix: 'PIS' | 'COFINS'): NFePisCofinsModel {
  const aliqEl = firstChildByLocalName(el, `${prefix}Aliq`);
  const qtdeEl = firstChildByLocalName(el, `${prefix}Qtde`);
  const ntEl = firstChildByLocalName(el, `${prefix}NT`);
  const outrEl = firstChildByLocalName(el, `${prefix}Outr`);

  const target = aliqEl || qtdeEl || ntEl || outrEl;
  const grupo: NFePisCofinsModel['grupo'] = aliqEl
    ? 'Aliq'
    : qtdeEl
      ? 'Qtde'
      : ntEl
        ? 'NT'
        : 'Outr';

  return {
    grupo,
    CST: tagText(target, 'CST') || '99',
    vBC: tagText(target, 'vBC'),
    pAliq: tagText(target, `p${prefix}`),
    qBCProd: tagText(target, 'qBCProd'),
    vAliqProd: tagText(target, 'vAliqProd'),
    vValor: tagText(target, `v${prefix}`),
  };
}

function parseIcms(icmsEl: Element | null): NFeIcmsModel {
  const child = icmsEl?.children[0] ?? null;
  const grupo = child?.localName || 'ICMS00';

  return {
    grupo,
    orig: tagText(child, 'orig') || '0',
    CST: tagText(child, 'CST'),
    CSOSN: tagText(child, 'CSOSN'),
    modBC: tagText(child, 'modBC'),
    pRedBC: tagText(child, 'pRedBC'),
    vBC: tagText(child, 'vBC'),
    pICMS: tagText(child, 'pICMS'),
    vICMS: tagText(child, 'vICMS'),
    vICMSOp: tagText(child, 'vICMSOp'),
    pDif: tagText(child, 'pDif'),
    vICMSDif: tagText(child, 'vICMSDif'),
    vBCFCP: tagText(child, 'vBCFCP'),
    pFCP: tagText(child, 'pFCP'),
    vFCP: tagText(child, 'vFCP'),
    modBCST: tagText(child, 'modBCST'),
    pMVAST: tagText(child, 'pMVAST'),
    pRedBCST: tagText(child, 'pRedBCST'),
    vBCST: tagText(child, 'vBCST'),
    pICMSST: tagText(child, 'pICMSST'),
    vICMSST: tagText(child, 'vICMSST'),
    vBCFCPST: tagText(child, 'vBCFCPST'),
    pFCPST: tagText(child, 'pFCPST'),
    vFCPST: tagText(child, 'vFCPST'),
    vBCSTRet: tagText(child, 'vBCSTRet'),
    pST: tagText(child, 'pST'),
    vICMSSubstituto: tagText(child, 'vICMSSubstituto'),
    vICMSSTRet: tagText(child, 'vICMSSTRet'),
    vBCFCPSTRet: tagText(child, 'vBCFCPSTRet'),
    pFCPSTRet: tagText(child, 'pFCPSTRet'),
    vFCPSTRet: tagText(child, 'vFCPSTRet'),
    vICMSDeson: tagText(child, 'vICMSDeson'),
    motDesICMS: tagText(child, 'motDesICMS'),
    indDeduzDeson: tagText(child, 'indDeduzDeson'),
    pCredSN: tagText(child, 'pCredSN'),
    vCredICMSSN: tagText(child, 'vCredICMSSN'),
  };
}

export function parseNFeXml(xmlString: string): NFeXmlDocumentModel {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('XML malformado: não foi possível interpretar a estrutura XML.');
  }

  const root = doc.documentElement;
  const nfeEl = root?.localName === 'NFe' ? root : firstChildByLocalName(root, 'NFe');
  const infNFe = firstChildByLocalName(nfeEl, 'infNFe');
  if (!infNFe) {
    throw new Error('Estrutura XML inválida: nó <infNFe> não encontrado.');
  }

  const ideEl = firstChildByLocalName(infNFe, 'ide');
  const emitEl = firstChildByLocalName(infNFe, 'emit');
  const destEl = firstChildByLocalName(infNFe, 'dest');
  const totalEl = firstChildByLocalName(infNFe, 'total');
  const icmsTotEl = firstChildByLocalName(totalEl, 'ICMSTot');
  const ibsCbsTotEl = firstChildByLocalName(totalEl, 'IBSCBSTot');
  const gIbsTotEl = firstChildByLocalName(ibsCbsTotEl, 'gIBS');
  const gIbsUfTotEl = firstChildByLocalName(gIbsTotEl, 'gIBSUF');
  const gIbsMunTotEl = firstChildByLocalName(gIbsTotEl, 'gIBSMun');
  const gCbsTotEl = firstChildByLocalName(ibsCbsTotEl, 'gCBS');
  const transpEl = firstChildByLocalName(infNFe, 'transp');
  const transportaEl = firstChildByLocalName(transpEl, 'transporta');
  const veicEl = firstChildByLocalName(transpEl, 'veicTransp');
  const cobrEl = firstChildByLocalName(infNFe, 'cobr');
  const fatEl = firstChildByLocalName(cobrEl, 'fat');
  const pagEl = firstChildByLocalName(infNFe, 'pag');
  const infAdicEl = firstChildByLocalName(infNFe, 'infAdic');
  const exportaEl = firstChildByLocalName(infNFe, 'exporta');

  const emitCnpj = tagText(emitEl, 'CNPJ');
  const emitCpf = tagText(emitEl, 'CPF');

  const destCnpj = tagText(destEl, 'CNPJ');
  const destCpf = tagText(destEl, 'CPF');
  const destIdEst = tagText(destEl, 'idEstrangeiro');

  const transpCnpj = tagText(transportaEl, 'CNPJ');
  const transpCpf = tagText(transportaEl, 'CPF');

  const nfRefs: NFeRefModel[] = childrenByLocalName(ideEl, 'NFref').map((el) => {
    const refNFe = tagText(el, 'refNFe');
    const refNF = firstChildByLocalName(el, 'refNF');
    return {
      tipo: refNF ? 'refNF' : 'refNFe',
      refNFe,
      cUF: tagText(refNF, 'cUF'),
      AAMM: tagText(refNF, 'AAMM'),
      CNPJ: tagText(refNF, 'CNPJ'),
      mod: tagText(refNF, 'mod') || '55',
      serie: tagText(refNF, 'serie'),
      nNF: tagText(refNF, 'nNF'),
    };
  });

  const detList: NFeDetModel[] = childrenByLocalName(infNFe, 'det').map((detEl, index) => {
    const prodEl = firstChildByLocalName(detEl, 'prod');
    const impostoEl = firstChildByLocalName(detEl, 'imposto');
    const ipiEl = firstChildByLocalName(impostoEl, 'IPI');
    const ipiTribEl = firstChildByLocalName(ipiEl, 'IPITrib');
    const ipiNtEl = firstChildByLocalName(ipiEl, 'IPINT');
    const iiEl = firstChildByLocalName(impostoEl, 'II');
    const icmsUfDestEl = firstChildByLocalName(impostoEl, 'ICMSUFDest');
    const ibsCbsEl = firstChildByLocalName(impostoEl, 'IBSCBS');
    const gIbsCbsEl = firstChildByLocalName(ibsCbsEl, 'gIBSCBS');
    const gIbsUfEl = firstChildByLocalName(gIbsCbsEl, 'gIBSUF');
    const gIbsMunEl = firstChildByLocalName(gIbsCbsEl, 'gIBSMun');
    const gCbsEl = firstChildByLocalName(gIbsCbsEl, 'gCBS');
    const isEl = firstChildByLocalName(impostoEl, 'IS');
    const impDevolEl = firstChildByLocalName(detEl, 'impostoDevol');
    const impDevolIpiEl = firstChildByLocalName(impDevolEl, 'IPI');
    const dfeRefEl = firstChildByLocalName(detEl, 'DFeReferenciado');

    return {
      nItem: detEl.getAttribute('nItem') || String(index + 1),
      prod: {
        cProd: tagText(prodEl, 'cProd'),
        cEAN: tagText(prodEl, 'cEAN'),
        xProd: tagText(prodEl, 'xProd'),
        NCM: tagText(prodEl, 'NCM'),
        NVE: tagText(prodEl, 'NVE'),
        CEST: tagText(prodEl, 'CEST'),
        indEscala: tagText(prodEl, 'indEscala'),
        CNPJFab: tagText(prodEl, 'CNPJFab'),
        cBenef: tagText(prodEl, 'cBenef'),
        EXTIPI: tagText(prodEl, 'EXTIPI'),
        CFOP: tagText(prodEl, 'CFOP'),
        uCom: tagText(prodEl, 'uCom'),
        qCom: tagText(prodEl, 'qCom'),
        vUnCom: tagText(prodEl, 'vUnCom'),
        vProd: tagText(prodEl, 'vProd'),
        cEANTrib: tagText(prodEl, 'cEANTrib'),
        uTrib: tagText(prodEl, 'uTrib'),
        qTrib: tagText(prodEl, 'qTrib'),
        vUnTrib: tagText(prodEl, 'vUnTrib'),
        vFrete: tagText(prodEl, 'vFrete'),
        vSeg: tagText(prodEl, 'vSeg'),
        vDesc: tagText(prodEl, 'vDesc'),
        vOutro: tagText(prodEl, 'vOutro'),
        indTot: tagText(prodEl, 'indTot') || '1',
        xPed: tagText(prodEl, 'xPed'),
        nItemPed: tagText(prodEl, 'nItemPed'),
        nFCI: tagText(prodEl, 'nFCI'),
        DI: childrenByLocalName(prodEl, 'DI').map((diEl) => ({
          nDI: tagText(diEl, 'nDI'),
          dDI: tagText(diEl, 'dDI'),
          xLocDesemb: tagText(diEl, 'xLocDesemb'),
          UFDesemb: tagText(diEl, 'UFDesemb'),
          dDesemb: tagText(diEl, 'dDesemb'),
          tpViaTransp: tagText(diEl, 'tpViaTransp') || '1',
          vAFRMM: tagText(diEl, 'vAFRMM'),
          tpIntermedio: tagText(diEl, 'tpIntermedio') || '1',
          CNPJ: tagText(diEl, 'CNPJ'),
          UFTerceiro: tagText(diEl, 'UFTerceiro'),
          cExportador: tagText(diEl, 'cExportador'),
          adi: childrenByLocalName(diEl, 'adi').map((adiEl) => ({
            nAdicao: tagText(adiEl, 'nAdicao'),
            nSeqAdic: tagText(adiEl, 'nSeqAdic'),
            cFabricante: tagText(adiEl, 'cFabricante'),
            vDescDI: tagText(adiEl, 'vDescDI'),
            nDraw: tagText(adiEl, 'nDraw'),
          })),
        })),
      },
      imposto: {
        vTotTrib: tagText(impostoEl, 'vTotTrib'),
        ICMS: parseIcms(firstChildByLocalName(impostoEl, 'ICMS')),
        IPI: {
          presente: Boolean(ipiEl),
          cEnq: tagText(ipiEl, 'cEnq') || '999',
          CNPJProd: tagText(ipiEl, 'CNPJProd'),
          cSelo: tagText(ipiEl, 'cSelo'),
          qSelo: tagText(ipiEl, 'qSelo'),
          grupo: ipiTribEl ? 'IPITrib' : 'IPINT',
          CST: tagText(ipiTribEl || ipiNtEl, 'CST') || '52',
          vBC: tagText(ipiTribEl, 'vBC'),
          pIPI: tagText(ipiTribEl, 'pIPI'),
          qUnid: tagText(ipiTribEl, 'qUnid'),
          vUnid: tagText(ipiTribEl, 'vUnid'),
          vIPI: tagText(ipiTribEl, 'vIPI'),
        },
        II: {
          presente: Boolean(iiEl),
          vBC: tagText(iiEl, 'vBC'),
          vDespAdu: tagText(iiEl, 'vDespAdu'),
          vII: tagText(iiEl, 'vII'),
          vIOF: tagText(iiEl, 'vIOF'),
        },
        PIS: parsePisCofins(firstChildByLocalName(impostoEl, 'PIS'), 'PIS'),
        COFINS: parsePisCofins(firstChildByLocalName(impostoEl, 'COFINS'), 'COFINS'),
        ICMSUFDest: {
          presente: Boolean(icmsUfDestEl),
          vBCUFDest: tagText(icmsUfDestEl, 'vBCUFDest'),
          vBCFCPUFDest: tagText(icmsUfDestEl, 'vBCFCPUFDest'),
          pFCPUFDest: tagText(icmsUfDestEl, 'pFCPUFDest'),
          pICMSUFDest: tagText(icmsUfDestEl, 'pICMSUFDest'),
          pICMSInter: tagText(icmsUfDestEl, 'pICMSInter'),
          pICMSInterPart: tagText(icmsUfDestEl, 'pICMSInterPart'),
          vFCPUFDest: tagText(icmsUfDestEl, 'vFCPUFDest'),
          vICMSUFDest: tagText(icmsUfDestEl, 'vICMSUFDest'),
          vICMSUFRemet: tagText(icmsUfDestEl, 'vICMSUFRemet'),
        },
        IBSCBS: {
          presente: Boolean(ibsCbsEl),
          CST: tagText(ibsCbsEl, 'CST'),
          cClassTrib: tagText(ibsCbsEl, 'cClassTrib'),
          vBC: tagText(gIbsCbsEl, 'vBC'),
          pIBSUF: tagText(gIbsUfEl, 'pIBSUF'),
          vIBSUF: tagText(gIbsUfEl, 'vIBSUF'),
          pIBSMun: tagText(gIbsMunEl, 'pIBSMun'),
          vIBSMun: tagText(gIbsMunEl, 'vIBSMun'),
          vIBS: tagText(gIbsCbsEl, 'vIBS'),
          pCBS: tagText(gCbsEl, 'pCBS'),
          vCBS: tagText(gCbsEl, 'vCBS'),
        },
        IS: {
          presente: Boolean(isEl),
          CSTIS: tagText(isEl, 'CSTIS'),
          cClassTribIS: tagText(isEl, 'cClassTribIS'),
          vBCIS: tagText(isEl, 'vBCIS'),
          pIS: tagText(isEl, 'pIS'),
          vIS: tagText(isEl, 'vIS'),
        },
      },
      impostoDevol: {
        presente: Boolean(impDevolEl),
        pDevol: tagText(impDevolEl, 'pDevol'),
        vIPIDevol: tagText(impDevolIpiEl, 'vIPIDevol'),
      },
      infAdProd: tagText(detEl, 'infAdProd'),
      DFeReferenciado: {
        presente: Boolean(dfeRefEl),
        chaveAcesso: tagText(dfeRefEl, 'chaveAcesso'),
        nItem: tagText(dfeRefEl, 'nItem'),
      },
    };
  });

  return {
    idInfNFe: infNFe.getAttribute('Id') || '',
    versao: infNFe.getAttribute('versao') || '4.00',
    ide: {
      cUF: tagText(ideEl, 'cUF'),
      cNF: tagText(ideEl, 'cNF'),
      natOp: tagText(ideEl, 'natOp'),
      mod: tagText(ideEl, 'mod') || '55',
      serie: tagText(ideEl, 'serie'),
      nNF: tagText(ideEl, 'nNF'),
      dhEmi: tagText(ideEl, 'dhEmi'),
      dhSaiEnt: tagText(ideEl, 'dhSaiEnt'),
      tpNF: tagText(ideEl, 'tpNF') || '1',
      idDest: tagText(ideEl, 'idDest') || '1',
      cMunFG: tagText(ideEl, 'cMunFG'),
      tpImp: tagText(ideEl, 'tpImp') || '1',
      tpEmis: tagText(ideEl, 'tpEmis') || '1',
      cDV: tagText(ideEl, 'cDV'),
      tpAmb: tagText(ideEl, 'tpAmb') || '2',
      finNFe: tagText(ideEl, 'finNFe') || '1',
      tpNFCredito: tagText(ideEl, 'tpNFCredito'),
      indFinal: tagText(ideEl, 'indFinal') || '0',
      indPres: tagText(ideEl, 'indPres') || '9',
      indIntermed: tagText(ideEl, 'indIntermed'),
      procEmi: tagText(ideEl, 'procEmi') || '0',
      verProc: tagText(ideEl, 'verProc'),
      dhCont: tagText(ideEl, 'dhCont'),
      xJust: tagText(ideEl, 'xJust'),
      NFref: nfRefs,
    },
    emit: {
      tipoDoc: emitCpf ? 'CPF' : 'CNPJ',
      documento: emitCpf || emitCnpj,
      xNome: tagText(emitEl, 'xNome'),
      xFant: tagText(emitEl, 'xFant'),
      IE: tagText(emitEl, 'IE'),
      IEST: tagText(emitEl, 'IEST'),
      IM: tagText(emitEl, 'IM'),
      CNAE: tagText(emitEl, 'CNAE'),
      CRT: tagText(emitEl, 'CRT') || '3',
      enderEmit: parseEndereco(firstChildByLocalName(emitEl, 'enderEmit')),
    },
    dest: {
      tipoDoc: destCpf ? 'CPF' : destIdEst ? 'idEstrangeiro' : 'CNPJ',
      documento: destCpf || destIdEst || destCnpj,
      xNome: tagText(destEl, 'xNome'),
      indIEDest: tagText(destEl, 'indIEDest') || '1',
      IE: tagText(destEl, 'IE'),
      ISUF: tagText(destEl, 'ISUF'),
      IM: tagText(destEl, 'IM'),
      email: tagText(destEl, 'email'),
      enderDest: parseEndereco(firstChildByLocalName(destEl, 'enderDest')),
    },
    autXML: childrenByLocalName(infNFe, 'autXML').map((el) => {
      const cpf = tagText(el, 'CPF');
      const cnpj = tagText(el, 'CNPJ');
      return {
        tipoDoc: cpf ? 'CPF' : 'CNPJ',
        documento: cpf || cnpj,
      };
    }),
    det: detList,
    total: {
      ICMSTot: {
        vBC: tagText(icmsTotEl, 'vBC') || '0.00',
        vICMS: tagText(icmsTotEl, 'vICMS') || '0.00',
        vICMSDeson: tagText(icmsTotEl, 'vICMSDeson') || '0.00',
        vFCPUFDest: tagText(icmsTotEl, 'vFCPUFDest'),
        vICMSUFDest: tagText(icmsTotEl, 'vICMSUFDest'),
        vICMSUFRemet: tagText(icmsTotEl, 'vICMSUFRemet'),
        vFCP: tagText(icmsTotEl, 'vFCP') || '0.00',
        vBCST: tagText(icmsTotEl, 'vBCST') || '0.00',
        vST: tagText(icmsTotEl, 'vST') || '0.00',
        vFCPST: tagText(icmsTotEl, 'vFCPST') || '0.00',
        vFCPSTRet: tagText(icmsTotEl, 'vFCPSTRet') || '0.00',
        vProd: tagText(icmsTotEl, 'vProd') || '0.00',
        vFrete: tagText(icmsTotEl, 'vFrete') || '0.00',
        vSeg: tagText(icmsTotEl, 'vSeg') || '0.00',
        vDesc: tagText(icmsTotEl, 'vDesc') || '0.00',
        vII: tagText(icmsTotEl, 'vII') || '0.00',
        vIPI: tagText(icmsTotEl, 'vIPI') || '0.00',
        vIPIDevol: tagText(icmsTotEl, 'vIPIDevol') || '0.00',
        vPIS: tagText(icmsTotEl, 'vPIS') || '0.00',
        vCOFINS: tagText(icmsTotEl, 'vCOFINS') || '0.00',
        vOutro: tagText(icmsTotEl, 'vOutro') || '0.00',
        vNF: tagText(icmsTotEl, 'vNF') || '0.00',
        vTotTrib: tagText(icmsTotEl, 'vTotTrib'),
      },
      IBSCBSTot: {
        presente: Boolean(ibsCbsTotEl),
        vBCIBSCBS: tagText(ibsCbsTotEl, 'vBCIBSCBS') || '0.00',
        gIBSUF_vDif: tagText(gIbsUfTotEl, 'vDif') || '0.00',
        gIBSUF_vDevTrib: tagText(gIbsUfTotEl, 'vDevTrib') || '0.00',
        gIBSUF_vIBSUF: tagText(gIbsUfTotEl, 'vIBSUF') || '0.00',
        gIBSMun_vDif: tagText(gIbsMunTotEl, 'vDif') || '0.00',
        gIBSMun_vDevTrib: tagText(gIbsMunTotEl, 'vDevTrib') || '0.00',
        gIBSMun_vIBSMun: tagText(gIbsMunTotEl, 'vIBSMun') || '0.00',
        vIBS: tagText(gIbsTotEl, 'vIBS') || '0.00',
        gIBS_vCredPres: tagText(gIbsTotEl, 'vCredPres') || '0.00',
        gIBS_vCredPresCondSus: tagText(gIbsTotEl, 'vCredPresCondSus') || '0.00',
        gCBS_vDif: tagText(gCbsTotEl, 'vDif') || '0.00',
        gCBS_vDevTrib: tagText(gCbsTotEl, 'vDevTrib') || '0.00',
        gCBS_vCBS: tagText(gCbsTotEl, 'vCBS') || '0.00',
        gCBS_vCredPres: tagText(gCbsTotEl, 'vCredPres') || '0.00',
        gCBS_vCredPresCondSus: tagText(gCbsTotEl, 'vCredPresCondSus') || '0.00',
      },
      vNFTot: tagText(totalEl, 'vNFTot'),
    },
    transp: {
      modFrete: tagText(transpEl, 'modFrete') || '9',
      transportaPresente: Boolean(transportaEl),
      transportaTipoDoc: transpCpf ? 'CPF' : 'CNPJ',
      transportaDoc: transpCpf || transpCnpj,
      transportaNome: tagText(transportaEl, 'xNome'),
      transportaIE: tagText(transportaEl, 'IE'),
      transportaEnder: tagText(transportaEl, 'xEnder'),
      transportaMun: tagText(transportaEl, 'xMun'),
      transportaUF: tagText(transportaEl, 'UF'),
      veicPresente: Boolean(veicEl),
      veicPlaca: tagText(veicEl, 'placa'),
      veicUF: tagText(veicEl, 'UF'),
      veicRNTC: tagText(veicEl, 'RNTC'),
      vol: childrenByLocalName(transpEl, 'vol').map((volEl) => ({
        qVol: tagText(volEl, 'qVol'),
        esp: tagText(volEl, 'esp'),
        marca: tagText(volEl, 'marca'),
        nVol: tagText(volEl, 'nVol'),
        pesoL: tagText(volEl, 'pesoL'),
        pesoB: tagText(volEl, 'pesoB'),
      })),
    },
    cobr: {
      presente: Boolean(cobrEl),
      nFat: tagText(fatEl, 'nFat'),
      vOrig: tagText(fatEl, 'vOrig'),
      vDesc: tagText(fatEl, 'vDesc'),
      vLiq: tagText(fatEl, 'vLiq'),
      dup: childrenByLocalName(cobrEl, 'dup').map((dupEl) => ({
        nDup: tagText(dupEl, 'nDup'),
        dVenc: tagText(dupEl, 'dVenc'),
        vDup: tagText(dupEl, 'vDup'),
      })),
    },
    pag: {
      detPag: childrenByLocalName(pagEl, 'detPag').map((dpEl) => ({
        indPag: tagText(dpEl, 'indPag'),
        tPag: tagText(dpEl, 'tPag') || '90',
        xPag: tagText(dpEl, 'xPag'),
        vPag: tagText(dpEl, 'vPag') || '0.00',
      })),
      vTroco: tagText(pagEl, 'vTroco'),
    },
    infAdic: {
      infAdFisco: tagText(infAdicEl, 'infAdFisco'),
      infCpl: tagText(infAdicEl, 'infCpl'),
    },
    exporta: {
      presente: Boolean(exportaEl),
      UFSaidaPais: tagText(exportaEl, 'UFSaidaPais'),
      xLocExporta: tagText(exportaEl, 'xLocExporta'),
      xLocDespacho: tagText(exportaEl, 'xLocDespacho'),
    },
    originalXml: xmlString,
  };
}

// ---------------------------------------------------------------------------
// Serializador schema-ordered preservando nós não mapeados
// ---------------------------------------------------------------------------

function createEl(doc: XMLDocument, name: string, value?: string): Element {
  const el = doc.createElementNS(NFE_NAMESPACE, name);
  if (value !== undefined) el.textContent = value;
  return el;
}

function appendIfNotEmpty(doc: XMLDocument, parent: Element, name: string, value: string) {
  if (value.trim() !== '') {
    parent.appendChild(createEl(doc, name, value.trim()));
  }
}

function buildEnderecoElement(doc: XMLDocument, tagName: string, end: NFeEnderecoModel): Element {
  const el = createEl(doc, tagName);
  el.appendChild(createEl(doc, 'xLgr', end.xLgr));
  el.appendChild(createEl(doc, 'nro', end.nro));
  appendIfNotEmpty(doc, el, 'xCpl', end.xCpl);
  el.appendChild(createEl(doc, 'xBairro', end.xBairro));
  el.appendChild(createEl(doc, 'cMun', end.cMun));
  el.appendChild(createEl(doc, 'xMun', end.xMun));
  el.appendChild(createEl(doc, 'UF', end.UF));
  if (end.UF.toUpperCase() !== 'EX') {
    appendIfNotEmpty(doc, el, 'CEP', end.CEP);
  }
  appendIfNotEmpty(doc, el, 'cPais', end.cPais);
  appendIfNotEmpty(doc, el, 'xPais', end.xPais);
  appendIfNotEmpty(doc, el, 'fone', end.fone);
  return el;
}

function buildIcmsElement(doc: XMLDocument, icms: NFeIcmsModel): Element {
  const wrapper = createEl(doc, 'ICMS');
  const grupo = icms.grupo || 'ICMS00';
  const gEl = createEl(doc, grupo);
  gEl.appendChild(createEl(doc, 'orig', icms.orig || '0'));

  if (grupo.startsWith('ICMSSN')) {
    gEl.appendChild(createEl(doc, 'CSOSN', icms.CSOSN || grupo.replace('ICMSSN', '')));
  } else {
    gEl.appendChild(createEl(doc, 'CST', icms.CST || grupo.replace('ICMS', '')));
  }

  const addOpt = (tag: string, val: string) => {
    if (val.trim() !== '') gEl.appendChild(createEl(doc, tag, val.trim()));
  };

  if (['ICMS00', 'ICMS10', 'ICMS20', 'ICMS51', 'ICMS70', 'ICMS90', 'ICMSSN900'].includes(grupo)) {
    const temBcProp =
      ['ICMS00', 'ICMS10', 'ICMS20', 'ICMS70'].includes(grupo) ||
      icms.modBC !== '' ||
      icms.vBC !== '' ||
      icms.pICMS !== '' ||
      icms.vICMS !== '';
    if (temBcProp) {
      addOpt('modBC', icms.modBC || '3');
      if (['ICMS20', 'ICMS70'].includes(grupo) || (grupo === 'ICMS90' && icms.pRedBC !== '') || (grupo === 'ICMSSN900' && icms.pRedBC !== '')) {
        if (grupo === 'ICMS20' || grupo === 'ICMS70') addOpt('pRedBC', icms.pRedBC || '0.0000');
      }
      addOpt('vBC', icms.vBC || '0.00');
      if (grupo === 'ICMS90' || grupo === 'ICMSSN900') addOpt('pRedBC', icms.pRedBC);
      addOpt('pICMS', icms.pICMS || '0.00');
      if (grupo === 'ICMS51') {
        addOpt('vICMSOp', icms.vICMSOp);
        addOpt('pDif', icms.pDif);
        addOpt('vICMSDif', icms.vICMSDif);
      }
      addOpt('vICMS', icms.vICMS || '0.00');
    }
    if (grupo === 'ICMS00') {
      addOpt('pFCP', icms.pFCP);
      addOpt('vFCP', icms.vFCP);
    } else {
      addOpt('vBCFCP', icms.vBCFCP);
      addOpt('pFCP', icms.pFCP);
      addOpt('vFCP', icms.vFCP);
    }
  }

  if (['ICMS10', 'ICMS30', 'ICMS70', 'ICMS90', 'ICMSSN201', 'ICMSSN202', 'ICMSSN900'].includes(grupo)) {
    const temSt =
      ['ICMS10', 'ICMS30', 'ICMS70', 'ICMSSN201', 'ICMSSN202'].includes(grupo) ||
      icms.modBCST !== '' ||
      icms.vBCST !== '' ||
      icms.vICMSST !== '';
    if (temSt) {
      addOpt('modBCST', icms.modBCST || '4');
      addOpt('pMVAST', icms.pMVAST);
      addOpt('pRedBCST', icms.pRedBCST);
      addOpt('vBCST', icms.vBCST || '0.00');
      addOpt('pICMSST', icms.pICMSST || '0.00');
      addOpt('vICMSST', icms.vICMSST || '0.00');
      addOpt('vBCFCPST', icms.vBCFCPST);
      addOpt('pFCPST', icms.pFCPST);
      addOpt('vFCPST', icms.vFCPST);
    }
  }

  if (['ICMS60', 'ICMSSN500'].includes(grupo)) {
    addOpt('vBCSTRet', icms.vBCSTRet || '0.00');
    addOpt('pST', icms.pST || '0.00');
    addOpt('vICMSSubstituto', icms.vICMSSubstituto || '0.00');
    addOpt('vICMSSTRet', icms.vICMSSTRet || '0.00');
    addOpt('vBCFCPSTRet', icms.vBCFCPSTRet);
    addOpt('pFCPSTRet', icms.pFCPSTRet);
    addOpt('vFCPSTRet', icms.vFCPSTRet);
  }

  if (['ICMS20', 'ICMS30', 'ICMS40', 'ICMS70', 'ICMS90'].includes(grupo)) {
    addOpt('vICMSDeson', icms.vICMSDeson);
    addOpt('motDesICMS', icms.motDesICMS);
    addOpt('indDeduzDeson', icms.indDeduzDeson);
  }

  if (['ICMSSN101', 'ICMSSN201', 'ICMSSN900'].includes(grupo)) {
    if (grupo !== 'ICMSSN900' || icms.pCredSN !== '' || icms.vCredICMSSN !== '') {
      addOpt('pCredSN', icms.pCredSN || '0.00');
      addOpt('vCredICMSSN', icms.vCredICMSSN || '0.00');
    }
  }

  wrapper.appendChild(gEl);
  return wrapper;
}

function buildPisCofinsElement(doc: XMLDocument, tag: 'PIS' | 'COFINS', model: NFePisCofinsModel): Element {
  const wrapper = createEl(doc, tag);
  const child = createEl(doc, `${tag}${model.grupo}`);
  child.appendChild(createEl(doc, 'CST', model.CST || '99'));

  if (model.grupo === 'Aliq' || model.grupo === 'Outr') {
    if (model.grupo === 'Outr' && model.qBCProd.trim() !== '') {
      child.appendChild(createEl(doc, 'qBCProd', model.qBCProd));
      child.appendChild(createEl(doc, 'vAliqProd', model.vAliqProd || '0.0000'));
    } else {
      child.appendChild(createEl(doc, 'vBC', model.vBC || '0.00'));
      child.appendChild(createEl(doc, `p${tag}`, model.pAliq || '0.00'));
    }
    child.appendChild(createEl(doc, `v${tag}`, model.vValor || '0.00'));
  } else if (model.grupo === 'Qtde') {
    child.appendChild(createEl(doc, 'qBCProd', model.qBCProd || '0.0000'));
    child.appendChild(createEl(doc, 'vAliqProd', model.vAliqProd || '0.0000'));
    child.appendChild(createEl(doc, `v${tag}`, model.vValor || '0.00'));
  }

  wrapper.appendChild(child);
  return wrapper;
}

function formatXmlPretty(raw: string): string {
  // Insere quebras e indentação mantendo conteúdo de texto dos nós intacto
  const reg = /(>)(<)(\/*)/g;
  const spaced = raw.replace(/\r?\n/g, '').replace(/>\s+</g, '><').replace(reg, '$1\n$2$3');
  const lines = spaced.split('\n');
  let indent = 0;
  const formatted: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^<\/\w/.test(trimmed)) {
      indent = Math.max(0, indent - 1);
    }
    formatted.push(`${'  '.repeat(indent)}${trimmed}`);
    if (/^<[^/?!][^>]*[^/]>$/.test(trimmed) && !/<\/[^>]+>$/.test(trimmed)) {
      indent += 1;
    }
  }

  return formatted.join('\n');
}

export function serializeNFeModelToXml(model: NFeXmlDocumentModel): string {
  const parser = new DOMParser();
  const baseDoc = parser.parseFromString(model.originalXml, 'application/xml');
  const baseRoot = baseDoc.documentElement;
  const baseNFe = baseRoot?.localName === 'NFe' ? baseRoot : firstChildByLocalName(baseRoot, 'NFe');
  const baseInfNFe = firstChildByLocalName(baseNFe, 'infNFe');

  const outDoc = parser.parseFromString(`<NFe xmlns="${NFE_NAMESPACE}"></NFe>`, 'application/xml');
  const outNFe = outDoc.documentElement;
  const outInfNFe = createEl(outDoc, 'infNFe');
  if (model.idInfNFe) outInfNFe.setAttribute('Id', model.idInfNFe);
  outInfNFe.setAttribute('versao', model.versao || '4.00');

  // 1. ide
  const ideEl = createEl(outDoc, 'ide');
  ideEl.appendChild(createEl(outDoc, 'cUF', model.ide.cUF));
  ideEl.appendChild(createEl(outDoc, 'cNF', model.ide.cNF));
  ideEl.appendChild(createEl(outDoc, 'natOp', model.ide.natOp));
  ideEl.appendChild(createEl(outDoc, 'mod', model.ide.mod));
  ideEl.appendChild(createEl(outDoc, 'serie', model.ide.serie));
  ideEl.appendChild(createEl(outDoc, 'nNF', model.ide.nNF));
  ideEl.appendChild(createEl(outDoc, 'dhEmi', model.ide.dhEmi));
  appendIfNotEmpty(outDoc, ideEl, 'dhSaiEnt', model.ide.dhSaiEnt);
  ideEl.appendChild(createEl(outDoc, 'tpNF', model.ide.tpNF));
  ideEl.appendChild(createEl(outDoc, 'idDest', model.ide.idDest));
  ideEl.appendChild(createEl(outDoc, 'cMunFG', model.ide.cMunFG));
  ideEl.appendChild(createEl(outDoc, 'tpImp', model.ide.tpImp));
  ideEl.appendChild(createEl(outDoc, 'tpEmis', model.ide.tpEmis));
  ideEl.appendChild(createEl(outDoc, 'cDV', model.ide.cDV));
  ideEl.appendChild(createEl(outDoc, 'tpAmb', model.ide.tpAmb));
  ideEl.appendChild(createEl(outDoc, 'finNFe', model.ide.finNFe));
  appendIfNotEmpty(outDoc, ideEl, 'tpNFCredito', model.ide.tpNFCredito);
  ideEl.appendChild(createEl(outDoc, 'indFinal', model.ide.indFinal));
  ideEl.appendChild(createEl(outDoc, 'indPres', model.ide.indPres));
  appendIfNotEmpty(outDoc, ideEl, 'indIntermed', model.ide.indIntermed);
  ideEl.appendChild(createEl(outDoc, 'procEmi', model.ide.procEmi));
  ideEl.appendChild(createEl(outDoc, 'verProc', model.ide.verProc));
  appendIfNotEmpty(outDoc, ideEl, 'dhCont', model.ide.dhCont);
  appendIfNotEmpty(outDoc, ideEl, 'xJust', model.ide.xJust);
  for (const ref of model.ide.NFref) {
    const nfRefEl = createEl(outDoc, 'NFref');
    if (ref.tipo === 'refNFe' && ref.refNFe.trim()) {
      nfRefEl.appendChild(createEl(outDoc, 'refNFe', ref.refNFe.trim()));
      ideEl.appendChild(nfRefEl);
    } else if (ref.tipo === 'refNF') {
      const refNf = createEl(outDoc, 'refNF');
      refNf.appendChild(createEl(outDoc, 'cUF', ref.cUF));
      refNf.appendChild(createEl(outDoc, 'AAMM', ref.AAMM));
      refNf.appendChild(createEl(outDoc, 'CNPJ', ref.CNPJ));
      refNf.appendChild(createEl(outDoc, 'mod', ref.mod));
      refNf.appendChild(createEl(outDoc, 'serie', ref.serie));
      refNf.appendChild(createEl(outDoc, 'nNF', ref.nNF));
      nfRefEl.appendChild(refNf);
      ideEl.appendChild(nfRefEl);
    }
  }
  outInfNFe.appendChild(ideEl);

  // 2. emit
  const emitEl = createEl(outDoc, 'emit');
  emitEl.appendChild(createEl(outDoc, model.emit.tipoDoc, model.emit.documento));
  emitEl.appendChild(createEl(outDoc, 'xNome', model.emit.xNome));
  appendIfNotEmpty(outDoc, emitEl, 'xFant', model.emit.xFant);
  emitEl.appendChild(buildEnderecoElement(outDoc, 'enderEmit', model.emit.enderEmit));
  appendIfNotEmpty(outDoc, emitEl, 'IE', model.emit.IE);
  appendIfNotEmpty(outDoc, emitEl, 'IEST', model.emit.IEST);
  appendIfNotEmpty(outDoc, emitEl, 'IM', model.emit.IM);
  appendIfNotEmpty(outDoc, emitEl, 'CNAE', model.emit.CNAE);
  emitEl.appendChild(createEl(outDoc, 'CRT', model.emit.CRT));
  outInfNFe.appendChild(emitEl);

  // Preserva nós opcionais entre emit e dest (ex.: avulsa)
  const extraAvulsa = firstChildByLocalName(baseInfNFe, 'avulsa');
  if (extraAvulsa) outInfNFe.appendChild(outDoc.importNode(extraAvulsa, true));

  // 3. dest
  const destEl = createEl(outDoc, 'dest');
  destEl.appendChild(createEl(outDoc, model.dest.tipoDoc, model.dest.documento));
  destEl.appendChild(createEl(outDoc, 'xNome', model.dest.xNome));
  destEl.appendChild(buildEnderecoElement(outDoc, 'enderDest', model.dest.enderDest));
  destEl.appendChild(createEl(outDoc, 'indIEDest', model.dest.indIEDest));
  appendIfNotEmpty(outDoc, destEl, 'IE', model.dest.IE);
  appendIfNotEmpty(outDoc, destEl, 'ISUF', model.dest.ISUF);
  appendIfNotEmpty(outDoc, destEl, 'IM', model.dest.IM);
  appendIfNotEmpty(outDoc, destEl, 'email', model.dest.email);
  outInfNFe.appendChild(destEl);

  // Preserva retirada / entrega originais se existirem
  for (const optTag of ['retirada', 'entrega']) {
    const extraEl = firstChildByLocalName(baseInfNFe, optTag);
    if (extraEl) outInfNFe.appendChild(outDoc.importNode(extraEl, true));
  }

  // 4. autXML
  for (const ax of model.autXML) {
    if (!ax.documento.trim()) continue;
    const axEl = createEl(outDoc, 'autXML');
    axEl.appendChild(createEl(outDoc, ax.tipoDoc, ax.documento.trim()));
    outInfNFe.appendChild(axEl);
  }

  // 5. det
  const baseDets = childrenByLocalName(baseInfNFe, 'det');
  model.det.forEach((item, idx) => {
    const baseDet = baseDets[idx] ?? null;
    const baseProd = firstChildByLocalName(baseDet, 'prod');
    const baseImposto = firstChildByLocalName(baseDet, 'imposto');

    const detEl = createEl(outDoc, 'det');
    detEl.setAttribute('nItem', item.nItem || String(idx + 1));

    const prodEl = createEl(outDoc, 'prod');
    prodEl.appendChild(createEl(outDoc, 'cProd', item.prod.cProd));
    prodEl.appendChild(createEl(outDoc, 'cEAN', item.prod.cEAN || 'SEM GTIN'));
    prodEl.appendChild(createEl(outDoc, 'xProd', item.prod.xProd));
    prodEl.appendChild(createEl(outDoc, 'NCM', item.prod.NCM));
    appendIfNotEmpty(outDoc, prodEl, 'NVE', item.prod.NVE);
    appendIfNotEmpty(outDoc, prodEl, 'CEST', item.prod.CEST);
    appendIfNotEmpty(outDoc, prodEl, 'indEscala', item.prod.indEscala);
    appendIfNotEmpty(outDoc, prodEl, 'CNPJFab', item.prod.CNPJFab);
    appendIfNotEmpty(outDoc, prodEl, 'cBenef', item.prod.cBenef);
    appendIfNotEmpty(outDoc, prodEl, 'EXTIPI', item.prod.EXTIPI);
    prodEl.appendChild(createEl(outDoc, 'CFOP', item.prod.CFOP));
    prodEl.appendChild(createEl(outDoc, 'uCom', item.prod.uCom));
    prodEl.appendChild(createEl(outDoc, 'qCom', item.prod.qCom));
    prodEl.appendChild(createEl(outDoc, 'vUnCom', item.prod.vUnCom));
    prodEl.appendChild(createEl(outDoc, 'vProd', item.prod.vProd));
    prodEl.appendChild(createEl(outDoc, 'cEANTrib', item.prod.cEANTrib || 'SEM GTIN'));
    prodEl.appendChild(createEl(outDoc, 'uTrib', item.prod.uTrib));
    prodEl.appendChild(createEl(outDoc, 'qTrib', item.prod.qTrib));
    prodEl.appendChild(createEl(outDoc, 'vUnTrib', item.prod.vUnTrib));
    appendIfNotEmpty(outDoc, prodEl, 'vFrete', item.prod.vFrete);
    appendIfNotEmpty(outDoc, prodEl, 'vSeg', item.prod.vSeg);
    appendIfNotEmpty(outDoc, prodEl, 'vDesc', item.prod.vDesc);
    appendIfNotEmpty(outDoc, prodEl, 'vOutro', item.prod.vOutro);
    prodEl.appendChild(createEl(outDoc, 'indTot', item.prod.indTot || '1'));

    for (const di of item.prod.DI) {
      if (!di.nDI.trim()) continue;
      const diEl = createEl(outDoc, 'DI');
      diEl.appendChild(createEl(outDoc, 'nDI', di.nDI));
      diEl.appendChild(createEl(outDoc, 'dDI', di.dDI));
      diEl.appendChild(createEl(outDoc, 'xLocDesemb', di.xLocDesemb));
      diEl.appendChild(createEl(outDoc, 'UFDesemb', di.UFDesemb));
      diEl.appendChild(createEl(outDoc, 'dDesemb', di.dDesemb));
      diEl.appendChild(createEl(outDoc, 'tpViaTransp', di.tpViaTransp || '1'));
      appendIfNotEmpty(outDoc, diEl, 'vAFRMM', di.vAFRMM);
      diEl.appendChild(createEl(outDoc, 'tpIntermedio', di.tpIntermedio || '1'));
      appendIfNotEmpty(outDoc, diEl, 'CNPJ', di.CNPJ);
      appendIfNotEmpty(outDoc, diEl, 'UFTerceiro', di.UFTerceiro);
      appendIfNotEmpty(outDoc, diEl, 'cExportador', di.cExportador);
      for (const adi of di.adi) {
        const adiEl = createEl(outDoc, 'adi');
        adiEl.appendChild(createEl(outDoc, 'nAdicao', adi.nAdicao));
        adiEl.appendChild(createEl(outDoc, 'nSeqAdic', adi.nSeqAdic));
        adiEl.appendChild(createEl(outDoc, 'cFabricante', adi.cFabricante));
        appendIfNotEmpty(outDoc, adiEl, 'vDescDI', adi.vDescDI);
        appendIfNotEmpty(outDoc, adiEl, 'nDraw', adi.nDraw);
        diEl.appendChild(adiEl);
      }
      prodEl.appendChild(diEl);
    }

    appendIfNotEmpty(outDoc, prodEl, 'xPed', item.prod.xPed);
    appendIfNotEmpty(outDoc, prodEl, 'nItemPed', item.prod.nItemPed);
    appendIfNotEmpty(outDoc, prodEl, 'nFCI', item.prod.nFCI);

    for (const extraProdTag of ['detExport', 'rastro', 'veicProd', 'med', 'arma', 'comb', 'nRECOPI']) {
      for (const node of childrenByLocalName(baseProd, extraProdTag)) {
        prodEl.appendChild(outDoc.importNode(node, true));
      }
    }

    detEl.appendChild(prodEl);

    // imposto
    const impEl = createEl(outDoc, 'imposto');
    appendIfNotEmpty(outDoc, impEl, 'vTotTrib', item.imposto.vTotTrib);
    impEl.appendChild(buildIcmsElement(outDoc, item.imposto.ICMS));

    if (item.imposto.IPI.presente) {
      const ipiEl = createEl(outDoc, 'IPI');
      appendIfNotEmpty(outDoc, ipiEl, 'CNPJProd', item.imposto.IPI.CNPJProd);
      appendIfNotEmpty(outDoc, ipiEl, 'cSelo', item.imposto.IPI.cSelo);
      appendIfNotEmpty(outDoc, ipiEl, 'qSelo', item.imposto.IPI.qSelo);
      ipiEl.appendChild(createEl(outDoc, 'cEnq', item.imposto.IPI.cEnq || '999'));
      if (item.imposto.IPI.grupo === 'IPITrib') {
        const tribEl = createEl(outDoc, 'IPITrib');
        tribEl.appendChild(createEl(outDoc, 'CST', item.imposto.IPI.CST || '50'));
        if (item.imposto.IPI.qUnid.trim() !== '') {
          tribEl.appendChild(createEl(outDoc, 'qUnid', item.imposto.IPI.qUnid));
          tribEl.appendChild(createEl(outDoc, 'vUnid', item.imposto.IPI.vUnid || '0.0000'));
        } else {
          tribEl.appendChild(createEl(outDoc, 'vBC', item.imposto.IPI.vBC || '0.00'));
          tribEl.appendChild(createEl(outDoc, 'pIPI', item.imposto.IPI.pIPI || '0.00'));
        }
        tribEl.appendChild(createEl(outDoc, 'vIPI', item.imposto.IPI.vIPI || '0.00'));
        ipiEl.appendChild(tribEl);
      } else {
        const ntEl = createEl(outDoc, 'IPINT');
        ntEl.appendChild(createEl(outDoc, 'CST', item.imposto.IPI.CST || '52'));
        ipiEl.appendChild(ntEl);
      }
      impEl.appendChild(ipiEl);
    }

    if (item.imposto.II.presente) {
      const iiEl = createEl(outDoc, 'II');
      iiEl.appendChild(createEl(outDoc, 'vBC', item.imposto.II.vBC || '0.00'));
      iiEl.appendChild(createEl(outDoc, 'vDespAdu', item.imposto.II.vDespAdu || '0.00'));
      iiEl.appendChild(createEl(outDoc, 'vII', item.imposto.II.vII || '0.00'));
      iiEl.appendChild(createEl(outDoc, 'vIOF', item.imposto.II.vIOF || '0.00'));
      impEl.appendChild(iiEl);
    }

    impEl.appendChild(buildPisCofinsElement(outDoc, 'PIS', item.imposto.PIS));
    const pisSt = firstChildByLocalName(baseImposto, 'PISST');
    if (pisSt) impEl.appendChild(outDoc.importNode(pisSt, true));

    impEl.appendChild(buildPisCofinsElement(outDoc, 'COFINS', item.imposto.COFINS));
    const cofinsSt = firstChildByLocalName(baseImposto, 'COFINSST');
    if (cofinsSt) impEl.appendChild(outDoc.importNode(cofinsSt, true));

    if (item.imposto.ICMSUFDest.presente) {
      const difal = createEl(outDoc, 'ICMSUFDest');
      difal.appendChild(createEl(outDoc, 'vBCUFDest', item.imposto.ICMSUFDest.vBCUFDest || '0.00'));
      appendIfNotEmpty(outDoc, difal, 'vBCFCPUFDest', item.imposto.ICMSUFDest.vBCFCPUFDest);
      appendIfNotEmpty(outDoc, difal, 'pFCPUFDest', item.imposto.ICMSUFDest.pFCPUFDest);
      difal.appendChild(createEl(outDoc, 'pICMSUFDest', item.imposto.ICMSUFDest.pICMSUFDest || '0.00'));
      difal.appendChild(createEl(outDoc, 'pICMSInter', item.imposto.ICMSUFDest.pICMSInter || '0.00'));
      difal.appendChild(createEl(outDoc, 'pICMSInterPart', item.imposto.ICMSUFDest.pICMSInterPart || '100.00'));
      appendIfNotEmpty(outDoc, difal, 'vFCPUFDest', item.imposto.ICMSUFDest.vFCPUFDest);
      difal.appendChild(createEl(outDoc, 'vICMSUFDest', item.imposto.ICMSUFDest.vICMSUFDest || '0.00'));
      difal.appendChild(createEl(outDoc, 'vICMSUFRemet', item.imposto.ICMSUFDest.vICMSUFRemet || '0.00'));
      impEl.appendChild(difal);
    }

    if (item.imposto.IS.presente) {
      const isEl = createEl(outDoc, 'IS');
      isEl.appendChild(createEl(outDoc, 'CSTIS', item.imposto.IS.CSTIS));
      isEl.appendChild(createEl(outDoc, 'cClassTribIS', item.imposto.IS.cClassTribIS));
      appendIfNotEmpty(outDoc, isEl, 'vBCIS', item.imposto.IS.vBCIS);
      appendIfNotEmpty(outDoc, isEl, 'pIS', item.imposto.IS.pIS);
      appendIfNotEmpty(outDoc, isEl, 'vIS', item.imposto.IS.vIS);
      impEl.appendChild(isEl);
    }

    if (item.imposto.IBSCBS.presente) {
      const cstIbsCbs = (item.imposto.IBSCBS.CST || '000').trim();
      const baseIbsCbs = firstChildByLocalName(baseImposto, 'IBSCBS');
      const ibsEl = createEl(outDoc, 'IBSCBS');
      ibsEl.appendChild(createEl(outDoc, 'CST', cstIbsCbs));
      ibsEl.appendChild(createEl(outDoc, 'cClassTrib', item.imposto.IBSCBS.cClassTrib || '000001'));

      const indDoacao = firstChildByLocalName(baseIbsCbs, 'indDoacao');
      if (indDoacao) ibsEl.appendChild(outDoc.importNode(indDoacao, true));

      if (cstPermiteGIbsCbs(cstIbsCbs)) {
        const baseGIbsCbs = firstChildByLocalName(baseIbsCbs, 'gIBSCBS');
        const baseGIbsUf = firstChildByLocalName(baseGIbsCbs, 'gIBSUF');
        const baseGIbsMun = firstChildByLocalName(baseGIbsCbs, 'gIBSMun');
        const baseGCbs = firstChildByLocalName(baseGIbsCbs, 'gCBS');

        const gIbsCbsEl = createEl(outDoc, 'gIBSCBS');
        gIbsCbsEl.appendChild(createEl(outDoc, 'vBC', item.imposto.IBSCBS.vBC || '0.00'));

        const gIbsUfEl = createEl(outDoc, 'gIBSUF');
        gIbsUfEl.appendChild(createEl(outDoc, 'pIBSUF', item.imposto.IBSCBS.pIBSUF || '0.00'));
        for (const extraTag of ['gDif', 'gDevTrib', 'gRed']) {
          const extraNode = firstChildByLocalName(baseGIbsUf, extraTag);
          if (extraNode) gIbsUfEl.appendChild(outDoc.importNode(extraNode, true));
        }
        gIbsUfEl.appendChild(createEl(outDoc, 'vIBSUF', item.imposto.IBSCBS.vIBSUF || '0.00'));
        gIbsCbsEl.appendChild(gIbsUfEl);

        const gIbsMunEl = createEl(outDoc, 'gIBSMun');
        gIbsMunEl.appendChild(createEl(outDoc, 'pIBSMun', item.imposto.IBSCBS.pIBSMun || '0.00'));
        for (const extraTag of ['gDif', 'gDevTrib', 'gRed']) {
          const extraNode = firstChildByLocalName(baseGIbsMun, extraTag);
          if (extraNode) gIbsMunEl.appendChild(outDoc.importNode(extraNode, true));
        }
        gIbsMunEl.appendChild(createEl(outDoc, 'vIBSMun', item.imposto.IBSCBS.vIBSMun || '0.00'));
        gIbsCbsEl.appendChild(gIbsMunEl);

        gIbsCbsEl.appendChild(createEl(outDoc, 'vIBS', item.imposto.IBSCBS.vIBS || '0.00'));

        const gCbsEl = createEl(outDoc, 'gCBS');
        gCbsEl.appendChild(createEl(outDoc, 'pCBS', item.imposto.IBSCBS.pCBS || '0.00'));
        for (const extraTag of ['gDif', 'gDevTrib', 'gRed']) {
          const extraNode = firstChildByLocalName(baseGCbs, extraTag);
          if (extraNode) gCbsEl.appendChild(outDoc.importNode(extraNode, true));
        }
        gCbsEl.appendChild(createEl(outDoc, 'vCBS', item.imposto.IBSCBS.vCBS || '0.00'));
        gIbsCbsEl.appendChild(gCbsEl);

        for (const extraGroupTag of ['gTribRegular', 'gTribCompraGov']) {
          const extraGroup = firstChildByLocalName(baseGIbsCbs, extraGroupTag);
          if (extraGroup) gIbsCbsEl.appendChild(outDoc.importNode(extraGroup, true));
        }

        ibsEl.appendChild(gIbsCbsEl);

        const gCredPresOper = firstChildByLocalName(baseIbsCbs, 'gCredPresOper');
        if (gCredPresOper) ibsEl.appendChild(outDoc.importNode(gCredPresOper, true));
      } else {
        const grupoPorCst: Record<string, string> = {
          '410': 'gEstornoCred',
          '620': 'gIBSCBSMono',
          '800': 'gTransfCred',
          '810': 'gCredPresIBSZFM',
          '811': 'gAjusteCompet',
        };
        const grupoTag = grupoPorCst[cstIbsCbs];
        if (grupoTag) {
          const grupoNode = firstChildByLocalName(baseIbsCbs, grupoTag);
          if (grupoNode) ibsEl.appendChild(outDoc.importNode(grupoNode, true));
        }
      }

      impEl.appendChild(ibsEl);
    }

    detEl.appendChild(impEl);

    if (item.impostoDevol.presente) {
      const impDevolEl = createEl(outDoc, 'impostoDevol');
      impDevolEl.appendChild(createEl(outDoc, 'pDevol', item.impostoDevol.pDevol || '0.00'));
      const ipiDevEl = createEl(outDoc, 'IPI');
      ipiDevEl.appendChild(createEl(outDoc, 'vIPIDevol', item.impostoDevol.vIPIDevol || '0.00'));
      impDevolEl.appendChild(ipiDevEl);
      detEl.appendChild(impDevolEl);
    }

    appendIfNotEmpty(outDoc, detEl, 'infAdProd', item.infAdProd);

    if (item.DFeReferenciado.presente && item.DFeReferenciado.chaveAcesso.trim() !== '') {
      const dfeEl = createEl(outDoc, 'DFeReferenciado');
      dfeEl.appendChild(createEl(outDoc, 'chaveAcesso', item.DFeReferenciado.chaveAcesso.trim()));
      appendIfNotEmpty(outDoc, dfeEl, 'nItem', item.DFeReferenciado.nItem);
      detEl.appendChild(dfeEl);
    }

    outInfNFe.appendChild(detEl);
  });

  // 6. total
  const totalEl = createEl(outDoc, 'total');
  const t = model.total.ICMSTot;
  const icmsTotEl = createEl(outDoc, 'ICMSTot');
  icmsTotEl.appendChild(createEl(outDoc, 'vBC', t.vBC || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vICMS', t.vICMS || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vICMSDeson', t.vICMSDeson || '0.00'));
  appendIfNotEmpty(outDoc, icmsTotEl, 'vFCPUFDest', t.vFCPUFDest);
  appendIfNotEmpty(outDoc, icmsTotEl, 'vICMSUFDest', t.vICMSUFDest);
  appendIfNotEmpty(outDoc, icmsTotEl, 'vICMSUFRemet', t.vICMSUFRemet);
  icmsTotEl.appendChild(createEl(outDoc, 'vFCP', t.vFCP || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vBCST', t.vBCST || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vST', t.vST || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vFCPST', t.vFCPST || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vFCPSTRet', t.vFCPSTRet || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vProd', t.vProd || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vFrete', t.vFrete || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vSeg', t.vSeg || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vDesc', t.vDesc || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vII', t.vII || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vIPI', t.vIPI || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vIPIDevol', t.vIPIDevol || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vPIS', t.vPIS || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vCOFINS', t.vCOFINS || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vOutro', t.vOutro || '0.00'));
  icmsTotEl.appendChild(createEl(outDoc, 'vNF', t.vNF || '0.00'));
  appendIfNotEmpty(outDoc, icmsTotEl, 'vTotTrib', t.vTotTrib);
  totalEl.appendChild(icmsTotEl);

  const baseTotal = firstChildByLocalName(baseInfNFe, 'total');
  for (const extraTotalTag of ['ISSQNtot', 'retTrib', 'ISTot']) {
    const extraEl = firstChildByLocalName(baseTotal, extraTotalTag);
    if (extraEl) totalEl.appendChild(outDoc.importNode(extraEl, true));
  }

  if (model.total.IBSCBSTot.presente) {
    const ibs = model.total.IBSCBSTot;
    const ibsTot = createEl(outDoc, 'IBSCBSTot');
    ibsTot.appendChild(createEl(outDoc, 'vBCIBSCBS', ibs.vBCIBSCBS || '0.00'));

    const gIbs = createEl(outDoc, 'gIBS');
    const gUf = createEl(outDoc, 'gIBSUF');
    gUf.appendChild(createEl(outDoc, 'vDif', ibs.gIBSUF_vDif || '0.00'));
    gUf.appendChild(createEl(outDoc, 'vDevTrib', ibs.gIBSUF_vDevTrib || '0.00'));
    gUf.appendChild(createEl(outDoc, 'vIBSUF', ibs.gIBSUF_vIBSUF || '0.00'));
    gIbs.appendChild(gUf);

    const gMun = createEl(outDoc, 'gIBSMun');
    gMun.appendChild(createEl(outDoc, 'vDif', ibs.gIBSMun_vDif || '0.00'));
    gMun.appendChild(createEl(outDoc, 'vDevTrib', ibs.gIBSMun_vDevTrib || '0.00'));
    gMun.appendChild(createEl(outDoc, 'vIBSMun', ibs.gIBSMun_vIBSMun || '0.00'));
    gIbs.appendChild(gMun);

    gIbs.appendChild(createEl(outDoc, 'vIBS', ibs.vIBS || '0.00'));
    gIbs.appendChild(createEl(outDoc, 'vCredPres', ibs.gIBS_vCredPres || '0.00'));
    gIbs.appendChild(createEl(outDoc, 'vCredPresCondSus', ibs.gIBS_vCredPresCondSus || '0.00'));
    ibsTot.appendChild(gIbs);

    const gCbs = createEl(outDoc, 'gCBS');
    gCbs.appendChild(createEl(outDoc, 'vDif', ibs.gCBS_vDif || '0.00'));
    gCbs.appendChild(createEl(outDoc, 'vDevTrib', ibs.gCBS_vDevTrib || '0.00'));
    gCbs.appendChild(createEl(outDoc, 'vCBS', ibs.gCBS_vCBS || '0.00'));
    gCbs.appendChild(createEl(outDoc, 'vCredPres', ibs.gCBS_vCredPres || '0.00'));
    gCbs.appendChild(createEl(outDoc, 'vCredPresCondSus', ibs.gCBS_vCredPresCondSus || '0.00'));
    ibsTot.appendChild(gCbs);

    totalEl.appendChild(ibsTot);
  }

  appendIfNotEmpty(outDoc, totalEl, 'vNFTot', model.total.vNFTot);
  outInfNFe.appendChild(totalEl);

  // 7. transp
  const transpEl = createEl(outDoc, 'transp');
  transpEl.appendChild(createEl(outDoc, 'modFrete', model.transp.modFrete || '9'));
  if (model.transp.transportaPresente) {
    const tEl = createEl(outDoc, 'transporta');
    appendIfNotEmpty(outDoc, tEl, model.transp.transportaTipoDoc, model.transp.transportaDoc);
    appendIfNotEmpty(outDoc, tEl, 'xNome', model.transp.transportaNome);
    appendIfNotEmpty(outDoc, tEl, 'IE', model.transp.transportaIE);
    appendIfNotEmpty(outDoc, tEl, 'xEnder', model.transp.transportaEnder);
    appendIfNotEmpty(outDoc, tEl, 'xMun', model.transp.transportaMun);
    appendIfNotEmpty(outDoc, tEl, 'UF', model.transp.transportaUF);
    transpEl.appendChild(tEl);
  }
  if (model.transp.veicPresente && model.transp.veicPlaca.trim() !== '') {
    const vEl = createEl(outDoc, 'veicTransp');
    vEl.appendChild(createEl(outDoc, 'placa', model.transp.veicPlaca));
    vEl.appendChild(createEl(outDoc, 'UF', model.transp.veicUF));
    appendIfNotEmpty(outDoc, vEl, 'RNTC', model.transp.veicRNTC);
    transpEl.appendChild(vEl);
  }
  for (const vol of model.transp.vol) {
    const volEl = createEl(outDoc, 'vol');
    appendIfNotEmpty(outDoc, volEl, 'qVol', vol.qVol);
    appendIfNotEmpty(outDoc, volEl, 'esp', vol.esp);
    appendIfNotEmpty(outDoc, volEl, 'marca', vol.marca);
    appendIfNotEmpty(outDoc, volEl, 'nVol', vol.nVol);
    appendIfNotEmpty(outDoc, volEl, 'pesoL', vol.pesoL);
    appendIfNotEmpty(outDoc, volEl, 'pesoB', vol.pesoB);
    transpEl.appendChild(volEl);
  }
  outInfNFe.appendChild(transpEl);

  // 8. cobr
  if (model.cobr.presente) {
    const cobrEl = createEl(outDoc, 'cobr');
    if (model.cobr.nFat.trim() !== '' || model.cobr.vLiq.trim() !== '') {
      const fatEl = createEl(outDoc, 'fat');
      appendIfNotEmpty(outDoc, fatEl, 'nFat', model.cobr.nFat);
      appendIfNotEmpty(outDoc, fatEl, 'vOrig', model.cobr.vOrig);
      appendIfNotEmpty(outDoc, fatEl, 'vDesc', model.cobr.vDesc);
      appendIfNotEmpty(outDoc, fatEl, 'vLiq', model.cobr.vLiq);
      cobrEl.appendChild(fatEl);
    }
    for (const dup of model.cobr.dup) {
      const dupEl = createEl(outDoc, 'dup');
      appendIfNotEmpty(outDoc, dupEl, 'nDup', dup.nDup);
      appendIfNotEmpty(outDoc, dupEl, 'dVenc', dup.dVenc);
      appendIfNotEmpty(outDoc, dupEl, 'vDup', dup.vDup);
      cobrEl.appendChild(dupEl);
    }
    outInfNFe.appendChild(cobrEl);
  }

  // 9. pag
  const pagEl = createEl(outDoc, 'pag');
  for (const dp of model.pag.detPag) {
    const dpEl = createEl(outDoc, 'detPag');
    appendIfNotEmpty(outDoc, dpEl, 'indPag', dp.indPag);
    dpEl.appendChild(createEl(outDoc, 'tPag', dp.tPag || '90'));
    appendIfNotEmpty(outDoc, dpEl, 'xPag', dp.xPag);
    dpEl.appendChild(createEl(outDoc, 'vPag', dp.vPag || '0.00'));
    pagEl.appendChild(dpEl);
  }
  appendIfNotEmpty(outDoc, pagEl, 'vTroco', model.pag.vTroco);
  outInfNFe.appendChild(pagEl);

  // 10. infAdic
  const baseInfAdic = firstChildByLocalName(baseInfNFe, 'infAdic');
  const hasObsCont = childrenByLocalName(baseInfAdic, 'obsCont').length > 0;
  if (model.infAdic.infAdFisco.trim() !== '' || model.infAdic.infCpl.trim() !== '' || hasObsCont) {
    const infAdicEl = createEl(outDoc, 'infAdic');
    appendIfNotEmpty(outDoc, infAdicEl, 'infAdFisco', model.infAdic.infAdFisco);
    appendIfNotEmpty(outDoc, infAdicEl, 'infCpl', model.infAdic.infCpl);
    for (const extra of ['obsCont', 'obsFisco', 'procRef']) {
      for (const n of childrenByLocalName(baseInfAdic, extra)) {
        infAdicEl.appendChild(outDoc.importNode(n, true));
      }
    }
    outInfNFe.appendChild(infAdicEl);
  }

  // 11. exporta / compra / cana
  if (model.exporta.presente) {
    const expEl = createEl(outDoc, 'exporta');
    expEl.appendChild(createEl(outDoc, 'UFSaidaPais', model.exporta.UFSaidaPais));
    expEl.appendChild(createEl(outDoc, 'xLocExporta', model.exporta.xLocExporta));
    appendIfNotEmpty(outDoc, expEl, 'xLocDespacho', model.exporta.xLocDespacho);
    outInfNFe.appendChild(expEl);
  }

  for (const extraTailTag of ['compra', 'cana', 'infRespTec']) {
    const extraTail = firstChildByLocalName(baseInfNFe, extraTailTag);
    if (extraTail) outInfNFe.appendChild(outDoc.importNode(extraTail, true));
  }

  outNFe.appendChild(outInfNFe);
  const rawXml = new XMLSerializer().serializeToString(outDoc);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${formatXmlPretty(rawXml)}`;
}

// ---------------------------------------------------------------------------
// Auxiliares de cálculo (Chave e Totais)
// ---------------------------------------------------------------------------

function toNum(val: string): number {
  const normalized = String(val || '').replace(',', '.').trim();
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function fmt2(n: number): string {
  return n.toFixed(2);
}

export function recalcularChaveNFe(model: NFeXmlDocumentModel): NFeXmlDocumentModel {
  const cUF = model.ide.cUF.replace(/\D/g, '').padStart(2, '0').slice(0, 2);
  const dhEmi = model.ide.dhEmi || '';
  const aammMatch = /^(\d{4})-(\d{2})/.exec(dhEmi);
  const aamm = aammMatch ? `${aammMatch[1].slice(2)}${aammMatch[2]}` : '0000';
  const cnpj = model.emit.documento.replace(/\D/g, '').padStart(14, '0').slice(0, 14);
  const mod = (model.ide.mod || '55').replace(/\D/g, '').padStart(2, '0').slice(0, 2);
  const serie = model.ide.serie.replace(/\D/g, '').padStart(3, '0').slice(0, 3);
  const nNF = model.ide.nNF.replace(/\D/g, '').padStart(9, '0').slice(0, 9);
  const tpEmis = (model.ide.tpEmis || '1').replace(/\D/g, '').slice(0, 1) || '1';
  const cNF = model.ide.cNF.replace(/\D/g, '').padStart(8, '0').slice(0, 8);

  const base43 = `${cUF}${aamm}${cnpj}${mod}${serie}${nNF}${tpEmis}${cNF}`;
  if (base43.length !== 43) return model;

  let soma = 0;
  let fator = 2;
  for (let i = base43.length - 1; i >= 0; i -= 1) {
    soma += Number(base43[i]) * fator;
    fator = fator === 9 ? 2 : fator + 1;
  }
  const resto = soma % 11;
  const dv = String(resto < 2 ? 0 : 11 - resto);
  const chave44 = `${base43}${dv}`;

  return {
    ...model,
    idInfNFe: `NFe${chave44}`,
    ide: {
      ...model.ide,
      cDV: dv,
    },
  };
}

export function recalcularTotaisNFe(model: NFeXmlDocumentModel): NFeXmlDocumentModel {
  let vBC = 0;
  let vICMS = 0;
  let vICMSDeson = 0;
  let vICMSDesonDed = 0;
  let vFCPUFDest = 0;
  let vICMSUFDest = 0;
  let vICMSUFRemet = 0;
  let vFCP = 0;
  let vBCST = 0;
  let vST = 0;
  let vFCPST = 0;
  let vFCPSTRet = 0;
  let vProd = 0;
  let vFrete = 0;
  let vSeg = 0;
  let vDesc = 0;
  let vII = 0;
  let vIPI = 0;
  let vIPIDevol = 0;
  let vPIS = 0;
  let vCOFINS = 0;
  let vOutro = 0;
  let vTotTrib = 0;

  let vBCIBSCBS = 0;
  let vIBSUF = 0;
  let vIBSMun = 0;
  let vIBS = 0;
  let vCBS = 0;
  let vIS = 0;

  for (const item of model.det) {
    const indTot = item.prod.indTot !== '0';
    if (indTot) {
      vProd += toNum(item.prod.vProd);
    }
    vFrete += toNum(item.prod.vFrete);
    vSeg += toNum(item.prod.vSeg);
    vDesc += toNum(item.prod.vDesc);
    vOutro += toNum(item.prod.vOutro);

    const icms = item.imposto.ICMS;
    vBC += toNum(icms.vBC);
    vICMS += toNum(icms.vICMS);
    const deson = toNum(icms.vICMSDeson);
    vICMSDeson += deson;
    if (icms.indDeduzDeson === '1' || icms.indDeduzDeson === '') {
      vICMSDesonDed += deson;
    }
    vFCP += toNum(icms.vFCP);
    vBCST += toNum(icms.vBCST);
    vST += toNum(icms.vICMSST);
    vFCPST += toNum(icms.vFCPST);
    vFCPSTRet += toNum(icms.vFCPSTRet);

    if (item.imposto.II.presente) vII += toNum(item.imposto.II.vII);
    if (item.imposto.IPI.presente && item.imposto.IPI.grupo === 'IPITrib') vIPI += toNum(item.imposto.IPI.vIPI);
    if (item.impostoDevol.presente) vIPIDevol += toNum(item.impostoDevol.vIPIDevol);

    vPIS += toNum(item.imposto.PIS.vValor);
    vCOFINS += toNum(item.imposto.COFINS.vValor);
    vTotTrib += toNum(item.imposto.vTotTrib);

    if (item.imposto.ICMSUFDest.presente) {
      vFCPUFDest += toNum(item.imposto.ICMSUFDest.vFCPUFDest);
      vICMSUFDest += toNum(item.imposto.ICMSUFDest.vICMSUFDest);
      vICMSUFRemet += toNum(item.imposto.ICMSUFDest.vICMSUFRemet);
    }

    if (item.imposto.IBSCBS.presente && cstPermiteGIbsCbs(item.imposto.IBSCBS.CST)) {
      vBCIBSCBS += toNum(item.imposto.IBSCBS.vBC);
      vIBSUF += toNum(item.imposto.IBSCBS.vIBSUF);
      vIBSMun += toNum(item.imposto.IBSCBS.vIBSMun);
      vIBS += toNum(item.imposto.IBSCBS.vIBS);
      vCBS += toNum(item.imposto.IBSCBS.vCBS);
    }
    if (item.imposto.IS.presente) {
      vIS += toNum(item.imposto.IS.vIS);
    }
  }

  const vNF = Math.max(0, vProd - vDesc - vICMSDesonDed + vST + vFCPST + vFrete + vSeg + vOutro + vII + vIPI + vIPIDevol);
  const temIbsTot = model.total.IBSCBSTot.presente;
  const vNFTotNum = temIbsTot ? vNF + vIBS + vCBS + vIS : vNF;

  return {
    ...model,
    total: {
      ICMSTot: {
        ...model.total.ICMSTot,
        vBC: fmt2(vBC),
        vICMS: fmt2(vICMS),
        vICMSDeson: fmt2(vICMSDeson),
        vFCPUFDest: model.total.ICMSTot.vFCPUFDest || vFCPUFDest > 0 ? fmt2(vFCPUFDest) : '',
        vICMSUFDest: model.total.ICMSTot.vICMSUFDest || vICMSUFDest > 0 ? fmt2(vICMSUFDest) : '',
        vICMSUFRemet: model.total.ICMSTot.vICMSUFRemet || vICMSUFRemet > 0 ? fmt2(vICMSUFRemet) : '',
        vFCP: fmt2(vFCP),
        vBCST: fmt2(vBCST),
        vST: fmt2(vST),
        vFCPST: fmt2(vFCPST),
        vFCPSTRet: fmt2(vFCPSTRet),
        vProd: fmt2(vProd),
        vFrete: fmt2(vFrete),
        vSeg: fmt2(vSeg),
        vDesc: fmt2(vDesc),
        vII: fmt2(vII),
        vIPI: fmt2(vIPI),
        vIPIDevol: fmt2(vIPIDevol),
        vPIS: fmt2(vPIS),
        vCOFINS: fmt2(vCOFINS),
        vOutro: fmt2(vOutro),
        vNF: fmt2(vNF),
        vTotTrib: vTotTrib > 0 || model.total.ICMSTot.vTotTrib !== '' ? fmt2(vTotTrib) : '',
      },
      IBSCBSTot: temIbsTot
        ? {
            ...model.total.IBSCBSTot,
            vBCIBSCBS: fmt2(vBCIBSCBS),
            gIBSUF_vIBSUF: fmt2(vIBSUF),
            gIBSMun_vIBSMun: fmt2(vIBSMun),
            vIBS: fmt2(vIBS),
            gCBS_vCBS: fmt2(vCBS),
          }
        : model.total.IBSCBSTot,
      vNFTot: temIbsTot || model.total.vNFTot !== '' ? fmt2(vNFTotNum) : '',
    },
  };
}
