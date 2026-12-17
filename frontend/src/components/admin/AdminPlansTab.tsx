import { useCallback, useEffect, useState } from 'react';
import { Crown, Plus, Save } from 'lucide-react';
import { apiFetch, parsePriceToCents, sanitizePriceInput } from '../../lib/api';
import { AdminPlan } from '../../types';

interface PlanDraft {
  name: string;
  description: string;
  priceReais: string;
  durationDays: string;
  benefitsText: string;
  active: boolean;
}

export function AdminPlansTab({ onNotify }: { onNotify: (msg: string) => void }) {
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [drafts, setDrafts] = useState<Record<number, PlanDraft>>({});
  const [showNew, setShowNew] = useState(false);
  const [newPlan, setNewPlan] = useState<PlanDraft>({
    name: '',
    description: '',
    priceReais: '190.00',
    durationDays: '365',
    benefitsText:
      'Desconto exclusivo na loja oficial\nValor reduzido nos lotes do Intermed\nCarteirinha digital de associado ativa',
    active: true,
  });

  const loadPlans = useCallback(async () => {
    const data = await apiFetch<AdminPlan[]>('/api/admin/plans');
    setPlans(data);
    const map: Record<number, PlanDraft> = {};
    for (const p of data) {
      map[p.id] = {
        name: p.name,
        description: p.description,
        priceReais: (p.priceCents / 100).toFixed(2),
        durationDays: String(p.durationDays),
        benefitsText: p.benefits.join('\n'),
        active: p.active,
      };
    }
    setDrafts(map);
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const toPayload = (d: PlanDraft) => ({
    name: d.name,
    description: d.description,
    priceCents: parsePriceToCents(d.priceReais),
    durationDays: Number(d.durationDays),
    benefits: d.benefitsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
    active: d.active,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch<AdminPlan>('/api/admin/plans', {
        method: 'POST',
        body: JSON.stringify(toPayload(newPlan)),
      });
      setShowNew(false);
      setNewPlan({ ...newPlan, name: '', description: '' });
      onNotify('Novo plano de associação criado!');
      await loadPlans();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar plano.');
    }
  };

  const handleSave = async (planId: number) => {
    const d = drafts[planId];
    if (!d) return;
    try {
      await apiFetch<AdminPlan>(`/api/admin/plans/${planId}`, {
        method: 'PUT',
        body: JSON.stringify(toPayload(d)),
      });
      onNotify(`Plano "${d.name}" salvo com sucesso!`);
      await loadPlans();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar plano.');
    }
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
            Planos de Associação ({plans.length})
          </h2>
          <p className="text-xs text-slate-500">
            Edite valores, vigência, benefícios ou crie novos planos (calouros, formandos, egressos).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white shadow hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Novo Plano
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border-2 border-emerald-600/40 bg-white p-5 shadow-md"
        >
          <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
            Criar Novo Plano de Sócio
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold uppercase text-slate-600">Nome</label>
              <input
                required
                value={newPlan.name}
                onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600">Valor (R$)</label>
              <input
                required
                inputMode="decimal"
                value={newPlan.priceReais}
                onChange={(e) =>
                  setNewPlan({ ...newPlan, priceReais: sanitizePriceInput(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600">
                Duração (dias)
              </label>
              <input
                type="number"
                min={1}
                required
                value={newPlan.durationDays}
                onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold uppercase text-slate-600">Descrição</label>
              <input
                required
                value={newPlan.description}
                onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold uppercase text-slate-600">
                Benefícios (1 por linha)
              </label>
              <textarea
                rows={3}
                value={newPlan.benefitsText}
                onChange={(e) => setNewPlan({ ...newPlan, benefitsText: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold uppercase text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
            >
              Criar Plano
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {plans.map((plan) => {
          const d = drafts[plan.id];
          if (!d) return null;
          return (
            <div
              key={plan.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-gold-solid" />
                  <span className="font-mono text-xs text-slate-400">{plan.code}</span>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={d.active}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [plan.id]: { ...d, active: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                  {d.active ? 'Visível no site' : 'Oculto'}
                </label>
              </div>

              <div className="mt-3 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">Nome</label>
                  <input
                    value={d.name}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [plan.id]: { ...d, name: e.target.value } }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500">
                      Valor (R$)
                    </label>
                    <input
                      inputMode="decimal"
                      value={d.priceReais}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...d, priceReais: sanitizePriceInput(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500">
                      Vigência (dias)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={d.durationDays}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...d, durationDays: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Descrição
                  </label>
                  <textarea
                    rows={2}
                    value={d.description}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [plan.id]: { ...d, description: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Benefícios (1 por linha)
                  </label>
                  <textarea
                    rows={3}
                    value={d.benefitsText}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [plan.id]: { ...d, benefitsText: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => handleSave(plan.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Salvar Plano
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
