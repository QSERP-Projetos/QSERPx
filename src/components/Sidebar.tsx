import {
  IoAlbumsOutline,
  IoBagHandleOutline,
  IoBriefcaseOutline,
  IoChevronBackOutline,
  IoChevronDown,
  IoBuildOutline,
  IoBusinessOutline,
  IoCalculatorOutline,
  IoCartOutline,
  IoCashOutline,
  IoCheckmarkDoneOutline,
  IoCloseCircle,
  IoConstructOutline,
  IoDocumentTextOutline,
  IoListOutline,
  IoLogOutOutline,
  IoSearchOutline,
  IoSettingsOutline,
  IoShieldCheckmarkOutline,
  IoChevronForwardOutline,
  IoStatsChartOutline,
  IoWalletOutline,
} from 'react-icons/io5';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { createPortal } from 'react-dom';
import type { MenuItem } from '../types/menu';
import { LogoIcon } from './LogoIcon';
import { ThemeIcon } from './ThemeIcon';
import { useLanguage } from '../contexts/LanguageContext';
import { APP_NAME, APP_VERSION } from '../constants/appInfo';
import { ModalHeaderActions } from './ModalHeaderActions';

type SidebarProps = {
  /** Mantido por compatibilidade: o nome do usuário aparece na saudação da página inicial. */
  userName?: string;
  companyName: string;
  menus: MenuItem[];
  loadingMenus: boolean;
  expandedMenu: string | null;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onToggleMenu: (menuId: string) => void;
  onNavigateTransaction: (transactionCode: string, title: string) => void;
  onNavigateHome: () => void;
  onLogout: () => void;
  themeMode: 'light' | 'dark';
  onSelectThemeMode: (mode: 'light' | 'dark') => void;
  canOpenConfigScreen: boolean;
  onOpenConfigScreen: () => void;
  onOpenImpressoraModal: () => void;
  onOpenImpressorasPage: () => void;
  onShowInfo?: (message: string) => void;
  /** Indica se a transação corresponde à tela aberta no momento (destaca o item no menu). */
  isTransactionActive?: (transactionCode: string, title: string) => boolean;
  /** Indica se a Home está aberta. */
  isHomeActive?: boolean;
};

const iconMap: Record<string, ComponentType<{ size?: number }>> = {
  'stats-chart-outline': IoStatsChartOutline,
  'albums-outline': IoAlbumsOutline,
  'list-outline': IoListOutline,
  'bag-handle-outline': IoBagHandleOutline,
  'calculator-outline': IoCalculatorOutline,
  'cash-outline': IoCashOutline,
  'construct-outline': IoConstructOutline,
  'wallet-outline': IoWalletOutline,
  'document-text-outline': IoDocumentTextOutline,
  'build-outline': IoBuildOutline,
  'business-outline': IoBusinessOutline,
  'checkmark-done-outline': IoCheckmarkDoneOutline,
  'briefcase-outline': IoBriefcaseOutline,
  'cart-outline': IoCartOutline,
  'shield-checkmark-outline': IoShieldCheckmarkOutline,
};

const languageOptions = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'ja', label: '日本語' },
] as const;

type SidebarFlyoutState =
  | {
      type: 'menu';
      menu: MenuItem;
      rect: DOMRect;
    }
  | {
      type: 'settings';
      rect: DOMRect;
    };

const normalizeText = (value: string) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

