'use strict';

/* ============================================================
   CCDV-F Exam Simulator
   - v1.1 blueprint: 70 questions across 8 domains / 25 objectives
   - 10 random pilot (unscored) items / 60 scored items
   - 120-minute countdown, 100–1,000 scaled scoring, PASS >= 720
   - Official blueprint is the default; custom weights are a separate profile
   ============================================================ */

const DOMAIN_DEFS = [
  { id: 1, label: 'Domain 1', name: 'Agents and Workflows', weight: 17, quota: 12 },
  { id: 2, label: 'Domain 2', name: 'Applications and Integration', weight: 20, quota: 14 },
  { id: 3, label: 'Domain 3', name: 'Claude Code', weight: 8, quota: 6 },
  { id: 4, label: 'Domain 4', name: 'Eval, Testing, and Debugging', weight: 10, quota: 7 },
  { id: 5, label: 'Domain 5', name: 'Model Selection and Optimization', weight: 12, quota: 8 },
  { id: 6, label: 'Domain 6', name: 'Prompt and Context Engineering', weight: 15, quota: 10 },
  { id: 7, label: 'Domain 7', name: 'Security and Safety', weight: 8, quota: 6 },
  { id: 8, label: 'Domain 8', name: 'Tools and MCP', weight: 10, quota: 7 }
];

const OBJECTIVE_ORDER = [
  'Agent Architecture',
  'Agent Construction',
  'Agent Patterns',
  'Understanding Reqs',
  'Systems Life Cycle',
  'Claude API Mechanics',
  'SW Eng Foundations',
  'Claude App Design',
  'Config Management',
  'Claude Code Operation',
  'Debugging',
  'LLM Fundamentals',
  'Tech Fundamentals',
  'Model Selection',
  'Cost/Token Management',
  'Context Engineering',
  'Prompt Engineering',
  'Output Handling',
  'AI App Security',
  'Guardrails',
  'Hooks',
  'Identity/Secrets',
  'Tool Implementation',
  'MCP Dev',
  'Agentic Customization'
];

const PRIORITY_RANK = { urgent: 5, high: 4, medium: 3, review: 2, mastered: 1 };
const PRIORITY_LABELS = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  review: 'Review',
  mastered: 'Mastered'
};

const EXAM_SIZE = 70;
const UNSCORED_TARGET = 10;
const DURATION_SECONDS = 120 * 60;
const PASS_SCORE = 720;
const SCORE_MIN = 100;
const SCORE_MAX = 1000;
const WEIGHT_TOTAL = 100;
const CONFIG_KEY = 'ccdvf-scoring-config-v2';
const OFFICIAL_WEIGHTS = DOMAIN_DEFS.map((domain) => domain.weight);
const OFFICIAL_QUOTAS = DOMAIN_DEFS.map((domain) => domain.quota);
const DOMAIN_ALIASES = new Map();

DOMAIN_DEFS.forEach((domain) => {
  DOMAIN_ALIASES.set(normalizeDomainName(domain.name), domain.id);
});

DOMAIN_ALIASES.set('evaluation testing and debugging', 4);
DOMAIN_ALIASES.set('eval testing debugging', 4);
DOMAIN_ALIASES.set('tools and mcps', 8);
DOMAIN_ALIASES.set('tools and mcp', 8);
const WEIGHT_PALETTE = [
  '#0b4f7a', '#2a6f97', '#4a89ab', '#6aa1bf',
  '#8bb7cf', '#aecbdd', '#cddee8', '#e3edf2'
];

const DETAIL_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'incorrect', label: 'Incorrect' },
  { key: 'correct', label: 'Correct' },
  { key: 'unanswered', label: 'Unanswered' },
  { key: 'pilot', label: 'Pilot (not scored)' },
  { key: 'flagged', label: 'Flagged' }
];

const state = {
  rawQuestions: [],
  questions: [],
  current: 0,
  answers: {},
  flags: new Set(),
  pilotIds: new Set(),
  total: 0,
  view: 'loading',
  started: false,
  finished: false,
  remaining: DURATION_SECONDS,
  endTime: 0,
  timerId: null,
  result: null,
  reviewFilter: 'all',
  detailFilter: 'all',
  sourceLabel: 'questions.json',
  plan: null,
  config: {
    profile: 'official',
    weights: OFFICIAL_WEIGHTS.slice(),
    passScore: PASS_SCORE,
    weighted: false,
    custom: {
      weights: OFFICIAL_WEIGHTS.slice(),
      passScore: PASS_SCORE,
      weighted: false
    }
  }
};

const el = {};

/* ---------------- Boot ---------------- */

document.addEventListener('DOMContentLoaded', init);

function init() {
  cacheElements();
  bindEvents();
  loadConfig();
  updateConfigDisplays();
  setView('loading');
  loadQuestions();
}

function cacheElements() {
  el.screens = {
    loading: document.getElementById('loading-screen'),
    error: document.getElementById('error-screen'),
    welcome: document.getElementById('welcome-screen'),
    exam: document.getElementById('exam-screen'),
    review: document.getElementById('review-screen'),
    results: document.getElementById('results-screen')
  };

  el.timer = document.getElementById('timer');
  el.timerValue = document.getElementById('timer-value');
  el.sessionbar = document.getElementById('sessionbar');
  el.examProgressLabel = document.getElementById('exam-progress-label');
  el.answeredSummary = document.getElementById('answered-summary');

  el.loadErrorMessage = document.getElementById('load-error-message');
  el.fileInput = document.getElementById('file-input');
  el.fileError = document.getElementById('file-error');
  el.retryLoad = document.getElementById('retry-load');

  el.welcomeTotal = document.getElementById('welcome-total');
  el.welcomeScored = document.getElementById('welcome-scored');
  el.welcomePilot = document.getElementById('welcome-pilot');
  el.welcomePassScore = document.getElementById('welcome-pass-score');
  el.welcomeFormula = document.getElementById('welcome-formula');
  el.welcomeThreshold = document.getElementById('welcome-threshold');
  el.welcomeWeightNote = document.getElementById('welcome-weight-note');
  el.openScoringWelcome = document.getElementById('open-scoring-welcome');
  el.beginExam = document.getElementById('begin-exam');

  el.questionCounter = document.getElementById('question-counter');
  el.questionType = document.getElementById('question-type');
  el.flagBtn = document.getElementById('flag-btn');
  el.flagLabel = document.getElementById('flag-label');
  el.caseBlock = document.getElementById('case-block');
  el.caseText = document.getElementById('case-text');
  el.questionText = document.getElementById('question-text');
  el.answerInstruction = document.getElementById('answer-instruction');
  el.options = document.getElementById('options');

  el.reviewStatAnswered = document.getElementById('review-stat-answered');
  el.reviewStatUnanswered = document.getElementById('review-stat-unanswered');
  el.reviewStatFlagged = document.getElementById('review-stat-flagged');
  el.reviewCountAll = document.getElementById('review-count-all');
  el.reviewCountAnswered = document.getElementById('review-count-answered');
  el.reviewCountUnanswered = document.getElementById('review-count-unanswered');
  el.reviewCountFlagged = document.getElementById('review-count-flagged');
  el.reviewFilters = document.getElementById('review-filters');
  el.reviewFilterButtons = Array.from(el.reviewFilters.querySelectorAll('.filter-tab'));
  el.reviewList = document.getElementById('review-list');
  el.backToExam = document.getElementById('back-to-exam');
  el.endExamFromReview = document.getElementById('end-exam-from-review');

  el.resultStatus = document.getElementById('result-status');
  el.resultHeadline = document.getElementById('result-headline');
  el.resultSubline = document.getElementById('result-subline');
  el.resultScore = document.getElementById('result-score');
  el.resultAttempt = document.getElementById('result-attempt');
  el.resultCorrect = document.getElementById('result-correct');
  el.resultTotalCorrect = document.getElementById('result-total-correct');
  el.resultAccuracy = document.getElementById('result-accuracy');
  el.resultPilot = document.getElementById('result-pilot');
  el.resultTime = document.getElementById('result-time');
  el.resultNotice = document.getElementById('result-notice');
  el.scoreThreshold = document.getElementById('score-threshold');
  el.scoreFormula = document.getElementById('score-formula');
  el.scoreScaleFill = document.getElementById('score-scale-fill');
  el.scoreScaleMarker = document.getElementById('score-scale-marker');
  el.scoreScalePassLabel = document.getElementById('score-scale-pass-label');
  el.weightTotal = document.getElementById('weight-total');
  el.weightBar = document.getElementById('weight-bar');
  el.weightLegend = document.getElementById('weight-legend');
  el.weightedSummary = document.getElementById('weighted-summary');
  el.domainTableBody = document.getElementById('domain-table-body');
  el.objectiveTableBody = document.getElementById('objective-table-body');
  el.failedCount = document.getElementById('failed-count');
  el.failedList = document.getElementById('failed-list');
  el.detailFilters = document.getElementById('detail-filters');
  el.detailList = document.getElementById('detail-list');
  el.expandAll = document.getElementById('expand-all');
  el.collapseAll = document.getElementById('collapse-all');
  el.printResults = document.getElementById('print-results');
  el.openScoringResults = document.getElementById('open-scoring-results');
  el.retakeExam = document.getElementById('retake-exam');

  el.examFooter = document.getElementById('exam-footer');
  el.footerDot = document.getElementById('footer-dot');
  el.footerStatusText = document.getElementById('footer-status-text');
  el.reviewBtn = document.getElementById('review-btn');
  el.previewBtn = document.getElementById('preview-btn');
  el.nextBtn = document.getElementById('next-btn');

  el.modalRoot = document.getElementById('modal-root');
}

