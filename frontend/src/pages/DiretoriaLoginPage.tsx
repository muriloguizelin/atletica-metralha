import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn } from 'lucide-react';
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
    <div className="admin-shell flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-line-subtle bg-surface p-6 sm:p-7">
        <div className="text-center">
          <img
            src="/logo-metralha.png"
            alt="Escudo Atlética Metralha"
            className="mx-auto h-14 w-14 rounded-full border border-line-subtle bg-surface p-1"
          />
          <h1 className="font-heading mt-4 text-3xl font-extrabold uppercase text-balance text-ink-primary">
            Painel da Diretoria
          </h1>
          <p className="mt-1 text-xs text-pretty text-ink-muted">
            Acesso restrito aos diretores da A.A.A.P.H.K. (Medicina UFMT)
          </p>
        </div>

        <div className="mt-6">
          {error && (
            <div className="mb-4 rounded-lg border border-status-danger-text/30 bg-status-danger-bg px-3.5 py-2.5 text-xs font-semibold text-status-danger-text">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-ink-secondary">
                E-mail
              </label>
              <input
                type="email"
                required
                placeholder="diretoria@atleticametralha.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-line-input bg-surface px-3.5 py-2.5 text-sm text-ink-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-secondary">Senha</label>
              <input
                type="password"
                required
                placeholder="Sua senha de acesso"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-line-input bg-surface px-3.5 py-2.5 text-sm text-ink-primary"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent-solid py-3 text-sm font-bold text-ink-inverse transition hover:bg-accent-hover disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {loading ? 'Entrando...' : 'Entrar no Painel'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-line-subtle pt-4 text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para a Loja Pública
            </Link>
            <button
              type="button"
              onClick={() => {
                setEmail('diretoria@atleticametralha.com.br');
                setPassword('Metralha@2026');
              }}
              className="font-semibold text-accent-text hover:underline"
            >
              Preencher teste
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
