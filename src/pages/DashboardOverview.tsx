import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { IconPlus, IconPresentation, IconMessageQuestion, IconStarOff, IconStar, IconPencil } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { RecordDoorLink } from '@/components/widgets/RecordDoorLink';
import { VortragBewertenQr } from '@/components/widgets/JoinQr';
import { extractRecordId } from '@/services/livingAppsService';
import { LOOKUP_OPTIONS } from '@/types/app';
import { lookupKey } from '@/lib/formatters';
import { countOf } from '@/config/plan';
import { useClock, gruss } from '@/lib/polish';
import { tx, appLabel } from '@/i18n';

type Filter = 'all' | 'unrated' | 'questions';

const starsOf = (key: string | undefined) => {
  const n = Number((key ?? '').replace('stern_', ''));
  return n >= 1 && n <= 5 ? n : null;
};
const hhmm = (s?: string) => (s ? format(new Date(s), 'HH:mm') : '');

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { vortraege, feedback } = data;
  const crud = useEntityCrud(data);
  const clock = useClock();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const m = new Map<string, { stars: number[]; kurz: number; richtig: number; lang: number; comments: typeof feedback; questions: number }>();
    for (const f of feedback) {
      const id = extractRecordId(f.fields.vortrag);
      if (!id) continue;
      const s = m.get(id) ?? { stars: [], kurz: 0, richtig: 0, lang: 0, comments: [], questions: 0 };
      const n = starsOf(lookupKey(f.fields.sterne));
      if (n) s.stars.push(n);
      const l = lookupKey(f.fields.laenge);
      if (l === 'zu_kurz') s.kurz++;
      else if (l === 'genau_richtig') s.richtig++;
      else if (l === 'zu_lang') s.lang++;
      if ((f.fields.kommentar ?? '').trim()) {
        s.comments = [...s.comments, f];
        if (f.fields.oeffentlich_zeigen) s.questions++;
      }
      m.set(id, s);
    }
    return m;
  }, [feedback]);

  const talks = useMemo(
    () => [...vortraege].sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? '')),
    [vortraege],
  );
  const nowKey = format(clock, "yyyy-MM-dd'T'HH:mm");
  const running = talks.filter(v => (v.fields.beginn ?? '') <= nowKey && nowKey <= (v.fields.ende ?? ''));
  const unrated = talks.filter(v => !(stats.get(v.record_id)?.stars.length));
  const withQuestions = talks.filter(v => (stats.get(v.record_id)?.questions ?? 0) > 0);
  const allStars = feedback.map(f => starsOf(lookupKey(f.fields.sterne))).filter((n): n is number => n !== null);
  const avgAll = allStars.length ? allStars.reduce((a, b) => a + b, 0) / allStars.length : null;

  const shown = filter === 'unrated' ? unrated : filter === 'questions' ? withQuestions : talks;
  const current = talks.find(v => v.record_id === selectedId) ?? running[0] ?? talks[0] ?? null;
  const cs = current ? stats.get(current.record_id) : undefined;
  const csAvg = cs && cs.stars.length ? cs.stars.reduce((a, b) => a + b, 0) / cs.stars.length : null;
  const speaker = (v: (typeof talks)[number]) => [v.fields.referent_vorname, v.fields.referent_nachname].filter(Boolean).join(' ');

  const context = running.length > 0
    ? tx`Gerade läuft: ${running.map(v => v.fields.titel).join(' · ')}.`
    : talks.length > 0
      ? tx`Heute im Programm: ${talks.slice(0, 2).map(v => v.fields.titel).join(' · ')}.`
      : tx('Lege den ersten Vortrag an, dann bekommt er einen Link und QR-Code.');

  if (talks.length === 0) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-semibold">{gruss(clock)}</h1>
          <p className="text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-10 text-center">
          <IconPresentation size={48} className="text-muted-foreground" />
          <p>{tx('Noch keine Vorträge — starte mit dem ersten.')}</p>
          {crud.vortraege.canWrite && (
            <Button onClick={() => crud.vortraege.openCreate({})}>{tx('Ersten Vortrag anlegen')}</Button>
          )}
        </div>
        {crud.surfaces}
      </div>
    );
  }

  const bars = [
    { label: LOOKUP_OPTIONS.feedback.laenge[0].label, n: cs?.kurz ?? 0 },
    { label: LOOKUP_OPTIONS.feedback.laenge[1].label, n: cs?.richtig ?? 0 },
    { label: LOOKUP_OPTIONS.feedback.laenge[2].label, n: cs?.lang ?? 0 },
  ];
  const barMax = Math.max(1, ...bars.map(b => b.n));
  const dist = [5, 4, 3, 2, 1].map(n => ({ n, c: cs?.stars.filter(s => s === n).length ?? 0 }));
  const distMax = Math.max(1, ...dist.map(d => d.c));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{gruss(clock)}</h1>
          <p className="text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <a href="#/ansicht/beamer" target="_blank" rel="noreferrer">
              <IconPresentation size={16} className="shrink-0" /> {tx('Beamer-Ansicht öffnen')}
            </a>
          </Button>
          {crud.vortraege.canWrite && (
            <Button onClick={() => crud.vortraege.openCreate({})}>
              <IconPlus size={16} className="shrink-0" /> {tx('Vortrag anlegen')}
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="split"
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Ø Sterne')}
              value={avgAll === null ? tx('noch offen') : avgAll.toFixed(1)}
              icon={<IconStar size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={tx('Ohne Bewertung')}
              value={unrated.length}
              icon={<IconStarOff size={18} className="text-muted-foreground" />}
              tone={unrated.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => (f === 'unrated' ? 'all' : 'unrated'))}
              active={filter === 'unrated'}
            />
            <StatStripItem
              title={tx('Mit Fragen für die Leinwand')}
              value={withQuestions.length}
              icon={<IconMessageQuestion size={18} className="text-muted-foreground" />}
              onClick={() => setFilter(f => (f === 'questions' ? 'all' : 'questions'))}
              active={filter === 'questions'}
            />
          </StatStrip>
        }
        primary={
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-semibold">{appLabel('vortraege')}</h2>
              <span className="text-sm text-muted-foreground">{countOf('vortraege', shown.length, appLabel('vortraege'))}</span>
            </div>
            <ul className="divide-y divide-border">
              {shown.map(v => {
                const s = stats.get(v.record_id);
                const a = s && s.stars.length ? s.stars.reduce((x, y) => x + y, 0) / s.stars.length : null;
                return (
                  <li key={v.record_id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${current?.record_id === v.record_id ? 'bg-muted/60' : ''}`}>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(v.record_id)}>
                      <span className="block truncate font-medium">{v.fields.titel}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {speaker(v)} · {v.fields.raum?.label} · {hhmm(v.fields.beginn)}–{hhmm(v.fields.ende)}
                      </span>
                    </button>
                    <span className="text-sm tabular-nums">
                      {a === null ? <span className="text-muted-foreground">{tx('keine Bewertung')}</span> : <>★ {a.toFixed(1)} <span className="text-muted-foreground">({s?.stars.length})</span></>}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <RecordDoorLink page="vortrag-bewerten" recordId={v.record_id} />
                      {crud.vortraege.canWrite && (
                        <Button variant="ghost" size="icon" aria-label={tx('Bearbeiten')} onClick={() => crud.vortraege.openEdit(v)}>
                          <IconPencil size={16} />
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => crud.vortraege.openDetail(v)}>{tx('Details')}</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        }
        aside={
          current && (
            <div className="space-y-4 overflow-hidden rounded-xl border border-border bg-card p-4">
              <div>
                <p className="text-xs text-muted-foreground">{tx('Auswertung')}</p>
                <h2 className="font-semibold">{current.fields.titel}</h2>
                <p className="text-sm text-muted-foreground">{speaker(current)}</p>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-bold text-primary">{csAvg === null ? '–' : csAvg.toFixed(1)}</span>
                <span className="text-sm text-muted-foreground">{countOf('feedback', cs?.stars.length ?? 0, tx('Bewertungen'))}</span>
              </div>
              <div className="space-y-1">
                {dist.map(d => (
                  <div key={d.n} className="flex items-center gap-2 text-sm">
                    <span className="w-6 shrink-0 tabular-nums">{d.n}★</span>
                    <div className="h-2 min-w-0 flex-1 rounded bg-muted">
                      <div className="h-2 rounded bg-primary" style={{ width: `${(d.c / distMax) * 100}%` }} />
                    </div>
                    <span className="w-6 shrink-0 text-right tabular-nums">{d.c}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">{tx('Länge')}</p>
                {bars.map(b => (
                  <div key={b.label} className="flex items-center gap-2 text-sm">
                    <span className="w-28 shrink-0 truncate">{b.label}</span>
                    <div className="h-2 min-w-0 flex-1 rounded bg-muted">
                      <div className="h-2 rounded bg-chart-2" style={{ width: `${(b.n / barMax) * 100}%` }} />
                    </div>
                    <span className="w-6 shrink-0 text-right tabular-nums">{b.n}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">{tx('Kommentare & Fragen')}</p>
                {(cs?.comments.length ?? 0) === 0 ? (
                  <p className="text-sm text-muted-foreground">{tx('Noch keine Kommentare.')}</p>
                ) : (
                  <ul className="space-y-2">
                    {[...(cs?.comments ?? [])]
                      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
                      .map(c => (
                        <li key={c.record_id}>
                          <button type="button" onClick={() => crud.feedback.openDetail(c)} className="w-full rounded-lg bg-muted/50 p-2 text-left text-sm">
                            {c.fields.kommentar}
                            {c.fields.oeffentlich_zeigen && <span className="ml-1 text-xs text-primary">· {tx('für die Leinwand')}</span>}
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              <div className="flex flex-col items-center gap-2 border-t border-border pt-4">
                <VortragBewertenQr recordId={current.record_id} />
              </div>
            </div>
          )
        }
      />
      {crud.surfaces}
    </div>
  );
}
