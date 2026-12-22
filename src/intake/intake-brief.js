// intake-brief.js - Rule-based pre-call brief for the BRL interview. PURE.
//
// No AI: it runs for every submission, including AI opt-outs. Question
// wording lives in intake-config.js (brief.*); the selection rules live here.
//
// Questions are chosen in this priority order (merge spec, "Pre-call brief"):
//   1. one per gate signal
//   2. one per review flag
//   2b. on a re-take, one per category whose level went down (pivots happen;
//       the question is neutral, not a warning)
//   3. one per screen marked unsure
//   4. evidence to verify: patent application, trade secrets, LOI, paid pilot, interviews, prototype user;
//      and, at Business 3+ on a startup path with no company, what would trigger forming it
//      (a Business 3 indicator the form doesn't ask, gen-3.1)
//   5. each item done ahead of the next level
//   6. the two lowest categories, as discussion prompts
// then capped at maxQuestions. If fewer than minQuestions qualify, more of the
// lowest categories are added. Step 4 also asks who holds title to the IP when
// the IP owner is "Not sure, or shared" at IP 2+ (gen-3.4).
//
// gen-3.4 also adds "Read first" lines above the questions (readFirstLines(),
// not counted toward maxQuestions) and a basis tag per draft level.

import { CATS, NAMES, TRACK_LABEL, SOURCE_ITEMS, sourceText, startupWithoutCompany, isHealth, LICENSE_OUTCOME,
  IP_OWNER_UNSURE, IP_OWNERS_ELSEWHERE, NS_RELEVANCE } from './intake-model.js';
import { formatBasis } from './intake-basis.js';

export { formatBasis };

const EVIDENCE_ORDER = ['ip3', 'ip_ts', 'c_wtp', 'c_paid', 'c_talk', 'c_proto'];

function fill(template, values) {
  return String(template).replace(/\{(\w+)\}/g, (m, k) => (values[k] == null ? '' : String(values[k])));
}

// Lowest categories first; ties keep CATS order. Categories at 9 have no next step.
function lowestCats(result) {
  return result.cats
    .filter(c => result.next[c])
    .map(c => ({ c, s: result.scores[c] }))
    .sort((a, b) => a.s - b.s || CATS.indexOf(a.c) - CATS.indexOf(b.c))
    .map(x => x.c);
}

/**
 * @param A       answers state
 * @param result  createModel(A).result()
 * @param config  INTAKE_CONFIG (uses config.brief)
 * @param previous optional { scores } from the submission a re-take started from
 * @returns string[] questions, 0..maxQuestions
 */
export function selectQuestions(A, result, config, previous = null) {
  const b = config.brief;
  const out = [];
  const push = q => { if (q && !out.includes(q)) out.push(q); };
  const hours = (A.founder && A.founder.hours) || '';

  // 1. gate signals
  for (const g of result.gateItems) push(b.gate[g.id] && fill(b.gate[g.id], { hours: hours.toLowerCase() }));
  // 2. review flags. Per-claim discovery flags ({item}) become one question,
  //    or one merged question when more than one claim is flagged.
  const claims = result.flagItems.filter(f => f.item);
  for (const f of result.flagItems) {
    if (!f.item) { push(b.flag[f.id]); continue; }
    if (f !== claims[0]) continue;
    push(claims.length === 1
      ? fill(b.flag[f.id], { item: f.item, said: f.said, count: f.count })
      : fill(b.claimsMerged, { list: claims.map(c => c.text).join('; ') }));
  }
  // 2b. levels that went down since the last submission
  if (previous && previous.scores) {
    for (const c of result.cats) {
      const before = previous.scores[c], now = result.scores[c];
      if (before != null && now != null && now < before) push(fill(b.dropped, { category: NAMES[c], before, now }));
    }
  }
  // 3. screens marked unsure
  for (const screen of result.notSure) push(fill(b.unsure, { screen }));
  // 4. evidence to verify
  for (const k of EVIDENCE_ORDER) {
    const q = (isHealth(A) && b.evidenceHealth && b.evidenceHealth[k]) || b.evidence[k];
    if (result.facts[k] !== true || !q) continue;
    const count = k === 'c_talk' && A.count != null ? A.count : '';
    push(fill(q, { count }).replace(/\s{2,}/g, ' '));
  }
  if (b.formationTrigger && result.scores.Business >= 3 && startupWithoutCompany(A)) push(b.formationTrigger);
  if (b.ipOwnerUnsure && A.ipOwner === IP_OWNER_UNSURE && result.scores.IP >= 2) push(b.ipOwnerUnsure);
  // 5. done ahead of the next level
  for (const p of result.progressItems) {
    const done = p.text.replace(/^.*? level \d+: /, '');
    push(fill(b.ahead, { done, missing: result.next[p.cat] }));
  }
  // 6. the two lowest categories, then more if below the floor
  const lows = lowestCats(result);
  const lowestQ = c => fill(b.lowest, { category: NAMES[c], next: result.next[c] });
  lows.slice(0, 2).forEach(c => push(lowestQ(c)));
  for (const c of lows.slice(2)) {
    if (out.length >= b.minQuestions) break;
    push(lowestQ(c));
  }
  return out.slice(0, b.maxQuestions);
}

