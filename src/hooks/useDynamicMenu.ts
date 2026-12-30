import { useEffect, useState } from 'react';
import type { MenuItem } from '../types/menu';
import { obterUsuariosTransacoesSistemaCall } from '../services/apiCalls';
import { GlobalConfig } from '../services/globalConfig';

const menuConfigs = [
  { id: 'dashboards', title: 'Dashboards', icon: 'stats-chart-outline', code: 'DSB' },
  { id: 'ativo-fixo', title: 'Ativo Fixo', icon: 'albums-outline', code: 'ATV' },
  { id: 'basico', title: 'Básico', icon: 'list-outline', code: 'BAS' },
  { id: 'compras', title: 'Compras', icon: 'bag-handle-outline', code: 'COM' },
  { id: 'contabilidade', title: 'Contabilidade', icon: 'calculator-outline', code: 'CTB' },
  { id: 'custo', title: 'Custo', icon: 'cash-outline', code: 'CST' },
  { id: 'engenharia', title: 'Engenharia', icon: 'construct-outline', code: 'ENG' },
  { id: 'financeiro', title: 'Financeiro', icon: 'wallet-outline', code: 'FIN' },
  { id: 'fiscal', title: 'Fiscal', icon: 'document-text-outline', code: 'FIS' },
  { id: 'documentos-fiscais', title: 'Documentos Fiscais', icon: 'document-text-outline', code: 'DOC' },
  { id: 'manutencao', title: 'Manutenção', icon: 'build-outline', code: 'MAN' },
  { id: 'pcp', title: 'PCP', icon: 'business-outline', code: 'PCP' },
  { id: 'qualidade', title: 'Qualidade', icon: 'checkmark-done-outline', code: 'QLD' },
  { id: 'servico', title: 'Serviço', icon: 'briefcase-outline', code: 'SER' },
  { id: 'vendas', title: 'Vendas', icon: 'cart-outline', code: 'VEN' },
  { id: 'seguranca', title: 'Segurança', icon: 'shield-checkmark-outline', code: 'SEG' },
];

const extractTransactionItems = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.transacoes)) return raw.transacoes;
  if (Array.isArray(raw?.data)) return raw.data;
  return [];
};

const hasTransactionCode = (items: any[], targetCode: string): boolean => {
  const normalizedTarget = targetCode.trim().toUpperCase();
  return items.some((item: any) => {
    const code = String(
      item?.codigo_Transacao ?? item?.Codigo_Transacao ?? item?.codigo_transacao ?? '',
    )
      .trim()
      .toUpperCase();
    return code === normalizedTarget;
  });
};

const normalizeDashboardTitle = (rawTitle: string) => {
  const sanitized = String(rawTitle || '')
    .replace(/^\s*dashboard\s*[-:/]?\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!sanitized) return 'Dashboard';
  return sanitized;
};