export function Sidebar({
  companyName,
  menus,
  loadingMenus,
  expandedMenu,
  collapsed,
  onToggleCollapsed,
  onToggleMenu,
  onNavigateTransaction,
  onNavigateHome,
  onLogout,
  themeMode,
  onSelectThemeMode,
  canOpenConfigScreen,
  onOpenConfigScreen,
  onOpenImpressoraModal,
  onOpenImpressorasPage,
  onShowInfo,
  isTransactionActive,
}: SidebarProps) {
  const { language, setLanguage } = useLanguage();
  const [isCompactViewport, setIsCompactViewport] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 1024px)').matches;
  });
  const [activeFlyout, setActiveFlyout] = useState<SidebarFlyoutState | null>(null);
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const closeFlyoutTimeoutRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const flyoutEnabled = collapsed && !isCompactViewport;
  const showInlineSections = !flyoutEnabled;

  const currentLanguageLabel =
    languageOptions.find((item) => item.value === language)?.label || String(language || '').toUpperCase();

  const normalizedSearch = normalizeText(searchTerm);
  const isSearching = showInlineSections && normalizedSearch.length > 0;

  const visibleMenus = useMemo(() => {
    if (!isSearching) return menus;

    return menus
      .map((menu) => {
        if (normalizeText(menu.title).includes(normalizedSearch)) return menu;
        const subitems = menu.subitems.filter(
          (sub) =>
            normalizeText(sub.title).includes(normalizedSearch) ||
            normalizeText(sub.transactionCode).includes(normalizedSearch),
        );
        return { ...menu, subitems };
      })
      .filter((menu) => menu.subitems.length > 0);
  }, [menus, isSearching, normalizedSearch]);

  const isSubActive = (code: string, title: string) => Boolean(isTransactionActive?.(code, title));
  const menuHasActive = (menu: MenuItem) => menu.subitems.some((sub) => isSubActive(sub.transactionCode, sub.title));

  useEffect(() => {
    return () => {
      if (closeFlyoutTimeoutRef.current) {
        window.clearTimeout(closeFlyoutTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(max-width: 1024px)');
    const handleViewportChange = (event: MediaQueryListEvent) => {
      setIsCompactViewport(event.matches);
      if (event.matches) {
        setActiveFlyout(null);
      }
    };

    mediaQuery.addEventListener('change', handleViewportChange);

    return () => {
      mediaQuery.removeEventListener('change', handleViewportChange);
    };
  }, []);

  useEffect(() => {
    if (!languageModalOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLanguageModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('keydown', handleEscape);
    };
  }, [languageModalOpen]);

  // Atalho Ctrl+K / Cmd+K para focar a busca do menu
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        if (!searchInputRef.current) return;
        event.preventDefault();
        searchInputRef.current.focus();
        searchInputRef.current.select();
      }
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const cancelFlyoutClose = () => {
    if (closeFlyoutTimeoutRef.current) {
      window.clearTimeout(closeFlyoutTimeoutRef.current);
      closeFlyoutTimeoutRef.current = null;
    }
  };

  const scheduleFlyoutClose = () => {
    cancelFlyoutClose();
    closeFlyoutTimeoutRef.current = window.setTimeout(() => setActiveFlyout(null), 140);
  };

  const openMenuFlyout = (menu: MenuItem, element: HTMLElement | null) => {
    if (!flyoutEnabled || !element) return;
    cancelFlyoutClose();
    const rect = element.getBoundingClientRect();
    setActiveFlyout({ type: 'menu', menu, rect });
  };

  const openSettingsFlyout = (element: HTMLElement | null) => {
    if (!flyoutEnabled || !element) return;
    cancelFlyoutClose();
    const rect = element.getBoundingClientRect();
    setActiveFlyout({ type: 'settings', rect });
  };

  const flyoutStyle = useMemo(() => {
    if (!activeFlyout || typeof window === 'undefined') return undefined;
    const left = Math.min(activeFlyout.rect.right + 10, window.innerWidth - 12 - 280);
    const maxHeight = activeFlyout.type === 'settings' ? 420 : 360;
    const top = Math.max(12, Math.min(activeFlyout.rect.top, window.innerHeight - 12 - maxHeight));
    return { left, top };
  }, [activeFlyout]);

  const handleOpenLanguageSelector = () => {
    setLanguageModalOpen(true);
    setActiveFlyout(null);
  };

  const handleSetLanguage = (value: (typeof languageOptions)[number]['value']) => {
    const nextLanguage = languageOptions.find((item) => item.value === value);
    setLanguage(value);
    setLanguageModalOpen(false);
    if (nextLanguage) {
      onShowInfo?.(`Idioma definido para ${nextLanguage.label}.`);
    }
  };

  const handleToggleMenuOnOpen = () => {
    const nextLabel = collapsed ? 'Expandido' : 'Recolhido';
    setActiveFlyout(null);
    onToggleCollapsed();
    onShowInfo?.(`Menu ao abrir: ${nextLabel}.`);
  };

  const handleToggleTheme = () => {
    setActiveFlyout(null);
    onSelectThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const handleOpenConfigScreen = () => {
    setActiveFlyout(null);
    onOpenConfigScreen();
  };

  const handleOpenImpressoraModal = () => {
    setActiveFlyout(null);
    onOpenImpressoraModal();
  };

  const handleOpenImpressorasPage = () => {
    setActiveFlyout(null);
    onOpenImpressorasPage();
  };

  const handleNavigate = (code: string, title: string) => {
    onNavigateTransaction(code, title);
    setActiveFlyout(null);
    if (searchTerm) setSearchTerm('');
  };

  const renderSettingsItems = (fromFlyout = false) => {
    const buttonClass = fromFlyout ? 'nav-link nav-link--full nav-link--child' : 'nav-link nav-link--child';

    return (
      <>
        {canOpenConfigScreen ? (
          <li>
            <button className={buttonClass} type="button" onClick={handleOpenConfigScreen}>
              <span className="nav-link__title">Tela de configuração</span>
            </button>
          </li>
        ) : null}

        <li>
          <button className={buttonClass} type="button" onClick={handleOpenImpressoraModal}>
            <span className="nav-link__title">Impressora</span>
            <span className="nav-link__value">Padrão</span>
          </button>
        </li>

        <li>
          <button className={buttonClass} type="button" onClick={handleOpenImpressorasPage}>
            <span className="nav-link__title">Impressoras</span>
            <span className="nav-link__value">Cadastro</span>
          </button>
        </li>

        <li>
          <button className={buttonClass} type="button" onClick={handleOpenLanguageSelector}>
            <span className="nav-link__title">Idioma</span>
            <span className="nav-link__value" data-no-translate>{currentLanguageLabel}</span>
          </button>
        </li>

        <li>
          <button className={buttonClass} type="button" onClick={handleToggleMenuOnOpen}>
            <span className="nav-link__title">Menu ao abrir</span>
            <span className="nav-link__value">{collapsed ? 'Recolhido' : 'Expandido'}</span>
          </button>
        </li>

        <li>
          <button className={buttonClass} type="button" onClick={handleToggleTheme}>
            <span className="nav-link__title">Tema</span>
            <span className="nav-link__value nav-link__value--icon">
              <ThemeIcon mode={themeMode} size={16} />
              {themeMode === 'dark' ? 'Escuro' : 'Claro'}
            </span>
          </button>
        </li>
      </>
    );
  };

  return (
    <aside className="sidebar" data-collapsed={collapsed ? 'true' : 'false'} aria-label="Menu principal">
      <div className="sidebar__brand">
        <div className="sidebar__top">
          <button
            type="button"
            onClick={onNavigateHome}
            className="sidebar__brand-home"
            aria-label="Ir para o início"
            title="Ir para o início"
          >
            <LogoIcon size={30} mode={themeMode} />
            <span className="sidebar__brand-name">{APP_NAME}</span>
          </button>

          <div className="sidebar__company" title={`Empresa: ${companyName || '-'}`}>
            <span className="sidebar__company-name">{companyName || '-'}</span>
          </div>
        </div>


      </div>

      {showInlineSections ? (
        <label className="sidebar__search">
          <IoSearchOutline size={16} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setSearchTerm('');
            }}
            placeholder="Buscar no menu"
            aria-label="Buscar no menu"
          />
          {searchTerm ? (
            <button
              type="button"
              className="sidebar__search-clear"
              onClick={() => setSearchTerm('')}
              aria-label="Limpar busca"
            >
              <IoCloseCircle size={16} />
            </button>
          ) : (
            <kbd className="sidebar__search-kbd" aria-hidden="true">
              Ctrl K
            </kbd>
          )}
        </label>
      ) : null}

      <nav className="sidebar__scroll" aria-label="Módulos" onScroll={() => flyoutEnabled && setActiveFlyout(null)}>
        <p className="sidebar__group-label">{isSearching ? 'Resultados' : 'Módulos'}</p>

        {loadingMenus && (
          <div className="sidebar__skeleton" aria-label="Carregando menus">
            <span />
            <span />
            <span />
            <span />
          </div>
        )}

        {!loadingMenus && menus.length === 0 && (
          <p className="sidebar__status">Nenhum menu liberado para este usuário.</p>
        )}

        {!loadingMenus && isSearching && visibleMenus.length === 0 && (
          <p className="sidebar__status">Nada encontrado para “{searchTerm.trim()}”.</p>
        )}

        {visibleMenus.map((menu) => {
          const Icon = iconMap[menu.icon] || IoListOutline;
          const isExpanded = isSearching || expandedMenu === menu.id;
          const hasActive = menuHasActive(menu);

          return (
            <section
              className={`sidebar__section ${isExpanded ? 'is-expanded' : ''} ${hasActive ? 'has-active' : ''}`}
              key={menu.id}
            >
              <button
                className={`nav-link nav-link--parent ${hasActive ? 'is-parent-active' : ''}`}
                type="button"
                onClick={(event) => {
                  if (flyoutEnabled) {
                    const single = menu.subitems.length === 1 ? menu.subitems[0] : null;
                    if (single) {
                      handleNavigate(single.transactionCode, single.title);
                      return;
                    }
                    openMenuFlyout(menu, event.currentTarget);
                    return;
                  }

                  if (!isSearching) onToggleMenu(menu.id);
                }}
                onMouseEnter={(event) => openMenuFlyout(menu, event.currentTarget)}
                onMouseLeave={() => flyoutEnabled && scheduleFlyoutClose()}
                onFocus={(event) => openMenuFlyout(menu, event.currentTarget)}
                onBlur={() => flyoutEnabled && scheduleFlyoutClose()}
                aria-expanded={isExpanded}
                title={menu.title}
              >
                <span className="nav-link__icon">
                  <Icon size={17} />
                </span>
                <span className="nav-link__title">{menu.title}</span>
                <span className="nav-link__right">
                  <IoChevronDown size={14} />
                </span>
              </button>

              {showInlineSections && isExpanded && (
                <ul className="nav-list nav-list--nested">
                  {menu.subitems.map((sub) => {
                    const active = isSubActive(sub.transactionCode, sub.title);
                    return (
                      <li key={`${menu.id}-${sub.transactionCode}-${sub.title}`}>
                        <button
                          className={`nav-link nav-link--child ${active ? 'is-active' : ''}`}
                          type="button"
                          onClick={() => handleNavigate(sub.transactionCode, sub.title)}
                          aria-current={active ? 'page' : undefined}
                        >
                          <span className="nav-link__title">{sub.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}

        {!isSearching ? (
          <>
            <p className="sidebar__group-label">Preferências</p>
            <section className={`sidebar__section sidebar__section--settings ${settingsExpanded ? 'is-expanded' : ''}`}>
              <button
                className="nav-link nav-link--parent"
                type="button"
                onClick={(event) => {
                  if (flyoutEnabled) {
                    openSettingsFlyout(event.currentTarget);
                    return;
                  }
                  setSettingsExpanded((prev) => !prev);
                }}
                onMouseEnter={(event) => openSettingsFlyout(event.currentTarget)}
                onMouseLeave={() => flyoutEnabled && scheduleFlyoutClose()}
                onFocus={(event) => openSettingsFlyout(event.currentTarget)}
                onBlur={() => flyoutEnabled && scheduleFlyoutClose()}
                aria-expanded={settingsExpanded}
                title="Configurações"
              >
                <span className="nav-link__icon">
                  <IoSettingsOutline size={17} />
                </span>
                <span className="nav-link__title">Configurações</span>
                <span className="nav-link__right">
                  <IoChevronDown size={14} />
                </span>
              </button>

              {showInlineSections && settingsExpanded && (
                <ul className="nav-list nav-list--nested">{renderSettingsItems()}</ul>
              )}
            </section>
          </>
        ) : null}
      </nav>

      <div className="sidebar__footer">
        <button className="icon-button--danger nav-link sidebar__footer-logout" type="button" onClick={onLogout} title="Sair">
          <span className="nav-link__icon">
            <IoLogOutOutline size={17} />
          </span>
          <span className="nav-link__title">Sair</span>
        </button>

        <span className="sidebar__version-chip" title={`Versão ${APP_VERSION}`}>
          v{APP_VERSION}
        </span>

        <button
          type="button"
          className="nav-link sidebar__footer-toggle"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
        >
          {collapsed ? <IoChevronForwardOutline size={17} /> : <IoChevronBackOutline size={17} />}
        </button>
      </div>

      {flyoutEnabled && activeFlyout && flyoutStyle
        ? createPortal(
            <div
              className="sidebar-flyout"
              style={flyoutStyle}
              onMouseEnter={cancelFlyoutClose}
              onMouseLeave={scheduleFlyoutClose}
            >
              <div className="sidebar-flyout__header">
                {activeFlyout.type === 'settings' ? 'Configurações' : activeFlyout.menu.title}
              </div>
              <ul className="nav-list">
                {activeFlyout.type === 'settings'
                  ? renderSettingsItems(true)
                  : activeFlyout.menu.subitems.map((item) => {
                      const active = isSubActive(item.transactionCode, item.title);
                      return (
                        <li key={`${activeFlyout.menu.id}-${item.transactionCode}`}>
                          <button
                            type="button"
                            className={`nav-link nav-link--full nav-link--child ${active ? 'is-active' : ''}`}
                            onClick={() => handleNavigate(item.transactionCode, item.title)}
                            aria-current={active ? 'page' : undefined}
                          >
                            <span className="nav-link__title">{item.title}</span>
                          </button>
                        </li>
                      );
                    })}
              </ul>
            </div>,
            document.body,
          )
        : null}

      {languageModalOpen
        ? createPortal(
            <section
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Selecionar idioma"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setLanguageModalOpen(false);
                }
              }}
            >
              <article className="modal-card modal-card--language">
                <header className="modal-card__header">
                  <h2>Selecionar idioma</h2>
                  <ModalHeaderActions onClose={() => setLanguageModalOpen(false)} expandable={false} />
                </header>
                <p>Escolha o idioma para traducao da interface.</p>

                <ul className="sidebar-language-list">
                  {languageOptions.map((option) => (
                    <li key={option.value}>
                      <button
                        type="button"
                        className={`sidebar-language-option ${language === option.value ? 'is-active' : ''}`}
                        onClick={() => handleSetLanguage(option.value)}
                      >
                        <span data-no-translate>{option.label}</span>
                        {language === option.value ? <IoCheckmarkDoneOutline size={16} /> : null}
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="sidebar-language-actions">
                  <button className="secondary-button modal-card__close" type="button" onClick={() => setLanguageModalOpen(false)}>
                    Cancelar
                  </button>
                </div>
              </article>
            </section>,
            document.body,
          )
        : null}
    </aside>
  );
}
