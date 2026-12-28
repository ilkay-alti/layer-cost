'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Box, Eye, EyeOff } from 'lucide-react';
import { Card, Input, Label } from '@/components/ui/primitives';

export function AuthCardShell({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] p-4">
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link
            href="/"
            className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-zinc-950 transition-transform hover:scale-105"
            aria-label="LayerCost ana sayfa"
          >
            <Box className="h-6 w-6" />
          </Link>
          <h1 className="text-xl font-bold text-zinc-50">{title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
        </div>

        {children}

        {footer ? <div className="mt-5 text-center text-xs text-zinc-400">{footer}</div> : null}
      </Card>
    </div>
  );
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  colorClass: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(password) && /\d/.test(password)) score += 1;
  if (password.length >= 12) score += 1;
  if (/[^A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(password)) score += 1;

  if (score <= 1) return { score, label: 'Zayıf', colorClass: 'bg-red-500' };
  if (score === 2) return { score, label: 'Orta', colorClass: 'bg-amber-400' };
  if (score === 3) return { score, label: 'İyi', colorClass: 'bg-cyan-400' };
  return { score, label: 'Güçlü', colorClass: 'bg-emerald-500' };
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
  showStrength = false,
  required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
  showStrength?: boolean;
  required?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength && value.length > 0 ? evaluatePasswordStrength(value) : null;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 transition-colors hover:text-zinc-100"
          aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {strength ? (
        <div className="space-y-1 pt-0.5">
          <div className="flex gap-1">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  step <= strength.score ? strength.colorClass : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] text-zinc-400">
            Şifre gücü: <span className="font-medium text-zinc-200">{strength.label}</span> (en
            az 8 karakter, harf ve rakam)
          </p>
        </div>
      ) : null}
    </div>
  );
}
