/**
 * Round 5: The Polygon of Despair — UI Controller, Slideshow & Canvas Visualizer
 */

(function () {
  'use strict';

  const { parseParticipantInput, evaluateRound, formatArea } = window.PolygonEngine;

  // ---------------- State ----------------
  const state = {
    subRoundNum: 1,
    config: {
      roundName: 'Sub-Round 1',
      k: 4,
      minVal: 1,
      maxVal: 12,
      count: 6,
      eliminateCount: 2,
      uniqueMode: 'rook'
    },
    entries: [],
    evaluation: null,
    view: 'setup', // 'setup' | 'slideshow'
    slideStage: 0, // 0..6
    graphIndex: 0,
    animFrameId: null,
    timer: {
      secondsLeft: 90,
      lastSetSeconds: 90,
      running: false,
      fullscreenActive: false,
      intervalId: null
    }
  };

  const STAGE_NAMES = [
    '1. Submissions',
    '2. Duplicates Red',
    '3. Duplicates Gone',
    '4. Collisions Red',
    '5. Collisions Gone',
    '6. Polygon Graphs',
    '7. Rank'
  ];

  // ---------------- DOM Elements ----------------
  const dom = {
    navSetup: document.getElementById('nav-setup'),
    navSlideshow: document.getElementById('nav-slideshow'),
    navStandings: document.getElementById('nav-standings'),
    activeRuleBadge: document.getElementById('active-rule-badge'),

    setupView: document.getElementById('setup-view'),
    slideshowView: document.getElementById('slideshow-view'),

    cfgRoundName: document.getElementById('cfg-round-name'),
    cfgK: document.getElementById('cfg-k'),
    cfgMin: document.getElementById('cfg-min'),
    cfgMax: document.getElementById('cfg-max'),
    cfgCount: document.getElementById('cfg-count'),
    cfgEliminate: document.getElementById('cfg-eliminate'),
    cfgRule: document.getElementById('cfg-rule'),
    subroundBadge: document.getElementById('subround-badge'),
    configWarning: document.getElementById('config-warning'),

    entryTbody: document.getElementById('entry-tbody'),
    entrySummary: document.getElementById('entry-summary'),
    btnLoadDemo: document.getElementById('btn-load-demo'),
    btnClearInputs: document.getElementById('btn-clear-inputs'),
    btnStartSlideshow: document.getElementById('btn-start-slideshow'),

    slideBreadcrumbs: document.getElementById('slide-breadcrumbs'),
    btnBackEdit: document.getElementById('btn-back-edit'),
    btnSlideFullscreen: document.getElementById('btn-slide-fullscreen'),
    btnSlidePrev: document.getElementById('btn-slide-prev'),
    btnSlideNext: document.getElementById('btn-slide-next'),

    slideTableStage: document.getElementById('slide-table-stage'),
    stageTitle: document.getElementById('stage-title'),
    stageSubtitle: document.getElementById('stage-subtitle'),
    stageBanner: document.getElementById('stage-banner'),
    slideshowTbody: document.getElementById('slideshow-tbody'),
    btnStageCta: document.getElementById('btn-stage-cta'),

    slideGraphStage: document.getElementById('slide-graph-stage'),
    graphHeading: document.getElementById('graph-participant-heading'),
    graphProgressLabel: document.getElementById('graph-progress-label'),
    btnReplayGraph: document.getElementById('btn-replay-graph'),
    btnInstantGraph: document.getElementById('btn-instant-graph'),
    btnSkipToRank: document.getElementById('btn-skip-to-rank'),
    polygonCanvas: document.getElementById('polygon-canvas'),
    graphVerticesList: document.getElementById('graph-vertices-list'),
    graphEdgeLog: document.getElementById('graph-edge-log'),
    graphVerdictBox: document.getElementById('graph-verdict-box'),
    graphVerdictMain: document.getElementById('graph-verdict-main'),
    graphVerdictSub: document.getElementById('graph-verdict-sub'),

    slideRankStage: document.getElementById('slide-rank-stage'),
    rankTitle: document.getElementById('rank-title'),
    rankSummaryCounts: document.getElementById('rank-summary-counts'),
    standingsTbody: document.getElementById('standings-tbody'),
    advanceCountInput: document.getElementById('advance-count'),
    standingsAdvanceNote: document.getElementById('standings-advance-note'),
    btnAdvanceNext: document.getElementById('btn-advance-next'),
    btnNewSamePlayers: document.getElementById('btn-new-same-players'),

    inspectModal: document.getElementById('inspect-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalCanvas: document.getElementById('modal-canvas'),
    modalDetails: document.getElementById('modal-details'),

    timerDisplay: document.getElementById('timer-display'),
    timerToggleBtn: document.getElementById('timer-toggle-btn'),
    timer60Btn: document.getElementById('timer-60-btn'),
    timer90Btn: document.getElementById('timer-90-btn'),
    timerCustomInput: document.getElementById('timer-custom-input'),
    timerCustomBtn: document.getElementById('timer-custom-btn'),
    fsTimerOverlay: document.getElementById('timer-fullscreen-overlay'),
    fsTimerDisplay: document.getElementById('fs-timer-display'),
    fsTimerParams: document.getElementById('fs-timer-params'),
    fsTimerControls: document.getElementById('fs-timer-controls'),
    fsTimerPauseBtn: document.getElementById('fs-timer-pause-btn'),
    fsTimerExitBtn: document.getElementById('fs-timer-exit-btn')
  };

  // ---------------- Initialization ----------------
  function init() {
    resizeEntries(state.config.count);
    renderEntryTable();
    updateRuleBadge();
    bindEvents();
    renderTimer();
  }

  function bindEvents() {
    dom.cfgRoundName.addEventListener('input', () => {
      state.config.roundName = dom.cfgRoundName.value.trim() || `Sub-Round ${state.subRoundNum}`;
      dom.subroundBadge.textContent = state.config.roundName;
    });

    dom.cfgK.addEventListener('input', () => {
      const val = parseInt(dom.cfgK.value, 10);
      state.config.k = Number.isFinite(val) && val >= 3 ? val : 4;
      validateConfigAndRefreshPreviews();
    });

    dom.cfgMin.addEventListener('input', () => {
      const val = parseInt(dom.cfgMin.value, 10);
      if (Number.isFinite(val)) state.config.minVal = val;
      validateConfigAndRefreshPreviews();
    });

    dom.cfgMax.addEventListener('input', () => {
      const val = parseInt(dom.cfgMax.value, 10);
      if (Number.isFinite(val)) state.config.maxVal = val;
      validateConfigAndRefreshPreviews();
    });

    dom.cfgCount.addEventListener('input', () => {
      let val = parseInt(dom.cfgCount.value, 10);
      if (!Number.isFinite(val) || val < 1) return;
      if (val > 100) {
        val = 100;
        dom.cfgCount.value = '100';
      }
      state.config.count = val;
      resizeEntries(val);
      renderEntryTable();
      validateConfigAndRefreshPreviews();
    });

    dom.cfgEliminate.addEventListener('input', () => {
      const val = parseInt(dom.cfgEliminate.value, 10);
      state.config.eliminateCount = Number.isFinite(val) && val >= 0 ? val : 0;
      dom.advanceCountInput.value = String(state.config.eliminateCount);
      validateConfigAndRefreshPreviews();
    });

    dom.cfgRule.addEventListener('change', () => {
      state.config.uniqueMode = dom.cfgRule.value;
      updateRuleBadge();
    });

    dom.btnLoadDemo.addEventListener('click', loadDemoData);
    dom.btnClearInputs.addEventListener('click', clearInputs);
    dom.btnStartSlideshow.addEventListener('click', startRoundEvaluation);

    // Navigation
    dom.navSetup.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('setup');
    });
    dom.navSlideshow.addEventListener('click', (e) => {
      e.preventDefault();
      if (!state.evaluation) return;
      if (state.slideStage === 6) state.slideStage = 0;
      switchView('slideshow');
      renderSlide();
    });
    dom.navStandings.addEventListener('click', (e) => {
      e.preventDefault();
      if (!state.evaluation) return;
      state.slideStage = 6;
      switchView('slideshow');
      renderSlide();
    });

    // Slideshow controls
    dom.btnBackEdit.addEventListener('click', () => switchView('setup'));
    dom.btnSlideFullscreen.addEventListener('click', toggleSlideshowFullscreen);
    dom.btnSlidePrev.addEventListener('click', prevSlide);
    dom.btnSlideNext.addEventListener('click', nextSlide);
    dom.btnStageCta.addEventListener('click', nextSlide);

    dom.btnReplayGraph.addEventListener('click', () => {
      if (state.slideStage === 5) startGraphAnimation(false);
    });
    dom.btnInstantGraph.addEventListener('click', () => {
      if (state.slideStage === 5) startGraphAnimation(true);
    });
    dom.btnSkipToRank.addEventListener('click', () => {
      cancelGraphAnimation();
      state.slideStage = 6;
      renderSlide();
    });

    // Tournament progression
    dom.btnAdvanceNext.addEventListener('click', advanceTopSurvivors);
    dom.btnNewSamePlayers.addEventListener('click', resetForSamePlayers);
    dom.advanceCountInput.addEventListener('input', () => {
      const parsed = parseInt(dom.advanceCountInput.value, 10);
      const elim = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
      state.config.eliminateCount = elim;
      dom.cfgEliminate.value = String(elim);
      if (state.view === 'slideshow' && state.slideStage === 6) {
        renderStandings();
      }
    });

    // Modal
    dom.modalCloseBtn.addEventListener('click', closeInspectModal);
    dom.inspectModal.addEventListener('click', (e) => {
      if (e.target === dom.inspectModal) closeInspectModal();
    });

    // Timer
    dom.timerToggleBtn.addEventListener('click', toggleTimer);
    dom.timer60Btn.addEventListener('click', () => {
      dom.timerCustomInput.value = '';
      setTimer(60);
    });
    dom.timer90Btn.addEventListener('click', () => {
      dom.timerCustomInput.value = '';
      setTimer(90);
    });
    dom.timerCustomInput.addEventListener('input', () => {
      applyCustomTimer(false);
    });
    dom.timerCustomInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (applyCustomTimer(true)) {
          dom.timerToggleBtn.focus();
        }
      }
    });
    dom.timerCustomBtn.addEventListener('click', () => applyCustomTimer(true));
    dom.fsTimerPauseBtn.addEventListener('click', toggleTimer);
    dom.fsTimerExitBtn.addEventListener('click', () => exitTimerFullscreen(true));

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && state.timer.fullscreenActive) {
        exitTimerFullscreen(true);
      }
      syncFullscreenBodyClass();
      updateSlideshowFullscreenBtn();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.timer.fullscreenActive) {
        exitTimerFullscreen(true);
        return;
      }
      if (e.key === 'Escape' && !dom.inspectModal.classList.contains('hidden')) {
        closeInspectModal();
        return;
      }
      if (state.timer.fullscreenActive) return;
      if (state.view !== 'slideshow') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevSlide();
      }
    });
  }

  function updateRuleBadge() {
    const labels = {
      rook: 'Rule: Rook (Distinct X & Distinct Y)',
      global: 'Rule: Global Unique (No Repeated Numbers)',
      points: 'Rule: Distinct Vertices Only'
    };
    dom.activeRuleBadge.textContent = labels[state.config.uniqueMode] || '';
  }

  function validateConfigAndRefreshPreviews() {
    const warnings = [];
    const { k, minVal, maxVal } = state.config;
    if (minVal > maxVal) {
      warnings.push(`Range Min (${minVal}) cannot be greater than Range Max (${maxVal}).`);
    }
    const rangeSize = maxVal - minVal + 1;
    if (state.config.uniqueMode === 'rook' && rangeSize < k) {
      warnings.push(`Warning: Range [${minVal}..${maxVal}] only has ${rangeSize} integers, fewer than k=${k} distinct coordinates per axis.`);
    }
    if (state.config.uniqueMode === 'global' && rangeSize < 2 * k) {
      warnings.push(`Warning: Global Unique needs ${2 * k} distinct integers for k=${k}, but range [${minVal}..${maxVal}] only has ${rangeSize}.`);
    }
    if (state.config.eliminateCount >= state.config.count) {
      warnings.push(`Note: Eliminate Count (${state.config.eliminateCount}) >= Participants (${state.config.count}), so 0 participants will advance.`);
    }

    if (warnings.length > 0) {
      dom.configWarning.textContent = warnings.join(' ');
      dom.configWarning.classList.remove('hidden');
    } else {
      dom.configWarning.classList.add('hidden');
    }

    refreshAllPreviews();
  }

  // ---------------- Entry Table ----------------
  function resizeEntries(targetCount) {
    while (state.entries.length < targetCount) {
      const nextNum = state.entries.length + 1;
      state.entries.push({
        participantNo: String(nextNum),
        input: ''
      });
    }
    if (state.entries.length > targetCount) {
      state.entries.length = targetCount;
    }
  }

  function renderEntryTable() {
    dom.entryTbody.innerHTML = '';

    state.entries.forEach((entry, idx) => {
      const tr = document.createElement('tr');

      const tdIndex = document.createElement('td');
      tdIndex.textContent = String(idx + 1);
      tdIndex.className = 'muted-small';

      const tdNo = document.createElement('td');
      const inputNo = document.createElement('input');
      inputNo.type = 'text';
      inputNo.className = 'entry-no-input';
      inputNo.value = entry.participantNo;
      inputNo.placeholder = String(idx + 1);
      inputNo.addEventListener('input', () => {
        entry.participantNo = inputNo.value;
      });
      tdNo.appendChild(inputNo);

      const tdCoords = document.createElement('td');
      const inputCoords = document.createElement('input');
      inputCoords.type = 'text';
      inputCoords.className = 'entry-coords-input';
      inputCoords.value = entry.input;
      inputCoords.placeholder = 'e.g. 5 6 0 2 1 9 10 15';
      inputCoords.dataset.rowIdx = String(idx);

      const tdPreview = document.createElement('td');
      tdPreview.className = 'parsed-preview';
      updateRowPreview(tdPreview, entry.input);

      inputCoords.addEventListener('input', () => {
        entry.input = inputCoords.value;
        updateRowPreview(tdPreview, entry.input);
        updateEntrySummary();
      });

      inputCoords.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const nextInput = dom.entryTbody.querySelector(`input.entry-coords-input[data-row-idx="${idx + 1}"]`);
          if (nextInput) {
            nextInput.focus();
          } else {
            dom.btnStartSlideshow.focus();
          }
        }
      });

      tdCoords.appendChild(inputCoords);

      tr.appendChild(tdIndex);
      tr.appendChild(tdNo);
      tr.appendChild(tdCoords);
      tr.appendChild(tdPreview);
      dom.entryTbody.appendChild(tr);
    });

    updateEntrySummary();
  }

  function refreshAllPreviews() {
    const rows = dom.entryTbody.querySelectorAll('tr');
    rows.forEach((tr, idx) => {
      const tdPreview = tr.querySelector('.parsed-preview');
      if (tdPreview && state.entries[idx]) {
        updateRowPreview(tdPreview, state.entries[idx].input);
      }
    });
  }

  function updateRowPreview(cell, rawText) {
    const k = state.config.k;
    const parsed = parseParticipantInput(rawText, k);

    if (parsed.pairs.length === 0) {
      cell.innerHTML = '<span class="muted-small">&mdash;</span>';
      return;
    }

    const chain = parsed.pairs
      .map((p) => `(${escapeHtml(p.rawX)},${escapeHtml(p.rawY)})`)
      .join(' &gt; ');

    let badgeText = `${parsed.pairs.length}/${k} pts`;
    let badgeClass = 'preview-badge';
    if (parsed.hasMalformed || parsed.hasOddToken || parsed.hasExtraPoints) {
      badgeClass += ' warn';
      if (parsed.hasOddToken) badgeText = 'odd count';
      else if (parsed.hasExtraPoints) badgeText = `>${k} pts`;
      else badgeText = 'check text';
    } else if (parsed.pairs.length === k) {
      badgeClass += ' ok';
    }

    cell.innerHTML = `${chain} <span class="${badgeClass}">${escapeHtml(badgeText)}</span>`;
  }

  function updateEntrySummary() {
    const filled = state.entries.filter((e) => e.input.trim().length > 0).length;
    dom.entrySummary.textContent = `${filled} / ${state.entries.length} entries filled`;
  }

  function loadDemoData() {
    state.config.k = 4;
    state.config.minVal = 1;
    state.config.maxVal = 12;
    state.config.count = 6;
    state.config.eliminateCount = 2;
    state.config.uniqueMode = 'rook';

    dom.cfgK.value = '4';
    dom.cfgMin.value = '1';
    dom.cfgMax.value = '12';
    dom.cfgCount.value = '6';
    dom.cfgEliminate.value = '2';
    dom.advanceCountInput.value = '2';
    dom.cfgRule.value = 'rook';
    updateRuleBadge();

    state.entries = [
      { participantNo: '101', input: '2 11 11 10 10 2 1 3' },
      { participantNo: '102', input: '5 6 0 2 1 9 10 15' },
      { participantNo: '103', input: '3 12 12 4 3 8 8 1' },
      { participantNo: '104', input: '1 3 12 9 8 11 4 2' },
      { participantNo: '105', input: '2 10 11 2 10 11 3 1' },
      { participantNo: '106', input: '1 12 12 11 11 1 2 2' }
    ];

    renderEntryTable();
    validateConfigAndRefreshPreviews();
  }

  function clearInputs() {
    state.entries.forEach((e) => {
      e.input = '';
    });
    renderEntryTable();
  }

  // ---------------- Evaluation & View Switching ----------------
  function startRoundEvaluation() {
    const k = Math.max(3, parseInt(dom.cfgK.value, 10) || 4);
    const minVal = parseInt(dom.cfgMin.value, 10);
    const maxVal = parseInt(dom.cfgMax.value, 10);
    const safeMin = Number.isFinite(minVal) ? minVal : 1;
    const safeMax = Number.isFinite(maxVal) ? maxVal : 12;

    if (safeMin > safeMax) {
      alert('Range Min cannot be greater than Range Max.');
      return;
    }

    const elimParsed = parseInt(dom.cfgEliminate.value, 10);
    state.config.eliminateCount = Number.isFinite(elimParsed) && elimParsed >= 0 ? elimParsed : 0;
    dom.advanceCountInput.value = String(state.config.eliminateCount);

    state.config.k = k;
    state.config.minVal = safeMin;
    state.config.maxVal = safeMax;
    state.config.roundName = dom.cfgRoundName.value.trim() || `Sub-Round ${state.subRoundNum}`;
    state.config.uniqueMode = dom.cfgRule.value;

    state.evaluation = evaluateRound(state.entries, state.config);
    state.slideStage = 0;
    state.graphIndex = 0;

    dom.navSlideshow.classList.remove('disabled');
    dom.navStandings.classList.remove('disabled');

    switchView('slideshow');
    renderSlide();
  }

  function switchView(target) {
    cancelGraphAnimation();
    state.view = target;

    dom.navSetup.classList.toggle('active', target === 'setup');
    dom.navSlideshow.classList.toggle('active', target === 'slideshow' && state.slideStage < 6);
    dom.navStandings.classList.toggle('active', target === 'slideshow' && state.slideStage === 6);

    if (target === 'setup') {
      dom.setupView.classList.remove('hidden');
      dom.slideshowView.classList.add('hidden');
      exitAppFullscreen();
      syncFullscreenBodyClass();
    } else {
      dom.setupView.classList.add('hidden');
      dom.slideshowView.classList.remove('hidden');
      requestAppFullscreen();
      syncFullscreenBodyClass();
      updateSlideshowFullscreenBtn();
    }
  }

  function syncFullscreenBodyClass() {
    const isFs = Boolean(document.fullscreenElement) && state.view === 'slideshow';
    document.body.classList.toggle('os-fullscreen', isFs);
  }

  function requestAppFullscreen() {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  function exitAppFullscreen() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function toggleSlideshowFullscreen() {
    if (document.fullscreenElement) {
      exitAppFullscreen();
    } else {
      requestAppFullscreen();
    }
  }

  function updateSlideshowFullscreenBtn() {
    if (!dom.btnSlideFullscreen) return;
    dom.btnSlideFullscreen.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
  }

  // ---------------- Slideshow Navigation ----------------
  function prevSlide() {
    cancelGraphAnimation();
    if (state.slideStage === 6) {
      state.slideStage = 5;
      state.graphIndex = Math.max(0, state.evaluation.participants.length - 1);
    } else if (state.slideStage === 5) {
      if (state.graphIndex > 0) {
        state.graphIndex--;
      } else {
        state.slideStage = 4;
      }
    } else if (state.slideStage > 0) {
      state.slideStage--;
    }
    renderSlide();
  }

  function nextSlide() {
    cancelGraphAnimation();
    const totalParticipants = state.evaluation.participants.length;
    if (state.slideStage < 4) {
      state.slideStage++;
    } else if (state.slideStage === 4) {
      state.slideStage = 5;
      state.graphIndex = 0;
    } else if (state.slideStage === 5) {
      if (state.graphIndex < totalParticipants - 1) {
        state.graphIndex++;
      } else {
        state.slideStage = 6;
      }
    }
    renderSlide();
  }

  function renderBreadcrumbs() {
    dom.slideBreadcrumbs.innerHTML = '';
    STAGE_NAMES.forEach((label, idx) => {
      const span = document.createElement('button');
      span.type = 'button';
      span.className = 'step-crumb';
      span.style.cursor = 'pointer';
      if (idx === state.slideStage) {
        span.classList.add('active');
      } else if (idx < state.slideStage) {
        span.classList.add('done');
      }
      span.textContent = idx === 5 && state.slideStage === 5
        ? `6. Polygon Graphs (${state.graphIndex + 1}/${state.evaluation.participants.length})`
        : label;
      span.addEventListener('click', () => {
        cancelGraphAnimation();
        state.slideStage = idx;
        if (idx === 5) state.graphIndex = 0;
        renderSlide();
      });
      dom.slideBreadcrumbs.appendChild(span);
    });
  }

  function renderSlide() {
    renderBreadcrumbs();
    dom.navSlideshow.classList.toggle('active', state.slideStage < 6);
    dom.navStandings.classList.toggle('active', state.slideStage === 6);

    dom.btnSlidePrev.disabled = state.slideStage === 0;
    dom.btnSlideNext.disabled = state.slideStage === 6;

    if (state.slideStage <= 4) {
      dom.slideTableStage.classList.remove('hidden');
      dom.slideGraphStage.classList.add('hidden');
      dom.slideRankStage.classList.add('hidden');
      renderTableStage(state.slideStage);
    } else if (state.slideStage === 5) {
      dom.slideTableStage.classList.add('hidden');
      dom.slideGraphStage.classList.remove('hidden');
      dom.slideRankStage.classList.add('hidden');
      renderGraphStage();
    } else {
      dom.slideTableStage.classList.add('hidden');
      dom.slideGraphStage.classList.add('hidden');
      dom.slideRankStage.classList.remove('hidden');
      dom.btnSlideNext.textContent = 'Finished';
      renderStandings();
    }
  }

  // ---------------- Stages 0..4: Table Slides ----------------
  function renderTableStage(stage) {
    const evalData = state.evaluation;
    const { minVal, maxVal, uniqueMode, k } = evalData.config;
    dom.slideshowTbody.innerHTML = '';
    dom.stageBanner.classList.add('hidden');
    dom.stageBanner.classList.remove('ok-banner');

    if (stage === 0) {
      dom.stageTitle.textContent = 'Step 1: All Submitted Coordinates';
      dom.stageSubtitle.textContent = `${evalData.participants.length} participants | k=${k} | Range [${minVal}..${maxVal}]`;
      dom.btnSlideNext.textContent = 'Check Self-Duplicates & Range \u2192';
      dom.btnStageCta.textContent = 'Check Self-Duplicates & Range \u2192';
    } else if (stage === 1) {
      const ruleText = uniqueMode === 'rook'
        ? 'Repeated X or Y / Out of range marked RED'
        : uniqueMode === 'global'
          ? 'Repeated number anywhere / Out of range marked RED'
          : 'Duplicate vertex / Out of range marked RED';
      dom.stageTitle.textContent = 'Step 2: Self-Nullification Check';
      dom.stageSubtitle.textContent = ruleText;
      dom.btnSlideNext.textContent = 'Erase Flagged Coordinates \u2192';
      dom.btnStageCta.textContent = 'Erase Flagged Coordinates \u2192';

      const totalSelfDropped = evalData.participants.reduce(
        (acc, p) => acc + p.points.filter((pt) => pt.selfRemoved).length,
        0
      );
      dom.stageBanner.classList.remove('hidden');
      if (totalSelfDropped === 0) {
        dom.stageBanner.classList.add('ok-banner');
        dom.stageBanner.textContent = 'No internal duplicates or out-of-range numbers detected!';
      } else {
        dom.stageBanner.textContent = `${totalSelfDropped} invalid/duplicate coordinate(s) flagged in red and will be erased.`;
      }
    } else if (stage === 2) {
      dom.stageTitle.textContent = 'Step 3: After Internal Nullification';
      dom.stageSubtitle.textContent = 'Flagged coordinates disappeared; remaining points reconnected';
      dom.btnSlideNext.textContent = 'Check Multiplayer Collisions \u2192';
      dom.btnStageCta.textContent = 'Check Multiplayer Collisions \u2192';
    } else if (stage === 3) {
      dom.stageTitle.textContent = 'Step 4: Multiplayer Coordinate Collisions';
      dom.stageSubtitle.textContent = 'Identical (x, y) written by 2+ participants marked RED';
      dom.btnSlideNext.textContent = 'Erase Colliding Coordinates \u2192';
      dom.btnStageCta.textContent = 'Erase Colliding Coordinates \u2192';

      dom.stageBanner.classList.remove('hidden');
      if (evalData.collisions.length === 0) {
        dom.stageBanner.classList.add('ok-banner');
        dom.stageBanner.textContent = 'Zero multiplayer collisions! Every surviving coordinate is unique across players.';
      } else {
        const listStr = evalData.collisions
          .map((c) => `(${c.x},${c.y}) [${c.owners.join(', ')}]`)
          .join('  |  ');
        dom.stageBanner.textContent = `Collisions detected: ${listStr}`;
      }
    } else if (stage === 4) {
      dom.stageTitle.textContent = 'Step 5: Surviving Coordinates Ready for Graphing';
      dom.stageSubtitle.textContent = 'Colliding coordinates removed; polygons ready to plot';
      dom.btnSlideNext.textContent = 'Begin Polygon Graph Slideshow \u2192';
      dom.btnStageCta.textContent = 'Begin Polygon Graph Slideshow \u2192';
    }

    evalData.participants.forEach((p) => {
      const tr = document.createElement('tr');

      const tdId = document.createElement('td');
      tdId.className = 'pid-cell';
      tdId.textContent = p.id;

      const tdSeq = document.createElement('td');
      const tdNotes = document.createElement('td');

      if (stage === 0) {
        tdSeq.appendChild(buildSequenceNode(p.points, 'raw'));
        tdNotes.innerHTML = `<span class="note-muted">${p.points.length} coordinate(s)</span>`;
      } else if (stage === 1) {
        tdSeq.appendChild(buildSequenceNode(p.points, 'selfRed'));
        const flagged = p.points.filter((pt) => pt.selfRemoved);
        if (flagged.length === 0) {
          tdNotes.innerHTML = '<span class="note-ok">Clean</span>';
        } else {
          const reasons = flagged
            .map((pt) => `P${pt.origIndex + 1}: ${pt.selfReasons.join(', ')}`)
            .join('; ');
          tdNotes.innerHTML = `<span class="note-red">${escapeHtml(reasons)}</span>`;
        }
      } else if (stage === 2) {
        tdSeq.appendChild(buildSequenceNode(p.afterSelf, 'plain'));
        const removedCount = p.points.length - p.afterSelf.length;
        tdNotes.innerHTML = removedCount > 0
          ? `<span class="note-muted">${p.afterSelf.length} left (-${removedCount})</span>`
          : `<span class="note-ok">${p.afterSelf.length} left</span>`;
      } else if (stage === 3) {
        tdSeq.appendChild(buildSequenceNode(p.afterSelf, 'collisionRed'));
        const collidedPts = p.afterSelf.filter((pt) => pt.collided);
        if (collidedPts.length === 0) {
          tdNotes.innerHTML = '<span class="note-ok">No collision</span>';
        } else {
          const msg = collidedPts
            .map((pt) => `(${pt.x},${pt.y}) shared with ${pt.collisionOwners.filter((o) => o !== p.id).join(', ')}`)
            .join('; ');
          tdNotes.innerHTML = `<span class="note-red">Collision: ${escapeHtml(msg)}</span>`;
        }
      } else if (stage === 4) {
        tdSeq.appendChild(buildSequenceNode(p.afterCollision, 'plain'));
        if (p.afterCollision.length < 3) {
          tdNotes.innerHTML = `<span class="note-red">${p.afterCollision.length} left (&lt; 3 pts &rarr; Doomed)</span>`;
        } else {
          tdNotes.innerHTML = `<span class="note-ok">${p.afterCollision.length} vertices ready</span>`;
        }
      }

      tr.appendChild(tdId);
      tr.appendChild(tdSeq);
      tr.appendChild(tdNotes);
      dom.slideshowTbody.appendChild(tr);
    });
  }

  function buildSequenceNode(points, mode) {
    const wrap = document.createElement('div');
    wrap.className = 'coord-chain';

    if (!points || points.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'empty-seq';
      empty.textContent = '(none)';
      wrap.appendChild(empty);
      return wrap;
    }

    points.forEach((pt, idx) => {
      if (idx > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'coord-arrow';
        arrow.innerHTML = '&rarr;';
        wrap.appendChild(arrow);
      }

      const chip = document.createElement('span');
      chip.className = 'coord-chip';

      if (mode === 'selfRed' && pt.selfRemoved) {
        chip.classList.add('chip-flagged');
        const xSpan = pt.xRed
          ? `<span class="num-red">${escapeHtml(pt.rawX)}</span>`
          : escapeHtml(pt.rawX);
        const ySpan = pt.yRed
          ? `<span class="num-red">${escapeHtml(pt.rawY)}</span>`
          : escapeHtml(pt.rawY);
        chip.innerHTML = `(${xSpan}, ${ySpan})`;
      } else if (mode === 'collisionRed' && pt.collided) {
        chip.classList.add('chip-collision');
        chip.textContent = `(${pt.x}, ${pt.y})`;
      } else {
        chip.textContent = `(${pt.rawX}, ${pt.rawY})`;
      }

      wrap.appendChild(chip);
    });

    return wrap;
  }

  // ---------------- Stage 5: Polygon Graph Slideshow ----------------
  function renderGraphStage() {
    const participants = state.evaluation.participants;
    const p = participants[state.graphIndex];

    dom.graphHeading.textContent = p.id;
    dom.graphProgressLabel.textContent = `${state.graphIndex + 1} / ${participants.length}`;

    const isLast = state.graphIndex === participants.length - 1;
    dom.btnSlideNext.textContent = isLast ? 'Show Final Rankings \u2192' : 'Next \u2192';

    // Surviving vertices list
    if (p.afterCollision.length === 0) {
      dom.graphVerticesList.innerHTML = '<span class="empty-seq">(0 vertices remaining)</span>';
    } else {
      dom.graphVerticesList.textContent = p.afterCollision
        .map((pt, i) => `P${i + 1}(${pt.x}, ${pt.y})`)
        .join('  \u2192  ');
    }

    startGraphAnimation(false);
  }

  function cancelGraphAnimation() {
    if (state.animFrameId !== null) {
      cancelAnimationFrame(state.animFrameId);
      state.animFrameId = null;
    }
  }

  function startGraphAnimation(instant) {
    cancelGraphAnimation();

    const p = state.evaluation.participants[state.graphIndex];
    const pts = p.afterCollision;
    const geom = p.geometry;
    const { minVal, maxVal } = state.evaluation.config;

    const bounds = computeGridBounds(pts, minVal, maxVal);

    // Reset info pane
    dom.graphEdgeLog.innerHTML = '';
    dom.graphVerdictBox.className = 'verdict-box pending';
    dom.graphVerdictMain.textContent = pts.length === 0 ? 'No vertices' : 'Plotting points...';
    dom.graphVerdictSub.textContent = '';

    if (instant) {
      populateFullEdgeLog(p);
      setVerdictBoxFinal(p);
      drawCanvasState(dom.polygonCanvas, pts, geom, bounds, {
        pointsShown: pts.length,
        edgesCompleted: geom.intersection ? geom.intersection.currEdgeIndex + 1 : geom.edges.length,
        partialEdgeProgress: 0,
        finished: true
      });
      return;
    }

    // Special instant-check if 0 points
    if (pts.length === 0) {
      populateFullEdgeLog(p);
      setVerdictBoxFinal(p);
      drawCanvasState(dom.polygonCanvas, pts, geom, bounds, {
        pointsShown: 0,
        edgesCompleted: 0,
        partialEdgeProgress: 0,
        finished: true
      });
      return;
    }

    // Timeline parameters (ms)
    const POINT_PHASE_MS = 450;
    const EDGE_MS = 520;
    const totalEdgesToDraw = geom.intersection
      ? geom.intersection.currEdgeIndex + 1
      : geom.edges.length;

    let loggedEdges = 0;
    let startTime = null;

    function step(timestamp) {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;

      if (elapsed < POINT_PHASE_MS) {
        const ratio = elapsed / POINT_PHASE_MS;
        const pointsShown = Math.max(1, Math.ceil(ratio * pts.length));
        dom.graphVerdictMain.textContent = `Plotting vertices (${pointsShown}/${pts.length})...`;
        drawCanvasState(dom.polygonCanvas, pts, geom, bounds, {
          pointsShown,
          edgesCompleted: 0,
          partialEdgeProgress: 0,
          finished: false
        });
        state.animFrameId = requestAnimationFrame(step);
        return;
      }

      const edgeElapsed = elapsed - POINT_PHASE_MS;
      const edgesFloat = totalEdgesToDraw > 0 ? edgeElapsed / EDGE_MS : 0;
      const edgesCompleted = Math.min(totalEdgesToDraw, Math.floor(edgesFloat));
      const partialProgress = edgesCompleted < totalEdgesToDraw ? edgesFloat - edgesCompleted : 0;

      // Append log lines as each edge finishes
      while (loggedEdges < edgesCompleted) {
        appendEdgeLogItem(p, loggedEdges);
        loggedEdges++;
      }

      if (edgesCompleted < totalEdgesToDraw) {
        const activeEdge = geom.edges[edgesCompleted];
        const nextIdx = (edgesCompleted + 1) % pts.length;
        dom.graphVerdictMain.textContent = `Drawing P${edgesCompleted + 1}(${activeEdge.from.x},${activeEdge.from.y}) \u2192 P${nextIdx + 1}(${activeEdge.to.x},${activeEdge.to.y})...`;

        drawCanvasState(dom.polygonCanvas, pts, geom, bounds, {
          pointsShown: pts.length,
          edgesCompleted,
          partialEdgeProgress: partialProgress,
          finished: false
        });
        state.animFrameId = requestAnimationFrame(step);
        return;
      }

      // Animation completed
      if (pts.length < 3 && loggedEdges === 0) {
        populateFullEdgeLog(p);
      }
      setVerdictBoxFinal(p);
      drawCanvasState(dom.polygonCanvas, pts, geom, bounds, {
        pointsShown: pts.length,
        edgesCompleted: totalEdgesToDraw,
        partialEdgeProgress: 0,
        finished: true
      });
      state.animFrameId = null;
    }

    state.animFrameId = requestAnimationFrame(step);
  }

  function appendEdgeLogItem(p, edgeIdx) {
    const geom = p.geometry;
    const edge = geom.edges[edgeIdx];
    const m = p.afterCollision.length;
    const fromLabel = `P${edgeIdx + 1}(${edge.from.x},${edge.from.y})`;
    const toLabel = `P${((edgeIdx + 1) % m) + 1}(${edge.to.x},${edge.to.y})`;

    const li = document.createElement('li');
    if (geom.intersection && geom.intersection.currEdgeIndex === edgeIdx) {
      li.className = 'log-err';
      li.textContent = `${fromLabel} \u2192 ${toLabel} : INTERSECTED! (${geom.intersection.reason})`;
    } else {
      li.className = 'log-ok';
      li.textContent = `${fromLabel} \u2192 ${toLabel} : OK`;
    }
    dom.graphEdgeLog.appendChild(li);
    dom.graphEdgeLog.scrollTop = dom.graphEdgeLog.scrollHeight;
  }

  function populateFullEdgeLog(p) {
    dom.graphEdgeLog.innerHTML = '';
    const m = p.afterCollision.length;
    if (m < 3) {
      if (m === 2 && p.geometry.edges.length === 1) {
        const e = p.geometry.edges[0];
        const li = document.createElement('li');
        li.className = 'log-err';
        li.textContent = `P1(${e.from.x},${e.from.y}) \u2192 P2(${e.to.x},${e.to.y}) : Only 2 vertices`;
        dom.graphEdgeLog.appendChild(li);
      } else {
        const li = document.createElement('li');
        li.className = 'log-err';
        li.textContent = `Insufficient vertices (${m} < 3)`;
        dom.graphEdgeLog.appendChild(li);
      }
      return;
    }

    const limit = p.geometry.intersection
      ? p.geometry.intersection.currEdgeIndex + 1
      : p.geometry.edges.length;
    for (let i = 0; i < limit; i++) {
      appendEdgeLogItem(p, i);
    }
  }

  function setVerdictBoxFinal(p) {
    const g = p.geometry;
    if (g.status === 'SURVIVED') {
      dom.graphVerdictBox.className = 'verdict-box survived';
      dom.graphVerdictMain.textContent = `AREA = ${formatArea(g.area)}`;
      dom.graphVerdictSub.textContent = `Valid simple ${p.afterCollision.length}-gon \u2014 SURVIVED`;
    } else {
      dom.graphVerdictBox.className = 'verdict-box eliminated';
      dom.graphVerdictMain.textContent = 'ELIMINATED';
      dom.graphVerdictSub.textContent = g.verdictText;
    }
  }

  // ---------------- Canvas Coordinate & Polygon Renderer ----------------
  function computeGridBounds(pts, minVal, maxVal) {
    let gMin = minVal - 1;
    let gMax = maxVal + 1;
    pts.forEach((pt) => {
      if (pt.x <= gMin) gMin = pt.x - 1;
      if (pt.x >= gMax) gMax = pt.x + 1;
      if (pt.y <= gMin) gMin = pt.y - 1;
      if (pt.y >= gMax) gMax = pt.y + 1;
    });
    // Ensure square aspect span
    const span = Math.max(4, gMax - gMin);
    return { gMin, gMax: gMin + span, span };
  }

  function prepareHiDPICanvas(canvas) {
    if (!canvas.dataset.cssSize) {
      canvas.dataset.cssSize = canvas.getAttribute('width') || '480';
    }
    const cssSize = Number(canvas.dataset.cssSize);
    const dpr = window.devicePixelRatio || 1;
    const targetPx = Math.round(cssSize * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
      canvas.style.width = `${cssSize}px`;
      canvas.style.height = `${cssSize}px`;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, size: cssSize };
  }

  function drawCanvasState(canvas, pts, geom, bounds, anim) {
    const { ctx, size } = prepareHiDPICanvas(canvas);
    const pad = 44;
    const plotSize = size - pad * 2;
    const { gMin, gMax, span } = bounds;

    const toX = (x) => pad + ((x - gMin) / span) * plotSize;
    const toY = (y) => pad + plotSize - ((y - gMin) / span) * plotSize;

    // 1. White Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // 2. Gridlines & Ticks
    const tickStep = span <= 24 ? 1 : span <= 60 ? 5 : Math.ceil(span / 12);
    ctx.lineWidth = 1;
    ctx.font = '11px Consolas, "Courier New", monospace';

    for (let v = gMin; v <= gMax; v++) {
      const px = toX(v);
      const py = toY(v);
      const isMajor = (v - gMin) % tickStep === 0;

      // Vertical line
      if (isMajor || span <= 24) {
        ctx.strokeStyle = v === 0 ? '#bbbbbb' : '#ececec';
        ctx.beginPath();
        ctx.moveTo(px, pad);
        ctx.lineTo(px, pad + plotSize);
        ctx.stroke();

        // Horizontal line
        ctx.beginPath();
        ctx.moveTo(pad, py);
        ctx.lineTo(pad + plotSize, py);
        ctx.stroke();
      }

      if (isMajor) {
        ctx.fillStyle = '#555555';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(String(v), px, pad + plotSize + 6);

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v), pad - 7, py);
      }
    }

    // Plot Border
    ctx.strokeStyle = '#999999';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(pad, pad, plotSize, plotSize);

    // Axis labels
    ctx.fillStyle = '#444444';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('X', pad + plotSize + 18, pad + plotSize + 6);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Y', pad - 18, pad - 14);

    // Determine global color scheme upon completion
    const isRedFinal = anim.finished && geom.status === 'ELIMINATED';
    const isGreenFinal = anim.finished && geom.status === 'SURVIVED';

    // 3. Fill polygon when survived & finished
    if (isGreenFinal && pts.length >= 3) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 140, 0, 0.13)';
      ctx.beginPath();
      ctx.moveTo(toX(pts[0].x), toY(pts[0].y));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(toX(pts[i].x), toY(pts[i].y));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (isRedFinal && pts.length >= 3 && geom.verdictCode !== 'COLLINEAR') {
      // Faint red tint inside failed shape to emphasize elimination
      ctx.save();
      ctx.fillStyle = 'rgba(255, 0, 0, 0.06)';
      ctx.beginPath();
      ctx.moveTo(toX(pts[0].x), toY(pts[0].y));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(toX(pts[i].x), toY(pts[i].y));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 4. Draw completed edges
    const strokeColor = isRedFinal ? '#ff0000' : isGreenFinal ? '#008000' : '#1f6feb';
    const edgesToDraw = anim.edgesCompleted;
    for (let i = 0; i < edgesToDraw; i++) {
      const e = geom.edges[i];
      drawDirectedSegment(
        ctx,
        toX(e.from.x),
        toY(e.from.y),
        toX(e.to.x),
        toY(e.to.y),
        strokeColor,
        2.6
      );
    }

    // 5. Draw currently animating partial edge
    if (!anim.finished && anim.partialEdgeProgress > 0 && edgesToDraw < geom.edges.length) {
      const e = geom.edges[edgesToDraw];
      const x1 = toX(e.from.x);
      const y1 = toY(e.from.y);
      const x2 = toX(e.to.x);
      const y2 = toY(e.to.y);
      const curX = x1 + (x2 - x1) * anim.partialEdgeProgress;
      const curY = y1 + (y2 - y1) * anim.partialEdgeProgress;
      drawDirectedSegment(ctx, x1, y1, curX, curY, '#1f6feb', 2.8);
    }

    // 6. Intersection X marker if eliminated due to crossover
    if (isRedFinal && geom.intersection && geom.intersection.point) {
      const ix = toX(geom.intersection.point.x);
      const iy = toY(geom.intersection.point.y);
      ctx.save();
      ctx.strokeStyle = '#cc0000';
      ctx.lineWidth = 3.2;
      const r = 9;
      ctx.beginPath();
      ctx.moveTo(ix - r, iy - r);
      ctx.lineTo(ix + r, iy + r);
      ctx.moveTo(ix + r, iy - r);
      ctx.lineTo(ix - r, iy + r);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ix, iy, 13, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Draw plotted vertices + labels
    const pointColor = isRedFinal ? '#ff0000' : isGreenFinal ? '#006600' : '#111111';
    const numPoints = Math.min(anim.pointsShown, pts.length);

    // Compute centroid for smart label placement
    let cx = 0;
    let cy = 0;
    if (pts.length > 0) {
      pts.forEach((pt) => {
        cx += pt.x;
        cy += pt.y;
      });
      cx /= pts.length;
      cy /= pts.length;
    }

    for (let i = 0; i < numPoints; i++) {
      const pt = pts[i];
      const px = toX(pt.x);
      const py = toY(pt.y);

      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = pointColor;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Label offset away from centroid
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const offX = dx >= 0 ? 9 : -9;
      const offY = dy >= 0 ? -9 : 11;

      ctx.font = 'bold 12px Consolas, "Courier New", monospace';
      ctx.textAlign = dx >= 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      const label = `P${i + 1}(${pt.x},${pt.y})`;

      // Crisp white halo so text is always readable over gridlines
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeText(label, px + offX, py + offY);
      ctx.fillStyle = pointColor;
      ctx.fillText(label, px + offX, py + offY);
    }

    // 8. Center Overlay for Area or Eliminated stamp
    if (isGreenFinal) {
      const areaLabel = `Area = ${formatArea(geom.area)}`;
      const centerX = toX(cx);
      const centerY = toY(cy);
      ctx.save();
      ctx.font = 'bold 18px Verdana, sans-serif';
      const textW = ctx.measureText(areaLabel).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = '#008000';
      ctx.lineWidth = 1.5;
      ctx.fillRect(centerX - textW / 2 - 10, centerY - 16, textW + 20, 32);
      ctx.strokeRect(centerX - textW / 2 - 10, centerY - 16, textW + 20, 32);
      ctx.fillStyle = '#008000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(areaLabel, centerX, centerY);
      ctx.restore();
    } else if (isRedFinal) {
      const stamp = 'ELIMINATED';
      ctx.save();
      ctx.font = 'bold 20px Verdana, sans-serif';
      const textW = ctx.measureText(stamp).width;
      const boxX = pad + plotSize / 2;
      const boxY = pad + 26;
      ctx.fillStyle = 'rgba(255, 240, 240, 0.94)';
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 2;
      ctx.fillRect(boxX - textW / 2 - 14, boxY - 16, textW + 28, 32);
      ctx.strokeRect(boxX - textW / 2 - 14, boxY - 16, textW + 28, 32);
      ctx.fillStyle = '#ff0000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stamp, boxX, boxY);
      ctx.restore();
    }
  }

  function drawDirectedSegment(ctx, x1, y1, x2, y2, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len >= 16) {
      const angle = Math.atan2(dy, dx);
      // Place subtle directional arrow near 60% along the segment so vertex circles don't hide it
      const mx = x1 + dx * 0.58;
      const my = y1 + dy * 0.58;
      const headLen = 9;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx - headLen * Math.cos(angle - Math.PI / 6), my - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(mx - headLen * Math.cos(angle + Math.PI / 6), my - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // ---------------- Stage 6: Standings / Rank ----------------
  function getEliminateCount() {
    const parsed = parseInt(dom.advanceCountInput.value, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : state.config.eliminateCount;
  }

  function renderStandings() {
    const evalData = state.evaluation;
    const standings = evalData.standings;
    const survivors = standings.filter((p) => p.geometry.status === 'SURVIVED');
    const eliminated = standings.length - survivors.length;

    dom.rankTitle.textContent = `Final Standings \u2014 ${evalData.config.roundName}`;
    dom.rankSummaryCounts.textContent = `${survivors.length} Survived | ${eliminated} Eliminated`;

    const eliminateCount = getEliminateCount();
    const keepLimit = Math.max(0, standings.length - eliminateCount);
    const advancingList = survivors.slice(0, keepLimit);
    const advancingSet = new Set(advancingList);

    dom.standingsAdvanceNote.textContent =
      `(Advancing ${advancingList.length}, Eliminating ${standings.length - advancingList.length})`;

    dom.standingsTbody.innerHTML = '';

    standings.forEach((p, idx) => {
      const tr = document.createElement('tr');
      tr.className = 'standings-row';

      const isSurvivor = p.geometry.status === 'SURVIVED';
      const isAdvancing = advancingSet.has(p);
      if (isAdvancing) {
        tr.classList.add('cutoff-advance');
        if (idx === advancingList.length - 1 && idx < standings.length - 1) {
          tr.classList.add('cutoff-divider');
        }
      }

      const tdRank = document.createElement('td');
      tdRank.className = 'rank-cell';
      tdRank.textContent = p.rank !== null ? String(p.rank) : '-';

      const tdId = document.createElement('td');
      tdId.className = 'pid-cell';
      tdId.textContent = p.id;

      const tdVerts = document.createElement('td');
      tdVerts.className = 'mono';
      tdVerts.style.fontSize = '12px';
      tdVerts.textContent = p.afterCollision.length > 0
        ? p.afterCollision.map((pt) => `(${pt.x},${pt.y})`).join(' \u2192 ')
        : '(none)';

      const tdVerdict = document.createElement('td');
      if (isSurvivor && isAdvancing) {
        tdVerdict.innerHTML = `<span class="verdict-ac">SURVIVED (${p.afterCollision.length}-gon)</span>`;
      } else if (isSurvivor && !isAdvancing) {
        tdVerdict.innerHTML = `<span class="verdict-ac">SURVIVED (${p.afterCollision.length}-gon)</span> <span class="verdict-wa">&mdash; Cutoff</span>`;
      } else {
        tdVerdict.innerHTML = `<span class="verdict-wa">${escapeHtml(p.geometry.verdictText)}</span>`;
      }

      const tdArea = document.createElement('td');
      tdArea.className = 'area-cell';
      tdArea.textContent = isSurvivor ? formatArea(p.geometry.area) : '0';

      const tdMini = document.createElement('td');
      tdMini.innerHTML = buildMiniSvg(p, evalData.config);

      tr.appendChild(tdRank);
      tr.appendChild(tdId);
      tr.appendChild(tdVerts);
      tr.appendChild(tdVerdict);
      tr.appendChild(tdArea);
      tr.appendChild(tdMini);

      tr.addEventListener('click', () => openInspectModal(p));
      dom.standingsTbody.appendChild(tr);
    });
  }

  function buildMiniSvg(p, config) {
    const pts = p.afterCollision;
    const size = 68;
    const pad = 6;
    const { gMin, span } = computeGridBounds(pts, config.minVal, config.maxVal);
    const sx = (x) => pad + ((x - gMin) / span) * (size - pad * 2);
    const sy = (y) => pad + (size - pad * 2) - ((y - gMin) / span) * (size - pad * 2);

    const isSurv = p.geometry.status === 'SURVIVED';
    const stroke = isSurv ? '#008000' : '#ff0000';
    const fill = isSurv ? 'rgba(0,128,0,0.16)' : 'rgba(255,0,0,0.08)';

    let inner = '';
    if (pts.length >= 2) {
      const pointsAttr = pts.map((pt) => `${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`).join(' ');
      if (pts.length >= 3) {
        inner += `<polygon points="${pointsAttr}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`;
      } else {
        inner += `<polyline points="${pointsAttr}" fill="none" stroke="${stroke}" stroke-width="1.6" />`;
      }
    }
    pts.forEach((pt) => {
      inner += `<circle cx="${sx(pt.x).toFixed(1)}" cy="${sy(pt.y).toFixed(1)}" r="2.2" fill="${stroke}" />`;
    });

    return `<svg class="mini-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
  }

  // ---------------- Inspect Modal ----------------
  function openInspectModal(p) {
    dom.modalTitle.textContent = `Participant #${p.id} — Polygon Inspection`;
    const bounds = computeGridBounds(p.afterCollision, state.evaluation.config.minVal, state.evaluation.config.maxVal);

    drawCanvasState(dom.modalCanvas, p.afterCollision, p.geometry, bounds, {
      pointsShown: p.afterCollision.length,
      edgesCompleted: p.geometry.intersection
        ? p.geometry.intersection.currEdgeIndex + 1
        : p.geometry.edges.length,
      partialEdgeProgress: 0,
      finished: true
    });

    const isSurv = p.geometry.status === 'SURVIVED';
    dom.modalDetails.innerHTML = `
      <p><strong>Original Input:</strong><br><code class="mono">${escapeHtml(p.rawInput || '(empty)')}</code></p>
      <p><strong>Surviving Vertices (${p.afterCollision.length}):</strong><br>
        <code class="mono">${p.afterCollision.length ? p.afterCollision.map((pt, i) => `P${i + 1}(${pt.x},${pt.y})`).join(' &rarr; ') : '(none)'}</code>
      </p>
      <p><strong>Verdict:</strong><br>
        <span class="${isSurv ? 'verdict-ac' : 'verdict-wa'}">${escapeHtml(p.geometry.verdictText)}</span>
      </p>
      <p><strong>Area:</strong> <strong class="mono">${isSurv ? formatArea(p.geometry.area) : '0'}</strong></p>
    `;

    dom.inspectModal.classList.remove('hidden');
  }

  function closeInspectModal() {
    dom.inspectModal.classList.add('hidden');
  }

  // ---------------- Tournament Progression ----------------
  function advanceTopSurvivors() {
    const evalData = state.evaluation;
    const eliminateCount = getEliminateCount();
    const keepLimit = Math.max(0, evalData.standings.length - eliminateCount);
    const survivors = evalData.standings.filter((p) => p.geometry.status === 'SURVIVED');
    const advancing = survivors.slice(0, keepLimit);

    if (advancing.length === 0) {
      alert('No advancing survivors available with the current elimination count!');
      return;
    }

    state.subRoundNum++;
    const nextName = `Sub-Round ${state.subRoundNum}`;
    state.config.roundName = nextName;
    state.config.count = advancing.length;

    dom.cfgRoundName.value = nextName;
    dom.subroundBadge.textContent = nextName;
    dom.cfgCount.value = String(advancing.length);

    state.entries = advancing.map((p) => ({
      participantNo: p.id,
      input: ''
    }));
    state.evaluation = null;
    dom.navSlideshow.classList.add('disabled');
    dom.navStandings.classList.add('disabled');

    renderEntryTable();
    validateConfigAndRefreshPreviews();
    switchView('setup');
  }

  function resetForSamePlayers() {
    state.subRoundNum++;
    const nextName = `Sub-Round ${state.subRoundNum}`;
    state.config.roundName = nextName;
    dom.cfgRoundName.value = nextName;
    dom.subroundBadge.textContent = nextName;

    state.entries = state.entries.map((e) => ({
      participantNo: e.participantNo,
      input: ''
    }));
    state.evaluation = null;
    dom.navSlideshow.classList.add('disabled');
    dom.navStandings.classList.add('disabled');

    renderEntryTable();
    switchView('setup');
  }

  // ---------------- Countdown Timer ----------------
  function applyCustomTimer(strictAlert) {
    const raw = dom.timerCustomInput.value.trim();
    if (!raw) return false;
    const secs = parseInt(raw, 10);
    if (!Number.isFinite(secs) || secs < 1 || secs > 3600) {
      if (strictAlert) {
        alert('Enter custom seconds between 1 and 3600.');
      }
      return false;
    }
    setTimer(secs);
    return true;
  }

  function setTimer(seconds) {
    stopTimerInterval();
    state.timer.secondsLeft = seconds;
    state.timer.lastSetSeconds = seconds;
    state.timer.running = false;
    dom.timerToggleBtn.textContent = 'Start';
    renderTimer();
  }

  function enterTimerFullscreen() {
    state.timer.fullscreenActive = true;
    const kVal = Math.max(3, parseInt(dom.cfgK.value, 10) || state.config.k || 4);
    const minParsed = parseInt(dom.cfgMin.value, 10);
    const maxParsed = parseInt(dom.cfgMax.value, 10);
    const minVal = Number.isFinite(minParsed) ? minParsed : state.config.minVal;
    const maxVal = Number.isFinite(maxParsed) ? maxParsed : state.config.maxVal;
    dom.fsTimerParams.textContent = `k = ${kVal}   |   Range: ${minVal} to ${maxVal}`;

    dom.fsTimerOverlay.classList.remove('hidden');
    dom.fsTimerControls.classList.remove('visible');
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  function exitTimerFullscreen(pauseRunning) {
    state.timer.fullscreenActive = false;
    dom.fsTimerOverlay.classList.add('hidden');
    dom.fsTimerControls.classList.remove('visible');
    if (pauseRunning && state.timer.running) {
      stopTimerInterval();
      state.timer.running = false;
      dom.timerToggleBtn.textContent = state.timer.secondsLeft > 0 ? 'Resume' : 'Start';
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function toggleTimer() {
    if (state.timer.running) {
      stopTimerInterval();
      state.timer.running = false;
      dom.timerToggleBtn.textContent = 'Resume';
      dom.fsTimerPauseBtn.textContent = 'Resume';
      dom.fsTimerControls.classList.add('visible');
    } else {
      if (state.timer.secondsLeft <= 0) {
        state.timer.secondsLeft = state.timer.lastSetSeconds || 90;
      }
      state.timer.running = true;
      dom.timerToggleBtn.textContent = 'Pause';
      dom.fsTimerPauseBtn.textContent = 'Pause';
      renderTimer();
      enterTimerFullscreen();

      state.timer.intervalId = setInterval(() => {
        if (state.timer.secondsLeft > 0) {
          state.timer.secondsLeft--;
          renderTimer();
        }
        if (state.timer.secondsLeft <= 0) {
          stopTimerInterval();
          state.timer.running = false;
          dom.timerToggleBtn.textContent = 'Start';
          dom.fsTimerPauseBtn.textContent = 'Restart';
          dom.fsTimerControls.classList.add('visible');
        }
      }, 1000);
    }
  }

  function stopTimerInterval() {
    if (state.timer.intervalId !== null) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
  }

  function renderTimer() {
    const s = Math.max(0, state.timer.secondsLeft);
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    [dom.timerDisplay, dom.fsTimerDisplay].forEach((el) => {
      el.textContent = formatted;
      el.classList.remove('timer-warn', 'timer-end');
      if (s === 0) {
        el.classList.add('timer-end');
      } else if (s <= 15) {
        el.classList.add('timer-warn');
      }
    });
  }

  // ---------------- Helpers ----------------
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  init();
})();
