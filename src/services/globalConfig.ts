type SessionData = {
  jwToken: string;
  refreshToken: string;
  tokenExpiresAt?: number;
  numHD: string;
  chaveCriptoHD: string;
  numAcessos?: number;
  situacaoLicenca?: number;
  dataValidadeLicenca?: string;
  usuario: string;
  codEmpresa?: number;
  nomeEmpresa: string;
  cnpj: string;
  uuidNavegador: string;
  idSessaoUsuario?: number;
  listaTransacaoUsuarioQSERPx: Array<Record<string, unknown>>;
  nivelUsuario?: number;
  tipoApontProd: string;
  tipoApontMaoObra: string;
  tipoParadaMaquina: string;
  tipoPreparacaoMaquina: string;
  permitirApontamentoSemOperacao: boolean;
  tipoMenuSistema: 'padrao' | 'simplificado';
};

declare global {
  interface Window {
    __QSERPX_CONFIG__?: { baseUrl?: string; baseUrlQSAtualiza?: string };
  }
}

const STORAGE_KEYS = {
  baseUrl: 'baseUrl',
  baseUrlPersistent: 'qserpx_baseUrl_persistent',
  baseUrlQSAtualiza: 'qserpx_baseUrl_qs_atualiza',
  session: 'sessionData',
  uuid: 'uuidNavegador',
  codigoLicenca: 'qserpx_codigo_licenca',
  codigoLicencaTeste: 'qserpx_codigo_licenca_teste',
  tipoMenuPorUsuario: 'qserpx_tipo_menu_por_usuario',
} as const;

const defaultSession: SessionData = {
  jwToken: '',
  refreshToken: '',
  tokenExpiresAt: undefined,
  numHD: '',
  chaveCriptoHD: '',
  numAcessos: undefined,
  situacaoLicenca: undefined,
  dataValidadeLicenca: undefined,
  usuario: '',
  codEmpresa: undefined,
  nomeEmpresa: '',
  cnpj: '',
  uuidNavegador: '',
  idSessaoUsuario: undefined,
  listaTransacaoUsuarioQSERPx: [],
  nivelUsuario: undefined,
  tipoApontProd: 'Apontamento Padrão',
  tipoApontMaoObra: 'Apontamento Padrão',
  tipoParadaMaquina: 'Apontamento Padrão',
  tipoPreparacaoMaquina: 'Apontamento Padrão',
  permitirApontamentoSemOperacao: false,
  tipoMenuSistema: 'padrao',
};

const normalizeTipoMenuSistema = (value: unknown): 'padrao' | 'simplificado' => {
  const normalized = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  if (
    normalized === '2' ||
    normalized === 'menu simplificado' ||
    normalized === 'simplificado' ||
    normalized === 'simples' ||
    normalized === '-1' ||
    normalized === 'true'
  ) {
    return 'simplificado';
  }

  return 'padrao';
};

const safeGet = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSet = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage issues
  }
};

const safeRemove = (key: string): void => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage issues
  }
};

export class GlobalConfig {
  private static session: SessionData = { ...defaultSession };
  private static baseUrl = '';
  private static codigoLicenca: number | null = null;
  private static codigoLicencaTeste: number | null = null;
  private static tipoLicenca: string | null = null;
  private static _atualizando = false;

  /**
   * Salva URL com persistência robusta (sessionStorage + localStorage)
   */
  static async setBaseUrl(url: string): Promise<void> {
    const cleanUrl = url?.trim();
    if (!cleanUrl) return;

    this.baseUrl = cleanUrl;

    // Salvar no sessionStorage (cache)
    safeSet(STORAGE_KEYS.baseUrl, cleanUrl);

    // Salvar no localStorage (persistente)
    try {
      window.localStorage.setItem(STORAGE_KEYS.baseUrlPersistent, cleanUrl);
    } catch {
      // ignore storage issues
    }
  }

