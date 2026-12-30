import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IoAddOutline,
  IoArrowBack,
  IoCheckmarkDoneOutline,
  IoCreateOutline,
  IoPrintOutline,
  IoRefreshOutline,
  IoTrashOutline,
  IoWifiOutline,
} from 'react-icons/io5';
import { ROUTES } from '../../../constants/routes';
import { useToast } from '../../../contexts/ToastContext';
import { useTransactionAccess } from '../../../hooks/useTransactionAccess';
import { ListSearchField } from '../../../components/ListSearchField';
import { DataList, DataListItem, DataListSortBar } from '../../../components/DataList';
import { StatusBadge } from '../../../components/StatusBadge';
import { ModalHeaderActions } from '../../../components/ModalHeaderActions';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  excluirImpressora,
  listarImpressoras,
  MODELO_IMPRESSORA_OPTIONS,
  salvarImpressora,
  testarImpressora,
  type ImpressoraDto,
  type ModeloImpressoraCode,
} from '../../../services/impressorasApi';

type SortField = 'id' | 'nome' | 'modelo' | 'ativo';

export function ImpressorasPage() {
  const navigate = useNavigate();
  const { showToast, showAlert } = useToast();
  const obrig = useRequiredFields();
  const permissaoStatus = useTransactionAccess('SEG001', 'Impressoras', true);

  const [rows, setRows] = useState<ImpressoraDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImpressoraDto | null>(null);

  const [form, setForm] = useState<{
    idImpressora: number | null;
    nomeImpressora: string;
    caminhoRede: string;
    modelo: ModeloImpressoraCode | string;
    ativo: boolean;
    temperatura: string;
    margemEsquerda: string;
    margemSuperior: string;
  }>({
    idImpressora: null,
    nomeImpressora: '',
    caminhoRede: '',
    modelo: 'A4',
    ativo: true,
    temperatura: '',
    margemEsquerda: '',
    margemSuperior: '',
  });

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listarImpressoras(false);
      setRows(data);
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao carregar impressoras.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showAlert]);

  useEffect(() => {
    if (permissaoStatus !== 'autorizado') return;
    void carregar();
  }, [carregar, permissaoStatus]);

  const handleSort = (field: SortField) => {
    if (field === sortField) setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (!q) return true;
      return (
        String(r.idImpressora).includes(q) ||
        r.nomeImpressora.toLowerCase().includes(q) ||
        r.caminhoRede.toLowerCase().includes(q) ||
        r.modeloDescricao.toLowerCase().includes(q) ||
        r.modelo.toLowerCase().includes(q)
      );
    });

    const mult = sortDirection === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortField) {
        case 'nome':
          return a.nomeImpressora.localeCompare(b.nomeImpressora) * mult;
        case 'modelo':
          return a.modeloDescricao.localeCompare(b.modeloDescricao) * mult;
        case 'ativo':
          return ((a.ativo ? 1 : 0) - (b.ativo ? 1 : 0)) * mult;
        default:
          return (a.idImpressora - b.idImpressora) * mult;
      }
    });
  }, [rows, search, sortField, sortDirection]);

  const abrirNova = () => {
    obrig.reset();
    setForm({
      idImpressora: null,
      nomeImpressora: '',
      caminhoRede: '',
      modelo: 'A4',
      ativo: true,
      temperatura: '',
      margemEsquerda: '',
      margemSuperior: '',
    });
    setModalOpen(true);
  };

  const abrirEditar = (item: ImpressoraDto) => {
    obrig.reset();
    setForm({
      idImpressora: item.idImpressora,
      nomeImpressora: item.nomeImpressora,
      caminhoRede: item.caminhoRede,
      modelo: item.modelo,
      ativo: item.ativo,
      temperatura: item.temperatura != null ? String(item.temperatura) : '',
      margemEsquerda: item.margemEsquerda != null ? String(item.margemEsquerda) : '',
      margemSuperior: item.margemSuperior != null ? String(item.margemSuperior) : '',
    });
    setModalOpen(true);
  };

  const parseOptionalInt = (raw: string): number | null => {
    const t = raw.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  };

  const handleSalvar = async () => {
    if (!obrig.validate([form.nomeImpressora.trim(), form.caminhoRede.trim(), form.modelo])) {
      showAlert(REQUIRED_FIELDS_MESSAGE, { variant: 'warning' });
      return;
    }

    setSaving(true);
    try {
      const res = await salvarImpressora({
        idImpressora: form.idImpressora,
        nomeImpressora: form.nomeImpressora,
        caminhoRede: form.caminhoRede,
        modelo: form.modelo,
        ativo: form.ativo,
        temperatura: form.modelo !== 'A4' ? parseOptionalInt(form.temperatura) : null,
        margemEsquerda: form.modelo !== 'A4' ? parseOptionalInt(form.margemEsquerda) : null,
        margemSuperior: form.modelo !== 'A4' ? parseOptionalInt(form.margemSuperior) : null,
      });
      showToast(res.mensagem, 'success');
      setModalOpen(false);
      await carregar();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao salvar impressora.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestar = async (item?: ImpressoraDto) => {
    const key = item?.idImpressora ?? 0;
    setTestingId(key);
    try {
      const msg = await testarImpressora(
        item
          ? { idImpressora: item.idImpressora, caminhoRede: item.caminhoRede, nomeImpressora: item.nomeImpressora }
          : { caminhoRede: form.caminhoRede.trim(), nomeImpressora: form.nomeImpressora.trim() },
      );
      showToast(msg, 'success');
    } catch (err: any) {
      showAlert(err?.message || 'Impressora não encontrada ou sem acesso.', { variant: 'warning' });
    } finally {
      setTestingId(null);
    }
  };

  const handleConfirmarExcluir = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const msg = await excluirImpressora(deleteTarget.idImpressora);
      showToast(msg, 'success');
      setDeleteTarget(null);
      await carregar();
    } catch (err: any) {
      showAlert(err?.message || 'Erro ao excluir impressora.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (permissaoStatus === 'verificando') {
    return (
      <main className="clientes-page list-layout-page">
        <section className="clientes-panel list-layout-panel">
          <p className="module-empty">Verificando permissão de acesso...</p>
        </section>
      </main>
    );
  }

  if (permissaoStatus === 'negado') {
    return null;
  }

  return (
    <main className="clientes-page list-layout-page">
      <section className="clientes-page__header">
        <div className="clientes-page__title-wrap">
          <button
            className="icon-button"
            type="button"
            onClick={() => navigate(ROUTES.home)}
            aria-label="Voltar"
          >
            <IoArrowBack size={18} />
          </button>
          <div>
            <h1>Impressoras</h1>
            <p>Cadastro de impressoras da rede e térmicas (A4, Argox, Zebra ZPL e Zebra EPL).</p>
          </div>
        </div>
      </section>

      <section className="clientes-panel list-layout-panel">
        <div className="clientes-panel__top list-layout-panel__top">
          <div className="clientes-panel__summary">
            <strong>Impressoras</strong>
            <span>{`${filtered.length} encontrada(s)`}</span>
          </div>

          <div className="list-layout-controls clientes-panel__controls">
            <ListSearchField
              value={search}
              onChange={setSearch}
              mobileLabel="Impressoras"
              placeholder="Buscar por ID, nome, caminho ou modelo"
              className="clientes-search"
            />
            <button
              type="button"
              className="icon-button module-action-button"
              onClick={() => void carregar()}
              aria-label="Atualizar"
              title="Atualizar"
              disabled={loading}
            >
              <IoRefreshOutline size={16} />
            </button>
            <button
              type="button"
              className="icon-button module-action-button module-action-button--primary"
              onClick={abrirNova}
              aria-label="Nova impressora"
              title="Nova impressora"
            >
              <IoAddOutline size={16} />
            </button>
          </div>
        </div>

        {loading ? (
          <p className="module-empty">Carregando impressoras...</p>
        ) : filtered.length === 0 ? (
          <p className="module-empty">Nenhuma impressora cadastrada.</p>
        ) : (
          <div className="data-cards-region">
            <DataListSortBar<SortField>
              options={[
                { field: 'id', label: 'ID' },
                { field: 'nome', label: 'Nome' },
                { field: 'modelo', label: 'Modelo' },
                { field: 'ativo', label: 'Situação' },
              ]}
              active={sortField}
              direction={sortDirection}
              onSort={handleSort}
            />
            <DataList ariaLabel="Lista de impressoras cadastradas">
              {filtered.map((item) => (
                <DataListItem
                  key={item.idImpressora}
                  code={`#${String(item.idImpressora).padStart(3, '0')}`}
                  title={item.nomeImpressora}
                  subtitle={`Caminho: ${item.caminhoRede}`}
                  details={[
                    { label: 'Modelo', value: item.modeloDescricao || item.modelo },
                    { label: 'Tipo', value: item.ehEtiqueta ? 'Térmica / Etiqueta' : 'Relatórios A4' },
                    item.ehEtiqueta
                      ? {
                          label: 'Calibração',
                          value: `Temp: ${item.temperatura ?? 'Padrão'} • Esq: ${item.margemEsquerda ?? 0} • Sup: ${item.margemSuperior ?? 0}`,
                        }
                      : null,
                  ]}
                  status={<StatusBadge label={item.ativo ? 'Ativa' : 'Inativa'} tone={item.ativo ? 'success' : 'neutral'} />}
                  onOpen={() => abrirEditar(item)}
                  actions={
                    <>
                      <button
                        type="button"
                        className="icon-button"
                        title="Testar conexão da impressora"
                        aria-label="Testar conexão da impressora"
                        disabled={testingId === item.idImpressora}
                        onClick={() => void handleTestar(item)}
                      >
                        <IoWifiOutline size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        title="Editar impressora"
                        aria-label="Editar impressora"
                        onClick={() => abrirEditar(item)}
                      >
                        <IoCreateOutline size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button--danger"
                        title="Excluir impressora"
                        aria-label="Excluir impressora"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <IoTrashOutline size={16} />
                      </button>
                    </>
                  }
                />
              ))}
            </DataList>
          </div>
        )}
      </section>

      {modalOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={form.idImpressora ? 'Editar impressora' : 'Nova impressora'}
        >
          <article className="modal-card modal-card--wide print-choice-modal">
            <header className="modal-card__header">
              <div>
                <h2>
                  <IoPrintOutline size={18} />{' '}
                  {form.idImpressora ? `Editar Impressora #${form.idImpressora}` : 'Nova Impressora'}
                </h2>
                <p className="fat-hint-text">
                  Informe o caminho de rede Windows (ex.: \\servidor\zebra ou nome na nuvem) ou IP:porta (ex.: 192.168.1.50:9100).
                </p>
              </div>
              <ModalHeaderActions onClose={() => setModalOpen(false)} disabled={saving} expandable={false} />
            </header>

            <div className="print-choice-modal__body">
              <div className="form-grid-2">
                {form.idImpressora ? (
                  <label>
                    <span>ID Impressora</span>
                    <input type="text" readOnly value={String(form.idImpressora)} />
                  </label>
                ) : null}

                <label className={form.idImpressora ? undefined : 'form-grid-2__full'}>
                  <span>Nome da impressora *</span>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Ex.: Zebra Recebimento 01 ou HP Laser Fiscal"
                    value={form.nomeImpressora}
                    disabled={saving}
                    className={obrig.inputClass(form.nomeImpressora.trim())}
                    onChange={(e) => setForm((p) => ({ ...p, nomeImpressora: e.target.value }))}
                  />
                  {obrig.error(form.nomeImpressora.trim())}
                </label>

                <label className="form-grid-2__full">
                  <span>Caminho de rede / Fila Windows / IP:Porta *</span>
                  <input
                    type="text"
                    maxLength={255}
                    placeholder="Ex.: \\servidor\impressora, NomeNaNuvem ou 192.168.1.50:9100"
                    value={form.caminhoRede}
                    disabled={saving}
                    className={obrig.inputClass(form.caminhoRede.trim())}
                    onChange={(e) => setForm((p) => ({ ...p, caminhoRede: e.target.value }))}
                  />
                  {obrig.error(form.caminhoRede.trim())}
                </label>

                <label>
                  <span>Modelo *</span>
                  <SearchableSelect
                    className={obrig.wrapperClass(form.modelo)}
                    options={MODELO_IMPRESSORA_OPTIONS}
                    value={form.modelo}
                    disabled={saving}
                    onChange={(val) => setForm((p) => ({ ...p, modelo: val }))}
                  />
                  {obrig.error(form.modelo)}
                </label>

                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={form.ativo}
                    disabled={saving}
                    onChange={(e) => setForm((p) => ({ ...p, ativo: e.target.checked }))}
                  />
                  Impressora ativa para os usuários
                </label>

                {form.modelo !== 'A4' ? (
                  <div className="form-grid-3 form-grid-2__full">
                    <label>
                      <span>Temperatura (0 a 30)</span>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        placeholder="Padrão (ex.: 15)"
                        value={form.temperatura}
                        disabled={saving}
                        onChange={(e) => setForm((p) => ({ ...p, temperatura: e.target.value }))}
                      />
                    </label>
                    <label>
                      <span>Margem Esquerda (dots)</span>
                      <input
                        type="number"
                        placeholder="Ex.: -20 ou 10"
                        value={form.margemEsquerda}
                        disabled={saving}
                        onChange={(e) => setForm((p) => ({ ...p, margemEsquerda: e.target.value }))}
                      />
                    </label>
                    <label>
                      <span>Margem Superior (dots)</span>
                      <input
                        type="number"
                        placeholder="Ex.: -15 ou 10"
                        value={form.margemSuperior}
                        disabled={saving}
                        onChange={(e) => setForm((p) => ({ ...p, margemSuperior: e.target.value }))}
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            </div>

            <footer className="modal-card__footer">
              <button
                type="button"
                className="secondary-button"
                disabled={saving || testingId === 0 || !form.caminhoRede.trim()}
                onClick={() => void handleTestar()}
              >
                <IoWifiOutline size={16} />
                {testingId === 0 ? 'Testando...' : 'Testar acesso'}
              </button>
              <button type="button" className="primary-button" disabled={saving} onClick={() => void handleSalvar()}>
                <IoCheckmarkDoneOutline size={16} />
                {saving ? 'Salvando...' : 'Salvar impressora'}
              </button>
              <button
                type="button"
                className="secondary-button modal-card__close"
                disabled={saving}
                onClick={() => setModalOpen(false)}
              >
                Fechar
              </button>
            </footer>
          </article>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirmar exclusão">
          <article className="modal-card">
            <header className="modal-card__header">
              <h2>Excluir Impressora</h2>
              <ModalHeaderActions onClose={() => setDeleteTarget(null)} disabled={saving} expandable={false} />
            </header>
            <div className="fat-modal-body">
              <p>
                Deseja excluir a impressora <strong>{deleteTarget.nomeImpressora}</strong> ({deleteTarget.caminhoRede})?
              </p>
            </div>
            <footer className="modal-card__footer">
              <button type="button" className="danger-button" disabled={saving} onClick={() => void handleConfirmarExcluir()}>
                Excluir
              </button>
              <button
                type="button"
                className="secondary-button modal-card__close"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
              >
                Cancelar
              </button>
            </footer>
          </article>
        </div>
      ) : null}
    </main>
  );
}