function bindEvents() {
  el.beginExam.addEventListener('click', beginExam);
  el.flagBtn.addEventListener('click', toggleFlag);
  el.nextBtn.addEventListener('click', goNext);
  el.reviewBtn.addEventListener('click', openReview);
  el.previewBtn.addEventListener('click', openPreview);
  el.backToExam.addEventListener('click', returnToExam);
  el.endExamFromReview.addEventListener('click', openEndModal);
  el.retryLoad.addEventListener('click', loadQuestions);
  el.fileInput.addEventListener('change', handleFileSelection);
  el.printResults.addEventListener('click', () => window.print());
  el.openScoringWelcome.addEventListener('click', openScoringSettings);
  el.openScoringResults.addEventListener('click', openScoringSettings);
  el.retakeExam.addEventListener('click', retakeExam);
  el.expandAll.addEventListener('click', () => setAllDetails(true));
  el.collapseAll.addEventListener('click', () => setAllDetails(false));

  el.reviewFilters.addEventListener('click', (event) => {
    const button = event.target.closest('.filter-tab');
    if (!button) return;
    state.reviewFilter = button.dataset.filter || 'all';
    renderReview();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeModal) {
      closeModal();
    }
  });
}

/* ---------------- Utilities ---------------- */

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function badge(text, className) {
  return h('span', `badge ${className}`, text);
}

