'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AudioLines } from 'lucide-react';
import { createClient } from '@/lib/supabase';

type AuthMode = 'signin' | 'signup';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setError('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Заполни электронную почту и пароль.');
      return;
    }

    if (mode === 'signup' && displayName.trim().length < 2) {
      setError('Имя должно содержать минимум 2 символа.');
      return;
    }

    if (mode === 'signup' && password.length < 8) {
      setError('Для beta используй пароль не короче 8 символов.');
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/confirm`,
          },
        });

        if (signUpError) throw signUpError;

        if (data.session) {
          router.replace('/account');
          router.refresh();
          return;
        }

        setMessage(
          'Аккаунт создан. Проверь почту и перейди по ссылке подтверждения, чтобы завершить регистрацию.',
        );
        setMode('signin');
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (signInError) throw signInError;

        router.replace('/account');
        router.refresh();
      }
    } catch (caught) {
      const text = caught instanceof Error ? caught.message : 'Неизвестная ошибка.';
      setError(text);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-3xl border border-white/10 bg-panel p-6 md:p-8">
      <AudioLines className="text-accent" size={30} />
      <h1 className="mt-5 text-2xl font-bold">
        {mode === 'signup' ? 'Создание аккаунта' : 'Вход в SoundSpace'}
      </h1>
      <p className="mt-2 text-sm leading-5 text-zinc-400">
        {mode === 'signup'
          ? 'Создай аккаунт, чтобы сохранять музыку и редактировать совместные плейлисты.'
          : 'Войди, чтобы открыть свою библиотеку и плейлисты.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === 'signup' && (
          <label className="block text-sm">
            <span className="mb-2 block text-zinc-300">Имя пользователя</span>
            <input
              autoComplete="nickname"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={40}
              required
              className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-accent"
              placeholder="Например, Egor"
            />
          </label>
        )}

        <label className="block text-sm">
          <span className="mb-2 block text-zinc-300">Электронная почта</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-accent"
            placeholder="name@example.com"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-2 block text-zinc-300">Пароль</span>
          <input
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={mode === 'signup' ? 8 : undefined}
            required
            className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-accent"
            placeholder="Не менее 8 символов для регистрации"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-accent py-3 text-sm font-semibold text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? 'Подожди...'
            : mode === 'signup'
              ? 'Зарегистрироваться'
              : 'Войти'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'signin' ? 'signup' : 'signin');
          setError('');
          setMessage('');
        }}
        className="mt-5 w-full text-center text-sm text-accent hover:underline"
      >
        {mode === 'signin'
          ? 'Нет аккаунта? Зарегистрироваться'
          : 'Уже есть аккаунт? Войти'}
      </button>

      <Link href="/" className="mt-4 block text-center text-sm text-zinc-500 hover:text-white">
        Вернуться на главную
      </Link>
    </section>
  );
}
