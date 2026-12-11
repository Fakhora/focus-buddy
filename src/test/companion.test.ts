import { describe, expect, it } from 'vitest';
import {
  companionLine, chooseCompanionState, dipReactionLine, feedReactionLine, lineArgsForProfile, nicknameFor,
  proactiveLine, teaInviteLine, treatLineArgs, treatLocalizedLabels,
} from '../lib/companion';
import { defaultProfile } from '../state/AppContext';
import type { AddressPreference, DrinkId, SnackId } from '../types';

const base = {
  college: 'engineering' as const,
  address: 'masculine' as const,
  lang: 'en' as const,
  nicknamesEnabled: true,
};

describe('Companion language', () => {
  it('builds a college nickname when nicknames are enabled', () => {
    expect(nicknameFor('engineering', 'masculine', 'en', true)).toMatch(/engineer/i);
  });

  it('uses no direct address when nicknames are disabled', () => {
    expect(nicknameFor('engineering', 'masculine', 'en', false)).toBe('');
  });

  it('honours an explicit preferred title and first-name style', () => {
    const context = { preferredTitle: 'Doctor', displayName: 'Sara Ali' };
    expect(nicknameFor('engineering', 'feminine', 'ar', true, { ...context, addressStyle: 'title' })).toBe('يا Doctor');
    expect(nicknameFor('engineering', 'feminine', 'en', true, { ...context, addressStyle: 'firstName' })).toBe('Sara');
    expect(nicknameFor('engineering', 'feminine', 'en', false, { ...context, addressStyle: 'firstName' })).toBe('Sara');
  });

  it('allows direct addressing to be switched off completely', () => {
    const args = { ...base, addressStyle: 'off' as const };
    expect(nicknameFor(args.college, args.address, args.lang, true, args)).toBe('');
    const line = companionLine({ ...args, state: 'focus' });
    expect(line).not.toMatch(/engineer|friend/i);
    expect(lineArgsForProfile(null, 'ar').addressStyle).toBe('off');
  });

  it('substitutes {nick} into the rendered line', () => {
    const line = companionLine({ ...base, state: 'focus', recent: [] });
    expect(line).not.toContain('{nick}');
    expect(line.length).toBeGreaterThan(0);
  });

  it('avoids repeating a recently shown line', () => {
    const first = companionLine({ ...base, state: 'focus', recent: [] });
    const second = companionLine({ ...base, state: 'focus', recent: [first] });
    expect(second).not.toBe(first);
  });

  it('uses neutral proactive lines when jokes are off or reduced', () => {
    const normal = proactiveLine({ ...base, state: 'tea_break', jokeLevel: 'normal' });
    for (const level of ['off', 'reduced'] as const) {
      const text = proactiveLine({ ...base, state: 'tea_break', jokeLevel: level });
      expect(text).not.toBe(normal);
      expect(text).toMatch(/short break|استراحة قصيرة/i);
    }
  });

  it('applies the global joke level to tea invitations and dip reactions', () => {
    const normalInvite = teaInviteLine({ ...base, jokeLevel: 'normal' });
    const normalReaction = dipReactionLine({ ...base, jokeLevel: 'normal' });
    for (const level of ['off', 'reduced'] as const) {
      expect(teaInviteLine({ ...base, jokeLevel: level })).not.toBe(normalInvite);
      expect(dipReactionLine({ ...base, jokeLevel: level })).not.toBe(normalReaction);
    }
  });

  it('never repeats the Arabic vocative in a rendered line', () => {
    const ar = { ...base, lang: 'ar' as const };
    const states = ['focus', 'possible_distraction', 'tea_break', 'motivation', 'rest', 'celebration'] as const;
    for (const state of states) {
      for (let i = 0; i < 30; i += 1) {
        expect(companionLine({ ...ar, state })).not.toContain('يا يا');
      }
    }
  });
});