function shuffle(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeDomainName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function domainIdOf(question) {
  if (!question) return 0;
  // v1.1 distribution only: never use the legacy `domain` field (v1.0 weights).
  const raw = question.v11Domain || question.examDomain;
  if (!raw) return 0;
  return DOMAIN_ALIASES.get(normalizeDomainName(raw)) || 0;
}

function domainById(id) {
  return DOMAIN_DEFS.find((domain) => domain.id === id);
}

function objectiveName(question) {
  const value = question && typeof question.testObjective === 'string'
    ? question.testObjective.trim()
    : '';
  return value || 'Unassigned';
}

function objectiveOrderIndex(name) {
  const index = OBJECTIVE_ORDER.indexOf(name);
  return index === -1 ? OBJECTIVE_ORDER.length : index;
}

function worsePriority(current, candidate) {
  const currentRank = PRIORITY_RANK[String(current || '').toLowerCase()] || 0;
  const candidateRank = PRIORITY_RANK[String(candidate || '').toLowerCase()] || 0;
  return candidateRank > currentRank ? String(candidate).toLowerCase() : current;
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutesPart = Math.floor(seconds / 60);
  const secondsPart = seconds % 60;
  const minutesText = minutesPart < 10 ? `0${minutesPart}` : String(minutesPart);
  return `${minutesText}:${String(secondsPart).padStart(2, '0')}`;
}

function setsEqual(a, b) {
  if (a.length !== b.length) return false;
  const left = new Set(a);
  return b.every((value) => left.has(value));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function currentQuestion() {
  return state.questions[state.current] || null;
}

function isAnswered(question) {
  return Boolean(state.answers[question.id] && state.answers[question.id].length);
}

function answeredCount() {
  return state.questions.reduce((total, question) => total + (isAnswered(question) ? 1 : 0), 0);
}

/* ---------------- Scoring configuration ---------------- */

function sumWeights(weights) {
  return weights.reduce((sum, weight) => sum + weight, 0);
}

function weightsTotal() {
  return sumWeights(state.config.weights);
}

function formatWeight(value) {
  return String(Math.round((Number(value) || 0) * 10) / 10);
}

function configFormulaText() {
  return state.config.weighted
    ? '100 + 900 × weighted criteria accuracy'
    : '100 + (scored correct ÷ scored total) × 900';
}

function updateConfigDisplays() {
  el.welcomePassScore.textContent = String(state.config.passScore);
  el.welcomeThreshold.textContent = String(state.config.passScore);
  el.welcomeFormula.textContent = configFormulaText();
  el.welcomeWeightNote.textContent = state.config.profile === 'official'
    ? `Official v1.1 blueprint active (${formatWeight(weightsTotal())}% total). Custom weights are saved as a separate profile.`
    : `Custom profile active (${formatWeight(weightsTotal())}% total). The official v1.1 blueprint remains the default.`;
}

function cloneProfile(profile) {
  return {
    weights: profile.weights.map((value) => Number(value)),
    passScore: Math.round(Number(profile.passScore)),
    weighted: Boolean(profile.weighted)
  };
}

function validateProfile(profile) {
  if (!profile || !Array.isArray(profile.weights) || profile.weights.length !== DOMAIN_DEFS.length) {
    return false;
  }

  const weights = profile.weights.map((value) => Number(value));
  if (weights.some((weight) => !Number.isFinite(weight) || weight < 0 || weight > WEIGHT_TOTAL)) {
    return false;
  }
  if (Math.abs(sumWeights(weights) - WEIGHT_TOTAL) > 1e-6) return false;

  const passScore = Number(profile.passScore);
  return Number.isFinite(passScore) && passScore >= SCORE_MIN && passScore <= SCORE_MAX;
}

function loadConfig() {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;

    if (validateProfile(parsed.custom)) {
      state.config.custom = cloneProfile(parsed.custom);
    }

    if (parsed.profile === 'custom' && validateProfile(state.config.custom)) {
      state.config.profile = 'custom';
      state.config.weights = state.config.custom.weights.slice();
      state.config.passScore = state.config.custom.passScore;
      state.config.weighted = state.config.custom.weighted;
    } else {
      state.config.profile = 'official';
      state.config.weights = OFFICIAL_WEIGHTS.slice();
      state.config.passScore = PASS_SCORE;
      state.config.weighted = false;
    }
  } catch (error) {
    // Storage may be unavailable (private mode or file://). Official defaults remain active.
  }
}

function saveConfig() {
  try {
    window.localStorage.setItem(
      CONFIG_KEY,
      JSON.stringify({
        profile: state.config.profile,
        custom: state.config.custom
      })
    );
  } catch (error) {
    // Settings still apply for this page session even if storage is blocked.
  }
}

function evenWeights() {
  const base = Math.floor(WEIGHT_TOTAL / DOMAIN_DEFS.length);
  const remainder = WEIGHT_TOTAL - base * DOMAIN_DEFS.length;
  return DOMAIN_DEFS.map((domain, index) => base + (index < remainder ? 1 : 0));
}

function normalizeToHundred(weights) {
  const total = sumWeights(weights);
  if (total <= 0) return evenWeights();

  const scaled = weights.map((weight) => (weight * WEIGHT_TOTAL) / total);
  const result = scaled.map((value) => Math.floor(value));
  const order = scaled
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (let i = 0, remainder = WEIGHT_TOTAL - sumWeights(result); i < remainder; i += 1) {
    result[order[i % order.length].index] += 1;
  }

  return result;
}

function openScoringSettings() {
  if (state.view === 'exam' || state.view === 'review' || state.view === 'loading') return;

  const draft = {
    profile: state.config.profile === 'custom' ? 'custom' : 'official',
    custom: cloneProfile(state.config.custom)
  };

  const body = document.createElement('div');
  body.append(
    h(
      'p',
      'scoring-intro',
      'The official v1.1 blueprint is the default: fixed domain weights, a 70-item form, and a 720 passing score. Custom weighting is a separate profile. Changing it never overwrites the official blueprint.'
    )
  );

  /* Profile selector */
  const profileField = h('div', 'scoring-field');
  const profileHead = h('div', 'scoring-label-row');
  profileHead.append(
    h('span', 'scoring-label', 'Scoring profile'),
    h('span', 'scoring-hint', 'Official remains the default')
  );
  const profileTabs = h('div', 'profile-tabs');
  const profileButtons = [];
  [
    { key: 'official', title: 'Official blueprint', sub: 'v1.1 weights · pass 720' },
    { key: 'custom', title: 'Custom profile', sub: 'Editable · saved separately' }
  ].forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'profile-tab';
    button.dataset.profile = item.key;
    button.append(
      h('span', 'profile-tab-title', item.title),
      h('span', 'profile-tab-sub', item.sub)
    );
    button.addEventListener('click', () => {
      draft.profile = item.key;
      syncControls();
      refresh();
    });
    profileTabs.append(button);
    profileButtons.push(button);
  });
  profileField.append(profileHead, profileTabs);

  /* Passing score */
  const passField = h('div', 'scoring-field');
  const passHead = h('div', 'scoring-label-row');
  passHead.append(
    h('span', 'scoring-label', 'Passing score'),
    h('span', 'scoring-hint', `Range ${SCORE_MIN}–${SCORE_MAX} · official default ${PASS_SCORE}`)
  );
  const passRow = h('div', 'scoring-pass-row');
  const passNumber = document.createElement('input');
  passNumber.className = 'scoring-number';
  passNumber.type = 'number';
  passNumber.min = String(SCORE_MIN);
  passNumber.max = String(SCORE_MAX);
  passNumber.step = '1';
  passNumber.value = String(draft.custom.passScore);
  passNumber.setAttribute('aria-label', 'Passing score');

  const passRange = document.createElement('input');
  passRange.className = 'scoring-range';
  passRange.type = 'range';
  passRange.min = String(SCORE_MIN);
  passRange.max = String(SCORE_MAX);
  passRange.step = '1';
  passRange.value = String(draft.custom.passScore);
  passRange.setAttribute('aria-label', 'Passing score slider');

  passRow.append(passNumber, passRange);
  passField.append(passHead, passRow);

  /* Criteria weights */
  const weightField = h('div', 'scoring-field');
  const weightHead = h('div', 'scoring-label-row');
  weightHead.append(
    h('span', 'scoring-label', 'Criteria weights'),
    h('span', 'scoring-hint', 'Custom profile must total exactly 100%')
  );

  const totalRow = h('div', 'scoring-total-row');
  const totalValue = h('span', 'scoring-total');
  const normalizeBtn = h('button', 'text-btn', 'Normalize to 100%');
  normalizeBtn.type = 'button';
  totalRow.append(totalValue, normalizeBtn);

  const bar = h('div', 'scoring-bar');
  const fill = h('div', 'scoring-bar-fill');
  bar.append(fill);

  const list = h('div', 'scoring-weight-list');
  const weightControls = [];

  DOMAIN_DEFS.forEach((domain, index) => {
    const row = h('div', 'scoring-weight-row');
    const name = h('span', 'scoring-weight-name');
    name.append(
      h('span', 'scoring-weight-title', domain.name),
      h('span', 'scoring-weight-sub', `Official weight ${domain.weight}% · ${domain.quota} items`)
    );

    const range = document.createElement('input');
    range.className = 'scoring-range';
    range.type = 'range';
    range.min = '0';
    range.max = String(WEIGHT_TOTAL);
    range.step = '1';
    range.value = String(draft.custom.weights[index]);
    range.setAttribute('aria-label', `Weight for ${domain.name}`);

    const number = document.createElement('input');
    number.type = 'number';
    number.min = '0';
    number.max = String(WEIGHT_TOTAL);
    number.step = '1';
    number.value = String(draft.custom.weights[index]);
    number.setAttribute('aria-label', `Weight percentage for ${domain.name}`);

    const numberWrap = h('span', 'scoring-weight-number');
    numberWrap.append(number, h('span', '', '%'));

    row.append(h('span', 'domain-chip', `D${domain.id}`), name, range, numberWrap);
    list.append(row);
    weightControls.push({ range, number });

    range.addEventListener('input', () => setWeight(index, range.value));
    number.addEventListener('input', () => setWeight(index, number.value));
  });

  weightField.append(weightHead, totalRow, bar, list);

  /* What-if preview */
  const preview = h('div', 'scoring-preview');
  const previewTitle = h('p', 'scoring-preview-title');
  const previewBody = document.createElement('div');
  preview.append(previewTitle, previewBody);

  /* Weighted scoring toggle */
  const toggleLabel = h('label', 'scoring-toggle');
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = draft.custom.weighted;
  const toggleCopy = h('span', 'scoring-toggle-copy');
  toggleCopy.append(
    document.createTextNode('Use criteria-weighted scoring in the custom profile'),
    h(
      'small',
      '',
      'Off: score = 100 + 900 × scored accuracy. On: score = 100 + 900 × Σ(weight × domain accuracy), normalized over the criteria present in the form.'
    )
  );
  toggleLabel.append(toggle, toggleCopy);

  body.append(profileField, passField, weightField, preview, toggleLabel);

  let applyButton = null;

  function draftProfile() {
    return draft.profile === 'custom'
      ? draft.custom
      : { weights: OFFICIAL_WEIGHTS, passScore: PASS_SCORE, weighted: false };
  }

  function setPass(value) {
    if (draft.profile !== 'custom') return;
    draft.custom.passScore = clamp(Math.round(Number(value) || SCORE_MIN), SCORE_MIN, SCORE_MAX);
    passNumber.value = String(draft.custom.passScore);
    passRange.value = String(draft.custom.passScore);
    refresh();
  }

  function setWeight(index, value) {
    if (draft.profile !== 'custom') return;
    const weight = clamp(Math.round(Number(value) || 0), 0, WEIGHT_TOTAL);
    draft.custom.weights[index] = weight;
    weightControls[index].range.value = String(weight);
    weightControls[index].number.value = String(weight);
    refresh();
  }

  function syncControls() {
    const isCustom = draft.profile === 'custom';
    const profile = draftProfile();
    passNumber.value = String(profile.passScore);
    passRange.value = String(profile.passScore);
    toggle.checked = isCustom && draft.custom.weighted;
    weightControls.forEach((control, index) => {
      control.range.value = String(profile.weights[index]);
      control.number.value = String(profile.weights[index]);
    });
  }

  function renderPreview() {
    previewBody.textContent = '';

    const isCustom = draft.profile === 'custom';
    const profile = draftProfile();
    const weights = profile.weights;
    const passScore = profile.passScore;
    const weighted = isCustom && profile.weighted;

    if (state.result) {
      previewTitle.textContent = isCustom
        ? 'What-if with the custom profile'
        : 'Official score with this attempt';

      let weightedContribution = 0;
      let weightSum = 0;
      state.result.domainStats.forEach((domain, index) => {
        if (domain.total > 0) {
          weightSum += weights[index];
          weightedContribution += (weights[index] / 100) * (domain.correct / domain.total);
        }
      });

      const weightedAccuracy = weightSum > 0
        ? weightedContribution / (weightSum / 100)
        : state.result.accuracy;
      const weightedScore = Math.round(SCORE_MIN + weightedAccuracy * (SCORE_MAX - SCORE_MIN));
      const linearScore = Math.round(SCORE_MIN + state.result.accuracy * (SCORE_MAX - SCORE_MIN));
      const shownScore = weighted ? weightedScore : linearScore;
      const passed = shownScore >= passScore;

      const stats = h('div', 'scoring-preview-stats');
      const scoreStat = h('div', 'scoring-preview-stat');
      scoreStat.append(
        h('span', 'scoring-preview-value', String(shownScore)),
        h('span', 'scoring-preview-label', isCustom ? 'Custom profile score' : 'Official score')
      );
      const passStat = h('div', 'scoring-preview-stat');
      passStat.append(
        badge(passed ? 'PASS' : 'FAIL', passed ? 'correct' : 'incorrect'),
        h('span', 'scoring-preview-label', `vs. ${passScore}`)
      );
      const linearStat = h('div', 'scoring-preview-stat');
      linearStat.append(
        h('span', 'scoring-preview-value', String(linearScore)),
        h('span', 'scoring-preview-label', 'Percent-correct score')
      );
      stats.append(scoreStat, passStat, linearStat);
      previewBody.append(
        stats,
        h(
          'p',
          'scoring-preview-note',
          weighted
            ? 'Uses the domain accuracy from your current report and the custom weights. Apply to recalculate this report and shape the next form.'
            : 'Uses the scored accuracy from your current report. Apply to recalculate this report and shape the next form.'
        )
      );
      return;
    }

    previewTitle.textContent = isCustom ? 'Custom form preview' : 'Official form preview';
    const chips = h('div', 'scoring-preview-chips');
    const target = Math.min(EXAM_SIZE, state.rawQuestions.length);
    const plan = buildAllocation(
      buildAvailability(),
      target,
      weights,
      !isCustom
    );
    plan.allocation.forEach((count, index) => {
      chips.append(h('span', 'scoring-preview-chip', `D${DOMAIN_DEFS[index].id} · ${count}`));
    });
    previewBody.append(
      chips,
      h(
        'p',
        'scoring-preview-note',
        isCustom
          ? `${target} items. Custom weights are normalized when they differ from 100%.`
          : `${target} items. Official quotas: ${DOMAIN_DEFS.map((domain, index) => `D${domain.id} ${plan.allocation[index]}`).join(' · ')}.`
      )
    );
  }

  function refresh() {
    const isCustom = draft.profile === 'custom';
    const profile = draftProfile();
    const total = sumWeights(profile.weights);
    const valid = Math.abs(total - WEIGHT_TOTAL) < 1e-6;
    const status = valid ? 'ok' : total < WEIGHT_TOTAL ? 'under' : 'over';

    profileButtons.forEach((button) => {
      const active = button.dataset.profile === draft.profile;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    passNumber.disabled = !isCustom;
    passRange.disabled = !isCustom;
    toggle.disabled = !isCustom;
    toggle.checked = isCustom && draft.custom.weighted;
    weightControls.forEach((control) => {
      control.range.disabled = !isCustom;
      control.number.disabled = !isCustom;
    });

    totalValue.textContent = `${formatWeight(total)}%`;
    totalValue.className = `scoring-total ${status}`;
    fill.style.width = `${clamp(total, 0, WEIGHT_TOTAL)}%`;
    fill.className = `scoring-bar-fill ${status}`;
    normalizeBtn.disabled = !isCustom || total <= 0;
    if (applyButton) applyButton.disabled = isCustom && !valid;

    renderPreview();
  }

  passNumber.addEventListener('input', () => setPass(passNumber.value));
  passRange.addEventListener('input', () => setPass(passRange.value));
  toggle.addEventListener('change', () => {
    if (draft.profile !== 'custom') return;
    draft.custom.weighted = toggle.checked;
    refresh();
  });

  normalizeBtn.addEventListener('click', () => {
    if (draft.profile !== 'custom') return;
    draft.custom.weights = normalizeToHundred(draft.custom.weights);
    syncControls();
    refresh();
  });

  openModal({
    title: 'Scoring Settings',
    body,
    actions: [
      {
        label: 'Reset Custom to Official',
        className: 'btn-secondary',
        id: 'scoring-reset',
        onClick: () => {
          draft.custom = cloneProfile({
            weights: OFFICIAL_WEIGHTS,
            passScore: PASS_SCORE,
            weighted: false
          });
          draft.profile = 'custom';
          syncControls();
          refresh();
        }
      },
      {
        label: 'Cancel',
        className: 'btn-secondary',
        onClick: () => closeModal()
      },
      {
        label: 'Apply',
        className: 'btn-primary',
        id: 'scoring-apply',
        onClick: () => {
          applyScoringConfig(draft);
          closeModal(false);
        }
      }
    ]
  });

  applyButton = document.getElementById('scoring-apply');
  syncControls();
  refresh();
}

function applyScoringConfig(draft) {
  if (draft.profile === 'custom' && !validateProfile(draft.custom)) return;

  if (draft.profile === 'official') {
    state.config.profile = 'official';
    state.config.weights = OFFICIAL_WEIGHTS.slice();
    state.config.passScore = PASS_SCORE;
    state.config.weighted = false;
  } else {
    state.config.custom = cloneProfile(draft.custom);
    state.config.profile = 'custom';
    state.config.weights = state.config.custom.weights.slice();
    state.config.passScore = state.config.custom.passScore;
    state.config.weighted = state.config.custom.weighted;
  }

  saveConfig();
  updateConfigDisplays();

  if (state.view === 'results' && state.result) {
    state.result = gradeExam(
      state.result.timeUsed,
      state.result.autoSubmitted,
      state.result.attemptDate
    );
    renderResults();
  } else if (state.view === 'welcome') {
    prepareExam();
  }
}

/* ---------------- Data loading ---------------- */

async function loadQuestions() {
  setView('loading');
  el.fileError.textContent = '';

  try {
    const response = await fetch('./questions.json', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw new Error('questions.json does not contain valid JSON.');
    }

    startWithData(data, 'questions.json');
  } catch (error) {
    showLoadError(error);
  }
}

function startWithData(data, sourceLabel) {
  const cleaned = normalizeQuestions(data);
  state.rawQuestions = cleaned;
  state.sourceLabel = sourceLabel || 'questions.json';
  prepareExam();
  setView('welcome');
}

function normalizeQuestions(data) {
  if (!Array.isArray(data)) {
    throw new Error('The question file must contain a JSON array.');
  }

  const cleaned = [];
  const seenIds = new Set();

  data.forEach((question) => {
    if (!question || typeof question !== 'object') return;

    const rawId = question.id;
    if (rawId === undefined || rawId === null || String(rawId).trim() === '') return;

    const idKey = String(rawId);
    if (seenIds.has(idKey)) return;

    // v1.1 domain is mandatory; legacy v1.0 `domain` is deliberately ignored.
    if (!domainIdOf(question)) return;
    if (!question.question && !question.fullQuestion) return;
    if (!Array.isArray(question.options) || question.options.length < 2) return;
    if (!Array.isArray(question.correctAnswers) || question.correctAnswers.length === 0) return;

    const optionKeys = question.options
      .map((option) => option && option.key)
      .filter((key) => typeof key === 'string');

    if (!question.correctAnswers.every((key) => optionKeys.includes(key))) return;

    seenIds.add(idKey);
    cleaned.push(question);
  });

  if (cleaned.length === 0) {
    throw new Error('No valid CCDV-F v1.1 questions were found. Each item needs id, v11Domain, options and correctAnswers.');
  }

  return cleaned;
}

function showLoadError(error) {
  const reason = error && error.message ? error.message : 'Unknown loading error.';
  const reasonText = reason.replace(/\.+$/, '');
  el.loadErrorMessage.textContent = `Automatic loading failed: ${reasonText}. If you opened index.html directly from disk, use one of the options below.`;
  setView('error');
}

async function handleFileSelection(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  if (!file) return;

  el.fileError.textContent = '';

  try {
    const text = await file.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error('The selected file is not valid JSON.');
    }

    startWithData(data, file.name);
    input.value = '';
  } catch (error) {
    el.fileError.textContent = error && error.message ? error.message : 'The file could not be read.';
  }
}

