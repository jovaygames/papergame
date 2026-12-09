const PAPER_AI_DIFFICULTY_KEY = 'pgn_paper_ai_difficulty';
const PAPER_AI_MEMORY_KEY = 'pgn_paper_ai_memory_v1';
const PAPER_AI_LEVELS = ['easy', 'medium', 'hard', 'pro'];

function normalizePaperAiDifficulty(val) {
  const clean = String(val || '').toLowerCase().trim();
  return PAPER_AI_LEVELS.includes(clean) ? clean : 'medium';
}

function getPaperAiDifficulty() {
  return normalizePaperAiDifficulty(localStorage.getItem(PAPER_AI_DIFFICULTY_KEY));
}

function setPaperAiDifficulty(level) {
  const normalized = normalizePaperAiDifficulty(level);
  localStorage.setItem(PAPER_AI_DIFFICULTY_KEY, normalized);
  syncPaperAiDifficultyUI();
  return normalized;
}

function syncPaperAiDifficultyUI() {
  const current = getPaperAiDifficulty();
  PAPER_AI_LEVELS.forEach((lvl) => {
    const btn = document.getElementById('aiDiff_' + lvl) || document.querySelector(`[data-ai-diff="${lvl}"]`);
    if (btn) {
      btn.classList.toggle('active-tab', current === lvl);
      btn.setAttribute('aria-pressed', String(current === lvl));
    }
  });
  const select = document.getElementById('aiDifficultySelect');
  if (select && select.value !== current) {
    select.value = current;
  }
  const label = document.getElementById('aiDifficultyLabel');
  if (label) {
    label.textContent = `AI Difficulty: ${current[0].toUpperCase() + current.slice(1)}`;
  }
}

function loadPaperAiMemory() {
  try {
    const raw = JSON.parse(localStorage.getItem(PAPER_AI_MEMORY_KEY) || '{}');
    return {
      threats: raw && typeof raw.threats === 'object' ? raw.threats : {},
      matches: Number(raw?.matches || 0)
    };
  } catch (_) {
    return { threats: {}, matches: 0 };
  }
}

function savePaperAiMemory(mem) {
  try {
    localStorage.setItem(PAPER_AI_MEMORY_KEY, JSON.stringify(mem));
  } catch (_) {}
}

function resetPaperAiMemory() {
  savePaperAiMemory({ threats: {}, matches: 0 });
}

function getLearnedThreat(unitId) {
  const mem = loadPaperAiMemory();
  return Number(mem.threats[unitId] || 0);
}

function scoreEnemyAttacker(entry, difficulty) {
  const f = entry.fighter;
  let score = Number(f.atk || 0) * 1.4 + Number(f.hp || 0) * 0.15;
  if (f.statuses?.freeze > 0) score -= 500;
  if (f.statuses?.confused) score -= 45;
  if (f.isKing) score += 20;

  if (difficulty === 'easy') {
    score += Math.random() * 140;
  } else if (difficulty === 'medium') {
    score += Math.random() * 45;
  } else if (difficulty === 'hard') {
    score += Math.random() * 12;
  } else if (difficulty === 'pro') {
    if (f.id === 'vampire_lord' || f.id === 'eraser_monk') score += 25;
    if (f.id === 'giant' && (f.blood || 0) >= 3) score += 35;
  }
  return score;
}

function scorePlayerTarget(attacker, target, difficulty) {
  const learned = getLearnedThreat(target.id);
  let score = Number(target.atk || 0) * 1.5;

  if (target.isKing) score += 45;
  if (target.id === 'eraser_monk' || target.id === 'vampire_lord' || target.id === 'spellbook_guy') {
    score += 30;
  }
  if (target.hp > 0 && target.hp <= attacker.atk) {
    score += 55;
  }
  if (target.statuses?.freeze > 0) {
    score -= 20;
  }

  if (difficulty === 'easy') {
    return Math.random() * 100;
  }
  if (difficulty === 'medium') {
    return score * 0.5 + Math.random() * 45;
  }
  if (difficulty === 'hard') {
    return score + learned * 8 + Math.random() * 10;
  }
  // pro
  const hpRatio = target.maxHp > 0 ? target.hp / target.maxHp : 1;
  const finishBonus = hpRatio < 0.35 ? 30 : 0;
  return score + finishBonus + learned * 15;
}

function choosePaperAiAttacker(aliveEnemies) {
  if (!Array.isArray(aliveEnemies) || aliveEnemies.length === 0) return null;
  const difficulty = getPaperAiDifficulty();
  if (difficulty === 'easy') {
    return aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
  }
  let best = aliveEnemies[0];
  let bestScore = scoreEnemyAttacker(best, difficulty);
  for (let i = 1; i < aliveEnemies.length; i++) {
    const s = scoreEnemyAttacker(aliveEnemies[i], difficulty);
    if (s > bestScore) {
      bestScore = s;
      best = aliveEnemies[i];
    }
  }
  return best;
}

function choosePaperAiTarget(attacker, aliveTargets) {
  if (!Array.isArray(aliveTargets) || aliveTargets.length === 0) return null;
  const difficulty = getPaperAiDifficulty();
  if (difficulty === 'easy') {
    return aliveTargets[Math.floor(Math.random() * aliveTargets.length)];
  }
  let best = aliveTargets[0];
  let bestScore = scorePlayerTarget(attacker, best, difficulty);
  for (let i = 1; i < aliveTargets.length; i++) {
    const s = scorePlayerTarget(attacker, aliveTargets[i], difficulty);
    if (s > bestScore) {
      bestScore = s;
      best = aliveTargets[i];
    }
  }
  return best;
}

function recordPaperAiOutcome(playerSquad, aiWon) {
  const mem = loadPaperAiMemory();
  mem.matches += 1;
  const delta = aiWon ? 1 : -1;

  if (Array.isArray(playerSquad)) {
    playerSquad.forEach((f) => {
      if (!f || !f.id) return;
      const prev = Number(mem.threats[f.id] || 0);
      const next = Math.max(-10, Math.min(20, prev + delta));
      mem.threats[f.id] = next;
    });
  }

  savePaperAiMemory(mem);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', syncPaperAiDifficultyUI);
} else {
  syncPaperAiDifficultyUI();
                          }
  