describe('Companion state selection', () => {
  const state = {
    quietMode: false,
    voiceEnabled: true,
    teaCooldownActive: false,
    sustainedAbsenceMs: 0,
    breakActive: false,
    justCelebrated: false,
    lowMotivation: false,
  };

  it('treats silence as the highest priority', () => {
    expect(chooseCompanionState({ ...state, quietMode: true, justCelebrated: true }).valueOf()).toBe('silent');
  });

  it('celebrates completed work before other states', () => {
    expect(chooseCompanionState({ ...state, justCelebrated: true })).toBe('celebration');
  });

  it('keeps breaks restful during tea cooldown', () => {
    expect(chooseCompanionState({ ...state, breakActive: true, teaCooldownActive: true })).toBe('rest');
  });

  it('does not claim distraction from short absences', () => {
    expect(chooseCompanionState({ ...state, sustainedAbsenceMs: 1000 })).toBe('focus');
  });

  it('uses a careful possible-interruption state after sustained absence', () => {
    expect(chooseCompanionState({ ...state, sustainedAbsenceMs: 20_000 })).toBe('possible_distraction');
  });
});

describe('Saved treat preferences', () => {
  const argsFor = (drink: DrinkId, snack: SnackId, address: AddressPreference = 'neutral') => {
    const profile = { ...defaultProfile('treat-user', 'Sara', 'ar'), address };
    return treatLineArgs(profile, { drink, snack }, 'ar');
  };

  it('uses exact Egyptian Arabic openers for saved drinks and explicit feminine address only', () => {
    expect(teaInviteLine({ ...argsFor('bubble_tea', 'cake'), jokeLevel: 'normal' }))
      .toBe('البوبا تي جاهز!');
    expect(teaInviteLine({ ...argsFor('bubble_tea', 'cake', 'feminine'), jokeLevel: 'normal' }))
      .toBe('اتفضلي البوبا تي بتاعتك!');
    expect(teaInviteLine({ ...argsFor('tea', 'biscuits', 'feminine'), jokeLevel: 'normal' }))
      .toBe('اتفضلي الشاي بتاعك!');
    expect(teaInviteLine({ ...argsFor('tea', 'biscuits'), jokeLevel: 'normal' }))
      .toBe('الشاي جاهز!');
    expect(teaInviteLine({ ...argsFor('coffee', 'cake'), jokeLevel: 'normal' }))
      .toBe('قهوتك جاهزة!');
  });

  it('announces only the saved snack with item-appropriate wording', () => {
    const cases: [SnackId, string][] = [
      ['biscuits', 'بسكويت'], ['cookies', 'كوكيز'], ['cake', 'كعكة'], ['nuts', 'مكسرات'], ['fruit', 'فاكهة'],
    ];
    for (const [snack, label] of cases) {
      const line = dipReactionLine({ ...argsFor('coffee', snack), jokeLevel: 'normal', recent: [] });
      expect(line).toContain(label);
      for (const [other, otherLabel] of cases) {
        if (other !== snack) expect(line).not.toContain(otherLabel);
      }
    }
    expect(dipReactionLine({ ...argsFor('coffee', 'cake'), jokeLevel: 'off' })).toContain('لقمة');
    expect(dipReactionLine({ ...argsFor('coffee', 'cookies'), jokeLevel: 'off' })).toContain('قرمشة');
  });

  it('reads every displayed treat label from the canonical catalogs', () => {
    expect(treatLocalizedLabels('coffee', 'cake')).toEqual({
      drink: { en: 'Hot coffee', ar: 'قهوة سخنة' },
      snack: { en: 'Cake', ar: 'كعكة' },
    });
    expect(treatLocalizedLabels('bubble_tea', 'biscuits').drink.ar).toBe('شاي فقاعات باص وكرات');
  });

  it('never says tea when bubble tea is saved, for either drag action', () => {
    for (let i = 0; i < 30; i += 1) {
      const args = { ...argsFor('bubble_tea', 'cake'), jokeLevel: 'normal' as const, recent: [] };
      const dip = dipReactionLine(args);
      const fed = feedReactionLine(args);
      expect(dip).not.toContain('الشاي');
      expect(dip).not.toContain('شاي');
      expect(fed).not.toContain('الشاي');
      expect(fed).not.toContain('شاي');
      expect(fed).toContain('كعكة');
    }
    expect(feedReactionLine({ ...argsFor('bubble_tea', 'cake'), jokeLevel: 'off' })).not.toContain('شاي');
  });

  it('gives a distinct happy reaction when a snack is fed to the buddy', () => {
    const args = { ...argsFor('coffee', 'nuts'), jokeLevel: 'normal' as const, recent: [] };
    const fed = feedReactionLine(args);
    expect(fed).toContain('مكسرات');
    expect(fed).not.toContain('سقسقة');
    expect(feedReactionLine({ ...args, jokeLevel: 'off' })).toMatch(/أحسنت/);
  });
});
