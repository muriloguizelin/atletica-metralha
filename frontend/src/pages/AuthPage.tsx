import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import {
  EMAIL_REGEX,
  maskCpf,
  maskPhone,
  validateRegisterFields,
} from '../lib/validation';

export function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cpf, setCpf] = useState('');
  const [rg, setRg] = useState('');
  const [phone, setPhone] = useState('');
  const [ra, setRa] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (mode === 'login') {
      if (!EMAIL_REGEX.test(email.trim())) {
        setFieldErrors({ email: 'Informe um e-mail válido.' });
        return;
      }
    } else {
      const validationErrors = validateRegisterFields({
        name,
        email,
        password,
        cpf,
        rg,
        phone,
        ra,
      });
      if (Object.keys(validationErrors).length > 0) {
        setFieldErrors(validationErrors);
        setError('Verifique os campos destacados antes de continuar.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          name: name.trim().replace(/\s+/g, ' '),
          email: email.trim().toLowerCase(),
          password,
          cpf: cpf.trim(),
          rg: rg.trim(),
          phone: phone.trim(),
          ra: ra.trim(),
        });
      }
      navigate(nextPath);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (field: string) =>
    `mt-1 w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink-primary focus:outline-none ${
      fieldErrors[field]
        ? 'border-status-danger-text focus:border-status-danger-text'
        : 'border-line-input focus:border-ink-primary'
    }`;

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <div className="overflow-hidden rounded-xl border border-transparent bg-surface shadow-elevated">
        <div className="hero-stage px-6 py-7 text-center text-ink-inverse">
          <img
            src="/logo-metralha.png"
            alt="Escudo Metralha"
            className="mx-auto h-14 w-14 rounded-full bg-surface p-1 ring-2 ring-gold-onDark"
          />
          <h1 className="font-heading mt-3 text-3xl font-extrabold uppercase">
            {mode === 'login' ? 'Acessar Conta' : 'Criar Conta'}
          </h1>
          <p className="text-xs text-ink-inverse-muted">Atlética Metralha • Medicina UFMT</p>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 gap-1.5 rounded-[12px] bg-subtle p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setFieldErrors({});
              }}
              className={`rounded-[8px] py-2 text-xs font-bold uppercase transition-[background-color,color] duration-150 ease-out ${
                mode === 'login' ? 'bg-inverse text-gold-onDark' : 'text-ink-secondary'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setFieldErrors({});
              }}
              className={`rounded-[8px] py-2 text-xs font-bold uppercase transition-[background-color,color] duration-150 ease-out ${
                mode === 'register' ? 'bg-inverse text-gold-onDark' : 'text-ink-secondary'
              }`}
            >
              Cadastrar
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger-text">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex.: Maria Clara Silva"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearFieldError('name');
                  }}
                  className={inputClass('name')}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                    {fieldErrors.name}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">
                E-mail {mode === 'register' ? '*' : ''}
              </label>
              <input
                type="email"
                required
                placeholder="nome@dominio.com.br"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError('email');
                }}
                className={inputClass('email')}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">
                Senha {mode === 'register' ? '*' : ''}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                placeholder={mode === 'register' ? 'Mín. 8 caracteres (letras e números)' : ''}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError('password');
                }}
                className={inputClass('password')}
              />
              {fieldErrors.password && (
                <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-ink-secondary">
                      CPF *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={14}
                      placeholder="000.000.000-00"
                      value={cpf}
                      onChange={(e) => {
                        setCpf(maskCpf(e.target.value));
                        clearFieldError('cpf');
                      }}
                      className={inputClass('cpf')}
                    />
                    {fieldErrors.cpf && (
                      <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                        {fieldErrors.cpf}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-ink-secondary">RG</label>
                    <input
                      type="text"
                      maxLength={20}
                      placeholder="Opcional"
                      value={rg}
                      onChange={(e) => {
                        setRg(e.target.value);
                        clearFieldError('rg');
                      }}
                      className={inputClass('rg')}
                    />
                    {fieldErrors.rg && (
                      <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                        {fieldErrors.rg}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-ink-secondary">
                      WhatsApp *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={15}
                      placeholder="(65) 99999-9999"
                      value={phone}
                      onChange={(e) => {
                        setPhone(maskPhone(e.target.value));
                        clearFieldError('phone');
                      }}
                      className={inputClass('phone')}
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-ink-secondary">
                      RA / Matrícula UFMT
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      placeholder="Opcional"
                      value={ra}
                      onChange={(e) => {
                        setRa(e.target.value.replace(/\s/g, ''));
                        clearFieldError('ra');
                      }}
                      className={inputClass('ra')}
                    />
                    {fieldErrors.ra && (
                      <p className="mt-1 text-[11px] font-medium text-status-danger-text">
                        {fieldErrors.ra}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-solid py-3 text-sm font-bold uppercase tracking-wider text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover enabled:active:scale-[0.96] disabled:opacity-60"
            >
              {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar minha conta'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-6 rounded-xl border border-line-subtle bg-canvas p-3.5 text-xs text-ink-secondary">
              <p className="font-bold text-ink-primary">Contas de teste pré-carregadas:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail('aluno@ufmt.br');
                    setPassword('Aluno@2026');
                  }}
                  className="rounded-md border border-line-input bg-surface px-2.5 py-1 font-semibold text-ink-primary transition-[transform,border-color] duration-150 ease-out hover:border-ink-primary enabled:active:scale-[0.96]"
                >
                  Preencher Aluno
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('diretoria@atleticametralha.com.br');
                    setPassword('Metralha@2026');
                  }}
                  className="rounded-md border border-line-input bg-surface px-2.5 py-1 font-semibold text-ink-primary transition-[transform,border-color] duration-150 ease-out hover:border-accent-solid enabled:active:scale-[0.96]"
                >
                  Preencher Diretoria (Admin)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
