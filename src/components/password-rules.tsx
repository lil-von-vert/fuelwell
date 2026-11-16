import { Check, X } from 'lucide-react';

export const PW_RULES: [string, (p: string) => boolean][] = [
  ['At least 8 characters', (p) => p.length >= 8],
  ['An uppercase letter', (p) => /[A-Z]/.test(p)],
  ['A lowercase letter', (p) => /[a-z]/.test(p)],
  ['A number', (p) => /[0-9]/.test(p)],
];

export function PasswordRules({ value }: { value: string }) {
  const passed = PW_RULES.filter(([, f]) => f(value)).length;
  const strength = !value ? 0 : passed + (value.length >= 12 ? 1 : 0) + (/[^A-Za-z0-9]/.test(value) ? 1 : 0);
  const label = strength <= 2 ? 'Weak' : strength <= 4 ? 'Good' : 'Strong';
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i < strength ? (strength <= 2 ? 'bg-danger' : strength <= 4 ? 'bg-warn' : 'bg-brand') : 'bg-subtle'}`} />
        ))}
      </div>
      {value && <p className="mt-1 text-xs text-muted">Strength: {label}</p>}
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {PW_RULES.map(([t, f]) => (
          <li key={t} className={`flex items-center gap-1.5 text-xs ${f(value) ? 'text-brand' : 'text-muted'}`}>
            {f(value) ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 opacity-50" />} {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export const passwordOk = (p: string) => PW_RULES.every(([, f]) => f(p));
