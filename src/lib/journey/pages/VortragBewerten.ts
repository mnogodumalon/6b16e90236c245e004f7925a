/**
 * useVortragBewertenPage — the workings of the public page „vortrag-bewerten“, generated from the plan.
 *
 * Teilnehmende scannen den QR-Code auf der letzten Folie und sehen oben den Titel des Vortrags. Auf einem Bildschirm mit großen Knöpfen vergeben sie ohne Anmeldung 1 bis 5 Sterne, beantworten die Frage zur Länge und schreiben optional einen Kommentar oder eine Frage, die sie für die Leinwand freigeben können. Das Feedback bleibt anonym.
 *
 * A surface draws what this returns and nothing else: it loads no config, makes no port,
 * reads no link and sends nothing itself.
 *
 *   const page = useVortragBewertenPage();
 *   switch (page.state) { case 'open': …; case 'sent': …; case 'empty': …; … }
 *
 * States: loading · unavailable (not published, or it could not be read — `retry`) ·
 * missing-link (opened without its record, or the record is gone) · empty (nothing to answer
 * right now) · open (the visitor makes the entry) · sent (just sent — `entry.another()`).
 */
import type { JourneyRecord } from '@/lib/journey';
import { usePublicEntry, type PublicEntryView } from '@/lib/journey/usePublicEntry';
import type { EntityKey } from '@/lib/journey/rules';
import type { PublicPageBase } from '@/lib/journey/usePublicPage';
import { frameHeading, frameState, usePageFacts, usePageFrame } from '@/lib/journey/pageFrame';
import { ENTRIES } from '@/config/entries';

export const VortragBewertenSlug = 'vortrag-bewerten';

export type VortragBewertenState = 'loading' | 'unavailable' | 'missing-link' | 'empty' | 'open' | 'sent';
export type VortragBewertenFactKey = 'referent_vorname' | 'referent_nachname';

export interface VortragBewertenFact {
  key: VortragBewertenFactKey;
  /** the field's label in the structure */
  label: string;
  /** the value as text (dates and choices formatted); never empty — an empty field is no fact */
  text: string;
}

export interface VortragBewertenPage {
  state: VortragBewertenState;
  /** the link record's name (its „titel“), else the page's own title */
  heading: string;
  /** the page's sentence under the heading (the owner's words, Seitenverwaltung) */
  lead: string;
  /** what the page says about its link record, in the plan's order; only filled fields */
  facts: VortragBewertenFact[];
  fact(key: VortragBewertenFactKey): string;
  /** the link record, once read */
  record: JourneyRecord | null;
  /** the entry: the shown record, the visitor's input and send, what was sent, the entries so far */
  entry: PublicEntryView;
  retry(): void;
  base: PublicPageBase;
}

const FACTS: Array<{ key: VortragBewertenFactKey; label: string }> = [  { key: 'referent_vorname', label: "Vorname Referent oder Referentin" },  { key: 'referent_nachname', label: "Nachname Referent oder Referentin" },];
const HEAD: EntityKey | null = 'vortraege' as EntityKey;
/** the design's steps: the visitor fields each step asks — [] = one card (checked against the page before the code) */
const STEPS: string[][] = [];
/** the design's last step „Alles richtig?“ before the send */
const REVIEW = false;

export function useVortragBewertenPage(): VortragBewertenPage {
  // the frame (base, door, link record, facts), then the page's one section with its send
  const frame = usePageFrame(VortragBewertenSlug, HEAD);
  const { base, record } = frame;
  const entry = usePublicEntry({ port: base.port, spec: ENTRIES[VortragBewertenSlug], linkedId: base.linkedId, draftKey: VortragBewertenSlug, steps: STEPS, review: REVIEW });
  const { facts, fact } = usePageFacts(record, FACTS);
  const state: VortragBewertenState = frameState(base, frame.head)
    ?? (entry.status === 'loading' ? 'loading'
      : entry.status === 'error' ? 'unavailable'
        : entry.status === 'done' ? 'sent'
          : entry.status === 'empty' ? 'empty' : 'open');
  return {
    state,
    heading: frameHeading(base, record, 'titel'),
    lead: base.description,
    facts,
    fact,
    record,
    entry,
    retry: () => { frame.reloadHead(); entry.reload(); },
    base,
  };
}
