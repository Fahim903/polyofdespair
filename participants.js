/**
 * Standalone Math Game Participants Manager
 * Classic spreadsheet UI for assigning participant numbers (Number - Roll - Name)
 * and tracking Active / Eliminated status across all rounds.
 * Persists via Vercel Upstash Redis (/api/participants) with browser localStorage fallback.
 */

(function () {
  'use strict';

  const LOCAL_ROSTER_KEY = 'mathgame:participants:v1';
  // Text-input spreadsheet columns mapped by column index
  const TEXT_COLUMNS = [
    { key: 'number', colIdx: 0, placeholder: '#' },
    { key: 'roll', colIdx: 1, placeholder: 'Roll' },
    { key: 'name', colIdx: 2, placeholder: 'Name' },
    { key: 'note', colIdx: 3, placeholder: 'e.g. Round 2' }
  ];

  const state = {
    roster: [],
    filter: 'all', // 'all' | 'active' | 'eliminated'
    search: '',
    storage: {
      mode: 'checking', // 'checking' | 'cloud' | 'local'
      saveTimer: null
    }
  };

  const dom = {
    dbBadge: document.getElementById('roster-db-badge'),
    btnSaveTop: document.getElementById('btn-roster-save-top'),
    btnSave: document.getElementById('btn-roster-save'),

    filterAll: document.getElementById('filter-all'),
    filterActive: document.getElementById('filter-active'),
    filterEliminated: document.getElementById('filter-eliminated'),
    stats: document.getElementById('roster-stats'),
    searchInput: document.getElementById('roster-search'),

    startNumInput: document.getElementById('roster-start-num'),
    btnAutoNum: document.getElementById('btn-roster-autonum'),
    btnSort: document.getElementById('btn-roster-sort'),
    btnAdd: document.getElementById('btn-roster-add'),
    btnAdd5: document.getElementById('btn-roster-add5'),

    warning: document.getElementById('roster-warning'),
    tbody: document.getElementById('roster-tbody'),

    quickElimNums: document.getElementById('quick-elim-nums'),
    quickElimNote: document.getElementById('quick-elim-note'),
    btnQuickElim: document.getElementById('btn-quick-elim'),
    btnExportCsv: document.getElementById('btn-roster-export'),
    btnRestore: document.getElementById('btn-roster-restore'),
    btnClear: document.getElementById('btn-roster-clear')
  };

  // ---------------- Initialization ----------------
  function init() {
    bindEvents();
    loadRoster();
  }

  function bindEvents() {
    dom.filterAll.addEventListener('click', (e) => {
      e.preventDefault();
      setFilter('all');
    });
    dom.filterActive.addEventListener('click', (e) => {
      e.preventDefault();
      setFilter('active');
    });
    dom.filterEliminated.addEventListener('click', (e) => {
      e.preventDefault();
      setFilter('eliminated');
    });

    dom.searchInput.addEventListener('input', () => {
      state.search = dom.searchInput.value.trim().toLowerCase();
      renderTable();
    });

    dom.btnAutoNum.addEventListener('click', autoAssignNumbers);
    dom.btnSort.addEventListener('click', sortByNumber);
    dom.btnAdd.addEventListener('click', () => appendRows(1, true));
    dom.btnAdd5.addEventListener('click', () => appendRows(5, true));
    dom.btnSaveTop.addEventListener('click', () => saveRoster(true));
    dom.btnSave.addEventListener('click', () => saveRoster(true));

    dom.btnQuickElim.addEventListener('click', applyQuickEliminate);
    dom.quickElimNums.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyQuickEliminate();
      }
    });

    dom.btnExportCsv.addEventListener('click', exportCsv);
    dom.btnRestore.addEventListener('click', restoreAllActive);
    dom.btnClear.addEventListener('click', clearAll);
  }

  function setFilter(mode) {
    state.filter = mode;
    dom.filterAll.classList.toggle('active', mode === 'all');
    dom.filterActive.classList.toggle('active', mode === 'active');
    dom.filterEliminated.classList.toggle('active', mode === 'eliminated');
    renderTable();
  }

  // ---------------- Data Helpers ----------------
  function createEmptyRow() {
    return { number: '', roll: '', name: '', status: 'active', note: '' };
  }

  function normalizeRow(r) {
    return {
      number: String(r && r.number !== undefined ? r.number : ''),
      roll: String(r && r.roll !== undefined ? r.roll : ''),
      name: String(r && r.name !== undefined ? r.name : ''),
      status: r && r.status === 'eliminated' ? 'eliminated' : 'active',
      note: String(r && r.note !== undefined ? r.note : '')
    };
  }

  function padRows(rows, minRows = 10) {
    const out = rows.map(normalizeRow);
    while (out.length < minRows) {
      out.push(createEmptyRow());
    }
    return out;
  }

  function isRowNonEmpty(r) {
    return Boolean(r.number.trim() || r.roll.trim() || r.name.trim() || r.note.trim());
  }

  function getCleanRows() {
    return state.roster
      .map((r) => ({
        number: r.number.trim(),
        roll: r.roll.trim(),
        name: r.name.trim(),
        status: r.status === 'eliminated' ? 'eliminated' : 'active',
        note: r.note.trim()
      }))
      .filter((r) => r.number || r.roll || r.name || r.note);
  }

  // ---------------- Persistence (Vercel Redis + Local Fallback) ----------------
  function setDbBadge(kind, text) {
    dom.dbBadge.className = 'db-badge';
    if (kind) dom.dbBadge.classList.add(kind);
    dom.dbBadge.textContent = text;
  }

  function readLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_ROSTER_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeLocal(rows) {
    try {
      localStorage.setItem(LOCAL_ROSTER_KEY, JSON.stringify(rows));
    } catch (_) {
      // Ignore quota errors
    }
  }

  async function loadRoster() {
    const localRows = readLocal();
    state.roster = padRows(localRows);
    renderTable();

    if (window.location.protocol === 'file:') {
      state.storage.mode = 'local';
      setDbBadge('db-local', 'Saved Locally (Browser)');
      return;
    }

    setDbBadge('db-saving', 'Syncing...');
    try {
      const resp = await fetch('/api/participants', { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (data && data.configured) {
        state.storage.mode = 'cloud';
        const cloudRows = Array.isArray(data.participants) ? data.participants : [];
        state.roster = padRows(cloudRows);
        writeLocal(cloudRows);
        renderTable();
        setDbBadge('db-cloud', 'Vercel Database Synced');
      } else {
        state.storage.mode = 'local';
        setDbBadge('db-local', 'Saved Locally (Browser)');
      }
    } catch (_) {
      state.storage.mode = 'local';
      setDbBadge('db-local', 'Saved Locally (Browser)');
    }
  }

  function scheduleSave() {
    const cleanRows = getCleanRows();
    writeLocal(cleanRows);
    if (state.storage.mode !== 'cloud') return;

    setDbBadge('db-saving', 'Saving...');
    if (state.storage.saveTimer) {
      clearTimeout(state.storage.saveTimer);
    }
    state.storage.saveTimer = setTimeout(() => {
      saveRoster(false);
    }, 450);
  }

  async function saveRoster(manualClick) {
    if (state.storage.saveTimer) {
      clearTimeout(state.storage.saveTimer);
      state.storage.saveTimer = null;
    }

    const cleanRows = getCleanRows();
    writeLocal(cleanRows);

    if (state.storage.mode !== 'cloud') {
      setDbBadge('db-local', manualClick ? 'Saved Locally (Browser)' : 'Saved Locally (Browser)');
      return;
    }

    setDbBadge('db-saving', 'Saving...');
    try {
      const resp = await fetch('/api/participants', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participants: cleanRows })
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (data && data.ok) {
        setDbBadge('db-cloud', 'Vercel Database Synced');
      } else {
        throw new Error('Save failed');
      }
    } catch (_) {
      setDbBadge('db-error', 'Cloud Save Failed (Cached Locally)');
    }
  }

  // ---------------- Spreadsheet Rendering ----------------
  function getVisibleIndices() {
    const indices = [];
    const q = state.search;

    state.roster.forEach((row, idx) => {
      const filled = isRowNonEmpty(row);

      if (state.filter === 'active') {
        if (!filled || row.status !== 'active') return;
      } else if (state.filter === 'eliminated') {
        if (!filled || row.status !== 'eliminated') return;
      }

      if (q) {
        const hay = `${row.number} ${row.roll} ${row.name} ${row.note}`.toLowerCase();
        if (!hay.includes(q)) return;
      }

      indices.push(idx);
    });

    return indices;
  }

  function renderTable() {
    dom.tbody.innerHTML = '';
    const visibleIndices = getVisibleIndices();

    if (visibleIndices.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.style.padding = '16px';
      td.style.textAlign = 'center';
      td.className = 'muted-small';
      td.textContent = 'No matching participants.';
      tr.appendChild(td);
      dom.tbody.appendChild(tr);
      updateValidationAndStats();
      return;
    }

    visibleIndices.forEach((rIdx, visIdx) => {
      const row = state.roster[rIdx];
      const tr = document.createElement('tr');
      if (isRowNonEmpty(row) && row.status === 'eliminated') {
        tr.classList.add('sheet-row-eliminated');
      }

      const tdRowNum = document.createElement('td');
      tdRowNum.className = 'sheet-row-head';
      tdRowNum.textContent = String(rIdx + 1);
      tr.appendChild(tdRowNum);

      // First 3 columns: Number, Roll, Name
      for (let tIdx = 0; tIdx < 3; tIdx++) {
        tr.appendChild(createTextCell(rIdx, visIdx, TEXT_COLUMNS[tIdx], row));
      }

      // Status toggle column
      const tdStatus = document.createElement('td');
      tdStatus.className = 'sheet-status-cell';
      const statusBtn = document.createElement('button');
      statusBtn.type = 'button';
      const isElim = row.status === 'eliminated';
      statusBtn.className = `status-toggle-btn ${isElim ? 'is-eliminated' : 'is-active'}`;
      statusBtn.textContent = isElim ? 'Eliminated' : 'Active';
      statusBtn.title = 'Click to toggle Active / Eliminated';
      statusBtn.addEventListener('click', () => {
        row.status = row.status === 'eliminated' ? 'active' : 'eliminated';
        renderTable();
        saveRoster(false);
      });
      tdStatus.appendChild(statusBtn);
      tr.appendChild(tdStatus);

      // 4th text column: Round / Note
      tr.appendChild(createTextCell(rIdx, visIdx, TEXT_COLUMNS[3], row));

      // Delete column
      const tdDel = document.createElement('td');
      tdDel.className = 'sheet-del-cell';
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'sheet-del-btn';
      delBtn.title = 'Delete row';
      delBtn.textContent = '\u00d7';
      delBtn.addEventListener('click', () => {
        if (state.roster.length <= 1) {
          state.roster[0] = createEmptyRow();
        } else {
          state.roster.splice(rIdx, 1);
        }
        renderTable();
        saveRoster(false);
      });
      tdDel.appendChild(delBtn);
      tr.appendChild(tdDel);

      dom.tbody.appendChild(tr);
    });

    updateValidationAndStats();
  }

  function createTextCell(rIdx, visIdx, colMeta, row) {
    const td = document.createElement('td');
    td.className = 'sheet-cell';
    td.dataset.r = String(rIdx);
    td.dataset.c = String(colMeta.colIdx);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = `sheet-input col-${colMeta.key}`;
    input.value = row[colMeta.key];
    input.dataset.r = String(rIdx);
    input.dataset.vis = String(visIdx);
    input.dataset.c = String(colMeta.colIdx);
    input.placeholder = colMeta.placeholder;

    input.addEventListener('input', () => {
      state.roster[rIdx][colMeta.key] = input.value;
      updateValidationAndStats();
      scheduleSave();
    });

    input.addEventListener('keydown', (e) => handleCellKeydown(e, rIdx, visIdx, colMeta.colIdx));
    input.addEventListener('paste', (e) => handleCellPaste(e, rIdx, colMeta.colIdx));

    td.appendChild(input);
    return td;
  }

  function focusVisibleCell(visIdx, colIdx) {
    const target = dom.tbody.querySelector(`input.sheet-input[data-vis="${visIdx}"][data-c="${colIdx}"]`);
    if (target) {
      target.focus();
      target.select();
    }
  }

  function focusRealCell(rIdx, colIdx) {
    const target = dom.tbody.querySelector(`input.sheet-input[data-r="${rIdx}"][data-c="${colIdx}"]`);
    if (target) {
      target.focus();
      target.select();
    }
  }

  function handleCellKeydown(e, rIdx, visIdx, cIdx) {
    const input = e.target;
    if (e.key === 'ArrowUp') {
      if (visIdx > 0) {
        e.preventDefault();
        focusVisibleCell(visIdx - 1, cIdx);
      }
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      const nextEl = dom.tbody.querySelector(`input.sheet-input[data-vis="${visIdx + 1}"][data-c="${cIdx}"]`);
      if (nextEl) {
        nextEl.focus();
        nextEl.select();
      } else if (state.filter === 'all' && !state.search) {
        state.roster.push(createEmptyRow());
        renderTable();
        focusRealCell(rIdx + 1, cIdx);
      }
    } else if (e.key === 'ArrowLeft') {
      if (input.selectionStart === 0 && input.selectionEnd === 0 && cIdx > 0) {
        e.preventDefault();
        focusVisibleCell(visIdx, cIdx - 1);
      }
    } else if (e.key === 'ArrowRight') {
      if (input.selectionStart === input.value.length && input.selectionEnd === input.value.length && cIdx < 3) {
        e.preventDefault();
        focusVisibleCell(visIdx, cIdx + 1);
      }
    }
  }

  function handleCellPaste(e, startRow, startCol) {
    const clip = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
    if (!clip || (!clip.includes('\t') && !clip.includes('\n'))) return;

    e.preventDefault();
    const lines = clip.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    while (lines.length > 1 && lines[lines.length - 1] === '') {
      lines.pop();
    }

    while (state.roster.length < startRow + lines.length) {
      state.roster.push(createEmptyRow());
    }

    lines.forEach((line, dr) => {
      const cells = line.split('\t');
      cells.forEach((val, dc) => {
        const colIdx = startCol + dc;
        if (colIdx < TEXT_COLUMNS.length) {
          state.roster[startRow + dr][TEXT_COLUMNS[colIdx].key] = val.trim();
        }
      });
    });

    renderTable();
    saveRoster(true);
    focusRealCell(startRow, startCol);
  }

  // ---------------- Roster Actions ----------------
  function appendRows(count, focusNew) {
    if (state.filter !== 'all' || state.search) {
      state.filter = 'all';
      state.search = '';
      dom.searchInput.value = '';
      dom.filterAll.classList.add('active');
      dom.filterActive.classList.remove('active');
      dom.filterEliminated.classList.remove('active');
    }
    const startIdx = state.roster.length;
    for (let i = 0; i < count; i++) {
      state.roster.push(createEmptyRow());
    }
    renderTable();
    if (focusNew) {
      focusRealCell(startIdx, 0);
    }
  }

  function autoAssignNumbers() {
    const parsedStart = parseInt(dom.startNumInput.value, 10);
    let nextNum = Number.isFinite(parsedStart) && parsedStart >= 0 ? parsedStart : 1;

    state.roster.forEach((row) => {
      if (isRowNonEmpty(row)) {
        row.number = String(nextNum);
        nextNum++;
      }
    });

    renderTable();
    saveRoster(true);
  }

  function sortByNumber() {
    const clean = getCleanRows();
    clean.sort((a, b) => {
      const an = Number(a.number);
      const bn = Number(b.number);
      const aNum = a.number !== '' && Number.isFinite(an);
      const bNum = b.number !== '' && Number.isFinite(bn);
      if (aNum && bNum) return an - bn;
      if (aNum !== bNum) return aNum ? -1 : 1;
      return a.number.localeCompare(b.number, undefined, { numeric: true });
    });
    state.roster = padRows(clean);
    renderTable();
    saveRoster(true);
  }

  function applyQuickEliminate() {
    const raw = dom.quickElimNums.value.trim();
    if (!raw) return;

    const tokens = raw.split(/[\s,]+/).filter(Boolean);
    const targetSet = new Set(tokens);
    const noteText = dom.quickElimNote.value.trim();

    let changed = 0;
    state.roster.forEach((row) => {
      const num = row.number.trim();
      if (num && targetSet.has(num)) {
        row.status = 'eliminated';
        if (noteText) row.note = noteText;
        changed++;
      }
    });

    if (changed === 0) {
      alert(`No participants matched numbers: ${tokens.join(', ')}`);
      return;
    }

    dom.quickElimNums.value = '';
    renderTable();
    saveRoster(true);
  }

  function restoreAllActive() {
    if (!confirm('Restore all participants to Active status?')) return;
    state.roster.forEach((row) => {
      if (isRowNonEmpty(row)) {
        row.status = 'active';
        row.note = '';
      }
    });
    renderTable();
    saveRoster(true);
  }

  function clearAll() {
    if (!confirm('Clear all participants from the database?')) return;
    state.roster = padRows([]);
    renderTable();
    saveRoster(true);
  }

  function csvEscape(val) {
    const s = String(val ?? '');
    if (/[",\r\n]/.test(s) || s !== s.trim()) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportCsv() {
    const rows = getVisibleIndices()
      .map((idx) => state.roster[idx])
      .filter(isRowNonEmpty)
      .map((r) => ({
        number: r.number.trim(),
        roll: r.roll.trim(),
        name: r.name.trim(),
        status: r.status === 'eliminated' ? 'Eliminated' : 'Active',
        note: r.note.trim()
      }));

    if (rows.length === 0) {
      alert('No participants to export.');
      return;
    }

    const lines = [
      ['Number', 'Roll', 'Name', 'Status', 'Round / Note'].map(csvEscape).join(',')
    ];
    rows.forEach((r) => {
      lines.push([r.number, r.roll, r.name, r.status, r.note].map(csvEscape).join(','));
    });

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const suffix = state.filter === 'all' ? '' : `-${state.filter}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = `participants${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateValidationAndStats() {
    const numCounts = new Map();
    const rollCounts = new Map();
    let total = 0;
    let active = 0;
    let eliminated = 0;

    state.roster.forEach((r) => {
      if (isRowNonEmpty(r)) {
        total++;
        if (r.status === 'eliminated') eliminated++;
        else active++;
      }
      const num = r.number.trim();
      const roll = r.roll.trim();
      if (num) numCounts.set(num, (numCounts.get(num) || 0) + 1);
      if (roll) rollCounts.set(roll, (rollCounts.get(roll) || 0) + 1);
    });

    const dupNums = [];
    numCounts.forEach((c, k) => {
      if (c > 1) dupNums.push(k);
    });
    const dupRolls = [];
    rollCounts.forEach((c, k) => {
      if (c > 1) dupRolls.push(k);
    });

    dom.tbody.querySelectorAll('td.sheet-cell').forEach((td) => {
      const r = Number(td.dataset.r);
      const c = Number(td.dataset.c);
      const row = state.roster[r];
      if (!row) return;
      let isDup = false;
      if (c === 0) {
        const val = row.number.trim();
        isDup = Boolean(val && (numCounts.get(val) || 0) > 1);
      } else if (c === 1) {
        const val = row.roll.trim();
        isDup = Boolean(val && (rollCounts.get(val) || 0) > 1);
      }
      td.classList.toggle('cell-dup', isDup);
    });

    const msgs = [];
    if (dupNums.length > 0) msgs.push(`Duplicate Number(s): ${dupNums.join(', ')}`);
    if (dupRolls.length > 0) msgs.push(`Duplicate Roll(s): ${dupRolls.join(', ')}`);

    if (msgs.length > 0) {
      dom.warning.textContent = msgs.join('  |  ');
      dom.warning.classList.remove('hidden');
    } else {
      dom.warning.classList.add('hidden');
    }

    dom.stats.textContent = `Total: ${total} | Active: ${active} | Eliminated: ${eliminated}`;
  }

  init();
})();
