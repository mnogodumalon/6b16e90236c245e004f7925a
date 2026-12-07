/**
 * src/pages/views/BeamerView.tsx — Beamer-Ansicht für die Moderation (#/ansicht/beamer).
 * Live: useLiveRecords alle 15 s. Zeigt den gewählten Vortrag: Ø Sterne, Anzahl Bewertungen,
 * freigegebene Fragen (neueste oben). Anonym — keine Angaben zur Person.
 */
import { useState } from 'react';
import { format } from 'date-fns';
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx } from '@/i18n';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { countOf } from '@/config/plan';

const TEXT = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
const HEAD = { fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' } as const;
const COUNT = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;

export default function BeamerView() {
  const vortraege = useLiveRecords('vortraege', { intervalMs: 15000 });
  const feedback = useLiveRecords('feedback', { intervalMs: 15000 });
  const [selected, setSelected] = useState<string | null>(null);

  const talks = [...vortraege.records].sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? ''));
  const talk = talks.find(v => v.record_id === selected) ?? null;
  const mine = talk ? feedback.records.filter(f => extractRecordId(f.fields.vortrag) === talk.record_id) : [];
  const stars = mine.map(f => Number((lookupKey(f.fields.sterne) ?? '').replace('stern_', ''))).filter(n => n >= 1 && n <= 5);
  const avg = stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : null;
  const questions = mine
    .filter(f => f.fields.oeffentlich_zeigen && (f.fields.kommentar ?? '').trim() !== '')
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
  const live = !vortraege.stale && !feedback.stale;
  const noRows = vortraege.records.length === 0;
  const failed = vortraege.error || feedback.error;

  return (
    <main className="min-h-dvh bg-background p-10 text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-semibold" style={HEAD}>
          {talk ? talk.fields.titel : tx('Vortrag auswählen')}
        </h1>
        <div className="flex items-center gap-4" style={COUNT}>
          <span className="inline-flex items-center gap-2">
            <span className={`inline-block h-3 w-3 rounded-full ${live ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {live ? tx('Live') : tx('Pause')}
          </span>
          {talk && <span>{countOf('feedback', stars.length, tx('Bewertungen'))}</span>}
        </div>
      </header>

      {failed && noRows && (
        <p role="alert" data-live-error className="mt-6 text-destructive" style={TEXT}>
          {vortraege.unauthorized || feedback.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}

      {!talk && (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {talks.map(v => (
            <li key={v.record_id}>
              <button
                type="button"
                onClick={() => setSelected(v.record_id)}
                className="w-full rounded-2xl border border-border bg-card p-5 text-left hover:bg-muted"
                style={TEXT}
              >
                <span className="block font-medium">{v.fields.titel}</span>
                <span className="block text-muted-foreground" style={COUNT}>
                  {v.fields.raum?.label} · {v.fields.beginn ? format(new Date(v.fields.beginn), 'HH:mm') : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {talk && (
        <>
          <p className="mt-2 text-muted-foreground" style={TEXT}>
            {[talk.fields.referent_vorname, talk.fields.referent_nachname].filter(Boolean).join(' ')}
            {talk.fields.raum ? ` · ${talk.fields.raum.label}` : ''}
          </p>
          <button type="button" onClick={() => setSelected(null)} className="mt-2 text-muted-foreground underline" style={COUNT}>
            {tx('Anderen Vortrag wählen')}
          </button>

          <section className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="rounded-3xl bg-card p-8 text-center shadow-lg">
              {avg === null ? (
                <p style={TEXT}>{tx('Noch keine Bewertungen')}</p>
              ) : (
                <>
                  <p className="font-bold text-primary" style={{ fontSize: 'clamp(4rem, 14vh, 12rem)', lineHeight: 1 }}>
                    {avg.toFixed(1)}
                  </p>
                  <p className="mt-2 text-amber-500" style={TEXT} aria-hidden>
                    {'★'.repeat(Math.round(avg))}{'☆'.repeat(5 - Math.round(avg))}
                  </p>
                  <p className="mt-2 text-muted-foreground" style={COUNT}>{tx`Ø aus ${stars.length} Bewertungen`}</p>
                </>
              )}
            </div>

            <div>
              <h2 className="font-semibold" style={TEXT}>{tx('Fragen aus dem Publikum')}</h2>
              {questions.length === 0 ? (
                <p className="mt-4 text-muted-foreground" style={TEXT}>{tx('Noch keine freigegebenen Fragen')}</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {questions.map(q => (
                    <li key={q.record_id} className="rounded-2xl border border-border bg-card p-5" style={TEXT}>
                      {q.fields.kommentar}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