/* The "Where could the technology be used?" picks (NS_RELEVANCE) the dual-use line reads. */
export const GOVERNMENT_USES = NS_RELEVANCE.filter(x => x === 'Defense or intelligence use' || x === 'Other government agency use');
export const COMMERCIAL_USE = NS_RELEVANCE.find(x => x === 'Commercial use');

/**
 * The "Read first" lines (gen-3.4): context for the reviewer, each only when
 * its condition holds. Wording in config.brief.readFirst. Not questions, so
 * they never count toward maxQuestions. The dual-use line needs the Part 2
 * uses pick, so it appears only once Part 2 is in.
 * @returns string[]
 */
export function readFirstLines(A, result, config) {
  const t = (config.brief && config.brief.readFirst) || {};
  const out = [];
  const pr = A.project || {}, fo = A.founder || {};
  const add = (line, values) => { if (line) out.push(fill(line, values || {})); };
  if (result.facts.f_received === true && A.project && pr.company !== 'Yes') add(t.grantNoCompany);
  if (isHealth(A) && A.stage != null && A.stage <= 4 && result.scores.GTM === 0) add(t.earlyHealthGtm);
  if (fo.outcome === LICENSE_OUTCOME) add(t.licensePath);
  if (result.scores.IP >= 3 && IP_OWNERS_ELSEWHERE.includes(A.ipOwner)) {
    add(t.ipHeldBy, { owner: A.ipOwner.charAt(0).toLowerCase() + A.ipOwner.slice(1) });
  }
  const uses = (A.written && A.written.nsRelevance) || [];
  if (uses.includes(COMMERCIAL_USE) && uses.some(u => GOVERNMENT_USES.includes(u))) add(t.dualUse);
  return out;
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/**
 * A self-contained HTML brief for the BRL interview (attached to the
 * Smartsheet row as precall-brief.html, and shown to staff).
 * meta: { submissionId, submittedAt, previous?: { scores, submittedAt }, readFirst?: [string] }
 * config (optional): INTAKE_CONFIG, for the basis labels
 * Built when Part 1 is saved (marked "Part 2 not yet received") and again when
 * Part 2 arrives. The levels are the same both times; Part 2 adds the
 * applicant's own words and can add one gate signal (icorps_nothing_changed).
 */
/**
 * The brief as plain data: strings and arrays only, no HTML. The browser
 * sends this to the proxy with a submission, and the proxy renders the
 * attached precall-brief.html from it (renderIntakeBrief in Code.gs), so no
 * HTML from an applicant's browser is ever stored or shown to staff.
 * meta: { submissionId, submittedAt, previous?: { scores, submittedAt }, readFirst?: [string] }
 * config (optional): INTAKE_CONFIG, for the basis labels
 * Built when Part 1 is saved (marked "Part 2 not yet received") and again when
 * Part 2 arrives. The levels are the same both times; Part 2 adds the
 * applicant's own words and can add one gate signal (icorps_nothing_changed).
 */
export function briefData(A, result, questions, meta = {}, config = null) {
  const ap = A.applicant || {}, pr = A.project || {};
  const text = v => (v == null ? '' : String(v));
  const prev = meta.previous && meta.previous.scores;
  const claims = Object.entries(SOURCE_ITEMS).filter(([k]) => result.facts[k] === true)
    .map(([k, item]) => [item, text(sourceText(A, k) || 'Not asked (counted from another answer)')]);
  const pe = A.perspective, wr = A.written, cs = A.consent || {};
  const labels = config && config.brief && config.brief.basis;
  return {
    title: text(pr.title || 'Untitled project'),
    oneLiner: text(pr.oneLiner),
    meta: [
      text([ap.first, ap.last].filter(Boolean).join(' ')), text(ap.org), 'I-Corps: ' + text(pr.icorps), 'TRL track: ' + text(TRACK_LABEL[result.track]),
      ...(pr.started ? ['Started: ' + text(pr.started)] : []), ...(meta.submissionId ? [text(meta.submissionId)] : []),
      ...(meta.submittedAt ? [String(meta.submittedAt).slice(0, 10)] : [])
    ],
    helpedBy: cs.completedWith && cs.completedWith !== 'No' ? text(cs.completedWith) : '',
    readFirst: (meta.readFirst || []).map(text),
    perspective: pe ? {
      why: text(pe.whyText), changed: pe.nothing ? 'Nothing yet' : text(pe.changed), collaborators: text(pe.collaborators)
    } : null,
    written: wr ? { technology: text(wr.technology), applications: text(wr.applications), impact: text(wr.impact) } : null,
    questions: (questions || []).map(text),
    discovery: A.count != null || claimRows(A, result).length ? {
      interviews: A.count != null ? text(A.count) : 'none reported',
      confirm: text(A.confirm),
      claims: claimRows(A, result)
    } : null,
    showBasis: !!labels,
    previousHead: prev ? 'Last time' + (meta.previous.submittedAt ? ' (' + String(meta.previous.submittedAt).slice(0, 10) + ')' : '') : '',
    levels: result.cats.map(c => ({
      name: text(NAMES[c]),
      level: result.scores[c] == null && c === 'TRL' && A.stage === 0 ? 'Not yet at TRL 1' : text(result.scores[c]),
      basis: labels ? text(top_basis(result, c, labels)) : '',
      previous: prev ? { value: prev[c] == null ? '' : text(prev[c]), moved: prev[c] != null && prev[c] !== result.scores[c] } : null,
      next: text(result.next[c])
    })),
    gateFlags: result.gateFlags.map(text),
    flags: result.flags.map(text),
    evidence: result.evidence.map(e => text(e.q) + ': ' + text(e.a))
  };
}

function claimRows(A, result) {
  return Object.entries(SOURCE_ITEMS).filter(([k]) => result.facts[k] === true)
    .map(([k, item]) => [String(item), String(sourceText(A, k) || 'Not asked (counted from another answer)')]);
}

function top_basis(result, c, labels) {
  const top = result.scores[c], b = result.basis && result.basis[c];
  return top && b ? formatBasis(b[top], result.basisFrom && result.basisFrom[c], labels) : '';
}

/**
 * A self-contained HTML brief for the BRL interview (attached to the
 * Smartsheet row as precall-brief.html, and shown to staff). Built from the
 * plain data briefData() returns, so the same function shape can be ported to
 * the proxy (renderIntakeBrief in Code.gs), which renders the copy that is
 * actually stored: the proxy never stores HTML sent by an applicant's browser.
 * Built when Part 1 is saved (marked "Part 2 not yet received") and again when
 * Part 2 arrives. The levels are the same both times; Part 2 adds the
 * applicant's own words and can add one gate signal (icorps_nothing_changed).
 */
export function renderBriefHtml(d) {
  const list = (items, empty) => items.length ? `<ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="muted">${esc(empty)}</p>`;
  const prevHead = d.previousHead ? `<th>${esc(d.previousHead)}</th>` : '';
  const claims = d.discovery ? d.discovery.claims.map(([item, source]) => `<tr><td>${esc(item)}</td><td>${esc(source)}</td></tr>`).join('') : '';
  const discovery = d.discovery
    ? `<h2>Customer discovery</h2>
<p>Interviews outside their own lab or team: ${esc(d.discovery.interviews)}${d.discovery.confirm ? ' &middot; Most confirmed the problem: ' + esc(d.discovery.confirm) : ''}</p>
${claims ? `<table><thead><tr><th>Claim</th><th>Where it came from</th></tr></thead><tbody>${claims}</tbody></table>` : ''}`
    : '';
  const pe = d.perspective, wr = d.written;
  const helped = d.helpedBy ? `<p class="meta">Filled in with help from: ${esc(d.helpedBy)}</p>` : '';
  const words = pe || wr
    ? `<h2>In their words</h2>
${pe ? `<p><strong>Why this, why now:</strong> ${esc(pe.why)}</p>
<p><strong>One thing they changed because of feedback:</strong> ${esc(pe.changed)}</p>
${pe.collaborators ? `<p><strong>Key collaborators or partners:</strong> ${esc(pe.collaborators)}</p>` : ''}` : ''}
${wr ? `<details><summary>The technology</summary><p>${esc(wr.technology)}</p></details>
<details><summary>The applications</summary><p>${esc(wr.applications)}</p></details>
${wr.impact ? `<details><summary>Broader impact</summary><p>${esc(wr.impact)}</p></details>` : ''}` : ''}`
    : '<p class="pending">Part 2 (written answers) not yet received.</p>';
  const basisHead = d.showBasis ? '<th>Basis</th>' : '';
  const basisCell = r => d.showBasis ? `<td>${esc(r.basis)}</td>` : '';
  const prevCell = r => {
    if (!d.previousHead) return '';
    return `<td class="n${r.previous && r.previous.moved ? ' moved' : ''}">${esc(r.previous ? r.previous.value : '')}</td>`;
  };
  const rows = d.levels.map(r => `<tr><td>${esc(r.name)}</td><td class="n">${esc(r.level)}</td>${basisCell(r)}${prevCell(r)}<td>${esc(r.next)}</td></tr>`).join('');
  const readFirst = d.readFirst;
  const readFirstBlock = readFirst.length
    ? `<div class="readfirst"><h2>Read first</h2><ul>${readFirst.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`
    : '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Pre-call brief: ${esc(d.title)}</title>
<style>
body{font:15px/1.5 'DM Sans','Segoe UI',-apple-system,Roboto,Arial,sans-serif;color:#000E34;max-width:820px;margin:24px auto;padding:0 16px}
h1{font-size:22px;margin:0 0 4px;color:#1D295B}h2{font-size:16px;margin:24px 0 8px;color:#1D295B}
.meta{color:#444E75;font-size:13px;margin:0 0 16px}table{border-collapse:collapse;width:100%}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #DDE1EE;vertical-align:top}th{font-size:12px;color:#444E75}
td.n{font-weight:700;width:56px}td.moved{color:#9A3412}.muted{color:#5C6588}ol li,ul li{margin:0 0 6px}
.note{font-size:12px;color:#5C6588;margin-top:24px}.lede{font-size:16px;margin:0 0 6px}
.pending{background:#FFF4EA;border:1px solid #F6C89B;border-radius:6px;padding:8px 12px;color:#9A3412}
details{margin:0 0 8px}summary{cursor:pointer;font-weight:600}
.readfirst{background:#EEF3FE;border:1px solid #B9CEFB;border-radius:6px;padding:4px 12px;margin:0 0 16px}.readfirst h2{margin:8px 0 4px}
</style></head><body>
<h1>${esc(d.title)}</h1>
${d.oneLiner ? `<p class="lede">${esc(d.oneLiner)}</p>` : ''}
<p class="meta">${d.meta.map(esc).join(' &middot; ')}</p>
${helped}
${readFirstBlock}
${words}
<h2>Questions for the call</h2>
${d.questions.length ? `<ol>${d.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : '<p class="muted">None generated.</p>'}
${discovery}
<h2>Draft BRL levels (from the applicant's answers)</h2>
<table><thead><tr><th>Category</th><th>Level</th>${d.showBasis ? '<th>Basis</th>' : ''}${prevHead}<th>Next level needs</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Gate signals</h2>
${list(d.gateFlags, 'None.')}
<h2>Review flags</h2>
${list(d.flags, 'None.')}
<h2>Evidence given</h2>
${list(d.evidence, 'None.')}
<p class="note">Generated by rules from the applicant's answers, without AI. Draft levels are not advisor scores.</p>
</body></html>`;
}

export function buildBriefHtml(A, result, questions, meta = {}, config = null) {
  return renderBriefHtml(briefData(A, result, questions, meta, config));
}

export function buildBrief(A, result, config, meta = {}) {
  const questions = selectQuestions(A, result, config, meta.previous || null);
  const readFirst = readFirstLines(A, result, config);
  const data = briefData(A, result, questions, { ...meta, readFirst }, config);
  return { questions, readFirst, html: renderBriefHtml(data), data };
}
