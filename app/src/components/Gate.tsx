// Sign-in screen for the salon team. The password is checked on the server; the session cookie lasts a year.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { auth, login, type ApiError } from '../engine/library';
import logo from '../assets/gate-logo.png';
import { Btn } from './ui';

const field = 'rounded-xl border border-line bg-surface px-3.5 py-[13px] text-base font-semibold normal-case tracking-normal text-ink';
const label = 'flex flex-col gap-1.5 text-[11px] font-bold uppercase tracking-[.08em] text-muted';

export default function Gate() {
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState(auth.error);
  const [busy, setBusy] = useState(false);
  const userRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setErr(auth.error); const t = setTimeout(() => userRef.current?.focus(), 30); return () => clearTimeout(t); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(user.trim(), pass); setPass(''); }
    catch (x) {
      const a = x as ApiError;
      setErr(a.status === 401 ? 'Неверный логин или пароль. Проверьте раскладку и попробуйте снова.' : a.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="safe-sheet fixed inset-0 z-40 grid place-items-center bg-bg">
      <form onSubmit={submit} autoComplete="on" className="flex w-[min(100%,340px)] flex-col gap-3.5">
        <img src={logo} alt="Niro Pets Beauty Bar" className="mb-1.5 h-auto w-[min(100%,240px)] self-start" />
        <h1 className="m-0 text-2xl leading-[1.05] font-black tracking-[-.02em] text-balance">Сторис</h1>
        <p className="m-0 text-[13px] font-medium text-muted">Вход для команды салона</p>
        <label className={label}>Логин
          <input ref={userRef} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required
            value={user} onChange={e => setUser(e.target.value)} className={field} />
        </label>
        <label className={label}>Пароль
          <input name="password" type="password" autoComplete="current-password" required
            value={pass} onChange={e => setPass(e.target.value)} className={field} />
        </label>
        {err && <p className="m-0 text-[13px] font-semibold text-danger">{err}</p>}
        <Btn kind="primary" type="submit" disabled={busy} className="p-3.5 text-[15px]">Войти</Btn>
      </form>
    </div>
  );
}
