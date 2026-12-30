import { supabase } from './supabase';
import type { LicencaPayload } from './apiCalls';

const LICENCA_PUBLIC_COLUMNS =
  'id,id_sistema,id_cliente,situacao_licenca,data_validade,mensagem_fim_validade,dias_ant_mensagem_fim_validade,numero_hd,tipo_licenca,numero_acessos,versao_sistema,tipo_banco,versao_limite';

export type LicencaSistemaPublica = {
  id?: number;
  id_sistema?: number;
  id_cliente?: number;
  situacao_licenca?: number;
  data_validade?: string;
  mensagem_fim_validade?: string;
  dias_ant_mensagem_fim_validade?: number;
  numero_hd?: string;
  tipo_licenca?: number;
  numero_acessos?: number;
  versao_sistema?: string;
  tipo_banco?: number | string;
  versao_limite?: string;
};

/**
 * Monta o payload de gravação local da licença na QSAPI sem trafegar
 * credenciais de banco (`instancia_sql`, `nome_banco`, `usuario_sql`, `senha_sql`) no navegador.
 */
export const buildLicencaSistemaPayload = (
  lic: any,
  numeroHdFallback?: string,
  formatDate?: (value?: string) => string | undefined,
): LicencaPayload => {
  const rawValidade = lic?.data_validade ?? lic?.dataValidade;
  return {
    id: lic?.id ?? lic?.idLicenca,
    situacao_licenca: lic?.situacao_licenca ?? lic?.situacaoLicenca,
    data_validade: formatDate ? formatDate(rawValidade) : rawValidade,
    mensagem_fim_validade: lic?.mensagem_fim_validade ?? lic?.mensagemFimValidade,
    dias_ant_mensagem_fim_validade:
      lic?.dias_ant_mensagem_fim_validade ?? lic?.diasAntMensagemFimValidade,
    numero_acessos: lic?.numero_acessos ?? lic?.numeroAcessos,
    numero_hd: numeroHdFallback ?? lic?.numero_hd ?? lic?.numeroHd,
    versao_sistema: lic?.versao_sistema ?? lic?.versaoSistema,
    versao_limite: lic?.versao_limite ?? lic?.versaoLimite,
    tipo_licenca: lic?.tipo_licenca ?? lic?.tipoLicenca,
    tipo_banco: lic?.tipo_banco ?? lic?.tipoBanco,
  };
};

export type SistemaVersao = {
  id: number;
  num_versao: string;
  data_versao: string | null;
  id_sistema: number | null;
  script_sql: string | null;
  sistema_dependencia: string | null;
  caminho_backup: string | null;
  url_download: string | null;
  script_postgres: string | null;
};

