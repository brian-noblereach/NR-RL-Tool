// smartsheet.js - Smartsheet Integration for RL Assessment Tool
// Reads and writes readiness level assessments through the Google Apps Script
// proxy. Every call is one POST (postJSON in proxy-client.js): the token, the
// scores and the call notes travel in the request body, never in a URL.

import {
  AppState,
  saveCurrentVenture,
  getCurrentAssessmentNumber,
  recordSubmission,
  generateStateHash,
  CATEGORY_NOTE_MAX
} from "./state.js";

// Category key -> RL sheet notes column (matched by title in Code.gs).
const NOTE_FIELDS = {
  IP: "Notes_IP",
  Technology: "Notes_Technology",
  Market: "Notes_Market",
  Product: "Notes_Product",
  Team: "Notes_Team",
  "Go-to-Market": "Notes_GTM",
  Business: "Notes_Business",
  Funding: "Notes_Funding",
  "Mission Impact": "Notes_MissionImpact",
  Regulatory: "Notes_Regulatory"
};
import { readinessData, BRL_FRAMEWORK_VERSION } from "./data/index.js";
import { RETIRED_CATEGORIES } from "./category-labels.js";
import {
  getSubmissionReadiness,
  isFirstAssessmentRound,
  normalizeCommentary
} from "./submission-requirements.js";
import { normalizeTrackAssignment } from "./qualification-matching.js";
import { hasSubLevel, formatScore, readScoreCell, coerceCategoryScore } from "./score-utils.js";
import { postJSON } from "./proxy-client.js";
import { applicationPayload, readApplicationScores } from "./applications.js";
import { Auth } from "./auth.js";

/**
 * Attach the session token. The proxy rejects every data action without one.
 */
function withToken(data) {
  return { ...data, token: Auth.getToken() };
}

/**
 * True when the proxy refused the token; prompts the user to log in again.
 */
function checkUnauthorized(response) {
  if (response && response.error === "unauthorized") {
    Auth.handleUnauthorized();
    return true;
  }
  return false;
}

// Configuration
const MAX_STRING_LENGTH = 255;  // Max length for text fields
const READ_TIMEOUT_MS = 30000;
const WRITE_TIMEOUT_MS = 60000;
// The review step's confirm button waits for this optional lookup, so it gives
// up sooner; the assessment then saves without Institution / Track Assignment.
const QUALIFICATION_TIMEOUT_MS = 15000;

/**
 * One POST to the proxy, with the session token attached. Never rejects.
 *
 * The request is sent exactly once. There is no retry here and callers must
 * not add one for a write: a request that timed out may still have reached
 * the sheet, so sending it again can create a second row.
 *
 * Resolves with the proxy's reply. When no reply could be read (offline,
 * timeout, or not JSON) it resolves with { success: false, noReply: true,
 * error }: for a write that means "not confirmed", not "not saved".
 */
async function proxyRequest(data, timeoutMs = READ_TIMEOUT_MS) {
  try {
    const response = await postJSON(withToken(data), { timeoutMs });
    if (response && typeof response === "object") return response;
    return { success: false, noReply: true, error: "The NobleReach database sent an empty reply." };
  } catch (e) {
    return {
      success: false,
      noReply: true,
      error: e && e.name === "AbortError"
        ? "The NobleReach database took too long to answer."
        : "Could not reach the NobleReach database."
    };
  }
}

// Submission state
let isSubmitting = false;

// A shared Venture ID (UCF-SENSORMESH-7K), as opposed to the random rlv_ IDs
// older assessments carry.
export function isSharedVentureId(id) {
  return !!id && !/^rlv_/i.test(String(id));
}

/**
 * Sanitize string input - trim and limit length
 * @param {string} str - Input string
 * @param {number} maxLength - Maximum allowed length
 * @returns {string} Sanitized string
 */
function sanitizeString(str, maxLength = MAX_STRING_LENGTH) {
  if (!str || typeof str !== "string") return "";
  return str.trim().substring(0, maxLength);
}

/**
 * A Smartsheet cell as trimmed text. A cell holding only digits arrives as a
 * number, and a venture can be named "2048".
 */
function cellText(value) {
  return String(value == null ? "" : value).trim();
}

/**
 * Submit RL assessment to Smartsheet.
 * Inserts a new row, or updates the loaded row when editing a saved assessment.
 * The request is sent once. `unconfirmed` means no reply was read: the row may
 * or may not have been written, and the draft stays marked as unsaved.
 * @returns {Promise<{success: boolean, message: string, unconfirmed?: boolean}>}
 */
