// intake-config.js - Everything program-specific about the venture intake.
//
// PURE, zero imports. The form itself names no cohort, region, deadline, or
// technology domain; those live here. Edit this file to re-point the intake
// at a different program, then redeploy the static site.
//
// The upload limits are also enforced by the proxy (INTAKE_UPLOAD in
// proxy-update/Code.gs). tests/proxy-intake.test.js fails if the two differ.

export const INTAKE_CONFIG = {
  // Shown as "{programName} application". Applicants include researchers, formed
  // companies, and everything in between: avoid "venture" and "founder" here.
  programName: 'NobleReach',

  // Default Portfolio column value. A ?portfolio= link parameter overrides it.
  // Use the same values as the RL and QM portfolio dropdowns.
  portfolio: '',

  // gen-3.0 landing (spec 2026-10-29, section 4). It never says that doing more
  // means answering more, which would encourage under-reporting, and it
  // promises no call: not everyone gets one.
  // gen-3.5 (wording spec 2026-12-11, A1, A4, A7) added what the application is
  // for, who it is for, how big it is, and the confidentiality line. Shown in
  // this order: paragraphs, sizeNote (only while estimatedTime is unset),
  // moreParagraphs, then the autosave hint with localOnly after it.
  landing: {
    heading: 'Tell us about your project',
    paragraphs: [
      // DRAFT: this first paragraph stands in for what the program offers an
      // applicant. Brian is to supply his own sentence (wording spec, F1).
      'NobleReach helps research teams move their work toward real-world use. This application shows us where your project stands today.',
      'It\'s for any project, from an early lab result to a company with customers. You don\'t need a company, a business plan or customers to apply, and \'not yet\' is a normal answer.',
      'This application has two parts.',
      'Part 1 asks what has actually happened with your project so far: the technology, customers, intellectual property (IP), team, and funding. It\'s mostly checkboxes. It is not a test, and there are no wrong answers.',
      'Part 2 asks you to describe the technology and where it could be used, in your own words. You can do it right away, or come back later with the code we email you.'
    ],
    // Until the timing pilot sets estimatedTime.
    sizeNote: 'Part 1 is about ten short screens, mostly checkboxes. Part 2 is two short written answers and optional files.',
    moreParagraphs: [
      'Nothing to prepare. If you have them handy: a patent application number, grant details, or slides.',
      'Everything is required unless marked optional. You can skip ahead and finish before saving.',
      'Your answers go to the NobleReach team. Reviewers may follow up on any answer and compare it with your materials.',
      'This form isn\'t a confidentiality agreement; share what you\'d put in a public abstract.'
    ],
    // After "Your answers are saved on this device as you go...".
    localOnly: 'Until you save Part 1, your answers exist only in this browser.'
  },

  // Shown on the first screen, one per part. null hides the estimate.
  // Set both from the timing pilot (spec section 13); until then, none is shown.
  estimatedTime: { part1: null, part2: null },

  // Structured engagement. Leave as null to hide the commitment question.
  // Example: { hoursPerWeek: 5, months: 6 }
  engagement: null,

  // University or organization is plain free text: no pick list to maintain.

  // No technology-domain question: the QM tool's AI assigns domain from the
  // materials (Brian, Oct 2026). The "Technology Form" question picks the TRL track.

  // Written answers. Warn at the limit; block above limit x blockFactor,
  // or at wordLimitBlockAt where one is set (decision D-7).
  wordLimits: { oneLiner: 30, technology: 200, applications: 150, impact: 40, whyText: 40, changed: 60, collaborators: 40, anythingElse: 200 },
  wordLimitBlockFactor: 1.25,
  wordLimitBlockAt: { oneLiner: 40 },

  // Part 2 written answers (spec section 9). Each prompt lists what to cover;
  // the technology answer asks for specific names, because the QM tool uses
  // them to tell this project apart from others on the web.
  // `technology` and `applications` replace Katy Lenshin's science and value
  // essays (D-5, pending her check).
  written: {
    technology: {
      q: 'What is the technology, and how does it work?',
      cover: [
        'What it is and how it works. Use the specific names you\'d use with a colleague: the material, method, mechanism, or platform.',
        'What\'s new compared with the best current approach, and what that approach is.',
        'What results you have so far, with numbers where you have them.'
      ],
      // gen-3.5 (wording spec A4): the confidentiality reminder, where the detail is asked for.
      note: 'If the invention isn\'t filed yet, describe it at the level of a public abstract. See \'How NobleReach handles your submission\'.'
    },
    applications: {
      q: 'Where could it be used, and for whom?',
      cover: [
        'The problem it solves and who has it.',
        'What they use today, and where that falls short.',
        'Which application or customer you\'d start with, and why.',
        'Other applications you see.'
      ]
    },
    impact: 'Anything else about the broader impact: public health, environmental, or national security?'
  },

  uploads: {
    maxBytes: 20 * 1024 * 1024,
    maxSupporting: 3,
    // extension -> accepted MIME types (an empty or generic browser type is also accepted)
    types: {
      pdf: ['application/pdf'],
      pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
      docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      png: ['image/png'],
      jpg: ['image/jpeg'],
      jpeg: ['image/jpeg'],
      mp4: ['video/mp4']
    }
  },

  // The Part 1 submit screen. DRAFT (spec Appendix B) — needs Brian's review before use.
  submissionHandling: {
    heading: 'How NobleReach handles your submission',
    paragraphs: [
      'Your answers and any files you upload are stored in NobleReach\'s Smartsheet Gov account. Only NobleReach staff and the advisors reviewing your submission can see them.',
      'NobleReach may use AI tools to help review submissions, for example to summarize your materials or research your market. These are paid platforms whose terms don\'t allow training on your data. A person reviews every submission and makes every decision.',
      'You can opt out. If you check the box below, NobleReach won\'t process your files or written answers with AI tools, and a person will review them instead.',
      'Please leave out confidential details that aren\'t yet protected, such as specifics of an invention that hasn\'t been filed, unless your tech transfer office has cleared them. Submitting this form doesn\'t create a confidentiality agreement.'
    ],
    ackLabel: 'I\'ve read how NobleReach handles my submission.',
    optOutLabel: 'Don\'t use AI tools to process my files or written answers.'
  },

  // Review flag "finished I-Corps with few interviews": fewer than this many
  // customer interviews after finishing each kind of I-Corps.
  icorpsInterviewFloor: { Regional: 20, National: 100 },

  // Thank-you screen: what happens next. It promises no call and, until a
  // response time is agreed (wording spec, F2), no timeframe.
  nextSteps: 'The NobleReach team reads every application. If there\'s a next step for your project, someone will email you. You can update your answers any time with your return code.',

  // Pre-call brief questions (rule-based, no AI). {placeholders} are filled in
  // by src/intake/intake-brief.js. Tune wording here; selection rules live there.
  brief: {
    minQuestions: 5,
    maxQuestions: 10,
    gate: {
      why_expected: 'You said your funding or department expects this. What would you want out of it for yourself?',
      why_unsure: 'What would make taking this beyond the lab worth it to you?',
      outcome_unsure: 'If this works, what would you like to happen with the technology: a company, a license, or something else?',
      no_time: 'What has kept you from working on this so far, and what changes now?',
      plans_hours_no_time: 'You plan to give this {hours} but haven\'t spent time on it yet. What will you set aside to make room?',
      low_hours: 'With under 3 hours a week, what would you realistically get done over the next six months?',
      lead_low_hours: 'You want to help lead a company with only {hours} hours a week. Who else would carry the work?',
      icorps_nothing_changed: 'You finished I-Corps but reported no changes from feedback. What did the customer interviews tell you?',
      engagement: 'Can the project lead commit to the engagement? What would need to change to make the time?',
      no_full_time: 'Who would work on this full time, and when could that happen?'
    },
    flag: {
      paid_no_interviews: 'You reported a paid pilot or revenue but no customer interviews. Who are these customers, and how did you find them?',
      revenue_no_company: 'You reported ongoing revenue but no company. Who receives that revenue today?',
      team_vs_help: 'You described the team as having experienced business leadership but asked for a business co-founder. Which role is missing?',
      trl_no_proto: 'You said the technology has been tested with real users, but no outside user tried a prototype. Who tested it, and where?',
      interviews_unconfirmed: 'Most of your interviews did not clearly confirm the problem. What did you hear instead?',
      public_no_patent: 'The work has been presented or published, but no patent application is filed. When was it disclosed, and has the tech transfer office reviewed the patenting risk?',
      private_no_company: 'You reported private investment but no company. Who invested, and into what?',
      many_apps_no_first: 'Of the applications you\'re considering, which would you pursue first, and why?',
      // Customer discovery (gen-1.2). The per-claim ones ({item}) merge into
      // claimsMerged when more than one claim is flagged.
      claim_thin_support: '{item}: {said} of the {count} people you interviewed said this. How did you get from those conversations to that conclusion?',
      claim_source_unsure: '{item}: what is that conclusion based on?',
      claim_conversations_none: '{item}: who did you talk to, and how many?',
      claims_no_interviews: 'What did you base your target markets and your advantage over alternatives on?',
      no_customers_but_claims: 'You said you haven\'t identified specific customers, but you\'ve picked target markets. Who are they, and how did you choose them?',
      icorps_few_interviews: 'I-Corps usually involves many more interviews. What did yours tell you, and what\'s left to test?'
    },
    claimsMerged: 'Walk through how you reached these: {list}.',
    // On a re-take, for each category whose level went down. Keep it neutral:
    // pivots are normal, and a lower level can mean better information.
    dropped: '{category} is lower than last time ({before} to {now}). What did you learn that changed your direction?',
    unsure: 'Walk through the {screen} items you weren\'t sure about.',
    evidence: {
      ip3: 'Confirm the application number, filing date, and who owns it.',
      ip_ts: 'Ask how the trade secrets are documented and who can access them.',
      c_wtp: 'Who signed the letter of intent or purchase order, and what does it commit them to?',
      c_paid: 'What was the scope and amount of the paid pilot, and who paid?',
      c_talk: 'Who were the {count} people you interviewed, and how many were buyers versus users?',
      c_proto: 'What did the prototype users do with it, and what did they say?'
    },
    // Health tracks, where the item is worded differently (gen-3.2: Life Science Market 5 is evidence of value).
    evidenceHealth: {
      c_wtp: 'What did the purchaser, payer, or partner provide (letter of intent, evaluation agreement, paid pilot, advisory input, or term sheet), and what does it commit them to?'
    },
    // Business 3 (gen-3.1): startup path, no company yet.
    formationTrigger: 'What would trigger forming the company: a first SBIR proposal, an option or license, a paid pilot, outside investment, or a first hire?',
    // gen-3.4: IP owner "Not sure, or shared" at IP 2 or higher (same priority as the evidence checks).
    ipOwnerUnsure: 'Who holds title to the core IP, and has it been assigned or licensed to the project?',
    // gen-3.4: "Read first" lines at the top of the brief, each shown only when
    // its condition holds (rules in intake-brief.js readFirstLines()). They don't
    // count toward maxQuestions. {owner} is the IP Owner answer.
    readFirst: {
      grantNoCompany: 'Grant-funded with no company yet. A low Funding level is expected and doesn\'t reflect the funding they have.',
      earlyHealthGtm: 'Early health-track project. GTM 0 is expected at this stage.',
      licensePath: 'License or partnership path. Company-formation steps in Business and Funding may not apply.',
      ipHeldBy: 'The IP level rests on IP held by: {owner}.',
      dualUse: 'Picked both government and commercial uses. Possibly dual-use.'
    },
    // gen-3.4: how each draft level was reached (the basis tag), shown on the
    // brief and in the advisor's "From the intake" panel. {from} names the
    // answer it was implied from.
    basis: {
      detail: 'backed by a detail',
      confirmed: 'confirmed',
      implied: 'implied from: {from}',
      impliedNoSource: 'implied from another answer',
      self: 'self-reported'
    },
    ahead: 'You\'ve done "{done}" but not "{missing}". What\'s blocking that?',
    lowest: '{category}: what would it take to get to "{next}"?'
  }
};