  /**
   * Carrega URL com fallback em múltiplas fontes
   * Ordem de prioridade: window.__QSERPX_CONFIG__ > env > sessionStorage > localStorage
   */
  static async loadBaseUrl(): Promise<void> {
    // 1. Tentar window config
    const serverUrl = window.__QSERPX_CONFIG__?.baseUrl;
    if (serverUrl) {
      this.baseUrl = serverUrl;
      return;
    }

    // 2. Tentar variável de ambiente
    const envUrl = import.meta.env.VITE_API_BASE_URL;
    if (envUrl) {
      this.baseUrl = envUrl;
      return;
    }

    // 3. Tentar sessionStorage (cache)
    const cachedUrl = safeGet(STORAGE_KEYS.baseUrl);
    if (cachedUrl) {
      this.baseUrl = cachedUrl;
      return;
    }

    // 4. Tentar localStorage (persistente)
    try {
      const persistentUrl = window.localStorage.getItem(STORAGE_KEYS.baseUrlPersistent);
      if (persistentUrl) {
        this.baseUrl = persistentUrl;
        // Restaurar no cache
        safeSet(STORAGE_KEYS.baseUrl, persistentUrl);
        return;
      }
    } catch {
      // ignore storage issues
    }
  }

  /**
   * Retorna URL base para uso nas chamadas de API
   */
  static getBaseUrl(): string {
    const serverUrl = window.__QSERPX_CONFIG__?.baseUrl;
    if (serverUrl) return serverUrl;
    return this.baseUrl;
  }

  static getBaseUrlQSAtualiza(): string {
    const fromConfig = window.__QSERPX_CONFIG__?.baseUrlQSAtualiza ?? '';
    if (fromConfig) return fromConfig;
    return safeGet(STORAGE_KEYS.baseUrlQSAtualiza) ?? '';
  }

  static setBaseUrlQSAtualiza(url: string): void {
    const clean = url?.trim() ?? '';
    safeSet(STORAGE_KEYS.baseUrlQSAtualiza, clean);
  }

  static async clearBaseUrl(): Promise<void> {
    this.baseUrl = '';
    safeRemove(STORAGE_KEYS.baseUrl);
    safeRemove(STORAGE_KEYS.baseUrlPersistent);
  }