export async function submitToSmartsheet() {
  if (isSubmitting) {
    return { success: false, message: "Submission already in progress" };
  }

  // Validation
  const validation = validateSubmission();
  if (!validation.valid) {
    return { success: false, message: validation.message };
  }

  isSubmitting = true;

  try {
    const payload = buildPayload();

    // Determine action based on edit mode
    const isUpdate = AppState.isEditingExisting && AppState.smartsheetRowId;
    const action = isUpdate ? "smartsheet_rl_update" : "smartsheet_rl";

    const requestData = {
      action: action,
      ...(isUpdate && { rowId: AppState.smartsheetRowId }),
      ...payload,
      // An edit keeps the original Assessment Date and stamps Last Edited.
      ...(isUpdate && { editStamp: true }),
      // A first save without a shared Venture ID gets one from the proxy
      // (the ID already used for that name, or a new one).
      ...(!isUpdate && !isSharedVentureId(AppState.ventureId) && { assignVentureId: true })
    };

    // Action and row only: the payload carries call notes and stays out of the console.
    console.log(`[Smartsheet] ${action}${isUpdate ? " row " + AppState.smartsheetRowId : ""}`);

    // What is being sent, so a change made while the request is in flight
    // still shows as unsaved afterwards.
    const draftId = AppState.activeVentureId;
    const sentStateHash = generateStateHash();

    // Sent once. No retry: see proxyRequest().
    const result = await proxyRequest(requestData, WRITE_TIMEOUT_MS);

    if (checkUnauthorized(result)) {
      return { success: false, message: "Your session expired. Log in again, then save to the database." };
    }

    if (AppState.activeVentureId !== draftId) {
      // Another assessment was opened while this one was being saved (main.js
      // blocks that; this is the backstop). The reply belongs to the other
      // draft, so its row ID must not be written into this one.
      clearVentureDirectoryCache();
      return {
        success: false,
        unconfirmed: true,
        message: "Database save could not be confirmed. Please retry from Save to Database."
      };
    }

    if (result.success) {
      // Store rowId for future updates (if this was a new insert)
      if (result.rowId && !AppState.smartsheetRowId) {
        AppState.smartsheetRowId = result.rowId;
        AppState.isEditingExisting = true;
        console.log("[Smartsheet] Stored rowId for future updates:", result.rowId);
      }
      if (isSharedVentureId(result.ventureId)) {
        AppState.ventureId = result.ventureId;
        AppState.ventureKey = "id:" + String(result.ventureId).toUpperCase();
      }

      // Record submission
      const timestamp = new Date().toISOString();
      AppState.lastSavedToSmartsheet = timestamp;
      recordSubmission();  // Records timestamp and state hash for re-submission tracking
      AppState.lastSubmittedStateHash = sentStateHash;
      saveCurrentVenture();

      // The venture list must show this save next time it opens.
      clearVentureDirectoryCache();

      const actionMsg = isUpdate ? "updated" : "saved";
      console.log(`[Smartsheet] Assessment ${actionMsg} successfully`);
      return { success: true, message: `Assessment ${actionMsg} to database` };
    }

    if (result.noReply) {
      // The request may or may not have reached the sheet. The draft stays in
      // this browser, still marked as needing a database save.
      console.warn("[Smartsheet] No reply to the save:", result.error);
      return {
        success: false,
        unconfirmed: true,
        message: "Database save could not be confirmed. Please retry from Save to Database."
      };
    }

    return { success: false, message: result.error || "Submission failed" };

  } catch (error) {
    console.error("[Smartsheet] Submission error:", error);
    return { success: false, message: error.message };
  } finally {
    isSubmitting = false;
  }
}

/**
 * Validate before submission
 * @returns {{valid: boolean, message?: string}}
 */