export const useDynamicMenu = () => {
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        setLoading(true);

        const baseUrl = GlobalConfig.getBaseUrl();
        const token = GlobalConfig.getJwToken();
        const usuario = GlobalConfig.getUsuario();

        if (!baseUrl || !token || !usuario) return;

        const loaded: MenuItem[] = [];

        for (const cfg of menuConfigs) {
          try {
            const resp = await obterUsuariosTransacoesSistemaCall(baseUrl, token, usuario, cfg.code, true);
            if (resp.succeeded && Array.isArray(resp.jsonBody)) {
              const subitems = resp.jsonBody.map((it: any) => {
                const transactionCode = String(
                  it?.codigo_Transacao ?? it?.Codigo_Transacao ?? it?.codigo_transacao ?? '',
                ).trim();
                const rawTitle = String(
                  it?.nome_Formulario ?? it?.Nome_Formulario ?? it?.nome_formulario ?? transactionCode,
                ).trim();
                const normalizedTitle = rawTitle.toLowerCase();
                const baseTitle =
                  transactionCode.toUpperCase() === 'CFG008' ||
                    normalizedTitle === 'sessoes qserpx' ||
                    normalizedTitle === 'sessões qserpx'
                    ? 'Sessões'
                    : rawTitle;

                const title = cfg.code === 'DSB' ? normalizeDashboardTitle(baseTitle) : baseTitle;

                return { title, transactionCode };
              });

              if (subitems.length > 0) {
                loaded.push({
                  id: cfg.id,
                  title: cfg.title,
                  icon: cfg.icon,
                  transactionCode: cfg.code,
                  subitems,
                });
              }
            }
          } catch {
            // manter fluxo robusto, mesmo se um módulo falhar
          }
        }

        if (!mounted) return;

        const nivel = GlobalConfig.getNivelUsuario() ?? 0;
        const cachedTransactions = GlobalConfig.getListaTransacaoUsuarioQSERPx();
        let possuiCfg010 = hasTransactionCode(cachedTransactions, 'CFG010');
        let possuiSeg001 = hasTransactionCode(cachedTransactions, 'SEG001');

        const precisaCfg010 = nivel < 9 && !possuiCfg010 && GlobalConfig.getTipoLicenca() !== 'Teste';
        const precisaSeg001 = nivel < 9 && !possuiSeg001;

        if (precisaCfg010 || precisaSeg001) {
          const checkTransacao = async (code: string): Promise<boolean> => {
            try {
              const resp = await obterUsuariosTransacoesSistemaCall(baseUrl, token, usuario, code, false);
              if (!resp.succeeded) return false;
              return hasTransactionCode(extractTransactionItems(resp.jsonBody ?? resp.data), code);
            } catch {
              return false;
            }
          };

          const [cfg010Ok, seg001Ok] = await Promise.all([
            precisaCfg010 ? checkTransacao('CFG010') : Promise.resolve(possuiCfg010),
            precisaSeg001 ? checkTransacao('SEG001') : Promise.resolve(possuiSeg001),
          ]);
          if (!mounted) return;
          possuiCfg010 = cfg010Ok;
          possuiSeg001 = seg001Ok;
        }

        if ((nivel >= 9 || possuiCfg010) && GlobalConfig.getTipoLicenca() !== 'Teste') {
          const qsAtualizaMenu: MenuItem = {
            id: 'qs-atualiza',
            title: 'QS Atualiza',
            icon: 'cloud-download-outline',
            transactionCode: 'QSA',
            subitems: [
              { title: 'Configuração URL', transactionCode: 'QSA001' },
              { title: 'Versões', transactionCode: 'QSA002' },
            ],
          };

          const alreadyHasQsAtualiza = loaded.some((item) => item.id === 'qs-atualiza');
          if (!alreadyHasQsAtualiza) {
            loaded.push(qsAtualizaMenu);
          }
        }

        if (nivel >= 9 || possuiSeg001) {
          const securitySubitems = [
            ...(nivel >= 9
              ? [
                  { title: 'Usuários', transactionCode: 'SEG001' },
                  { title: 'Tipo de Apontamento', transactionCode: 'SEG002' },
                  { title: 'Sessões', transactionCode: 'CFG008' },
                  { title: 'Parâmetros Gerais', transactionCode: 'CFG009' },
                  { title: 'Histórico de Alterações', transactionCode: 'CFG007' },
                ]
              : []),
            { title: 'Impressoras', transactionCode: 'BAS004' },
          ];

          const securityMenu: MenuItem = {
            id: 'seguranca',
            title: 'Segurança',
            icon: 'shield-checkmark-outline',
            transactionCode: 'SEG',
            subitems: securitySubitems,
          };

          const existingIndex = loaded.findIndex((item) => item.id === 'seguranca' || item.title === 'Segurança');
          if (existingIndex >= 0) {
            const existing = loaded[existingIndex];
            const merged = [...existing.subitems];
            for (const manual of securityMenu.subitems) {
              const hasManual = merged.some(
                (current) =>
                  String(current.transactionCode || '').trim().toUpperCase() ===
                  String(manual.transactionCode || '').trim().toUpperCase(),
              );
              if (!hasManual) merged.push(manual);
            }
            loaded[existingIndex] = { ...existing, subitems: merged };
          } else {
            loaded.push(securityMenu);
          }
        }

        const filteredByNivel =
          nivel >= 9
            ? loaded
            : loaded
              .map((item) => {
                const isSecurity = item.transactionCode === 'SEG' || item.title === 'Segurança';
                if (!isSecurity) return item;

                const subitems = item.subitems.filter((sub) => {
                  const code = String(sub.transactionCode || '').toUpperCase();
                  const title = String(sub.title || '').toLowerCase();
                  if (code === 'SEG001' || code === 'SEG002' || code === 'CFG008') return false;
                  if (
                    title.includes('usuario') ||
                    title.includes('sessao') ||
                    title.includes('sessoes') ||
                    title.includes('tipo apont')
                  ) {
                    return false;
                  }
                  return true;
                });

                return { ...item, subitems };
              })
              .filter((item) => item.subitems.length > 0);

        // Migra a transacao SER003 do modulo Servico para o novo modulo Documentos Fiscais.
        const menusComDocumentos = [...filteredByNivel];
        const servicoIndex = menusComDocumentos.findIndex((item) => item.id === 'servico' || item.transactionCode === 'SER');
        if (servicoIndex >= 0) {
          const servicoMenu = menusComDocumentos[servicoIndex];
          const fiscais = servicoMenu.subitems.filter((sub) => String(sub.transactionCode || '').toUpperCase() === 'SER003');

          if (fiscais.length > 0) {
            servicoMenu.subitems = servicoMenu.subitems.filter((sub) => String(sub.transactionCode || '').toUpperCase() !== 'SER003');

            if (servicoMenu.subitems.length === 0) {
              menusComDocumentos.splice(servicoIndex, 1);
            }

            const existingDocIndex = menusComDocumentos.findIndex(
              (item) => item.id === 'documentos-fiscais' || item.transactionCode === 'DOC',
            );

            if (existingDocIndex >= 0) {
              const existingDoc = menusComDocumentos[existingDocIndex];
              const mergedSubitems = [...existingDoc.subitems];
              for (const fiscalItem of fiscais) {
                const alreadyExists = mergedSubitems.some(
                  (sub) =>
                    String(sub.transactionCode || '').toUpperCase() ===
                    String(fiscalItem.transactionCode || '').toUpperCase(),
                );
                if (!alreadyExists) {
                  mergedSubitems.push(fiscalItem);
                }
              }
              menusComDocumentos[existingDocIndex] = { ...existingDoc, subitems: mergedSubitems };
            } else {
              const documentosMenu: MenuItem = {
                id: 'documentos-fiscais',
                title: 'Documentos Fiscais',
                icon: 'document-text-outline',
                transactionCode: 'DOC',
                subitems: fiscais,
              };

              const fiscalIndex = menusComDocumentos.findIndex((item) => item.id === 'fiscal' || item.transactionCode === 'FIS');
              if (fiscalIndex >= 0) {
                menusComDocumentos.splice(fiscalIndex + 1, 0, documentosMenu);
              } else {
                menusComDocumentos.push(documentosMenu);
              }
            }
          }
        }

        // Garante subitem Recebimento em Documentos Fiscais (ainda sem transacao obrigatoria no banco)
        const docIndex = menusComDocumentos.findIndex(
          (item) => item.id === 'documentos-fiscais' || item.transactionCode === 'DOC',
        );
        if (docIndex >= 0) {
          const docMenu = menusComDocumentos[docIndex];
          const hasRecebimento = docMenu.subitems.some(
            (sub) =>
              String(sub.transactionCode || '').toUpperCase() === 'DOC004' ||
              String(sub.title || '').trim().toLowerCase() === 'recebimento',
          );
          if (!hasRecebimento) {
            menusComDocumentos[docIndex] = {
              ...docMenu,
              subitems: [...docMenu.subitems, { title: 'Recebimento', transactionCode: 'DOC004' }],
            };
          }
        } else {
          const fiscalIdx = menusComDocumentos.findIndex((item) => item.id === 'fiscal' || item.transactionCode === 'FIS');
          const novoDoc: MenuItem = {
            id: 'documentos-fiscais',
            title: 'Documentos Fiscais',
            icon: 'document-text-outline',
            transactionCode: 'DOC',
            subitems: [{ title: 'Recebimento', transactionCode: 'DOC004' }],
          };
          if (fiscalIdx >= 0) {
            menusComDocumentos.splice(fiscalIdx + 1, 0, novoDoc);
          } else {
            menusComDocumentos.push(novoDoc);
          }
        }

        // Oculta a opção Almoxarifado (em desenvolvimento) e garante que BAS004/Impressoras fique apenas em Segurança
        const menusFiltrados = menusComDocumentos
          .map((menu) => ({
            ...menu,
            subitems: menu.subitems.filter((sub) => {
              const titleNorm = String(sub.title || '').trim().toLowerCase();
              const codeNorm = String(sub.transactionCode || '').trim().toUpperCase();
              if (titleNorm.includes('almoxarif') || codeNorm === 'ALM') return false;
              if (codeNorm === 'BAS004' && menu.id !== 'seguranca' && menu.transactionCode !== 'SEG') return false;
              return true;
            }),
          }))
          .filter((menu) => menu.subitems.length > 0);

        setMenus(menusFiltrados);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, []);

  return { menus, loading };
};
