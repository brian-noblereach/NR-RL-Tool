// attributions.js - licensing and source-attribution notices.
// Added August 2026.
//
// PROTECTED CONTENT. This is legal and licensing text. Do not reword, shorten,
// or restructure it without explicit sign-off from Brian. The copyright scope
// (what the © covers, and what it deliberately does not) is load-bearing.
//
// Single source of truth: the attributions modal (index.html/main.js) and the
// assessment PDF footer (pdf-export.js) both render from here so they cannot
// drift apart.
//
// ---------------------------------------------------------------------------
// The KTH nod (December 2026)
//
// Until December 2026 these notices said the framework's multi-dimensional
// approach was "inspired in part by" the KTH Innovation Readiness Level. That
// was not accurate: the readiness levels were started without knowledge of
// KTH's framework, so the claim was removed (Brian, Dec 11, 2026). In its place
// is a friendly acknowledgment, in Brian's words a "shout-out", in the
// attributions modal and the Help modal. It praises KTH's work and says the
// BRLs were developed separately. It must not say or imply that the BRLs were
// inspired by, based on, adapted from, or derived from KTH's material, and it
// does not link a Creative Commons deed. The PDF footer carries no KTH line.
// ---------------------------------------------------------------------------

// What is and is not covered
//
// Copyright subsists in the *written text* — the category descriptions, level
// definitions, deliverables, and indicators. It does not subsist in the term
// "Business Readiness Levels", which is a short name, nor in the framework's
// underlying method (scoring a venture independently across dimensions on a
// nine-grade scale), which is a system and expressly outside copyright under
// 17 U.S.C. § 102(b). The notice below is scoped accordingly.
//
// A method is not protectable, ours included, so the framework itself is never
// claimed as copyright. If NobleReach holds or asserts trademark rights in the
// BRL name, that is a separate notice and is deliberately not asserted here —
// add it only on instruction.
export const BRL_LICENSE = {
  holder: "NobleReach Foundation",
  name: "Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International",
  shortName: "CC BY-NC-SA 4.0",
  url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  summary:
    "The text of the NobleReach Business Readiness Levels (BRL) — the category descriptions, level definitions, deliverables, and indicators — is © NobleReach Foundation and is licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0).",
  scopeNote:
    "This covers the written content. It is not a claim of copyright in the name “Business Readiness Levels” or in the framework's underlying method of assessing readiness across independent dimensions.",
  terms: [
    "Attribution — you must give appropriate credit, provide a link to the license, and indicate if changes were made.",
    "NonCommercial — you may not use the material for commercial purposes.",
    "ShareAlike — if you remix, transform, or build upon the material, you must distribute your contributions under the same license.",
  ],
};

export const SOURCE_ATTRIBUTIONS = [
  {
    id: "dod",
    heading: "Technology Readiness Levels — general, software, and hardware tracks",
    url: "https://www.cto.mil/wp-content/uploads/2025/03/TRA-Guide-Feb2025-Cleared.pdf",
    urlLabel: "cto.mil — TRA Guidebook (Feb 2025)",
    body: [
      "The TRL category's general, software, and hardware tracks adopt the Technology Readiness Level definitions (TRL 1–9) in the Department of Defense Technology Readiness Assessment Guidebook (Office of the Under Secretary of Defense for Research and Engineering, February 2025), which remain the common anchor for readiness conversations with federal agencies and university partners. The general track uses the short TRL definitions; the software and hardware tracks add the guidebook's descriptions for each level.",
      "The guidebook is a work of the U.S. Government, approved for public release, and is in the public domain. The Department of Defense does not endorse this tool.",
    ],
  },
  {
    id: "barda",
    heading: "Technology Readiness Levels — life-sciences tracks",
    url: "https://medicalcountermeasures.gov/trl",
    urlLabel: "medicalcountermeasures.gov/trl",
    body: [
      "The TRL category's therapeutics track follows BARDA's “Integrated Technology Readiness Levels for Medical Countermeasure Products (Drugs and Biologics),” which is itself based on the October 2004 DOD Medical TRLs and the May 2008 HHS PHEMCE TRLs. Level text is reproduced closely, with BARDA's biodefense framing generalized to a therapeutic-development context.",
      "The diagnostics track follows BARDA's “Technology Readiness Levels for Medical Countermeasure Products (Diagnostics and Medical Devices),” adapted from the harmonized Quantitative TRL (Q-TRL). The medical device track keeps that document's level boundaries but substitutes device-specific content — FDA design controls, verification and validation, and the IDE/510(k)/De Novo/PMA pathway — in place of BARDA's diagnostics wording, informed by the NHLBI Catalyze Therapeutic Device readiness levels.",
      "BARDA's set runs to TRL 8, which ends at FDA clearance or approval; level 9 on both tracks is NobleReach's own addition covering post-market activity.",
      "BARDA and NHLBI materials are works of the U.S. Government and are in the public domain. Neither BARDA, HHS, nor NIH endorses this tool, and nothing here is FDA guidance or regulatory advice.",
    ],
  },
  {
    id: "kth",
    heading: "A shout-out to KTH Innovation",
    url: "https://kthinnovationreadinesslevel.com/",
    urlLabel: "kthinnovationreadinesslevel.com",
    body: [
      "A shout-out to KTH Innovation at KTH Royal Institute of Technology. Their KTH Innovation Readiness Level™ is a widely used way to look at readiness across several dimensions, and they have put years of hard work into it and into the community around it.",
      "The NobleReach BRLs were developed separately, and KTH Innovation isn't affiliated with this tool. If you work with readiness levels, theirs are well worth a look.",
    ],
  },
];

// Short form for the welcome modal, which both the internal workspace and the
// external stepper show on first visit and again via the Help button. This is
// where the source credits become *visible* rather than one click away — the
// footer carries the license, the modal carries the detail, this carries the
// summary a new advisor actually reads.
export const ABOUT_FRAMEWORK = {
  heading: "About this framework",
  body: [
    "The Business Readiness Levels are © NobleReach Foundation and licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0). The copyright covers the written level definitions, deliverables, and indicators — not the framework's name or its underlying method.",
    "Technology Readiness Level definitions come from the Department of Defense Technology Readiness Assessment Guidebook (February 2025) for the general, software, and hardware tracks, and from BARDA for the diagnostics, medical device, and therapeutics tracks. Both are U.S. Government works in the public domain, and neither agency endorses this tool.",
    "A shout-out to KTH Innovation, whose KTH Innovation Readiness Level™ is a widely used way to look at readiness across several dimensions. The BRLs were developed separately; theirs are well worth a look.",
  ],
  linkLabel: "Full attributions & license",
};

// Compact form for the assessment PDF footer. Kept to single lines that fit the
// page width without wrapping surprises.
export const EXPORT_ATTRIBUTION_LINES = [
  "Business Readiness Levels text (level definitions, deliverables, indicators) © NobleReach",
  "Foundation, licensed CC BY-NC-SA 4.0 (creativecommons.org/licenses/by-nc-sa/4.0/):",
  "Attribution, NonCommercial, ShareAlike. TRL definitions from the DoD TRA Guidebook (2025)",
  "(general tracks) and BARDA/HHS (life sciences), both U.S. Government public-domain works.",
];

// One-line form for the site footer. Names the material, not the framework, so
// the footer does not read as a copyright claim in the term itself.
export const FOOTER_NOTICE = `BRL framework text © ${BRL_LICENSE.holder} · ${BRL_LICENSE.shortName}`;
