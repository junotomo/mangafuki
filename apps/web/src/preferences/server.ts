import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { preferences } from '@/db/schema';
import type { Preferences, PreferencesChange } from './rules';

type Row = typeof preferences.$inferSelect;

const toPreferences = (row: Row): Preferences => ({
  theme: {
    theme: row.theme,
    auto: row.themeAuto,
    lightFrom: row.lightFrom,
    darkFrom: row.darkFrom,
    manualUntil: row.themeManualUntil?.getTime() ?? null,
  },
  locale: row.locale,
  readingLanguage: row.readingLanguage,
  notify: row.notify,
});

const toColumns = ({ theme, locale, readingLanguage, notify }: PreferencesChange) => ({
  locale,
  readingLanguage,
  notify,
  ...(theme && {
    theme: theme.theme,
    themeAuto: theme.auto,
    lightFrom: theme.lightFrom,
    darkFrom: theme.darkFrom,
    themeManualUntil: theme.manualUntil === null ? null : new Date(theme.manualUntil),
  }),
});

/** Devolve `null` para uma conta que ainda não guardou nada. */
export async function readPreferences(userId: string): Promise<Preferences | null> {
  const [row] = await getDb().select().from(preferences).where(eq(preferences.userId, userId));
  return row ? toPreferences(row) : null;
}

export async function savePreferences(userId: string, change: PreferencesChange): Promise<Preferences> {
  const columns = toColumns(change);
  const [row] = await getDb()
    .insert(preferences)
    .values({ userId, ...columns })
    .onConflictDoUpdate({ target: preferences.userId, set: { ...columns, updatedAt: new Date() } })
    .returning();
  if (!row) throw new Error('As preferências não foram gravadas.');
  return toPreferences(row);
}
