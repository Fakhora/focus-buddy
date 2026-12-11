import type { ReactNode } from 'react';
import { useApp } from '../state/AppContext';
import { BuddyMascot } from './BuddyMascot';
import { Badge, Card } from './ui';
import { common } from '../i18n';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { t } = useApp();
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 pb-10 pt-8 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:pt-16">
      <div className="hidden flex-col items-center text-center lg:flex">
        <BuddyMascot mood="happy" size={220} />
        <h2 className="mt-5 text-3xl font-black text-ink">{t('Study with a buddy, not a boss.')}</h2>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{t('Your real name is optional and private. Pick whatever display name feels right for this session.')}</p>
      </div>
      <Card className="p-6 sm:p-8">
        <div className="mb-6">
          <Badge tone="warning">{t(common.demo)}</Badge>
          <h1 className="mt-4 text-2xl font-black text-ink sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
        </div>
        {children}
      </Card>
    </div>
  );
}
