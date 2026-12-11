import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { BuddyMascot } from '../components/BuddyMascot';
import { Button, Card } from '../components/ui';
import { useApp } from '../state/AppContext';

export function NotFoundPage() {
  const { t } = useApp();
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <Card className="flex flex-col items-center p-8 text-center">
        <BuddyMascot mood="curious" size={150} />
        <span className="mt-4 grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent"><Compass size={24} /></span>
        <h1 className="mt-4 text-3xl font-black text-ink">404</h1>
        <p className="mt-2 text-base font-bold text-ink">{t('This page wandered off for tea.')}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t('The page you were looking for does not exist. Your buddy can take you back.')}</p>
        <Link to="/" className="mt-6"><Button icon={<ArrowLeft size={16} />}>{t('Back to home')}</Button></Link>
      </Card>
    </div>
  );
}
