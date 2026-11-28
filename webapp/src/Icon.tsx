import { icons } from 'lucide-react';
import type { IconRef } from '@istreampad/shared';

export function KeyIcon({ icon, size }: { icon?: IconRef; size: number }) {
  if (!icon) return null;
  if (icon.kind === 'emoji') {
    return (
      <span className="key-emoji" style={{ fontSize: size }} aria-hidden>
        {icon.value}
      </span>
    );
  }
  const L = icons[icon.value as keyof typeof icons];
  return L ? <L size={size} strokeWidth={1.75} aria-hidden /> : null;
}

export function UiIcon({ name, size = 18 }: { name: keyof typeof icons; size?: number }) {
  const L = icons[name];
  return <L size={size} strokeWidth={1.75} aria-hidden />;
}
