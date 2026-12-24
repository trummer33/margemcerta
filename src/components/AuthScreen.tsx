'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { safeAuthDestination } from '@/lib/auth/routes';
import { PENDING_SIM_STORAGE_KEY } from '@/lib/pricing';

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isAuthenticated,
    isDemoMode,
    isDemoMode,
    signOut,
    supabaseEnabled,
    signIn,
    signInWithGoogle,
    requestPasswordReset,
    signUp,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(
    searchParams.get('mode') === 'signup' ? 'signup' : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isAdminPanel = searchParams.get('admin') === '1';
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPin, setAdminPin] = useState('');

  const getPostAuthDestination = () => {
    const destination = safeAuthDestination(searchParams.get('next'));
    if (destination) return destination;
    if (
      typeof window !== 'undefined' &&
      localStorage.getItem(PENDING_SIM_STORAGE_KEY)
    ) {
      return '/simulador';
    }
    return '/dashboard';
  };

  useEffect(() => {
    const queryMode = searchParams.get('mode');
    if (queryMode === 'signup' || queryMode === 'login') {
      setMode(queryMode);
    }
  }, [searchParams]);

  useEffect(() => {
    // Opening the login page from a local demo deliberately exits the demo;
    // it never signs out a real authenticated workspace.
    if (isDemoMode) {void signOut();return;}
    if (isAuthenticated) router.replace(getPostAuthDestination());
  }, [isAuthenticated, isDemoMode, signOut, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    if (mode === 'forgot') {
      const res = await requestPasswordReset(email);
      setLoading(false);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      setInfoMsg(
        'Se o e-mail estiver cadastrado, enviamos um link para redefinir sua senha.'
      );
      return;
    }

    const res =
      mode === 'login'
        ? await signIn(email, password)
        : await signUp(email, password, name || 'Minha Empresa');
    setLoading(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if ('needsEmailConfirmation' in res && res.needsEmailConfirmation) {
      setInfoMsg(
        'Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme para entrar.'
      );
      setMode('login');
      return;
    }
    router.replace(getPostAuthDestination());
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    const res = await signInWithGoogle(safeAuthDestination(searchParams.get('next')) ?? undefined);
    setLoading(false);
    if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto flex min-h-[calc(100vh-220px)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6 sm:py-12">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {mode === 'login'
                ? 'Entrar no Margenvo'
                : mode === 'signup'
                  ? 'Criar sua conta'
                  : 'Recuperar senha'}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              {mode === 'login'
                ? 'Entre com seu e-mail e senha para acessar sua operação.'
                : mode === 'signup'
                  ? 'Cadastre sua empresa e comece a precificar com margem real.'
                  : 'Informe seu e-mail para receber o link de redefinição.'}
            </p>
          </div>

          <div className="glass-card-ios p-5 sm:p-7">
            {/* iOS Segmented Tab */}
            {mode !== 'forgot' && (
              <div className="glass-subpanel mb-6 grid grid-cols-2 rounded-2xl p-1">
                {(['login', 'signup'] as const).map((tab) => {
                  const active = mode === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setMode(tab);
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className={`relative rounded-xl py-2 text-xs font-medium transition ${
                        active
                          ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                          : 'text-zinc-500 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-tab-pill"
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-xl bg-white/90 shadow-sm dark:bg-white/[0.15]"
                        />
                      )}
                      <span className="relative z-10">
                        {tab === 'login' ? 'Entrar' : 'Criar conta'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Nome da empresa ou loja
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Minha Empresa"
                      className="glass-input w-full py-2.5 pl-10 pr-3.5 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@empresa.com.br"
                    className="glass-input w-full py-2.5 pl-10 pr-3.5 text-sm"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Senha
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="text-[11px] font-medium text-[#087E73] transition hover:underline dark:text-[#5EEAD4]"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="glass-input w-full py-2.5 pl-10 pr-3.5 text-sm"
                    />
                  </div>
                </div>
              )}

              {infoMsg && (
                <p
                  role="status"
                  className="rounded-xl bg-[#087E73]/10 px-3 py-2 text-xs text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]"
                >
                  {infoMsg}
                </p>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl bg-[#DC2626]/10 px-3 py-2 text-xs text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                >
                  {errorMsg}
                </p>
              )}

              <motion.button
                type="submit"
                disabled={loading}
                whileTap={{ scale: 0.96 }}
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#087E73] py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#066B62] disabled:opacity-50 dark:bg-[#087E73] dark:hover:bg-[#066B62]"
              >
                {loading
                  ? 'Processando...'
                  : mode === 'login'
                    ? 'Acessar conta'
                    : mode === 'signup'
                      ? 'Criar conta gratuita'
                      : 'Enviar link de recuperação'}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </form>

            {mode === 'forgot' ? (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="text-xs font-medium text-zinc-600 transition hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]"
                >
                  Voltar para Entrar
                </button>
              </div>
            ) : (
              supabaseEnabled &&
              process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && (
                <>
                  <div className="my-5 flex items-center gap-3">
                    <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.1]" />
                    <span className="text-[11px] text-zinc-500">ou</span>
                    <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.1]" />
                  </div>
                  <motion.button
                    type="button"
                    disabled={loading}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleGoogleSignIn}
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-black/[0.08] bg-white/75 py-2.5 text-xs font-medium text-[#1D1D1F] shadow-sm backdrop-blur-xl transition hover:bg-white disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.46 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.3v3.12A12 12 0 0 0 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.3 14.27A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.38-2.27V6.61H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.39l4-3.12z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l4 3.12C6.24 6.89 8.88 4.78 12 4.78z"
                      />
                    </svg>
                    Continuar com Google
                  </motion.button>
                </>
              )
            )}

            {/* Protected Admin Diagnostics (?admin=1) */}
            {isAdminPanel && (
              <div className="glass-subpanel mt-5 p-3 text-[11px]">
                {!adminUnlocked ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      value={adminPin}
                      onChange={(e) => setAdminPin(e.target.value)}
                      placeholder="PIN de diagnóstico"
                      className="glass-input flex-1 px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (adminPin.trim() === 'MC-DIAG-2026') {
                          setAdminUnlocked(true);
                        }
                      }}
                      className="btn-apple-secondary px-2.5 py-1 text-xs"
                    >
                      Verificar
                    </button>
                  </div>
                ) : (
                  <p className="font-mono text-zinc-600 dark:text-zinc-400">
                    Auth provider:{' '}
                    {supabaseEnabled ? 'Conectado' : 'Modo Local/Demo'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}

export function AuthScreen() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#087E73] border-t-transparent dark:border-[#5EEAD4]" />
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
