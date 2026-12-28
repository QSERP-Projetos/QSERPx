/** Peças de tela compartilhadas pelos módulos migrados do Q4 (manutenção, engenharia...). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoArrowBack } from 'react-icons/io5';
import { ROUTES } from '../constants/routes';
import { ModalHeaderActions } from './ModalHeaderActions';
import { SearchableSelect } from './SearchableSelect';

export type Aba<T extends string> = { id: T; label: string };

export function Abas<T extends string>({ abas, ativa, onChange, rotulo }: { abas: Aba<T>[]; ativa: T; onChange: (id: T) => void; rotulo: string }) {
  return (
    <div className="contas-receber-tabs" role="tablist" aria-label={rotulo}>
      {abas.map((aba) => (
        <button
          key={aba.id}
          type="button"
          role="tab"
          aria-selected={aba.id === ativa}
          className={`contas-receber-tab${aba.id === ativa ? ' contas-receber-tab--active' : ''}`}
          onClick={() => onChange(aba.id)}
        >
          {aba.label}
        </button>
      ))}
    </div>
  );
}

export function PaginaModulo({ titulo, descricao, acoes, children }: { titulo: string; descricao: string; acoes?: ReactNode; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <main className="clientes-page list-layout-page modulo-page">
      <section className="clientes-page__header">
        <div className="clientes-page__title-wrap">
          <button className="icon-button" type="button" onClick={() => navigate(ROUTES.home)} aria-label="Voltar" title="Voltar">
            <IoArrowBack size={18} />
          </button>
          <div>
            <h1>{titulo}</h1>
            <p>{descricao}</p>
          </div>
        </div>
        {acoes}
      </section>
      {children}
    </main>
  );
}

export function TopoLista({ titulo, resumo, children }: { titulo: string; resumo: string; children: ReactNode }) {
  return (
    <div className="clientes-panel__top list-layout-panel__top">
      <div className="clientes-panel__summary">
        <strong>{titulo}</strong>
        <span>{resumo}</span>
      </div>
      <div className="list-layout-controls clientes-panel__controls">{children}</div>
    </div>
  );
}

export function BotaoTopo({
  titulo,
  icone,
  onClick,
  disabled,
  primario,
}: {
  titulo: string;
  icone: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primario?: boolean;
}) {
  return (
    <button
      className={`icon-button module-action-button${primario ? ' module-action-button--primary' : ''}`}
      type="button"
      onClick={onClick}
      aria-label={titulo}
      title={titulo}
      disabled={disabled}
    >
      {icone}
    </button>
  );
}

export function BotaoLinha({
  titulo,
  icone,
  onClick,
  perigo,
  disabled,
}: {
  titulo: string;
  icone: ReactNode;
  onClick: () => void;
  perigo?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`icon-button${perigo ? ' icon-button--danger' : ''}`}
      title={titulo}
      aria-label={titulo}
      onClick={onClick}
      disabled={disabled}
    >
      {icone}
    </button>
  );
}

export function EstadoLista({ carregando, textoCarregando, vazio, textoVazio, children }: {
  carregando: boolean;
  textoCarregando: string;
  vazio: boolean;
  textoVazio: string;
  children: ReactNode;
}) {
  if (carregando) return <p className="module-empty">{textoCarregando}</p>;
  if (vazio) return <p className="module-empty">{textoVazio}</p>;
  return <>{children}</>;
}

export function Popup({
  titulo,
  onClose,
  largo = true,
  disabled = false,
  children,
}: {
  titulo: string;
  onClose: () => void;
  largo?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="modal-backdrop" role="dialog" aria-modal="true" aria-label={titulo}>
      <article className={`modal-card${largo ? ' modal-card--wide' : ''}`}>
        <header className="modal-card__header">
          <h2>{titulo}</h2>
          <ModalHeaderActions onClose={onClose} disabled={disabled} expandable={largo} />
        </header>
        {children}
      </article>
    </section>
  );
}

export type Confirmacao = {
  titulo: string;
  pergunta: string;
  botao: string;
  andamento?: string;
  tom?: 'danger' | 'warning';
  acao: () => Promise<void>;
};

/** Confirmação padrão. A ação trata o próprio erro; o popup fecha ao terminar. */
export function ConfirmacaoPopup({ dados, onClose }: { dados: Confirmacao | null; onClose: () => void }) {
  const [executando, setExecutando] = useState(false);
  if (!dados) return null;
  const executar = async () => {
    setExecutando(true);
    try {
      await dados.acao();
    } finally {
      setExecutando(false);
      onClose();
    }
  };
  return (
    <Popup titulo={dados.titulo} onClose={onClose} largo={false} disabled={executando}>
      <p>{dados.pergunta}</p>
      <footer className="modal-card__footer">
        <button
          type="button"
          className={`primary-button${dados.tom ? ` primary-button--${dados.tom}` : ''}`}
          onClick={() => void executar()}
          disabled={executando}
        >
          {executando ? (dados.andamento ?? 'Processando...') : dados.botao}
        </button>
        <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={executando}>
          Cancelar
        </button>
      </footer>
    </Popup>
  );
}

export function CampoMarcar({ rotulo, checked, onChange, disabled, full }: {
  rotulo: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  full?: boolean;
}) {
  return (
    <label className={`checkbox-field${full ? ' form-grid-3__full' : ''}`}>
      <span>{rotulo}</span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function CampoLeitura({ rotulo, valor, className }: { rotulo: string; valor: string; className?: string }) {
  return (
    <label className={className}>
      <span>{rotulo}</span>
      <input value={valor || '-'} readOnly />
    </label>
  );
}

/** Pesquisa na API conforme o usuário digita (a lista completa de materiais seria grande demais). */
export function PesquisaMaterial<T extends { codigo_Material: string; descricao_Portug: string }>({
  value,
  descricao,
  pesquisar,
  onChange,
  disabled,
  className,
  ariaLabel = 'Material',
}: {
  value: string;
  descricao?: string | null;
  /** Precisa ser estável entre renderizações. */
  pesquisar: (termo: string) => Promise<T[]>;
  onChange: (material: T) => void;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [materiais, setMateriais] = useState<T[]>([]);
  const [termo, setTermo] = useState('');
  const pedido = useRef(0);

  useEffect(() => {
    const busca = termo.trim();
    const atual = ++pedido.current;
    if (busca.length < 2) return undefined;
    const timer = window.setTimeout(() => {
      pesquisar(busca)
        .then((lista) => atual === pedido.current && setMateriais(lista))
        .catch(() => atual === pedido.current && setMateriais([]));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [termo, pesquisar]);

  return (
    <SearchableSelect
      className={className}
      value={value}
      displayValue={value ? `${value}${descricao ? ` - ${descricao}` : ''}` : undefined}
      options={materiais.map((m) => ({ value: m.codigo_Material, label: `${m.codigo_Material} - ${m.descricao_Portug}` }))}
      onChange={(codigo) => {
        const material = materiais.find((m) => m.codigo_Material === codigo);
        if (material) onChange(material);
      }}
      onSearchInputChange={setTermo}
      searchPlaceholder="Pesquisar código ou descrição"
      emptyText={termo.trim().length < 2 ? 'Digite ao menos 2 letras.' : 'Nenhum material encontrado.'}
      ariaLabel={ariaLabel}
      disabled={disabled}
    />
  );
}
