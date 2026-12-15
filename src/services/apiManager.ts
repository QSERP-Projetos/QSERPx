import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { ROUTES } from '../constants/routes';
import { GlobalConfig } from './globalConfig';

export interface ApiCallParams {
  [key: string]: any;
}

export interface ApiCallHeaders {
  [key: string]: string;
}

export enum ApiCallType {
  GET = 'GET',
  POST = 'POST',
  PUT = 'PUT',
  DELETE = 'DELETE',
  PATCH = 'PATCH',
}

export interface ApiCallResponse<T = any> {
  data: T;
  statusCode: number;
  succeeded: boolean;
  jsonBody: any;
  bodyText: string;
}

export interface ApiCallRequestOptions {
  timeoutMs?: number;
  responseType?: 'json' | 'blob' | 'text';
}

class ApiManager {
  private static instance: ApiManager;
  private axiosInstance: AxiosInstance;
  private disconnectHandled = false;
  private refreshPromise: Promise<string | null> | null = null;

  private constructor() {
    this.axiosInstance = axios.create({
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  public static getInstance(): ApiManager {
    if (!ApiManager.instance) {
      ApiManager.instance = new ApiManager();
    }
    return ApiManager.instance;
  }

  public async makeApiCall<T = any>(
    apiUrl: string,
    callType: ApiCallType,
    headers: ApiCallHeaders = {},
    params: ApiCallParams = {},
    body: any = null,
    requestOptions: ApiCallRequestOptions = {},
  ): Promise<ApiCallResponse<T>> {
    const shouldBypassGuards = this.shouldBypassGlobalGuards(apiUrl);
    const baseUrl = this.extractBaseUrl(apiUrl);

    const buildConfig = (authToken?: string): AxiosRequestConfig => {
      const requestHeaders: Record<string, string> = {
        ...(headers || {}),
      };

      if (!shouldBypassGuards && authToken) {
        requestHeaders.Authorization = `Bearer ${authToken}`;
      }

      const config: AxiosRequestConfig = {
        method: callType,
        url: apiUrl,
        headers: requestHeaders,
      };

      if (requestOptions.responseType) {
        config.responseType = requestOptions.responseType;
      }

      if (typeof requestOptions.timeoutMs === 'number' && Number.isFinite(requestOptions.timeoutMs) && requestOptions.timeoutMs > 0) {
        config.timeout = requestOptions.timeoutMs;
      }

      // Preserve query params for every method because some endpoints validate write
      // requests using query string values in addition to (or instead of) JSON body.
      if (params && Object.keys(params).length > 0) {
        config.params = params;
      }

      // Adicionar body para POST/PUT/PATCH
      if (body && (callType === ApiCallType.POST || callType === ApiCallType.PUT || callType === ApiCallType.PATCH)) {
        config.data = body;
      }

      return config;
    };

    try {
      let activeToken = headers?.Authorization?.replace(/^Bearer\s+/i, '') || GlobalConfig.getJwToken();

      if (!shouldBypassGuards && baseUrl && GlobalConfig.getRefreshToken()) {
        const expiresAt = GlobalConfig.getTokenExpiresAt();
        if (!activeToken || (typeof expiresAt === 'number' && Date.now() >= expiresAt - 60_000)) {
          const refreshed = await this.refreshAccessToken(baseUrl);
          if (refreshed) {
            activeToken = refreshed;
          }
        }
      }

      const response: AxiosResponse<T> = await this.axiosInstance.request(buildConfig(activeToken));
      this.disconnectHandled = false;

      const responseBodyText = response.data instanceof Blob
        ? '[binary data]'
        : typeof response.data === 'string'
          ? response.data
          : JSON.stringify(response.data);

      return {
        data: response.data,
        statusCode: response.status,
        succeeded: response.status >= 200 && response.status < 300,
        jsonBody: response.data instanceof Blob ? null : response.data,
        bodyText: responseBodyText,
      };
    } catch (error: any) {
      const status = error?.response?.status;

      // Em 401 com refreshToken válido, renova em single-flight e refaz a requisição 1 vez.
      if (status === 401 && !shouldBypassGuards && baseUrl && GlobalConfig.getRefreshToken()) {
        const renewed = await this.refreshAccessToken(baseUrl);
        if (renewed) {
          try {
            const retryResp: AxiosResponse<T> = await this.axiosInstance.request(buildConfig(renewed));
            this.disconnectHandled = false;
            const retryText = retryResp.data instanceof Blob
              ? '[binary data]'
              : typeof retryResp.data === 'string'
                ? retryResp.data
                : JSON.stringify(retryResp.data);

            return {
              data: retryResp.data,
              statusCode: retryResp.status,
              succeeded: retryResp.status >= 200 && retryResp.status < 300,
              jsonBody: retryResp.data instanceof Blob ? null : retryResp.data,
              bodyText: retryText,
            };
          } catch (retryError: any) {
            error = retryError;
          }
        } else if (GlobalConfig.getUsuario()) {
          this.handleDisconnected();
        }
      }

      const finalStatus = error?.response?.status;
      const responseBody = error?.response?.data;
      let responseBodyText = '';
      if (typeof responseBody === 'string') {
        responseBodyText = responseBody;
      } else if (responseBody instanceof Blob) {
        responseBodyText = await responseBody.text().catch(() => '');
      } else if (responseBody != null) {
        responseBodyText = JSON.stringify(responseBody);
      }
      if (finalStatus >= 500 || !finalStatus) {
        console.error('API Call Error:', error);
      }

      return {
        data: null as T,
        statusCode: finalStatus || 500,
        succeeded: false,
        jsonBody: responseBody || null,
        bodyText: responseBodyText || error?.message || 'Unknown error',
      };
    }
  }

  private shouldBypassGlobalGuards(apiUrl: string): boolean {
    const normalized = String(apiUrl || '').toLowerCase();
    return (
      normalized.includes('/api/v1/token') ||
      normalized.includes('/api/v1/url') ||
      normalized.includes('/api/v1/login') ||
      normalized.includes('/api/v1/auth/')
    );
  }

  private extractBaseUrl(apiUrl: string): string {
    const raw = String(apiUrl || '').trim();
    if (!raw) return '';
    const marker = '/api/v1/';
    const index = raw.toLowerCase().indexOf(marker);
    if (index < 0) return raw.replace(/\/$/, '');
    return raw.slice(0, index).replace(/\/$/, '');
  }

  private async refreshAccessToken(baseUrl: string): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const currentRefresh = GlobalConfig.getRefreshToken();
    if (!currentRefresh) {
      return null;
    }

    this.refreshPromise = (async () => {
      try {
        const response = await this.axiosInstance.request({
          method: ApiCallType.POST,
          url: `${baseUrl}/api/v1/auth/refresh`,
          headers: {
            'Content-Type': 'application/json',
          },
          data: { refreshToken: currentRefresh },
        });

        const payload = response.data as any;
        const newToken = payload?.token || payload?.Token;
        const newRefresh = payload?.refreshToken || payload?.RefreshToken;
        const expiresIn = Number(payload?.expiresIn || payload?.ExpiresIn || 0);
        if (!newToken) return null;

        GlobalConfig.setAuthTokens(String(newToken), newRefresh ? String(newRefresh) : undefined, expiresIn || undefined);
        return String(newToken);
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private handleDisconnected(): void {
    if (this.disconnectHandled) return;
    this.disconnectHandled = true;

    void GlobalConfig.clearConfig();

    try {
      window.dispatchEvent(
        new CustomEvent('qserpx:toast', {
          detail: {
            message: 'Sessão expirada ou desconectada. Faça login novamente.',
            type: 'error',
            duration: 2500,
          },
        }),
      );
    } catch {
      // ignore toast event failures
    }

    try {
      const currentPath = window.location.pathname;
      if (currentPath !== ROUTES.login && currentPath !== ROUTES.configInicial) {
        window.setTimeout(() => {
          window.location.assign(ROUTES.login);
        }, 900);
      }
    } catch {
      // ignore navigation failures
    }
  }
}

export default ApiManager.getInstance();
