'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  Mail,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isAuthenticated,
    supabaseEnabled,
    signIn,
    signUp,
    enterDemoMode,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isAdminPanel = searchParams.get('admin') === '1';
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPin, setAdminPin] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res =
      mode === 'login'
        ? await signIn(email, password)
        : await signUp(email, password, name || 'Minha Empresa');
    setLoading(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    router.replace('/dashboard');
  };

  const handleDemo = () => {
    enterDemoMode(false);
    router.push('/dashboard');
  };

  const handleOnboardingPreview = () => {
    enterDemoMode(true);
    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto flex min-h-[calc(100vh-220px)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6 sm:py-12">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {mode === 'login' ? 'Entrar no MargemCerta' : 'Criar sua conta'}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              {mode === 'login'
                ? 'Entre com seu e-mail e senha para acessar sua operação.'
                : 'Cadastre sua empresa e comece a precificar com margem real.'}
            </p>
          </div>

          <div className="glass-card-ios p-5 sm:p-7">
            {/* iOS Segmented Tab */}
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
                      placeholder="Ex: Burger House ou Loja Prime"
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

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Senha
                </label>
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
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0071E3] py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#0077ED] disabled:opacity-50 dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]"
              >
                {loading
                  ? 'Processando...'
                  : mode === 'login'
                    ? 'Acessar conta'
                    : 'Criar conta gratuita'}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.1]" />
              <span className="text-[11px] text-zinc-500">ou teste agora</span>
              <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.1]" />
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleDemo}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-black/[0.08] bg-white/60 py-2.5 text-xs font-medium text-[#1D1D1F] backdrop-blur-xl transition hover:bg-white/85 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
            >
              <PlayCircle className="h-4 w-4 text-[#0071E3] dark:text-[#0A84FF]" />
              Entrar no Modo Demonstração (8 produtos)
            </motion.button>

            <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
              <button
                type="button"
                onClick={handleOnboardingPreview}
                className="inline-flex items-center gap-1 transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Testar Onboarding
              </button>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#30D158]" />
                Sem cartão
              </span>
            </div>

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
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0071E3] border-t-transparent dark:border-[#0A84FF]" />
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