function validateSubmission() {
  if (!AppState.ventureName || !AppState.ventureName.trim()) {
    return { valid: false, message: "Please enter a venture name" };
  }

  if (!AppState.advisorName || !AppState.advisorName.trim()) {
    return { valid: false, message: "Please enter your name (Advisor Name)" };
  }

  if (!AppState.portfolio || !AppState.portfolio.trim()) {
    return { valid: false, message: "Please select a portfolio" };
  }

  // Every active category must be scored before any submission (Assessment #1 or later).
  const readiness = getSubmissionReadiness(AppState, readinessData);
  if (readiness.missingScores.length > 0) {
    return {
      valid: false,
      message: `Please score all active categories before saving (${readiness.missingScores.join(", ")} remaining)`
    };
  }

  // Assessment #1 also requires the first-call commentary captured in the review modal.
  if (readiness.missingCommentary.length > 0) {
    return {
      valid: false,
      message: `Please complete required call commentary (${readiness.missingCommentary.join(", ")} missing)`
    };
  }

  return { valid: true };
}

/**
 * Build payload for Smartsheet submission
 * Applies input sanitization to all string fields
 * @returns {Object} Payload object matching Smartsheet column structure
 */
function buildPayload() {
  const assessmentNumber = getCurrentAssessmentNumber();
  const assessmentDate = AppState.assessedAt
    ? AppState.assessedAt.toISOString()
    : new Date().toISOString();

  const commentary = normalizeCommentary(AppState.commentary);
  const institution = sanitizeString(AppState.institution, 120);
  const trackAssignment = normalizeTrackAssignment(AppState.trackAssignment);

  return {
    // Identity fields (sanitized)
    ventureId: AppState.ventureId,
    ventureName: sanitizeString(AppState.ventureName),
    advisorName: sanitizeString(AppState.advisorName),
    portfolio: sanitizeString(AppState.portfolio, 100),
    ...(institution && { institution }),
    ...(trackAssignment && { trackAssignment }),

    // Assessment metadata
    assessmentNumber: assessmentNumber,
    assessmentDate: assessmentDate,
    isHealthRelated: AppState.isHealthRelated,
    // BRL framework the scores were given under ("Framework Version" column).
    frameworkVersion: AppState.frameworkVersion || BRL_FRAMEWORK_VERSION,

    // Readiness Level scores (0 if not assessed, clamped to valid range)
    RL_IP: clampScore(AppState.scores["IP"]),
    RL_Technology: clampTechnologyScore(AppState.scores["Technology"]),
    RL_Market: clampScore(AppState.scores["Market"]),
    RL_Product: clampScore(AppState.scores["Product"]),
    RL_Team: clampScore(AppState.scores["Team"]),
    RL_GTM: clampScore(AppState.scores["Go-to-Market"]),
    RL_Business: clampScore(AppState.scores["Business"]),
    RL_Funding: clampScore(AppState.scores["Funding"]),
    // RL_MissionImpact is not sent while Mission Impact is retired: the proxy
    // skips absent fields, so an updated row keeps its existing MI cell.
    RL_Regulatory: AppState.isHealthRelated ? clampScore(AppState.scores["Regulatory"]) : null,

    // Dual-use: "Dual Use" plus the Government application scores. Always
    // sent; blank when off, so an edited row doesn't keep stale scores.
    ...applicationPayload(AppState),

    // Assessment #1 intake commentary — first-call only.
    // For Assessment #2+ the helper omits these fields entirely so the proxy
    // does not overwrite the Smartsheet cells written during Assessment #1.
    ...(isFirstAssessmentRound(AppState) && {
      Coachability: commentary.coachability,
      StartupInterest: commentary.startupInterest,
      CallNotes: commentary.callNotes
    }),

    // Per-category notes, every assessment. Always sent (blank clears the cell),
    // except for retired categories, whose cells are left as they are.
    ...Object.fromEntries(Object.entries(NOTE_FIELDS)
      .filter(([cat]) => !RETIRED_CATEGORIES.has(cat))
      .map(([cat, field]) => [field, sanitizeString(AppState.categoryNotes?.[cat], CATEGORY_NOTE_MAX)])),

    // Submission tracking
    submissionTimestamp: new Date().toISOString()
  };
}

/**
 * Clamp score to valid range (0-9)
 * @param {number} score - Input score
 * @returns {number} Score clamped to 0-9 range
 */
function clampScore(score) {
  if (score == null) return null;
  const num = parseInt(score, 10);
  if (isNaN(num)) return null;
  return Math.max(0, Math.min(9, num));
}

/**
 * TRL is the only category whose score may carry a sub-level letter (BARDA's
 * lettered activities on the therapeutics track). A sub-level is written to
 * Smartsheet verbatim as "3B"; everything else clamps to an integer exactly as
 * the other nine score columns do.
 * @param {number|string|null} score
 * @returns {number|string|null}
 */
