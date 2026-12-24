'use client';

import { SegmentedControl, TextField } from 'mangafuki-ds';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { usePreferences } from '@/preferences/client';
import { isTime } from '@/theme/theme';
import { themeActions, useTheme } from '@/theme/ThemeProvider';
import styles from './conta.module.css';

type Times = { lightFrom: string; darkFrom: string };

/** Tema e troca pelo horário. */
export function Appearance() {
  const t = useTranslations('Account');
  const locale = useLocale();
  const { prefs, theme } = useTheme();
  const { preferences, failed } = usePreferences();
  // Guarda só horários que ainda não podem ser salvos. Os válidos vêm das preferências.
  const [draft, setDraft] = useState<Times | null>(null);
  const times = draft ?? prefs;
  const sameTime = draft !== null && isTime(draft.lightFrom) && draft.lightFrom === draft.darkFrom;

  function changeTime(change: Partial<Times>) {
    const next = { lightFrom: times.lightFrom, darkFrom: times.darkFrom, ...change };
    if (isTime(next.lightFrom) && isTime(next.darkFrom) && next.lightFrom !== next.darkFrom) {
      setDraft(null);
      themeActions.setTimes(next.lightFrom, next.darkFrom);
    } else {
      setDraft(next);
    }
  }

  function timeError(value: string) {
    if (!isTime(value)) return t('missingTime');
    return sameTime ? t('sameTime') : undefined;
  }

  function hint() {
    if (!prefs.auto) return t('manual');
    if (prefs.manualUntil === null) return t('scheduled');
    // O formatador do next-intl usa o fuso do servidor. Aqui vale o do aparelho.
    const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(prefs.manualUntil);
    return t('until', { time });
  }

  return (
    <section className={styles.box} aria-labelledby="aparencia">
      <h2 id="aparencia">{t('appearance')}</h2>
      <div className={styles.field}>
        <span className={styles.label} aria-hidden="true">
          {t('theme')}
        </span>
        <SegmentedControl
          label={t('theme')}
          value={theme}
          onValueChange={themeActions.setTheme}
          options={[
            { value: 'dark', label: t('dark') },
            { value: 'light', label: t('light') },
          ]}
        />
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={prefs.auto}
          onChange={(event) => {
            setDraft(null);
            themeActions.setAuto(event.target.checked);
          }}
        />
        {t('auto')}
      </label>
      {prefs.auto && (
        <div className={styles.times}>
          <TextField
            type="time"
            label={t('lightFrom')}
            value={times.lightFrom}
            error={timeError(times.lightFrom)}
            onChange={(event) => changeTime({ lightFrom: event.target.value })}
          />
          <TextField
            type="time"
            label={t('darkFrom')}
            value={times.darkFrom}
            error={timeError(times.darkFrom)}
            onChange={(event) => changeTime({ darkFrom: event.target.value })}
          />
        </div>
      )}
      <p className={styles.hint} role="status">
        {hint()}
      </p>
      <p className={failed ? styles.failure : styles.hint} role={failed ? 'alert' : undefined}>
        {t(failed ? 'notSaved' : preferences ? 'everywhere' : 'device')}
      </p>
    </section>
  );
}