export const buscarVersoesQsErp = async (): Promise<SistemaVersao[]> => {
  const { data, error } = await supabase
    .from('sistema_versao')
    .select('*')
    .eq('id_sistema', 3)
    .not('url_download', 'is', null)
    .neq('url_download', '')
    .order('num_versao', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SistemaVersao[];
};

export const buscarVersoesPorSistema = async (idSistema: number): Promise<SistemaVersao[]> => {
  const { data, error } = await supabase
    .from('sistema_versao')
    .select('*')
    .eq('id_sistema', idSistema)
    .not('url_download', 'is', null)
    .neq('url_download', '')
    .order('num_versao', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SistemaVersao[];
};

export type LicencaParams = {
  idCliente?: string;
  idLicenca?: string;
};

export type LicencaTransacaoAcaoParams = {
  idLicenca?: string;
  idCliente?: string;
};

export type LicencaPorHdParams = {
  numeroHd: string;
  idSistema?: number;
};

export type LembretesQueryParams = {
  cnpjEmpresa: string;
  codigoUsuario: string;
};

export const buscaLicencaCliente = async ({ idCliente, idLicenca }: LicencaParams) => {
  const { data, error } = await supabase
    .from('licenca_transacao_view')
    .select('*')
    .match({
      ...(idCliente ? { id_cliente: idCliente } : {}),
      ...(idLicenca ? { id_licenca: idLicenca } : {}),
    });
  if (error) throw error;
  return data;
};

export const licencaTransacoesAcao = async ({ idLicenca, idCliente }: LicencaTransacaoAcaoParams) => {
  const { data, error } = await supabase
    .from('licenca_transacoes_acao_view')
    .select('id,id_transacao,codigo_acao,descricao_acao,id_cliente,id_licenca')
    .match({
      ...(idLicenca ? { id_licenca: idLicenca } : {}),
      ...(idCliente ? { id_cliente: idCliente } : {}),
    });
  if (error) throw error;
  return data;
};

export const transacaoAcao = async () => {
  const { data, error } = await supabase
    .from('licenca_transacoes_acao_view')
    .select('id,id_transacao,codigo_acao,descricao_acao');
  if (error) throw error;
  return data;
};

export const licencaPorHd = async ({ numeroHd, idSistema = 1 }: LicencaPorHdParams) => {
  const hdLimpo = String(numeroHd || '').trim();
  if (!hdLimpo) return [];

  // Usa RPC SECURITY DEFINER no Supabase para não expor SELECT direto na tabela licenca
  // nem retornar credenciais SQL (usuario_sql/senha_sql) para o navegador.
  const { data: rpcData, error: rpcError } = await supabase.rpc('buscar_licenca_por_hd', {
    p_numero_hd: hdLimpo,
    p_id_sistema: idSistema,
  });

  if (!rpcError) {
    if (Array.isArray(rpcData)) return rpcData as LicencaSistemaPublica[];
    return rpcData ? [rpcData as LicencaSistemaPublica] : [];
  }

  const rpcAusente =
    rpcError.code === 'PGRST202' ||
    rpcError.code === '42883' ||
    /buscar_licenca_por_hd/i.test(rpcError.message || '');

  if (!rpcAusente) throw rpcError;

  // Fallback transitório apenas com colunas públicas (sem credenciais SQL) caso a RPC ainda não tenha sido criada.
  const { data, error } = await supabase
    .from('licenca')
    .select(LICENCA_PUBLIC_COLUMNS)
    .match({ numero_hd: hdLimpo, id_sistema: idSistema });
  if (error) throw error;
  return (data ?? []) as LicencaSistemaPublica[];
};

// ============================================
// API: Buscar Lembretes do Supabase
// ============================================
export const buscarLembretesQS = async ({ cnpjEmpresa, codigoUsuario }: LembretesQueryParams) => {
  console.log('Query Lembretes - Params:', { cnpjEmpresa, codigoUsuario });

  const { data, error } = await supabase
    .from('lembretes')
    .select('*')
    .eq('cnpj_empresa', cnpjEmpresa)
    .eq('codigo_usuario', codigoUsuario)
    .order('data', { ascending: true });

  if (error) {
    console.error('Erro ao buscar lembretes:', error);
    return [];
  }

  console.log('Lembretes retornados:', data);
  return data || [];
};

// ============================================
// API: Buscar Notificações QS do Supabase
// ============================================
export const buscarNotificacoesQS = async () => {
  const { data, error } = await supabase
    .from('notificacao_QS')
    .select('*')
    .eq('publicado', true)
    .order('data_notificacao', { ascending: false });

  if (error) {
    console.error('Erro ao buscar notificações QS:', error);
    return [];
  }
  return data || [];
};

// ============================================
// API: Criar novo lembrete no Supabase
// ============================================
export const criarLembrete = async (lembrete: {
  titulo: string;
  conteudo: string;
  data: string;
  cnpj_empresa: string;
  codigo_usuario: string;
  cor: string;
}) => {
  const { data, error } = await supabase
    .from('lembretes')
    .insert([lembrete])
    .select();

  if (error) {
    console.error('Erro ao criar lembrete:', error);
    throw error;
  }
  return data;
};

// ============================================
// API: Deletar lembrete do Supabase
// ============================================
export const deleteLembrete = async (params: {
  id: number;
  cnpj_empresa: string;
  codigo_usuario: string;
}) => {
  const { error } = await supabase
    .from('lembretes')
    .delete()
    .match({
      id: params.id,
      cnpj_empresa: params.cnpj_empresa,
      codigo_usuario: params.codigo_usuario,
    });

  if (error) {
    console.error('Erro ao deletar lembrete:', error);
    throw error;
  }
  return true;
};

export default {
  buscaLicencaCliente,
  licencaTransacoesAcao,
  transacaoAcao,
  licencaPorHd,
  buildLicencaSistemaPayload,
  buscarLembretesQS,
  buscarNotificacoesQS,
  criarLembrete,
  deleteLembrete,
};