  static async loadSession(): Promise<void> {
    const raw = safeGet(STORAGE_KEYS.session);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as Partial<SessionData>;
      this.session = {
        ...defaultSession,
        ...parsed,
        tipoApontProd: parsed.tipoApontProd || parsed.tipoApontProd || 'Apontamento Padrão',
        tipoApontMaoObra: parsed.tipoApontMaoObra || parsed.tipoApontMaoObra || 'Apontamento Padrão',
        tipoParadaMaquina: parsed.tipoParadaMaquina || 'Apontamento Padrão',
        tipoPreparacaoMaquina: parsed.tipoPreparacaoMaquina || 'Apontamento Padrão',
        permitirApontamentoSemOperacao: Boolean(parsed.permitirApontamentoSemOperacao),
        tipoMenuSistema: normalizeTipoMenuSistema(parsed.tipoMenuSistema),
      };
    } catch {
      this.session = { ...defaultSession };
    }
  }

  static async saveSession(): Promise<void> {
    safeSet(STORAGE_KEYS.session, JSON.stringify(this.session));
  }

  static async clearConfig(): Promise<void> {
    // Preserva preferências de dispositivo/usuário (tipo de apontamento, menu etc.) ao fazer logout.
    const {
      uuidNavegador,
      tipoApontProd,
      tipoApontMaoObra,
      tipoParadaMaquina,
      tipoPreparacaoMaquina,
      permitirApontamentoSemOperacao,
      tipoMenuSistema,
    } = this.session;

    this.session = {
      ...defaultSession,
      uuidNavegador,
      tipoApontProd,
      tipoApontMaoObra,
      tipoParadaMaquina,
      tipoPreparacaoMaquina,
      permitirApontamentoSemOperacao,
      tipoMenuSistema,
    };
    await this.saveSession();
  }

  static async ensureUuidNavegador(): Promise<string> {
    if (this.session.uuidNavegador) return this.session.uuidNavegador;

    const stored = safeGet(STORAGE_KEYS.uuid);
    if (stored) {
      this.setUuidNavegador(stored);
      return stored;
    }

    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `uuid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

    this.setUuidNavegador(generated);
    safeSet(STORAGE_KEYS.uuid, generated);
    return generated;
  }

  static setJwToken(token: string): void {
    this.session.jwToken = token;
    void this.saveSession();
  }

  static getJwToken(): string {
    return this.session.jwToken;
  }

  static setRefreshToken(token: string): void {
    this.session.refreshToken = token;
    void this.saveSession();
  }

  static getRefreshToken(): string {
    return this.session.refreshToken || '';
  }

  static setTokenExpiresAt(expiresAtMs?: number): void {
    this.session.tokenExpiresAt = expiresAtMs;
    void this.saveSession();
  }

  static getTokenExpiresAt(): number | undefined {
    return this.session.tokenExpiresAt;
  }

  static setAuthTokens(token: string, refreshToken?: string, expiresInSeconds?: number): void {
    this.session.jwToken = token;
    if (typeof refreshToken === 'string') {
      this.session.refreshToken = refreshToken;
    }
    if (typeof expiresInSeconds === 'number' && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0) {
      this.session.tokenExpiresAt = Date.now() + expiresInSeconds * 1000;
    }
    void this.saveSession();
  }

  static setNumHD(value: string): void {
    this.session.numHD = value;
    void this.saveSession();
  }

  static getNumHD(): string {
    return this.session.numHD;
  }

  static setChaveCriptoHD(value: string): void {
    this.session.chaveCriptoHD = value;
    void this.saveSession();
  }

  static getChaveCriptoHD(): string {
    return this.session.chaveCriptoHD;
  }

  static getChaveApi(): string {
    return this.session.chaveCriptoHD;
  }

  static setNumAcessos(value?: number): void {
    this.session.numAcessos = value;
    void this.saveSession();
  }

  static getNumAcessos(): number | undefined {
    return this.session.numAcessos;
  }

  static setSituacaoLicenca(value?: number): void {
    this.session.situacaoLicenca = value;
    void this.saveSession();
  }

  static getSituacaoLicenca(): number | undefined {
    return this.session.situacaoLicenca;
  }

  static setDataValidadeLicenca(value?: string): void {
    this.session.dataValidadeLicenca = value;
    void this.saveSession();
  }

  static getDataValidadeLicenca(): string | undefined {
    return this.session.dataValidadeLicenca;
  }

  static setUsuario(value: string): void {
    this.session.usuario = value;
    void this.saveSession();
  }

  static getUsuario(): string {
    return this.session.usuario;
  }

  static setCodEmpresa(value?: number): void {
    this.session.codEmpresa = value;
    void this.saveSession();
  }

  static getCodEmpresa(): number | undefined {
    return this.session.codEmpresa;
  }

  static setNomeEmpresa(value: string): void {
    this.session.nomeEmpresa = value;
    void this.saveSession();
  }

  static getNomeEmpresa(): string {
    return this.session.nomeEmpresa;
  }

  static setCnpj(value: string): void {
    this.session.cnpj = value;
    void this.saveSession();
  }

  static getCnpj(): string {
    return this.session.cnpj;
  }

  static setUuidNavegador(value: string): void {
    this.session.uuidNavegador = value;
    safeSet(STORAGE_KEYS.uuid, value);
    void this.saveSession();
  }

  static getUuidNavegador(): string {
    return this.session.uuidNavegador;
  }

  static getGuidID(): string {
    return this.session.uuidNavegador;
  }

  static setIdSessaoUsuario(value?: number): void {
    this.session.idSessaoUsuario = value;
    void this.saveSession();
  }

  static getIdSessaoUsuario(): number | undefined {
    return this.session.idSessaoUsuario;
  }

  static setListaTransacaoUsuarioQSERPx(value: Array<Record<string, unknown>>): void {
    this.session.listaTransacaoUsuarioQSERPx = value || [];
    void this.saveSession();
  }

  static getListaTransacaoUsuarioQSERPx(): Array<Record<string, unknown>> {
    return this.session.listaTransacaoUsuarioQSERPx;
  }

  static setNivelUsuario(value?: number): void {
    this.session.nivelUsuario = value;
    void this.saveSession();
  }

  static getNivelUsuario(): number | undefined {
    return this.session.nivelUsuario;
  }

  static setTipoApontProd(value: string): void {
    this.session.tipoApontProd = value;
    void this.saveSession();
  }

  static getTipoApontProd(): string {
    return this.session.tipoApontProd;
  }

  static setTipoApontMaoObra(value: string): void {
    this.session.tipoApontMaoObra = value;
    void this.saveSession();
  }

  static getTipoApontMaoObra(): string {
    return this.session.tipoApontMaoObra;
  }

  static setTipoParadaMaquina(value: string): void {
    this.session.tipoParadaMaquina = value;
    void this.saveSession();
  }

  static getTipoParadaMaquina(): string {
    return this.session.tipoParadaMaquina;
  }

  static setTipoPreparacaoMaquina(value: string): void {
    this.session.tipoPreparacaoMaquina = value;
    void this.saveSession();
  }

  static getTipoPreparacaoMaquina(): string {
    return this.session.tipoPreparacaoMaquina || 'Apontamento Padrão';
  }

  static setPermitirApontamentoSemOperacao(value: boolean): void {
    this.session.permitirApontamentoSemOperacao = Boolean(value);
    void this.saveSession();
  }

  static getPermitirApontamentoSemOperacao(): boolean {
    return Boolean(this.session.permitirApontamentoSemOperacao);
  }

  static setTipoMenuSistema(value: unknown): void {
    this.session.tipoMenuSistema = normalizeTipoMenuSistema(value);
    void this.saveSession();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('qserpx:tipo-menu-changed'));
    }
  }

  static getTipoMenuSistema(): 'padrao' | 'simplificado' {
    return normalizeTipoMenuSistema(this.session.tipoMenuSistema);
  }

  static isMenuSimplificado(): boolean {
    return this.getTipoMenuSistema() === 'simplificado';
  }

  /**
   * Preferencia de tipo de menu por usuario, persistida apenas no front-end (localStorage),
   * igual ao Tipo de Apontamento. Nao existe no banco.
   */
  private static loadTipoMenuPorUsuario(): Record<string, 'padrao' | 'simplificado'> {
    const raw = safeGet(STORAGE_KEYS.tipoMenuPorUsuario);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  static getTipoMenuUsuario(codigoUsuario: string): 'padrao' | 'simplificado' {
    const chave = String(codigoUsuario ?? '').trim().toUpperCase();
    if (!chave) return 'padrao';
    return normalizeTipoMenuSistema(this.loadTipoMenuPorUsuario()[chave]);
  }

  static setTipoMenuUsuario(codigoUsuario: string, value: unknown): void {
    const chave = String(codigoUsuario ?? '').trim().toUpperCase();
    if (!chave) return;
    const mapa = this.loadTipoMenuPorUsuario();
    mapa[chave] = normalizeTipoMenuSistema(value);
    safeSet(STORAGE_KEYS.tipoMenuPorUsuario, JSON.stringify(mapa));

    if (chave === String(this.session.usuario ?? '').trim().toUpperCase()) {
      this.setTipoMenuSistema(mapa[chave]);
    }
  }

  /** Aplica na sessao a preferencia de menu salva para o usuario (usado no login). */
  static aplicarTipoMenuUsuario(codigoUsuario: string): void {
    this.setTipoMenuSistema(this.getTipoMenuUsuario(codigoUsuario));
  }

  static setCodigoLicenca(value: number | null): void {
    this.codigoLicenca = value;
    if (value !== null) {
      safeSet(STORAGE_KEYS.codigoLicenca, String(value));
    } else {
      safeRemove(STORAGE_KEYS.codigoLicenca);
    }
  }

  static getCodigoLicenca(): number | null {
    if (this.codigoLicenca !== null) return this.codigoLicenca;
    const stored = safeGet(STORAGE_KEYS.codigoLicenca);
    if (stored) {
      const num = parseInt(stored, 10);
      if (!Number.isNaN(num)) {
        this.codigoLicenca = num;
        return num;
      }
    }
    return null;
  }

  static setCodigoLicencaTeste(value: number | null): void {
    this.codigoLicencaTeste = value;
    if (value !== null) {
      safeSet(STORAGE_KEYS.codigoLicencaTeste, String(value));
    } else {
      safeRemove(STORAGE_KEYS.codigoLicencaTeste);
    }
  }

  static getCodigoLicencaTeste(): number | null {
    if (this.codigoLicencaTeste !== null) return this.codigoLicencaTeste;
    const stored = safeGet(STORAGE_KEYS.codigoLicencaTeste);
    if (stored) {
      const num = parseInt(stored, 10);
      if (!Number.isNaN(num)) {
        this.codigoLicencaTeste = num;
        return num;
      }
    }
    return null;
  }

  static setTipoLicenca(value: string | null): void {
    this.tipoLicenca = value;
  }

  static getTipoLicenca(): string | null {
    return this.tipoLicenca;
  }

  static setAtualizando(value: boolean): void {
    this._atualizando = value;
    if (value) sessionStorage.setItem('qserpx_atualizando', '1');
    else sessionStorage.removeItem('qserpx_atualizando');
  }

  static isAtualizando(): boolean {
    return this._atualizando || sessionStorage.getItem('qserpx_atualizando') === '1';
  }
}
