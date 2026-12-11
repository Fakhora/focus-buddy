import { describe, expect, it } from 'vitest';
import {
  classifyObservation, initialFocusAccumulator, thresholds,
} from '../lib/fairFocus';

describe('Fair Focus engine', () => {
  it('returns Unknown when tracking is unavailable — no evidence, no judgement', () => {
    const result = classifyObservation(
      initialFocusAccumulator,
      { faceVisible: false, trackingAvailable: false },
      'screen',
      1000,
    );
    expect(result.kind).toBe('unknown');
    expect(result.reason).toBe('tracking-unavailable');
    expect(result.accumulator.absenceStartedAt).toBeNull();
  });

  it('labels a visible face as Uninterrupted regardless of head angle', () => {
    const result = classifyObservation(
      initialFocusAccumulator,
      { faceVisible: true, trackingAvailable: true, yawProxy: 0.9 },
      'screen',
      1000,
    );
    expect(result.kind).toBe('uninterrupted');
    expect(result.reason).toBe('face-visible');
  });

  it('never penalises looking away in paper mode', () => {
    const started = classifyObservation(
      initialFocusAccumulator,
      { faceVisible: false, trackingAvailable: true },
      'paper',
      1000,
    );
    const later = classifyObservation(
      started.accumulator,
      { faceVisible: false, trackingAvailable: true },
      'paper',
      1000 + thresholds.paper.interruption + 100_000,
    );
    expect(started.kind).toBe('unknown');
    expect(later.kind).toBe('unknown');
    expect(later.reason).toBe('paper-mode');
  });

  it('only labels sustained screen absence as a possible interruption', () => {
    const at = 10_000;
    const brief = classifyObservation(
      initialFocusAccumulator,
      { faceVisible: false, trackingAvailable: true },
      'screen',
      at,
    );
    expect(brief.kind).toBe('unknown');
    expect(brief.accumulator.absenceStartedAt).toBe(at);

    const sustained = classifyObservation(
      brief.accumulator,
      { faceVisible: false, trackingAvailable: true },
      'screen',
      at + thresholds.screen.interruption,
    );
    expect(sustained.kind).toBe('possible_interruption');
    expect(sustained.reason).toBe('sustained-absence');
  });

  it('uses a longer, more forgiving threshold in mixed mode', () => {
    expect(thresholds.mixed.interruption).toBeGreaterThan(thresholds.screen.interruption);
  });

  it('resets the absence window as soon as the face is visible again', () => {
    const result = classifyObservation(
      { absenceStartedAt: 1000, lastClassification: 'possible_interruption', lastReason: 'sustained-absence' },
      { faceVisible: true, trackingAvailable: true },
      'screen',
      5000,
    );
    expect(result.kind).toBe('uninterrupted');
    expect(result.accumulator.absenceStartedAt).toBeNull();
  });
});
