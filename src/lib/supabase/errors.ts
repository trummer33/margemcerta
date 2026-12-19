/**
 * Converte erros técnicos do Supabase/PostgreSQL/rede em mensagens amigáveis em pt-BR.
 */
export function formatSupabaseError(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : '';

  const lower = raw.toLowerCase();

  if (!raw) {
    return 'Não foi possível concluir a operação. Tente novamente em instantes.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  }
  if (lower.includes('user already registered')) {
    return 'Já existe uma conta cadastrada com este e-mail. Tente fazer login.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Você não tem permissão para alterar este registro na organização ativa.';
  }
  if (lower.includes('duplicate key') || lower.includes('unique constraint')) {
    return 'Já existe um registro com este mesmo identificador.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('timeout')
  ) {
    return 'Falha de conexão com o servidor. Verifique sua internet e tente novamente.';
  }
  if (lower.includes('jwt') || lower.includes('token') || lower.includes('session')) {
    return 'Sua sessão expirou. Faça login novamente para continuar.';
  }

  return 'Não foi possível salvar no servidor agora. Tente novamente em instantes.';
}
