import { useEffect, useMemo, useRef, useState } from 'react';
import type { DiscoveryPlan, WrappedReport } from '../../report/types.js';
import { fmtBytes, fmtExact, fmtRange } from '../lib/format.js';
import { GLYPH, GLYPH_LABEL } from '../lib/epistemic.js';
import { Icon } from './ui.js';

const FIELD_LABELS: Record<string, string> = {
  'Local project grouping': 'Per-project counts, keyed by a one-way local hash',
  'Project grouping identifiers': 'Project names, paths and raw grouping identifiers',
};
const fieldLabel = (f: string) => FIELD_LABELS[f] ?? f;

/** Trust, but verify: every byte we touched, every method, and the raw payload. */
export function Receipt(props: { report: WrappedReport; plan?: DiscoveryPlan | undefined; open: boolean; onClose: () => void; onShutdown?: (() => void) | null }) {
  const { report, open } = props;
  const r = report.receipt;
  const panel = useRef<HTMLDivElement>(null);
  const [showJson, setShowJson] = useState(false);
  const [msg, setMsg] = useState('');
  const json = useMemo(() => JSON.stringify(report, null, 2), [report]);
  const sources = useMemo(() => {
    const order = new Map((props.plan?.candidates ?? []).map((c, i) => [c.candidateId, i]));
    return [...r.sources].sort((a, b) => (order.get(a.candidateId) ?? 99) - (order.get(b.candidateId) ?? 99));
  }, [r.sources, props.plan]);
  const totals = r.sources.reduce((a, s) => ({ files: a.files + s.filesSeen, lines: a.lines + s.linesSeen, bytes: a.bytes + s.bytesRead }), { files: 0, lines: 0, bytes: 0 });

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  if (!open) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setMsg('Copied the full report JSON.');
    } catch {
      setMsg('Clipboard is blocked here. Open the JSON and select it by hand.');
    }
  };

  return (
    <div className="modal" data-own-keys>
      <button type="button" className="modal__scrim" aria-label="Close the receipt" tabIndex={-1} onClick={props.onClose} />
      <div
        className="modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
        tabIndex={-1}
        ref={panel}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            props.onClose();
          }
        }}
      >
        <header className="rcpt__head">
          <h2 id="receipt-title">Privacy receipt</h2>
          <button type="button" className="icon-btn" onClick={props.onClose} aria-label="Close receipt">
            <Icon name="close" />
          </button>
        </header>

        <div className="rcpt__zero">
          <span className="rcpt__zero-n">{r.externalBytesSent}</span>
          <span>
            bytes sent anywhere.
            <br />
            {report.isDemo ? 'Demo: every recorder below is fictional.' : 'This page only talks to the process on your own machine.'}
          </span>
        </div>

        <h3>How to read the dots</h3>
        <ul className="rcpt__legend">
          {(['observed', 'estimated', 'interpretation'] as const).map((e) => (
            <li key={e}>
              <span className={`glyph glyph--${e}`} aria-hidden="true">
                {GLYPH[e]}
              </span>
              {GLYPH_LABEL[e]}
            </li>
          ))}
        </ul>

        <h3>What we read</h3>
        <ul className="rcpt__rows">
          {sources.map((s) => (
            <li key={s.candidateId}>
              <span className="rcpt__k">{s.displayName}</span>
              <span className="rcpt__v">
                {fmtExact(s.filesOk)}/{fmtExact(s.filesSeen)} files · {fmtExact(s.linesSeen)} lines · {fmtBytes(s.bytesRead)}
                {s.linesSkipped ? ` · ${fmtExact(s.linesSkipped)} skipped` : ''}
                {s.filesQuarantined ? ` · ${s.filesQuarantined} quarantined` : ''}
                {s.failureCodes.length ? ` · ${s.failureCodes.join(', ')}` : ''}
              </span>
            </li>
          ))}
          <li className="rcpt__total">
            <span className="rcpt__k">Total</span>
            <span className="rcpt__v">
              {fmtExact(totals.files)} files · {fmtExact(totals.lines)} lines · {fmtBytes(totals.bytes)}
            </span>
          </li>
        </ul>

        <h3>Time windows</h3>
        <ul className="rcpt__rows">
          {report.capturedWindow.perHarness.map((h) => (
            <li key={h.harness}>
              <span className="rcpt__k">{h.displayName}</span>
              <span className="rcpt__v">
                {fmtRange(h.startDate, h.endDate)} · {fmtExact(h.sessions)} sessions
                {h.likelyTruncated ? ' · trimmed by log retention' : ''}
              </span>
            </li>
          ))}
        </ul>

        <h3>Kept</h3>
        <p className="rcpt__p">{r.extractedFieldCategories.map(fieldLabel).join(' · ') || '—'}</p>
        <h3>Thrown away unread</h3>
        <p className="rcpt__p">{r.discardedFieldCategories.map(fieldLabel).join(' · ') || '—'}</p>
        {r.absentCapabilities.length ? (
          <>
            <h3>Not recorded by your tools</h3>
            <p className="rcpt__p">{r.absentCapabilities.join(' · ')}. Anything not logged is simply left out. Never a fake zero.</p>
          </>
        ) : null}

        <h3>Methods</h3>
        <ul className="rcpt__methods">
          {r.methods.map((m) => (
            <li key={m.metric}>
              <span className={`glyph glyph--${m.epistemic}`} aria-label={m.epistemic}>
                {GLYPH[m.epistemic]}
              </span>
              <span>
                <strong>{m.metric}</strong> {m.formula}
              </span>
            </li>
          ))}
          <li>
            <span className="glyph glyph--estimated" aria-label="estimated">
              ◐
            </span>
            <span>
              <strong>Active time</strong> union of activity with gaps under {r.activeTimeGapMinutes} min (5-min gap: {fmtExact(report.totals.wallClockSensitivity5m)} min; 15-min gap:{' '}
              {fmtExact(report.totals.wallClockSensitivity15m)} min)
            </span>
          </li>
        </ul>
        {report.scale.apiEquivalent.eligible ? <p className="rcpt__p rcpt__fine">{report.scale.apiEquivalent.disclaimer}</p> : null}
        {report.scale.writtenAnchor ? <p className="rcpt__p rcpt__fine">{report.scale.writtenAnchor.methodNote}</p> : null}

        <h3>The raw report</h3>
        <p className="rcpt__p">This is the entire payload this page received. It’s yours.</p>
        <div className="rcpt__actions">
          <button type="button" className="btn" aria-expanded={showJson} onClick={() => setShowJson((v) => !v)}>
            {showJson ? 'Hide JSON' : `Show JSON · ${fmtBytes(new TextEncoder().encode(json).length)}`}
          </button>
          <button type="button" className="btn" onClick={() => void copy()}>
            Copy JSON
          </button>
          <span className="rcpt__msg" role="status">
            {msg}
          </span>
        </div>
        {showJson ? <textarea className="rcpt__json" readOnly value={json} rows={14} aria-label="Report JSON" spellCheck={false} /> : null}

        {props.onShutdown ? (
          <div className="rcpt__end">
            <p className="rcpt__p">Done? Shut down the local server. The in-memory report disappears with it.</p>
            <button type="button" className="btn btn--danger" onClick={props.onShutdown}>
              Shut down local server
            </button>
          </div>
        ) : null}
        <p className="rcpt__sig">
          {report.docketNumber} · {report.registration} · algorithm {r.algorithmVersion}
        </p>
      </div>
    </div>
  );
}
