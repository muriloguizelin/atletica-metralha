import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function DiretoriaLoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user?.role === 'ADMIN') {
    navigate('/diretoria', { replace: true });
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const profile = await login(email, password);
      if (profile.role !== 'ADMIN') {
        setError('Esta conta não possui cargo ativo na Diretoria da Atlética.');
        return;
      }
      navigate('/diretoria', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciais inválidas.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-inverse px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-inverse-border bg-surface shadow-elevated">
        <div className="border-b border-inverse-border bg-inverse-elevated px-6 py-7 text-center text-ink-inverse">
          <img
            src="/logo-metralha.png"
            alt="Escudo Atlética Metralha"
            className="mx-auto h-14 w-14 rounded-full bg-surface p-1 ring-2 ring-gold-onDark"
          />
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-inverse px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-onDark">
            <ShieldCheck className="h-3.5 w-3.5" />
            Sistema Interno da Diretoria
          </div>
          <h1 className="font-heading mt-2 text-3xl font-extrabold uppercase">
            Portal A.A.A.P.H.K.
          </h1>
          <p className="mt-1 text-xs text-ink-inverse-muted">
            Acesso restrito a Presidente, Vice, Secretário e Diretores setoriais.
          </p>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-lg bg-status-danger-bg px-3.5 py-2.5 text-xs font-semibold text-status-danger-text">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">
                E-mail da Diretoria
              </label>
              <input
                type="email"
                required
                placeholder="diretoria@atleticametralha.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line-input bg-white px-3.5 py-2.5 text-sm text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">Senha</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line-input bg-white px-3.5 py-2.5 text-sm text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {loading ? 'Entrando...' : 'Entrar no Portal da Diretoria'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-line-subtle pt-4 text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para a Loja
            </Link>
            <button
              type="button"
              onClick={() => {
                setEmail('diretoria@atleticametralha.com.br');
                setPassword('Metralha@2026');
              }}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Preencher Presidente (teste)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
