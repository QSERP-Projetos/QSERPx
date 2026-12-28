import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { RequireAuth } from './RequireAuth';
import { ConfigPage } from '../pages/ConfigPage';
import { ConfigInicialPage } from '../pages/ConfigInicialPage';
import { LoginPage } from '../pages/LoginPage';
import { SelectCompanyPage } from '../pages/SelectCompanyPage';
import { HomePage } from '../pages/HomePage';
import { PedidoVendaPage } from '../features/vendas/pages/PedidoVendaPage';
import { PedidoVendaRepresentantesPage } from '../features/vendas/pages/PedidoVendaRepresentantesPage';
import { ApontamentoProducaoPage } from '../features/pcp/pages/ApontamentoProducaoPage';
import { ParadasMaquinaPage } from '../features/pcp/pages/ParadasMaquinaPage';
import { OrdensFabricacaoPage } from '../features/pcp/pages/OrdensFabricacaoPage';
import { PreparacaoMaquinaPage } from '../features/pcp/pages/PreparacaoMaquinaPage';
import { OrdensSeparacaoPage } from '../features/pcp/pages/OrdensSeparacaoPage';
import { SolicitacaoNfDiversaPage } from '../features/pcp/pages/SolicitacaoNfDiversaPage';
import { OrdensServicoPage } from '../features/servico/pages/OrdensServicoPage';
import { ApontamentoMaoObraPage } from '../features/servico/pages/ApontamentoMaoObraPage';
import { NotaFiscalServicoPage } from '../features/servico/pages/NotaFiscalServicoPage';
import { NotaFiscalAjustePage } from '../features/fiscal/pages/NotaFiscalAjustePage';
import { FaturamentoPage } from '../features/fiscal/pages/FaturamentoPage';
import { RecebimentoPage } from '../features/fiscal/pages/RecebimentoPage';
import { ApuracaoReformaTributariaPage } from '../features/fiscal/pages/ApuracaoReformaTributariaPage';
import { AtualizarAliquotasLotePage } from '../features/fiscal/pages/AtualizarAliquotasLotePage';
import { PedidoCompraLiberacaoPage } from '../features/compras/pages/PedidoCompraLiberacaoPage';
import { ClientesPage } from '../features/basico/pages/ClientesPage';
import { ServicosPage } from '../features/basico/pages/ServicosPage';
import { TributacaoMaterialPage } from '../features/basico/pages/TributacaoMaterialPage';
import { SessoesPage } from '../features/seguranca/pages/SessoesPage';
import { TipoApontamentoPage } from '../features/seguranca/pages/TipoApontamentoPage';
import { UsuariosPage } from '../features/seguranca/pages/UsuariosPage';
import { ParametrosGeraisPage } from '../features/seguranca/pages/ParametrosGeraisPage';
import { HistoricoAlteracoesPage } from '../features/seguranca/pages/HistoricoAlteracoesPage';
import { OrdensManutencaoPage } from '../features/manutencao/pages/OrdensManutencaoPage';
import { PlanejamentoManutencaoPage } from '../features/manutencao/pages/PlanejamentoManutencaoPage';
import { PlanosManutencaoPage } from '../features/manutencao/pages/PlanosManutencaoPage';
import { ManutencaoRotineiraPage } from '../features/manutencao/pages/ManutencaoRotineiraPage';
import { ConsultasManutencaoPage } from '../features/manutencao/pages/ConsultasManutencaoPage';
import { FichaInspecaoProcessoPage } from '../features/qualidade/pages/FichaInspecaoProcessoPage';
import { FichaInspecaoRecebimentoPage } from '../features/qualidade/pages/FichaInspecaoRecebimentoPage';
import { ContasReceberPage } from '../features/financeiro/pages/ContasReceberPage';
import { AnalisesCustoPage } from '../features/custo/pages/AnalisesCustoPage';
import { TaxasCustoPage } from '../features/custo/pages/TaxasCustoPage';
import { ImportacaoCustoPage } from '../features/custo/pages/ImportacaoCustoPage';
import { EstoqueCustoPage } from '../features/custo/pages/EstoqueCustoPage';
import { ConsultasCustoPage } from '../features/custo/pages/ConsultasCustoPage';
import { QsAtualizaPage } from '../features/qs-atualiza/pages/QsAtualizaPage';
import { VersoesPage } from '../features/qs-atualiza/pages/VersoesPage';
import { ImpressorasPage } from '../features/configuracoes/pages/ImpressorasPage';
import { AppShellLayout } from '../layouts/AppShellLayout';

const DashboardFinanceiroPage = lazy(() =>
  import('../features/dashboards/pages/DashboardFinanceiroPage').then((module) => ({
    default: module.DashboardFinanceiroPage,
  })),
);

const DashboardVendasPage = lazy(() =>
  import('../features/dashboards/pages/DashboardVendasPage').then((module) => ({
    default: module.DashboardVendasPage,
  })),
);

const DashboardPcpPage = lazy(() =>
  import('../features/dashboards/pages/DashboardPCPPage').then((module) => ({
    default: module.DashboardPCPPage,
  })),
);

const DashboardServicosPage = lazy(() =>
  import('../features/dashboards/pages/DashboardServicosPage').then((module) => ({
    default: module.DashboardServicosPage,
  })),
);