function clampTechnologyScore(score) {
  if (hasSubLevel(score)) return formatScore(score);
  return clampScore(score);
}

/**
 * Check if currently submitting
 * @returns {boolean}
 */
export function isCurrentlySubmitting() {
  return isSubmitting;
}

// ============================================
// VENTURE DIRECTORY (advisor venture picker, v07)
// ============================================

let directoryCache = null;
let directoryCacheTime = 0;
const DIRECTORY_CACHE_TTL = 2 * 60 * 1000; // 2 minutes

/**
 * Every venture from the RL and intake sheets, grouped by the proxy.
 * Each venture's assessments are processed like processRLAssessments (newest first).
 * @returns {Promise<{ ok: boolean, ventures: Array, error?: string, intakeError?: string }>}
 */
export async function fetchVentureDirectory({ force = false } = {}) {
  if (!force && directoryCache && Date.now() - directoryCacheTime < DIRECTORY_CACHE_TTL) {
    return { ok: true, ventures: directoryCache };
  }
  const response = await proxyRequest({ action: "rl_directory" });
  if (!response.success) {
    if (checkUnauthorized(response)) return { ok: false, ventures: [], error: "Your session expired. Log in again." };
    return { ok: false, ventures: [], error: response.error || "Could not load ventures." };
  }
  const ventures = (response.ventures || []).map(v => ({
    ...v,
    // A project titled "2048" comes back from Smartsheet as a number.
    ventureName: cellText(v.ventureName),
    assessments: processRLAssessments(v.assessments || []).map(a => ({ ...a, ventureKey: v.key }))
  }));
  directoryCache = ventures;
  directoryCacheTime = Date.now();
  return { ok: true, ventures, intakeError: response.intakeError || null };
}

export function clearVentureDirectoryCache() {
  directoryCache = null;
  directoryCacheTime = 0;
}

/**
 * Mark a venture Active, Graduated, or Inactive (written to all its RL rows).
 * Sent once. `unconfirmed` means no reply was read, so the change may or may
 * not have been made: the caller should reload the list rather than resend.
 * @returns {Promise<{ success: boolean, error?: string, unconfirmed?: boolean }>}
 */
export async function setVentureStatus(ventureKey, status) {
  const response = await proxyRequest({ action: "rl_venture_status", ventureKey, status }, WRITE_TIMEOUT_MS);
  if (response.success) {
    clearVentureDirectoryCache();
    return { success: true };
  }
  if (checkUnauthorized(response)) return { success: false, error: "Your session expired. Log in again." };
  if (response.noReply) {
    clearVentureDirectoryCache();
    return {
      success: false,
      unconfirmed: true,
      error: "The status change could not be confirmed. Reopen the venture list to check it."
    };
  }
  return { success: false, error: response.error || "Could not update the status." };
}

// ============================================
// INTAKE SUMMARY (advisor workspace "From the intake" panel, gen-3.4)
// ============================================

const intakeSummaryCache = new Map(); // ventureId -> { at, result }
const INTAKE_SUMMARY_TTL = 2 * 60 * 1000;

/**
 * The latest intake submission for a venture (proxy action intake_summary).
 * Never rejects. status:
 *   'found'       - summary is set (recordError when record.json couldn't be read)
 *   'none'        - the venture has no intake submission
 *   'unsupported' - an older proxy without the action: show no panel
 *   'error'       - the proxy or the intake sheet couldn't be reached
 * @returns {Promise<{ status: string, summary?: object, recordError?: string, error?: string }>}
 */
export async function fetchIntakeSummary(ventureId, { force = false } = {}) {
  const key = String(ventureId || "").toUpperCase();
  if (!isSharedVentureId(key)) return { status: "none" };
  const hit = intakeSummaryCache.get(key);
  if (!force && hit && Date.now() - hit.at < INTAKE_SUMMARY_TTL) return hit.result;

  const response = await proxyRequest({ action: "intake_summary", ventureId: key });
  let result;
  if (response.success) {
    result = response.found
      ? { status: "found", summary: response.summary || {}, recordError: response.recordError || null }
      : { status: "none" };
    intakeSummaryCache.set(key, { at: Date.now(), result });
    return result;
  }
  if (checkUnauthorized(response)) return { status: "error", error: "Your session expired. Log in again." };
  if (/^Unknown action/.test(String(response.error || ""))) return { status: "unsupported" };
  return { status: "error", error: response.error || "Could not load the intake." };
}