/* ---------------- Exam assembly ---------------- */

function buildAvailability() {
  const byDomain = new Map(DOMAIN_DEFS.map((domain) => [domain.id, []]));
  state.rawQuestions.forEach((question) => {
    const bucket = byDomain.get(domainIdOf(question));
    if (bucket) bucket.push(question);
  });
  return byDomain;
}

function largestRemainder(total, weights) {
  const weightSum = sumWeights(weights);
  if (total <= 0 || weightSum <= 0) return DOMAIN_DEFS.map(() => 0);

  const scaled = weights.map((weight) => (total * Number(weight)) / weightSum);
  const result = scaled.map((value) => Math.floor(value));
  const order = scaled
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  let remaining = total - sumWeights(result);
  for (let i = 0; remaining > 0; i += 1) {
    result[order[i % order.length].index] += 1;
    remaining -= 1;
  }

  return result;
}

function buildAllocation(byDomain, target, weights = state.config.weights, useOfficialQuotas = state.config.profile === 'official') {
  const available = DOMAIN_DEFS.map((domain) => (byDomain.get(domain.id) || []).length);
  const totalAvailable = sumWeights(available);
  const request = Math.max(0, Math.min(target, totalAvailable));

  // A bank smaller than 70: use every valid question and record the shortened form.
  if (request >= totalAvailable) {
    return {
      allocation: available.slice(),
      quotas: available.slice(),
      available,
      shortfalls: [],
      fills: [],
      shortBank: totalAvailable < EXAM_SIZE,
      requested: request,
      totalAvailable
    };
  }

  let quotas;
  if (useOfficialQuotas && request === EXAM_SIZE) {
    quotas = OFFICIAL_QUOTAS.slice();
  } else {
    quotas = largestRemainder(request, weights);
  }

  const allocation = DOMAIN_DEFS.map((domain, index) => Math.min(quotas[index], available[index]));
  const shortfalls = [];

  DOMAIN_DEFS.forEach((domain, index) => {
    if (allocation[index] < quotas[index]) {
      shortfalls.push({
        domainId: domain.id,
        name: domain.name,
        requested: quotas[index],
        available: available[index],
        shortfall: quotas[index] - allocation[index]
      });
    }
  });

  // Fill any shortfall from the domain with the most available questions.
  // Ties go to the lowest domain number; if that domain runs out, move to the next.
  let remaining = request - sumWeights(allocation);
  const fillCounts = DOMAIN_DEFS.map(() => 0);
  const fillOrder = DOMAIN_DEFS
    .map((domain, index) => ({ index, available: available[index] }))
    .sort((a, b) => b.available - a.available || a.index - b.index);

  for (const candidate of fillOrder) {
    if (remaining <= 0) break;

    const left = available[candidate.index] - allocation[candidate.index];
    if (left <= 0) continue;

    const take = Math.min(left, remaining);
    allocation[candidate.index] += take;
    fillCounts[candidate.index] += take;
    remaining -= take;
  }

  const fills = DOMAIN_DEFS
    .map((domain, index) => ({
      domainId: domain.id,
      name: domain.name,
      count: fillCounts[index]
    }))
    .filter((fill) => fill.count > 0);

  return {
    allocation,
    quotas,
    available,
    shortfalls,
    fills,
    shortBank: false,
    requested: request,
    totalAvailable
  };
}

function selectBalanced(pool, count) {
  if (count <= 0) return [];
  if (count >= pool.length) return shuffle(pool);

  const groups = new Map();
  pool.forEach((question) => {
    const key = objectiveName(question);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(question);
  });

  // Round-robin across objectives so no single objective dominates a domain.
  const buckets = shuffle(Array.from(groups.values()).map((bucket) => shuffle(bucket)));
  const selected = [];
  let added = true;

  while (selected.length < count && added) {
    added = false;
    buckets.forEach((bucket) => {
      if (selected.length < count && bucket.length > 0) {
        selected.push(bucket.shift());
        added = true;
      }
    });
  }

  return selected;
}

function assignPilots() {
  const total = state.questions.length;
  const pilotTarget = Math.min(UNSCORED_TARGET, Math.max(0, total - 1));
  const byDomain = new Map(DOMAIN_DEFS.map((domain) => [domain.id, []]));

  state.questions.forEach((question) => {
    byDomain.get(question.domainId).push(question);
  });

  const counts = DOMAIN_DEFS.map((domain) => byDomain.get(domain.id).length);
  const quotas = largestRemainder(pilotTarget, counts).map((quota, index) => Math.min(quota, counts[index]));
  let remaining = pilotTarget - sumWeights(quotas);

  while (remaining > 0) {
    let bestIndex = -1;
    let bestCount = 0;

    DOMAIN_DEFS.forEach((domain, index) => {
      const left = counts[index] - quotas[index];
      if (left > bestCount) {
        bestCount = left;
        bestIndex = index;
      }
    });

    if (bestIndex === -1) break;
    quotas[bestIndex] += 1;
    remaining -= 1;
  }

  const pilotIds = new Set();
  DOMAIN_DEFS.forEach((domain, index) => {
    const ids = shuffle(byDomain.get(domain.id).map((question) => question.id)).slice(0, quotas[index]);
    ids.forEach((id) => pilotIds.add(id));
  });

  state.pilotIds = pilotIds;
  state.questions.forEach((question) => {
    question.pilot = state.pilotIds.has(question.id);
    question.unscored = question.pilot;
    question.scored = !question.pilot;
  });
}