export function AppRouter() {
  return (
    <Routes>
      <Route path={ROUTES.root} element={<Navigate to={ROUTES.login} replace />} />
      <Route path={ROUTES.config} element={<ConfigPage />} />
      <Route path={ROUTES.configInicial} element={<ConfigInicialPage />} />
      <Route path={ROUTES.login} element={<LoginPage />} />
      <Route path={ROUTES.selectCompany} element={<SelectCompanyPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShellLayout />}>
          <Route path={ROUTES.home} element={<HomePage />} />
          <Route
            path={ROUTES.dashboardFinanceiro}
            element={
              <Suspense fallback={<p className="module-empty">Carregando dashboard financeiro...</p>}>
                <DashboardFinanceiroPage />
              </Suspense>
            }
          />
          <Route
            path={ROUTES.dashboardVendas}
            element={
              <Suspense fallback={<p className="module-empty">Carregando dashboard de vendas...</p>}>
                <DashboardVendasPage />
              </Suspense>
            }
          />
          <Route
            path={ROUTES.dashboardPcp}
            element={
              <Suspense fallback={<p className="module-empty">Carregando dashboard PCP...</p>}>
                <DashboardPcpPage />
              </Suspense>
            }
          />
          <Route
            path={ROUTES.dashboardServicos}
            element={
              <Suspense fallback={<p className="module-empty">Carregando dashboard de serviços...</p>}>
                <DashboardServicosPage />
              </Suspense>
            }
          />
          <Route path={ROUTES.pedidoVenda} element={<PedidoVendaPage />} />
          <Route path={ROUTES.pedidoVendaRepresentantes} element={<PedidoVendaRepresentantesPage />} />
          <Route path={ROUTES.pedidoVendaNovo} element={<Navigate to={ROUTES.pedidoVenda} replace />} />
          <Route path={`${ROUTES.pedidoVendaEditar}/:numPedido`} element={<Navigate to={ROUTES.pedidoVenda} replace />} />
          <Route path={ROUTES.pcpApontamentoProducao} element={<ApontamentoProducaoPage />} />
          <Route path={ROUTES.pcpParadasMaquina} element={<ParadasMaquinaPage />} />
          <Route path={ROUTES.pcpOrdensFabricacao} element={<OrdensFabricacaoPage />} />
          <Route path={ROUTES.pcpPreparacaoMaquina} element={<PreparacaoMaquinaPage />} />
          <Route path={ROUTES.pcpOrdensSeparacao} element={<OrdensSeparacaoPage />} />
          <Route path={ROUTES.pcpSolicitacaoNfDiversa} element={<SolicitacaoNfDiversaPage />} />
          <Route path={ROUTES.servicoOrdens} element={<OrdensServicoPage />} />
          <Route path={ROUTES.servicoApontamentoMaoObra} element={<ApontamentoMaoObraPage />} />
          <Route path={ROUTES.servicoNotaFiscal} element={<NotaFiscalServicoPage />} />
          <Route path={ROUTES.fiscalNotaAjuste} element={<NotaFiscalAjustePage />} />
          <Route path={ROUTES.fiscalFaturamento} element={<FaturamentoPage />} />
          <Route path={ROUTES.fiscalRecebimento} element={<RecebimentoPage />} />
          <Route path={ROUTES.fiscalApuracaoReformaTributaria} element={<ApuracaoReformaTributariaPage />} />
          <Route path={ROUTES.fiscalAliquotasLote} element={<AtualizarAliquotasLotePage />} />
          <Route path={ROUTES.comprasPedidoLiberacao} element={<PedidoCompraLiberacaoPage />} />
          <Route path={ROUTES.basicoClientes} element={<ClientesPage />} />
          <Route path={ROUTES.basicoServicos} element={<ServicosPage />} />
          <Route path={ROUTES.basicoAlmoxarifado} element={<Navigate to={ROUTES.home} replace />} />
          <Route path={ROUTES.basicoTributacaoMaterial} element={<TributacaoMaterialPage />} />
          <Route path={ROUTES.segurancaUsuarios} element={<UsuariosPage />} />
          <Route path={ROUTES.segurancaTipoApontamento} element={<TipoApontamentoPage />} />
          <Route path={ROUTES.segurancaSessoes} element={<SessoesPage />} />
          <Route path={ROUTES.segurancaParametrosGerais} element={<ParametrosGeraisPage />} />
          <Route path={ROUTES.segurancaHistoricoAlteracoes} element={<HistoricoAlteracoesPage />} />
          <Route path={ROUTES.manutencaoOrdens} element={<OrdensManutencaoPage />} />
          <Route path={ROUTES.manutencaoPlanejamento} element={<PlanejamentoManutencaoPage />} />
          <Route path={ROUTES.manutencaoPlanos} element={<PlanosManutencaoPage />} />
          <Route path={ROUTES.manutencaoRotineira} element={<ManutencaoRotineiraPage />} />
          <Route path={ROUTES.manutencaoConsultas} element={<ConsultasManutencaoPage />} />
          <Route path={ROUTES.qualidadeFichaProcesso} element={<FichaInspecaoProcessoPage />} />
          <Route path={ROUTES.qualidadeFichaRecebimento} element={<FichaInspecaoRecebimentoPage />} />
          <Route path={ROUTES.financeiroContasReceber} element={<ContasReceberPage />} />
          <Route path={ROUTES.custoAnalises} element={<AnalisesCustoPage />} />
          <Route path={ROUTES.custoTaxas} element={<TaxasCustoPage />} />
          <Route path={ROUTES.custoImportacao} element={<ImportacaoCustoPage />} />
          <Route path={ROUTES.custoEstoque} element={<EstoqueCustoPage />} />
          <Route path={ROUTES.custoConsultas} element={<ConsultasCustoPage />} />
          <Route path={ROUTES.qsAtualiza} element={<QsAtualizaPage />} />
          <Route path={ROUTES.qsAtualizaVersoes} element={<VersoesPage />} />
          <Route path={ROUTES.impressoras} element={<ImpressorasPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={ROUTES.login} replace />} />
    </Routes>
  );
}
