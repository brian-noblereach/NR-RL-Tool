// intake-summary.js - What the advisor page shows from a venture's intake
// submission (gen-3.4, spec docs/superpowers/specs/2026-12-11-intake-gen-3-4-
// feedback-spec.md, change 1). PURE: no DOM, no network.
//
// The proxy's intake_summary action returns the latest submission for a
// Venture ID: draft levels and text columns from the sheet, plus the basis
// tags and the items done ahead from record.json. This module turns that into
// what src/intake-panel.js renders. It never sets or suggests an advisor score:
// the draft levels are the applicant's self-report, shown beside the level
// cards only.

import { formatBasis } from './intake/intake-basis.js';
import { INTAKE_CONFIG } from './intake/intake-config.js';

// Intake category -> RL category key (mirrors INTAKE_TO_BRL_KEY in
// intake-model.js; tests/intake-summary.test.js checks they agree).
export const INTAKE_TO_RL = {
  TRL: 'Technology', IP: 'IP', Product: 'Product', Market: 'Market',
  GTM: 'Go-to-Market', Business: 'Business', Team: 'Team', Funding: 'Funding',
  Regulatory: 'Regulatory'
};
const RL_TO_INTAKE = Object.fromEntries(Object.entries(INTAKE_TO_RL).map(([i, r]) => [r, i]));

// The intake's TRL Track column -> the RL tool's TRL track select values.
const RL_TRACK_FOR_INTAKE = {
  'General': 'general', 'Software': 'software', 'Hardware': 'hardware',
  'Therapeutics': 'health_therapeutics', 'Diagnostics': 'health_diagnostics', 'Medical device': 'health_device'
};

/**
 * Defaults for the first assessment of a venture that came through the intake
 * (decided Dec 11, 2026; the advisor can change both). null when the intake's
 * track is unknown.
 * @returns {{ technologyTrack: string, isHealthRelated: boolean } | null}
 */
export function defaultsFromIntakeTrack(trlTrack) {
  const technologyTrack = RL_TRACK_FOR_INTAKE[String(trlTrack || '').trim()];
  if (!technologyTrack) return null;
  return { technologyTrack, isHealthRelated: technologyTrack.startsWith('health_') };
}

/**
 * Split a joined column back into items: "; " outside parentheses (flag text
 * like "(12 interviews; No)" stays whole), or one item per line.
 */
export function splitItems(text, { lines = false } = {}) {
  const s = String(text || '').trim();
  if (!s) return [];
  if (lines) return s.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const out = [];
  let depth = 0, cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && ch === ';' && s[i + 1] === ' ') { out.push(cur.trim()); cur = ''; i++; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

/** "1. First\n2. Second" -> ["First", "Second"] */
function numberedLines(text) {
  return splitItems(text, { lines: true }).map(x => x.replace(/^\d+\.\s*/, ''));
}

/**
 * The whole-venture block: status, Read first, questions, flags, gate signals.
 * @returns {{ partTwoMissing: boolean, status: string, submittedAt: string,
 *   readFirst: string[], questions: string[], flags: string[], gates: string[] }}
 */
export function intakeOverview(summary) {
  const s = summary || {};
  const status = String(s.applicationStatus || '');
  return {
    status,
    partTwoMissing: status !== 'Complete',
    submittedAt: String(s.part2SubmittedAt || s.submittedAt || '').slice(0, 10),
    readFirst: splitItems(s.readFirst, { lines: true }),
    questions: numberedLines(s.questionsForCall),
    flags: splitItems(s.reviewFlags),
    gates: splitItems(s.gateSignals)
  };
}

/**
 * The applicant's self-report for one RL category, or null when there is
 * nothing to show (no summary, an unmapped category, or Regulatory on a venture
 * not in Life Science mode).
 * @returns {{ draft: number|null, basis: string, ahead: string[] } | null}
 */
export function intakeCategoryView(summary, rlCategory, { isHealthRelated = false, labels = INTAKE_CONFIG.brief.basis } = {}) {
  if (!summary) return null;
  const cat = RL_TO_INTAKE[rlCategory];
  if (!cat) return null;
  if (cat === 'Regulatory' && !isHealthRelated) return null;
  const levels = summary.levels || {};
  const draft = levels[cat] == null ? null : Number(levels[cat]);
  const basisTags = summary.basis && summary.basis[cat];
  const basis = draft && basisTags ? formatBasis(basisTags[draft], summary.basisFrom && summary.basisFrom[cat], labels) : '';
  const ahead = (Array.isArray(summary.progress) ? summary.progress : [])
    .filter(p => p && p.cat === cat && p.text)
    .map(p => String(p.text).replace(/^.*? level (\d+): /, 'Level $1: '));
  return { draft, basis, ahead };
}
