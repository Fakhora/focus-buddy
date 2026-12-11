import { Camera, CameraOff, Eye, Hand, ShieldCheck, Square } from 'lucide-react';
import { Badge, Button } from '../ui';
import { CameraPreview, type HandPointer, type Result as CameraResult } from './useCameraTracking';
import { intervalLabels } from '../../i18n';
import type { IntervalKind, StudyMode } from '../../types';
import { useApp } from '../../state/AppContext';

export function CameraPanel({ camera, classification, mode, hand }: {
  camera: CameraResult;
  classification: IntervalKind;
  mode: StudyMode;
  hand: HandPointer | null;
}) {
  const { t } = useApp();
  const active = camera.status === 'active';
  return (
    <section className="rounded-3xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-ink"><Camera size={18} className="text-primary" />{t('Optional camera')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t('Frames are processed on this device only. Nothing is recorded, stored or uploaded.')}</p>
        </div>
        <Badge tone={active ? 'danger' : 'neutral'} icon={active ? <Eye size={12} /> : <CameraOff size={12} />}>{active ? t('Camera active') : t('Camera off')}</Badge>
      </div>

      {active && (
        <div className="relative mt-4 aspect-video overflow-hidden rounded-2xl border border-line bg-ink">
          <CameraPreview stream={camera.stream} label={t('Local camera preview')} />
          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-xl bg-ink/70 px-3 py-2 text-[10px] font-bold text-white backdrop-blur">
            <span>{t('Local only · no recording')}</span>
            <span>{camera.faceVisible === null ? t('No face data yet') : camera.faceVisible ? t('Face visible') : t('No face visible')}</span>
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-[10px] font-bold text-muted">{t('Current label')}</p>
          <p className="mt-1 text-xs font-black text-ink">{t(intervalLabels[classification])}</p>
        </div>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-[10px] font-bold text-muted">{t('Study mode')}</p>
          <p className="mt-1 text-xs font-black text-ink">{t(mode === 'screen' ? 'Screen' : mode === 'paper' ? 'Paper & pen' : 'Mixed')}</p>
        </div>
      </div>

      <p className="mt-3 rounded-2xl bg-primary/8 p-3 text-[11px] leading-relaxed text-muted">
        {mode === 'paper'
          ? t('Paper mode: looking down at your notebook is expected. Face absence is never treated as distraction.')
          : t('Brief glances away and head turns are not judged. Only sustained absence may be labelled a possible interruption — and you can correct every label.')}
      </p>

      {hand && active && (
        <p className="mt-2 flex items-center gap-2 text-[11px] font-bold text-primary"><Hand size={14} />{t(hand.pinch ? 'Pinch detected' : 'Hand tracking ready')}</p>
      )}

      {camera.error && <p role="alert" className="mt-3 rounded-2xl bg-danger/12 p-3 text-xs font-semibold text-danger">{camera.error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {!active ? (
          <Button size="sm" icon={<Camera size={15} />} onClick={() => void camera.start()} disabled={camera.status === 'starting'}>
            {camera.status === 'starting' ? t('Starting camera…') : t('Enable camera')}
          </Button>
        ) : (
          <Button size="sm" variant="danger" icon={<Square size={14} />} onClick={camera.stop}>{t('Stop camera now')}</Button>
        )}
      </div>

      <p className="mt-3 flex items-start gap-2 text-[10px] leading-relaxed text-muted"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-primary" />{t('No facial recognition, no identity database, no gender inference, no emotion detection and no camera sharing.')}</p>
    </section>
  );
}