function prepareExam() {
  clearTimer();

  const byDomain = buildAvailability();
  const target = Math.min(EXAM_SIZE, state.rawQuestions.length);
  const plan = buildAllocation(
    byDomain,
    target,
    state.config.weights,
    state.config.profile === 'official'
  );

  let selected = [];
  DOMAIN_DEFS.forEach((domain, index) => {
    selected = selected.concat(selectBalanced(byDomain.get(domain.id) || [], plan.allocation[index]));
  });
  selected = shuffle(selected);

  state.questions = selected.map((question) => ({
    ...question,
    domainId: domainIdOf(question),
    pilot: false
  }));
  state.total = state.questions.length;
  state.plan = plan;

  assignPilots();

  state.current = 0;
  state.answers = {};
  state.flags = new Set();
  state.started = false;
  state.finished = false;
  state.result = null;
  state.reviewFilter = 'all';
  state.detailFilter = 'all';
  state.remaining = DURATION_SECONDS;

  updateTimerDisplay(DURATION_SECONDS);
  updateWelcomeStats();
}

function updateWelcomeStats() {
  const pilotTotal = state.pilotIds.size;
  el.welcomeTotal.textContent = String(state.total);
  el.welcomeScored.textContent = String(Math.max(0, state.total - pilotTotal));
  el.welcomePilot.textContent = String(pilotTotal);
  updateConfigDisplays();
}

/* ---------------- Exam flow ---------------- */

function beginExam() {
  if (state.started || state.finished || state.total === 0) return;

  state.started = true;
  setView('exam');
  renderQuestion();
  startTimer();
  window.addEventListener('beforeunload', beforeUnloadHandler);
}

function beforeUnloadHandler(event) {
  if (!state.started || state.finished) return undefined;
  event.preventDefault();
  event.returnValue = '';
  return '';
}

function startTimer() {
  clearTimer();
  state.endTime = Date.now() + DURATION_SECONDS * 1000;
  state.remaining = DURATION_SECONDS;
  updateTimerDisplay(state.remaining);
  state.timerId = window.setInterval(tickTimer, 250);
}

function tickTimer() {
  if (!state.started || state.finished) return;

  const remaining = Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000));

  if (remaining !== state.remaining) {
    state.remaining = remaining;
    updateTimerDisplay(remaining);
  }

  if (remaining <= 0) {
    submitExam(true);
  }
}

function clearTimer() {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateTimerDisplay(totalSeconds) {
  el.timerValue.textContent = formatClock(totalSeconds);
  el.timer.setAttribute('aria-label', `Time remaining ${formatClock(totalSeconds)}`);
  el.timer.classList.toggle('warning', totalSeconds > 300 && totalSeconds <= 600);
  el.timer.classList.toggle('critical', totalSeconds <= 300);
}

function renderQuestion() {
  if (state.finished) return;

  const question = currentQuestion();
  if (!question) return;

  const answerValues = state.answers[question.id] || [];
  const caseText = typeof question.case === 'string' ? question.case.trim() : '';

  el.questionCounter.textContent = `Question ${state.current + 1} of ${state.total}`;
  el.questionType.textContent = question.isMultipleChoice
    ? 'Multiple choice \u00b7 Select all that apply'
    : 'Multiple choice \u00b7 Select one answer';

  el.caseBlock.hidden = caseText.length === 0;
  el.caseText.textContent = caseText;

  el.questionText.textContent = question.question || question.fullQuestion || '';
  el.answerInstruction.textContent = question.isMultipleChoice
    ? 'Select all answers that apply.'
    : 'Select the best answer.';

  el.options.textContent = '';

  question.options.forEach((option) => {
    const row = document.createElement('label');
    row.className = 'option';
    row.dataset.key = option.key;

    const input = document.createElement('input');
    input.className = 'option-input';
    input.type = question.isMultipleChoice ? 'checkbox' : 'radio';
    input.name = `question-${question.id}`;
    input.value = option.key;
    input.checked = answerValues.includes(option.key);
    input.addEventListener('change', () => handleOptionChange(question, option.key, input));

    const key = h('span', 'option-key', option.key);
    const text = h('span', 'option-text', option.text);

    row.classList.toggle('is-selected', input.checked);
    row.append(input, key, text);
    el.options.append(row);
  });

  updateFlagButton();
  updateFooterStatus();
  updateSessionBar();
  window.scrollTo(0, 0);
}

function handleOptionChange(question, optionKey, input) {
  const selected = new Set(state.answers[question.id] || []);

  if (question.isMultipleChoice) {
    if (input.checked) {
      selected.add(optionKey);
    } else {
      selected.delete(optionKey);
    }
  } else {
    selected.clear();
    selected.add(optionKey);
  }

  if (selected.size > 0) {
    state.answers[question.id] = Array.from(selected);
  } else {
    delete state.answers[question.id];
  }

  el.options.querySelectorAll('.option').forEach((row) => {
    const rowInput = row.querySelector('input');
    row.classList.toggle('is-selected', Boolean(rowInput && rowInput.checked));
  });

  updateFooterStatus();
  updateSessionBar();
}

function toggleFlag() {
  if (state.finished || !state.total) return;

  const question = currentQuestion();
  if (!question) return;

  if (state.flags.has(question.id)) {
    state.flags.delete(question.id);
  } else {
    state.flags.add(question.id);
  }

  updateFlagButton();
  updateSessionBar();
}

function updateFlagButton() {
  const question = currentQuestion();
  const flagged = Boolean(question && state.flags.has(question.id));

  el.flagBtn.classList.toggle('is-active', flagged);
  el.flagBtn.setAttribute('aria-pressed', String(flagged));
  el.flagLabel.textContent = flagged ? 'Flagged for review' : 'Flag for Review';
}

function updateFooterStatus() {
  const question = currentQuestion();
  if (!question) {
    el.footerStatusText.textContent = 'Not answered';
    el.footerDot.className = 'status-dot';
    return;
  }

  const values = state.answers[question.id] || [];

  if (values.length === 0) {
    el.footerStatusText.textContent = 'Not answered';
    el.footerDot.className = 'status-dot';
  } else {
    el.footerStatusText.textContent = question.isMultipleChoice
      ? `Answered \u00b7 ${values.length} selected`
      : 'Answered';
    el.footerDot.className = 'status-dot answered';
  }
}

function updateSessionBar() {
  if (!state.total) return;

  const answered = answeredCount();
  const progress = state.view === 'review'
    ? `Review \u00b7 ${state.total} items`
    : `Question ${state.current + 1} of ${state.total}`;

  el.examProgressLabel.textContent = progress;
  el.answeredSummary.textContent = `${answered} of ${state.total} answered \u00b7 ${state.flags.size} flagged`;
}

function goNext() {
  if (!state.started || state.finished) return;

  if (state.current < state.total - 1) {
    state.current += 1;
    renderQuestion();
  } else {
    openEndModal();
  }
}

/* ---------------- Review ---------------- */

function openReview() {
  if (state.finished || !state.total) return;

  state.reviewFilter = 'all';
  setView('review');
  renderReview();
}

function returnToExam() {
  if (state.finished) return;
  setView('exam');
  renderQuestion();
}

function reviewCounts() {
  const answered = answeredCount();
  return {
    all: state.total,
    answered,
    unanswered: state.total - answered,
    flagged: state.flags.size
  };
}

function renderReview() {
  const counts = reviewCounts();

  el.reviewStatAnswered.textContent = String(counts.answered);
  el.reviewStatUnanswered.textContent = String(counts.unanswered);
  el.reviewStatFlagged.textContent = String(counts.flagged);
  el.reviewCountAll.textContent = String(counts.all);
  el.reviewCountAnswered.textContent = String(counts.answered);
  el.reviewCountUnanswered.textContent = String(counts.unanswered);
  el.reviewCountFlagged.textContent = String(counts.flagged);

  el.reviewFilterButtons.forEach((button) => {
    const active = button.dataset.filter === state.reviewFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });

  renderReviewList();
  updateSessionBar();
}

function renderReviewList() {
  el.reviewList.textContent = '';

  const rows = state.questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => {
      const answered = isAnswered(question);
      const flagged = state.flags.has(question.id);

      if (state.reviewFilter === 'answered') return answered;
      if (state.reviewFilter === 'unanswered') return !answered;
      if (state.reviewFilter === 'flagged') return flagged;
      return true;
    });

  if (rows.length === 0) {
    el.reviewList.append(h('p', 'empty-state', 'No questions match this filter.'));
    return;
  }

  const fragment = document.createDocumentFragment();

  rows.forEach(({ question, index }) => {
    const answered = isAnswered(question);
    const flagged = state.flags.has(question.id);

    const row = document.createElement('button');
    row.type = 'button';
    row.className = `review-row${flagged ? ' is-flagged' : ''}`;
    row.setAttribute(
      'aria-label',
      `Go to question ${index + 1}: ${answered ? 'answered' : 'unanswered'}${flagged ? ', flagged for review' : ''}`
    );

    const number = h('span', 'review-number', String(index + 1).padStart(2, '0'));

    const copy = h('span', 'review-copy');
    copy.append(
      h('span', 'review-question', question.question || question.fullQuestion || ''),
      h(
        'span',
        'review-subline',
        question.isMultipleChoice ? 'Multiple choice \u00b7 multiple answers' : 'Multiple choice \u00b7 single answer'
      )
    );

    const badges = h('span', 'review-badges');
    badges.append(answered ? badge('Answered', 'answered') : badge('Unanswered', 'unanswered'));
    if (flagged) badges.append(badge('Flagged', 'flagged'));

    const openLabel = h('span', 'review-open', 'Open \u2192');

    row.append(number, copy, badges, openLabel);
    row.addEventListener('click', () => {
      state.current = index;
      setView('exam');
      renderQuestion();
    });

    fragment.append(row);
  });

  el.reviewList.append(fragment);
}

/* ---------------- Preview ---------------- */

