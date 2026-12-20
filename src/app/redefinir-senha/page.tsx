'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { useApp } from '@/context/AppContext';

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const { updatePassword } = useApp();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 6) {
      setErrorMsg('A nova senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    setLoading(true);
    const res = await updatePassword(password);
    setLoading(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    setDone(true);
    setTimeout(() => {
      router.replace('/dashboard');
    }, 1500);
  };

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto flex min-h-[calc(100vh-220px)] max-w-5xl items-center justify-center px-4 py-10 sm:px-6 sm:py-12">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Redefinir senha
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              Escolha uma nova senha para acessar sua conta MargemCerta.
            </p>
          </div>

          <div className="glass-card-ios p-5 sm:p-7">
            {done ? (
              <div className="space-y-4 py-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#16A34A]/15 text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold">
                  Senha atualizada com sucesso!
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Redirecionando para o seu painel...
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Nova senha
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

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Confirmar nova senha
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita a nova senha"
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
                  {loading ? 'Salvando...' : 'Salvar nova senha'}
                  <ArrowRight className="h-4 w-4" />
                </motion.button>

                <div className="pt-2 text-center">
                  <Link
                    href="/entrar"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Voltar para Entrar
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
