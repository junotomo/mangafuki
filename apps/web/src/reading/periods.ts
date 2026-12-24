export const periods = ['week', 'month', 'year'] as const;
export type Period = (typeof periods)[number];

const saoPaulo = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Dia em São Paulo, no formato `AAAA-MM-DD`. */
export const dayOf = (moment: Date) => saoPaulo.format(moment);

/** Primeiro dia da semana, do mês e do ano atuais. A semana começa na segunda-feira. */
export function periodStarts(now: Date): Record<Period, string> {
  const today = dayOf(now);
  const monday = new Date(`${today}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return {
    week: monday.toISOString().slice(0, 10),
    month: `${today.slice(0, 7)}-01`,
    year: `${today.slice(0, 4)}-01-01`,
  };
}