function openPreview() {
  if (state.finished || !state.total) return;

  const question = currentQuestion();
  if (!question) return;

  const selected = state.answers[question.id] || [];
  const body = document.createElement('div');

  const meta = h(
    'div',
    'preview-meta',
    `Question ${state.current + 1} of ${state.total} \u00b7 Read-only preview`
  );

  const caseText = typeof question.case === 'string' ? question.case.trim() : '';
  const caseBlock = caseText ? h('div', 'preview-case', caseText) : null;

  const questionText = h('p', 'preview-question', question.question || question.fullQuestion || '');
  const instruction = h(
    'p',
    'preview-instruction',
    question.isMultipleChoice ? 'Your selected answers are shown below.' : 'Your selected answer is shown below.'
  );

  const options = h('div', 'preview-options');

  question.options.forEach((option) => {
    const isSelected = selected.includes(option.key);
    const row = h('div', `preview-option${isSelected ? ' is-selected' : ''}`);
    row.append(h('span', 'preview-key', option.key), h('span', '', option.text));
    options.append(row);
  });

  body.append(meta);
  if (caseBlock) body.append(caseBlock);
  body.append(questionText, instruction, options);

  if (selected.length === 0) {
    body.append(h('p', 'preview-empty', 'No answer has been selected for this question.'));
  }

  openModal({
    title: 'Question Preview',
    body,
    actions: [
      {
        label: 'Return to Question',
        className: 'btn-primary',
        onClick: () => closeModal()
      }
    ]
  });
}

/* ---------------- End exam / grading ---------------- */

function openEndModal() {
  if (state.finished) return;

  const answered = answeredCount();
  const unanswered = state.total - answered;
  const flagged = state.flags.size;

  const body = document.createElement('div');
  body.append(
    h(
      'p',
      'modal-description',
      'You are about to submit your exam. Once submitted, your answers cannot be changed.'
    )
  );

  const summary = h('div', 'modal-summary');
  summary.append(
    summaryItem(String(unanswered), 'Unanswered'),
    summaryItem(String(flagged), 'Flagged')
  );
  body.append(summary);

  body.append(
    h(
      'p',
      'modal-warning',
      unanswered > 0
        ? `${unanswered} question${unanswered === 1 ? '' : 's'} remain unanswered. Unanswered scored items are marked incorrect.`
        : 'All questions have an answer. You may still return to the exam to review flagged items.'
    )
  );

  openModal({
    title: 'Submit Exam?',
    body,
    small: true,
    actions: [
      {
        label: 'Return to Exam',
        className: 'btn-secondary',
        onClick: () => closeModal()
      },
      {
        label: 'Submit Exam',
        className: 'btn-primary',
        onClick: () => {
          closeModal(false);
          submitExam(false);
        }
      }
    ]
  });
}

function summaryItem(value, label) {
  const item = h('div', 'modal-summary-item');
  item.append(h('span', 'modal-summary-value', value), h('span', 'modal-summary-label', label));
  return item;
}

function submitExam(autoSubmitted) {
  if (state.finished) return;

  let remaining = state.remaining;
  if (state.timerId !== null) {
    remaining = Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000));
  }

  const timeUsed = Math.max(0, Math.min(DURATION_SECONDS, DURATION_SECONDS - remaining));

  state.remaining = remaining;
  state.finished = true;
  state.started = false;
  clearTimer();
  window.removeEventListener('beforeunload', beforeUnloadHandler);

  state.result = gradeExam(timeUsed, Boolean(autoSubmitted), new Date().toISOString());

  closeModal(false);
  setView('results');
  renderResults();
  document.title = 'Score Report \u2014 CCDV-F Certification Exam';
}

function gradeExam(timeUsed, autoSubmitted, attemptDate) {
  const domainStats = DOMAIN_DEFS.map((domain) => ({
    ...domain,
    correct: 0,
    total: 0,
    pilot: 0
  }));

  let scoredCorrect = 0;
  let scoredTotal = 0;
  let pilotTotal = 0;
  let totalCorrect = 0;
  const objectiveMap = new Map();

  const details = state.questions.map((question, index) => {
    const userAnswer = Array.from(state.answers[question.id] || []);
    const correct = setsEqual(userAnswer, question.correctAnswers);
    const answered = userAnswer.length > 0;
    const domain = domainStats.find((item) => item.id === question.domainId);

    if (correct) totalCorrect += 1;

    if (question.pilot) {
      pilotTotal += 1;
    } else {
      scoredTotal += 1;
      if (correct) scoredCorrect += 1;

      const objectiveKey = objectiveName(question);
      if (!objectiveMap.has(objectiveKey)) {
        const baseline = Number(question.scorePercent);
        objectiveMap.set(objectiveKey, {
          name: objectiveKey,
          priority: String(question.priority || '').toLowerCase(),
          scorePercent: Number.isFinite(baseline) ? baseline : null,
          correct: 0,
          total: 0,
          domainIds: new Set()
        });
      }

      const objective = objectiveMap.get(objectiveKey);
      objective.total += 1;
      if (correct) objective.correct += 1;
      objective.domainIds.add(question.domainId);
      objective.priority = worsePriority(objective.priority, question.priority);
    }

    if (domain) {
      if (question.pilot) {
        domain.pilot += 1;
      } else {
        domain.total += 1;
        if (correct) domain.correct += 1;
      }
    }

    return {
      index,
      question,
      userAnswer,
      correct,
      answered,
      pilot: Boolean(question.pilot),
      unscored: Boolean(question.unscored)
    };
  });

  const objectiveStats = Array.from(objectiveMap.values())
    .map((objective) => ({
      ...objective,
      domainIds: Array.from(objective.domainIds)
    }))
    .sort((a, b) => objectiveOrderIndex(a.name) - objectiveOrderIndex(b.name) || a.name.localeCompare(b.name));

  const failedQuestions = details
    .filter((item) => !item.correct)
    .map((item) => {
      const domain = domainById(item.question.domainId);
      return {
        id: item.question.id,
        index: item.index,
        v11Domain: domain ? domain.name : (item.question.v11Domain || 'Unknown'),
        testObjective: objectiveName(item.question),
        userAnswer: item.userAnswer.slice(),
        correctAnswers: item.question.correctAnswers.slice(),
        pilot: item.pilot,
        question: item.question.question || item.question.fullQuestion || ''
      };
    });

  const accuracy = scoredTotal > 0 ? scoredCorrect / scoredTotal : 0;

  let weightedAccuracy = accuracy;
  if (state.config.weighted) {
    let contribution = 0;
    let weightSum = 0;
    domainStats.forEach((domain, index) => {
      if (domain.total > 0) {
        weightSum += state.config.weights[index];
        contribution += (state.config.weights[index] / 100) * (domain.correct / domain.total);
      }
    });
    if (weightSum > 0) weightedAccuracy = contribution / (weightSum / 100);
  }

  const scoringAccuracy = state.config.weighted ? weightedAccuracy : accuracy;
  const scaledScore = Math.round(SCORE_MIN + scoringAccuracy * (SCORE_MAX - SCORE_MIN));

  const detailCounts = {
    all: details.length,
    correct: details.filter((item) => item.correct).length,
    incorrect: details.filter((item) => item.answered && !item.correct).length,
    unanswered: details.filter((item) => !item.answered).length,
    pilot: details.filter((item) => item.pilot).length,
    flagged: state.questions.filter((question) => state.flags.has(question.id)).length
  };

  return {
    score: scaledScore,
    pass: scaledScore >= state.config.passScore,
    passScore: state.config.passScore,
    profile: state.config.profile,
    weights: state.config.weights.slice(),
    weighted: Boolean(state.config.weighted),
    weightedAccuracy,
    scoringAccuracy,
    scoredCorrect,
    scoredTotal,
    totalCorrect,
    totalQuestions: details.length,
    pilotTotal,
    accuracy,
    timeUsed,
    autoSubmitted,
    attemptDate: attemptDate || new Date().toISOString(),
    details,
    domainStats,
    objectiveStats,
    failedQuestions,
    plan: state.plan,
    detailCounts
  };
}

/* ---------------- Results ---------------- */

function formatAttemptDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'long',
      timeStyle: 'short'
    }).format(date);
  } catch (error) {
    return date.toLocaleString();
  }
}

function renderResults() {
  const result = state.result;
  if (!result) return;

  el.resultStatus.textContent = result.pass ? 'PASS' : 'FAIL';
  el.resultStatus.className = `result-status ${result.pass ? 'pass' : 'fail'}`;

  el.resultHeadline.textContent = result.pass
    ? 'You met the minimum passing score.'
    : 'You did not meet the minimum passing score.';

  const submission = result.autoSubmitted
    ? 'Time expired and the exam was submitted automatically.'
    : 'Exam submitted by the candidate.';
  const mode = result.weighted ? 'Criteria-weighted scoring applied.' : 'Percent-correct scoring applied.';
  el.resultSubline.textContent = `${submission} ${result.pilotTotal} pilot question${result.pilotTotal === 1 ? '' : 's'} excluded from scoring. ${mode}`;

  el.resultAttempt.textContent = `Attempt date: ${formatAttemptDate(result.attemptDate)}`;
  el.resultScore.textContent = String(result.score);
  el.resultCorrect.textContent = `${result.scoredCorrect} / ${result.scoredTotal}`;
  el.resultTotalCorrect.textContent = `${result.totalCorrect} / ${result.totalQuestions}`;
  el.resultAccuracy.textContent = `${Math.round(result.accuracy * 100)}%`;
  el.resultPilot.textContent = String(result.pilotTotal);
  el.resultTime.textContent = formatClock(result.timeUsed);

  el.scoreThreshold.textContent = `Minimum passing score: ${result.passScore}`;
  el.scoreFormula.textContent = result.weighted
    ? '100 + 900 × weighted criteria accuracy'
    : '100 + (scored correct ÷ scored total) × 900';

  const scorePercent = clamp(((result.score - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)) * 100, 0, 100);
  const passPercent = clamp(((result.passScore - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)) * 100, 0, 100);
  el.scoreScaleFill.style.width = `${scorePercent}%`;
  el.scoreScaleFill.className = `score-scale-fill ${result.pass ? 'pass' : 'fail'}`;
  el.scoreScaleMarker.style.left = `${passPercent}%`;
  el.scoreScalePassLabel.textContent = `Pass ${result.passScore}`;

  renderResultNotice(result);
  renderWeightDistribution(result);
  renderDomainTable(result);
  renderObjectiveTable(result);
  renderFailedList(result);
  renderDetailFilters(result);
  renderDetailList(result);
}