// ============================================
// QUALIFICATION SHEET (Institution / Track Assignment fallback)
// ============================================

/**
 * Raw Qualification Tool records for Assessment #1 reporting metadata matching.
 * Keeps separate rows so the review modal can show ambiguous candidates.
 * @returns {Promise<Array<{name, ventureName, portfolio, advisorName, advisorNames, institution, trackAssignment, source, timestamp}>>}
 */
export async function fetchQualificationRecords() {
  const response = await proxyRequest({ action: "smartsheet_list", limit: 500 }, QUALIFICATION_TIMEOUT_MS);
  if (!response.success || !Array.isArray(response.assessments)) {
    console.warn("[Smartsheet] Failed to fetch from Qual sheet:", response.error || "no records in the reply");
    checkUnauthorized(response);
    return [];
  }
  return response.assessments
    .filter(a => a && cellText(a.ventureName))
    .map(a => ({
      name: cellText(a.ventureName),
      ventureName: cellText(a.ventureName),
      portfolio: a.portfolio || "",
      advisorName: a.advisorName || "",
      advisorNames: cellText(a.advisorName) ? [cellText(a.advisorName).toLowerCase()] : [],
      institution: a.institution || "",
      trackAssignment: normalizeTrackAssignment(a.trackAssignment),
      source: "qual",
      timestamp: a.timestamp || ""
    }));
}

/**
 * Process raw assessments into a cleaner format
 * @param {Array} raw - Raw assessment data from Smartsheet
 * @returns {Array} Processed assessment objects
 */
function processRLAssessments(raw) {
  return raw
    .filter(a => a && cellText(a.ventureName))
    .map(a => processRLAssessment(a))
    .sort((a, b) => {
      // Sort by date descending (most recent first)
      const dateA = a.assessmentDate || "";
      const dateB = b.assessmentDate || "";
      return dateB.localeCompare(dateA);
    });
}

function processRLAssessment(a) {
  const assessment = {
    rowId: a.rowId,
    ventureId: a.ventureId || "",
    ventureName: cellText(a.ventureName),
    advisorName: a.advisorName || "",
    portfolio: a.portfolio || "",
    institution: a.institution || "",
    trackAssignment: normalizeTrackAssignment(a.trackAssignment),
    assessmentNumber: parseInt(a.assessmentNumber, 10) || 1,
    assessmentDate: a.assessmentDate || a.submissionTimestamp || "",
    submissionTimestamp: a.submissionTimestamp || "",
    lastEdited: a.lastEdited || "",
    isHealthRelated: a.isHealthRelated === true || a.isHealthRelated === "true",
    // Blank on rows saved before versioning; loadAssessmentIntoState treats
    // that as the April 2026 framework.
    frameworkVersion: a.frameworkVersion || "",
    scores: {
      IP: parseInt(a.RL_IP, 10) || 0,
      // TRL may carry a sub-level like "3B" on the therapeutics track; keep it.
      // TRL begins at 1, so a blank cell (which reads as 0) is unassessed.
      Technology: coerceCategoryScore("Technology", readScoreCell(a.RL_Technology, { allowSubLevel: true })),
      Market: parseInt(a.RL_Market, 10) || 0,
      Product: parseInt(a.RL_Product, 10) || 0,
      Team: parseInt(a.RL_Team, 10) || 0,
      "Go-to-Market": parseInt(a.RL_GTM, 10) || 0,
      Business: parseInt(a.RL_Business, 10) || 0,
      Funding: parseInt(a.RL_Funding, 10) || 0,
      "Mission Impact": parseInt(a.RL_MissionImpact, 10) || 0,
      Regulatory: parseInt(a.RL_Regulatory, 10) || 0
    },
    // Assessment #1 intake commentary (empty strings on rows that never had it set).
    Coachability: a.Coachability || "",
    StartupInterest: a.StartupInterest || "",
    CallNotes: a.CallNotes || "",
    commentary: {
      coachability: a.Coachability || "",
      startupInterest: a.StartupInterest || "",
      callNotes: a.CallNotes || ""
    },
    categoryNotes: Object.fromEntries(Object.entries(NOTE_FIELDS).map(([cat, field]) => [cat, a[field] || ""]))
  };
  // Dual-use: rows saved before it (or without the columns) load as non-dual-use.
  return { ...assessment, ...readApplicationScores(a, assessment.scores) };
}