function renderResultNotice(result) {
  const lines = [];
  const plan = result.plan;

  if (plan && plan.shortBank) {
    lines.push(
      `The bank contained only ${plan.totalAvailable} valid v1.1 questions, so every question was used. The scored total is ${result.scoredTotal} instead of 60.`
    );
  }

  if (plan && plan.shortfalls.length > 0) {
    const shortfalls = plan.shortfalls
      .map((item) => `D${item.domainId} ${item.name} had ${item.available} available for a quota of ${item.requested}`)
      .join('; ');
    const fills = plan.fills
      .map((item) => `D${item.domainId} ${item.name} +${item.count}`)
      .join(', ');
    lines.push(
      `Blueprint deviation: ${shortfalls}. ${fills ? `The missing seats were filled from the domain(s) with the most availability: ${fills}.` : ''} The form still totals ${result.totalQuestions} items.`
    );
  }

  if (result.scoredTotal !== 60 && !(plan && plan.shortBank)) {
    lines.push(`The scored total is ${result.scoredTotal}, not 60, because the form did not contain 70 items.`);
  }

  el.resultNotice.textContent = lines.join(' ');
  el.resultNotice.classList.toggle('hidden', lines.length === 0);
}

function renderWeightDistribution(result) {
  el.weightBar.textContent = '';
  el.weightLegend.textContent = '';

  const total = sumWeights(result.weights);
  const valid = Math.abs(total - WEIGHT_TOTAL) < 1e-6;
  el.weightTotal.textContent = `${formatWeight(total)}%`;
  el.weightTotal.className = `weight-total ${valid ? 'ok' : total < WEIGHT_TOTAL ? 'under' : 'over'}`;

  const barFragment = document.createDocumentFragment();
  const legendFragment = document.createDocumentFragment();

  result.domainStats.forEach((domain, index) => {
    const weight = result.weights[index];
    const color = WEIGHT_PALETTE[index % WEIGHT_PALETTE.length];

    if (weight > 0) {
      const segment = h('span', 'weight-segment');
      segment.style.width = `${weight}%`;
      segment.style.backgroundColor = color;
      segment.title = `D${domain.id} ${domain.name}: ${weight}%`;
      barFragment.append(segment);
    }

    const legendItem = h('span', 'weight-legend-item');
    const swatch = h('span', 'weight-swatch');
    swatch.style.backgroundColor = color;
    legendItem.append(swatch, document.createTextNode(`D${domain.id} ${formatWeight(weight)}%`));
    legendItem.title = domain.name;
    legendFragment.append(legendItem);
  });

  el.weightBar.append(barFragment);
  el.weightBar.setAttribute(
    'aria-label',
    `Criteria weighting: ${result.domainStats
      .map((domain, index) => `D${domain.id} ${formatWeight(result.weights[index])}%`)
      .join(', ')}`
  );
  el.weightLegend.append(legendFragment);

  if (result.weighted) {
    const linearScore = Math.round(SCORE_MIN + result.accuracy * (SCORE_MAX - SCORE_MIN));
    el.weightedSummary.textContent = `Custom profile · weighted criteria accuracy: ${Math.round(result.weightedAccuracy * 100)}%. Score = 100 + 900 × weighted accuracy (${result.score}). Percent-correct scoring would give ${linearScore}.`;
  } else if (result.profile === 'official') {
    el.weightedSummary.textContent = 'Official v1.1 blueprint active. These weights shape each 70-item form; your score uses scored correct ÷ scored total.';
  } else {
    el.weightedSummary.textContent = `Custom profile active. These weights shape the form; your score uses scored correct ÷ scored total. The official blueprint remains available as the default.`;
  }
}

function renderObjectiveTable(result) {
  el.objectiveTableBody.textContent = '';

  if (result.objectiveStats.length === 0) {
    el.objectiveTableBody.append(
      (() => {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 4;
        td.className = 'empty-state';
        td.textContent = 'No test objective had a scored item in this form.';
        tr.append(td);
        return tr;
      })()
    );
    return;
  }

  const fragment = document.createDocumentFragment();

  result.objectiveStats.forEach((objective) => {
    const accuracy = objective.total > 0
      ? Math.round((objective.correct / objective.total) * 100)
      : 0;
    const tr = document.createElement('tr');
    if (objective.priority === 'urgent') tr.className = 'is-urgent';
    if (objective.priority === 'high') tr.className = 'is-high';

    const objectiveCell = document.createElement('td');
    const nameWrap = h('span', 'objective-name-wrap');
    nameWrap.append(h('span', 'objective-title', objective.name));
    const domains = objective.domainIds
      .map((id) => domainById(id))
      .filter(Boolean)
      .map((domain) => `D${domain.id}`)
      .join(', ');
    nameWrap.append(
      h(
        'span',
        'objective-sub',
        `${domains}${objective.scorePercent !== null ? ` · 2026-12-06 baseline: ${objective.scorePercent}%` : ''}`
      )
    );
    objectiveCell.append(nameWrap);

    const priorityCell = document.createElement('td');
    priorityCell.append(priorityBadge(objective.priority));

    const scoreCell = h('td', 'num domain-score', `${objective.correct} / ${objective.total}`);

    const accuracyCell = document.createElement('td');
    accuracyCell.className = 'accuracy-cell';
    const accuracyLine = h('div', 'accuracy-line');
    const track = h('div', 'bar-track');
    const fill = h('div', `bar-fill ${accuracy >= 75 ? 'high' : accuracy >= 60 ? 'mid' : 'low'}`);
    fill.style.width = `${accuracy}%`;
    track.append(fill);
    accuracyLine.append(track, h('span', 'accuracy-value', `${accuracy}%`));
    accuracyCell.append(accuracyLine);

    tr.append(objectiveCell, priorityCell, scoreCell, accuracyCell);
    fragment.append(tr);
  });

  el.objectiveTableBody.append(fragment);
}

function priorityBadge(priority) {
  const value = String(priority || '').toLowerCase();
  if (!PRIORITY_LABELS[value]) return h('span', 'priority-badge none', '—');
  return h('span', `priority-badge ${value}`, PRIORITY_LABELS[value]);
}

function renderFailedList(result) {
  el.failedList.textContent = '';
  el.failedCount.textContent = String(result.failedQuestions.length);

  if (result.failedQuestions.length === 0) {
    el.failedList.append(h('p', 'empty-state', 'No failed questions. Every item was answered correctly.'));
    return;
  }

  const fragment = document.createDocumentFragment();

  result.failedQuestions.forEach((item) => {
    const card = h('div', `failed-card${item.pilot ? ' is-pilot' : ''}`);
    const head = h('div', 'failed-head');
    const idBlock = h('div', 'failed-id-block');
    idBlock.append(
      h('span', 'failed-id', `#${item.id}`),
      h('span', 'failed-index', `Question ${item.index + 1}`)
    );

    const badges = h('div', 'failed-badges');
    badges.append(
      item.pilot ? badge('Pilot · not scored', 'pilot') : badge('Scored', 'scored'),
      badge('Failed', 'incorrect')
    );

    head.append(idBlock, badges);

    const copy = h('div', 'failed-copy');
    copy.append(
      h('p', 'failed-question', item.question),
      h('p', 'failed-meta', `${item.v11Domain} · ${item.testObjective}`)
    );

    const answers = h('div', 'failed-answers');
    const userAnswer = h('span', 'failed-answer wrong');
    userAnswer.append(
      h('span', 'failed-answer-label', 'Your answer'),
      h('strong', '', item.userAnswer.length > 0 ? item.userAnswer.join(', ') : 'None')
    );
    const correctAnswer = h('span', 'failed-answer correct');
    correctAnswer.append(
      h('span', 'failed-answer-label', 'Correct answer'),
      h('strong', '', item.correctAnswers.join(', '))
    );
    answers.append(userAnswer, correctAnswer);

    card.append(head, copy, answers);
    fragment.append(card);
  });

  el.failedList.append(fragment);
}

function renderDomainTable(result) {
  el.domainTableBody.textContent = '';

  const fragment = document.createDocumentFragment();

  result.domainStats.forEach((domain, index) => {
    const weight = result.weights[index];
    const accuracy = domain.total > 0 ? Math.round((domain.correct / domain.total) * 100) : 0;
    const tr = document.createElement('tr');

    const domainCell = document.createElement('td');
    const nameWrap = h('span', 'domain-name');
    const nameCopy = document.createElement('span');

    nameCopy.append(h('span', 'domain-title', domain.name));
    nameCopy.append(
      h(
        'span',
        'domain-pilots',
        domain.pilot > 0
          ? `${domain.pilot} pilot item${domain.pilot === 1 ? '' : 's'} excluded`
          : 'No pilot items in this form'
      )
    );

    nameWrap.append(h('span', 'domain-chip', `D${domain.id}`), nameCopy);
    domainCell.append(nameWrap);

    const weightCell = h('td', 'num domain-weight', `${formatWeight(weight)}%`);
    const scoreCell = h('td', 'num domain-score', `${domain.correct} / ${domain.total}`);

    const accuracyCell = document.createElement('td');
    accuracyCell.className = 'accuracy-cell';
    const accuracyLine = h('div', 'accuracy-line');
    const track = h('div', 'bar-track');
    const fill = h('div', `bar-fill ${accuracy >= 75 ? 'high' : accuracy >= 60 ? 'mid' : 'low'}`);
    fill.style.width = `${accuracy}%`;

    track.append(fill);
    accuracyLine.append(track, h('span', 'accuracy-value', domain.total > 0 ? `${accuracy}%` : '\u2014'));
    accuracyCell.append(accuracyLine);

    tr.append(domainCell, weightCell, scoreCell, accuracyCell);
    fragment.append(tr);
  });

  el.domainTableBody.append(fragment);
}

function renderDetailFilters(result) {
  el.detailFilters.textContent = '';

  DETAIL_FILTERS.forEach((filterDef) => {
    const count = result.detailCounts[filterDef.key] || 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `chip${state.detailFilter === filterDef.key ? ' is-active' : ''}`;
    button.dataset.filter = filterDef.key;
    button.setAttribute('aria-pressed', String(state.detailFilter === filterDef.key));
    button.append(document.createTextNode(filterDef.label), h('span', 'chip-count', String(count)));

    button.addEventListener('click', () => {
      state.detailFilter = filterDef.key;
      renderDetailFilters(result);
      renderDetailList(result);
      const active = el.detailFilters.querySelector(`.chip[data-filter="${filterDef.key}"]`);
      if (active) active.focus();
    });

    el.detailFilters.append(button);
  });
}

function filteredDetails(result) {
  return result.details.filter((item) => {
    if (state.detailFilter === 'correct') return item.correct;
    if (state.detailFilter === 'incorrect') return item.answered && !item.correct;
    if (state.detailFilter === 'unanswered') return !item.answered;
    if (state.detailFilter === 'pilot') return item.pilot;
    if (state.detailFilter === 'flagged') return state.flags.has(item.question.id);
    return true;
  });
}

function renderDetailList(result) {
  el.detailList.textContent = '';

  const items = filteredDetails(result);

  if (items.length === 0) {
    el.detailList.append(h('p', 'empty-state', 'No questions match this filter.'));
    return;
  }

  const fragment = document.createDocumentFragment();
  items.forEach((item) => fragment.append(buildDetailCard(item)));
  el.detailList.append(fragment);
}

function buildDetailCard(item) {
  const question = item.question;
  const domain = domainById(question.domainId);
  const flagged = state.flags.has(question.id);

  const card = document.createElement('details');
  card.className = `detail-card${item.pilot ? ' is-pilot' : ''}`;

  const summary = document.createElement('summary');
  summary.className = 'detail-summary';

  const number = h('span', 'detail-number', String(item.index + 1).padStart(2, '0'));

  const copy = h('span', 'detail-summary-copy');
  copy.append(
    h('span', 'detail-question', question.question || question.fullQuestion || ''),
    h(
      'span',
      'detail-meta',
      `${domain ? domain.name : question.v11Domain || 'Unknown domain'} \u00b7 ${objectiveName(question)}`
    )
  );

  const side = h('span', 'detail-summary-side');

  if (item.pilot) {
    side.append(badge('Pilot \u00b7 not scored', 'pilot'));
  } else {
    side.append(badge('Scored', 'scored'));
  }

  if (item.correct) {
    side.append(badge('Correct', 'correct'));
  } else if (item.answered) {
    side.append(badge('Incorrect', 'incorrect'));
  } else {
    side.append(badge('Unanswered', 'unanswered'));
  }

  if (flagged) side.append(badge('Flagged', 'flagged'));

  const chevron = h('span', 'detail-chevron');
  chevron.setAttribute('aria-hidden', 'true');
  side.append(chevron);

  summary.append(number, copy, side);

  const body = h('span', 'detail-body');

  const caseText = typeof question.case === 'string' ? question.case.trim() : '';
  if (caseText) {
    const caseBlock = h('span', 'detail-case');
    caseBlock.append(h('span', 'detail-case-label', 'Case'), document.createTextNode(caseText));
    body.append(caseBlock);
  }

  body.append(h('span', 'detail-full-question', question.question || question.fullQuestion || ''));

  const options = h('span', 'detail-options');

  question.options.forEach((option) => {
    const isCorrectOption = question.correctAnswers.includes(option.key);
    const isUserOption = item.userAnswer.includes(option.key);
    let optionClass = 'result-option';

    if (isCorrectOption) {
      optionClass += ' correct';
    } else if (isUserOption) {
      optionClass += ' wrong';
    }

    const row = h('span', optionClass);
    const tags = h('span', 'option-tags');

    if (isCorrectOption && isUserOption) {
      tags.append(h('span', 'option-tag correct', 'Correct \u00b7 Your answer'));
    } else if (isCorrectOption) {
      tags.append(h('span', 'option-tag correct', 'Correct answer'));
    } else if (isUserOption) {
      tags.append(h('span', 'option-tag wrong', 'Your answer'));
    }

    row.append(
      h('span', 'result-option-key', option.key),
      h('span', 'result-option-text', option.text),
      tags
    );
    options.append(row);
  });

  body.append(options);

  if (item.pilot) {
    body.append(
      h(
        'span',
        'pilot-note',
        'Pilot question \u2014 this item was not scored. Your response is shown for learning only and does not affect your result.'
      )
    );
  }

  const answerKey = h('span', 'answer-key');
  answerKey.append('Correct answer: ');
  const correctStrong = h('strong', '', question.correctAnswers.join(', '));
  answerKey.append(correctStrong);
  answerKey.append(' \u00b7 Your answer: ');
  const userStrong = h('strong', '', item.userAnswer.length > 0 ? item.userAnswer.join(', ') : 'None');
  answerKey.append(userStrong);
  body.append(answerKey);

  const explanation = h('span', 'explanation');
  explanation.append(h('span', 'explanation-label', 'Rationale'));
  explanation.append(h('span', '', question.explanation || 'No rationale was provided for this question.'));
  body.append(explanation);

  card.append(summary, body);
  return card;
}

function setAllDetails(open) {
  el.detailList.querySelectorAll('details').forEach((details) => {
    details.open = open;
  });
}

/* ---------------- Retake ---------------- */

function retakeExam() {
  if (state.rawQuestions.length === 0) return;

  closeModal(false);
  clearTimer();
  prepareExam();
  setView('welcome');
  document.title = 'CCDV-F Certification Exam | Pearson VUE Style Simulator';
}

/* ---------------- View switching ---------------- */

function setView(view) {
  state.view = view;

  Object.keys(el.screens).forEach((name) => {
    el.screens[name].classList.toggle('hidden', name !== view);
  });

  const showSessionBar = view === 'exam' || view === 'review';
  const showTimer = view === 'welcome' || view === 'exam' || view === 'review';

  el.sessionbar.classList.toggle('hidden', !showSessionBar);
  el.examFooter.classList.toggle('hidden', view !== 'exam');
  el.timer.classList.toggle('hidden', !showTimer);

  if (view === 'welcome') {
    updateTimerDisplay(DURATION_SECONDS);
  }

  if (showSessionBar) {
    updateSessionBar();
  }

  if (view === 'results') {
    document.title = 'Score Report \u2014 CCDV-F Certification Exam';
  }

  window.scrollTo(0, 0);
}

/* ---------------- Modal ---------------- */

let activeModal = null;

function openModal({ title, body, actions, small }) {
  closeModal(false);

  const trigger = document.activeElement;
  const backdrop = h('div', 'modal-backdrop');
  const modal = h('div', `modal${small ? ' modal-small' : ''}`);
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'modal-title');

  const head = h('div', 'modal-head');
  const heading = h('h2', '', title);
  heading.id = 'modal-title';

  const closeButton = h('button', 'modal-close', '\u00d7');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close dialog');
  closeButton.addEventListener('click', () => closeModal());

  head.append(heading, closeButton);

  const bodyWrap = h('div', 'modal-body');
  bodyWrap.append(body);

  const foot = h('div', 'modal-foot');

  (actions || []).forEach((action) => {
    const button = h('button', `btn ${action.className || 'btn-secondary'}`, action.label);
    button.type = 'button';
    if (action.id) button.id = action.id;
    button.addEventListener('click', () => {
      if (typeof action.onClick === 'function') {
        action.onClick();
      } else {
        closeModal();
      }
    });
    foot.append(button);
  });

  modal.append(head, bodyWrap, foot);
  backdrop.append(modal);
  el.modalRoot.append(backdrop);
  document.body.classList.add('modal-open');

  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) closeModal();
  });

  activeModal = { backdrop, trigger };
  closeButton.focus();
}

function closeModal(restoreFocus = true) {
  if (!activeModal) return;

  const { backdrop, trigger } = activeModal;
  activeModal = null;
  backdrop.remove();
  document.body.classList.remove('modal-open');

  if (restoreFocus && trigger && typeof trigger.focus === 'function') {
    trigger.focus();
  }
}
