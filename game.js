const ROSTER = {
  paper_king: { id: 'paper_king', name: 'Paper King', role: 'King', hp: 200, atk: 15, slots: 1, locked: true, desc: 'Squad leader. 4th+ consecutive hit on enemy King deals 25 self-DMG and heals enemy King +50 HP.' },
  sword_guy: { id: 'sword_guy', name: 'Sword Guy', role: 'Human', hp: 110, atk: 35, slots: 1, desc: 'Balanced frontline bruiser.' },
  battle_axe: { id: 'battle_axe', name: 'Battle Axe', role: 'Human', hp: 115, atk: 40, slots: 1, desc: 'Heavy melee striker.' },
  eraser_monk: { id: 'eraser_monk', name: 'Eraser Monk', role: 'Healer', hp: 95, atk: 15, slots: 1, desc: 'Heals your Paper King +15 HP on attack.' },
  drawn_rogue: { id: 'drawn_rogue', name: 'Drawn Rogue', role: 'Assassin', hp: 85, atk: 45, slots: 1, desc: 'High-ATK glass cannon.' },
  vampire_lord: { id: 'vampire_lord', name: 'Vampire Lord', role: 'Monster', hp: 100, atk: 25, slots: 1, desc: 'Heals +10 HP when dealing damage.' },
  cyborg: { id: 'cyborg', name: 'Cyborg', role: 'Robot', hp: 130, atk: 25, slots: 4, desc: 'Robot: Bleed immune, no normal heal. 4 copy slots, Laser (25 DMG), Battery & Bluetooth Connect.' },
  spellbook_guy: { id: 'spellbook_guy', name: 'Spellbook Guy', role: 'Human', hp: 90, atk: 35, slots: 1, desc: 'Spells: Burn (4 rds, 5 DMG/rd), Freeze (4 rds, 0 DMG), Confusion (2/3 RPS mini-game to act).' },
  doodle_ninja: { id: 'doodle_ninja', name: 'Doodle Ninja', role: 'Human', hp: 95, atk: 30, slots: 1, desc: 'Fast skirmisher.' },
  giant: { id: 'giant', name: 'Giant', role: 'Human', hp: 115, atk: 40, slots: 1, desc: 'Blood Bar (0-4): +10/+15/+25/+35 DMG when spending Blood.' },
  tv: { id: 'tv', name: 'TV', role: 'Robot', hp: 100, atk: 0, slots: 2, desc: 'Robot: Bleed immune, no normal heal. 0 base ATK, 2-slot ability copy.' },
  kings_army: { id: 'kings_army', name: "King's Army", role: 'Boss', hp: 350, atk: 50, slots: 4, boss: true, winsReq: 50, desc: '4-slot Boss (50 wins or Admin). Deploys solo without Paper King.' },
  bill_cipher: { id: 'bill_cipher', name: 'Bill Cipher', role: 'Admin', hp: 300, atk: 80, slots: 1, adminOnly: true, desc: 'Admin reality-warping unit.' },
  void_king: { id: 'void_king', name: 'Void King', role: 'Admin', hp: 450, atk: 120, slots: 1, adminOnly: true, desc: 'Admin endgame monarch.' }
};

const BLOOD_TIERS = { 1: 10, 2: 15, 3: 25, 4: 35 };
let wins = Number(localStorage.getItem('pgn_wins') || 0);
let admin = localStorage.getItem('pgn_admin') === '1';
let squad = ['paper_king'];
let match = null;
let selectedAction = null;
function isRobotUnit(u) { return !!u && (u.role === 'Robot' || u.id === 'cyborg' || u.id === 'tv'); }
function canHealUnit(u) { return !!u && !isRobotUnit(u); }
function applyBleed(u, amt, logFn) { if (!u || isRobotUnit(u)) { if (logFn && u) logFn(`${u.name} is immune to Bleed.`); return 0; } u.hp = Math.max(0, u.hp - amt); return amt; }
function cyBatGain(u, n, logFn) { if (!u || u.id !== 'cyborg') return 0; u.battery = Math.min(4, (u.battery || 0) + (n || 1)); if (logFn) logFn(`${u.name} Battery: ${u.battery}/4.`); return u.battery; }
function cySplitDmg(target, dmg, allUnits, applyFn) { if (!target || dmg <= 0 || !Array.isArray(allUnits)) return applyFn ? applyFn(target, dmg) : dmg; const partner = allUnits.find(u => u && u.uid !== target.uid && u.hp > 0 && (u.btLinkedTo === target.uid || target.btLinkedTo === u.uid)); if (!partner) return applyFn ? applyFn(target, dmg) : dmg; const half = Math.ceil(dmg / 2); const rem = Math.max(0, dmg - half); return (applyFn ? applyFn(target, half) : half) + (applyFn ? applyFn(partner, rem) : rem); }
  function cyBtLink(a, b, logFn) { if (!a || !b || a.uid === b.uid) return false; a.btLinkedTo = b.uid; b.btLinkedTo = a.uid; if (logFn) logFn(`${a.name} and ${b.name} linked via Bluetooth Connect!`); return true; }
function cyBtTakeHp(cyborg, target, amt, logFn) { if (!cyborg || !target || amt <= 0) return 0; const avail = Math.max(0, target.hp - 1); const moved = Math.min(amt, avail); if (moved <= 0) { if (logFn) logFn(`Cannot take lethal HP from ${target.name} (must keep at least 1 HP).`); return 0; } target.hp -= moved; cyborg.hp = Math.min(cyborg.maxHp || cyborg.hp + moved, cyborg.hp + moved); if (logFn) logFn(`${cyborg.name} pulled ${moved} HP from ${target.name} (${target.name}: ${target.hp} HP, ${cyborg.name}: ${cyborg.hp} HP).`); return moved; }
function cyBtGiveDmg(cyborg, target, amt, logFn) { if (!cyborg || !target || amt <= 0) return 0; const maxGive = Math.max(0, cyborg.hp - 1); const maxTake = Math.max(0, target.hp - 1); const moved = Math.min(amt, maxGive, maxTake); if (moved <= 0) { if (logFn) logFn(`Bluetooth transfer blocked: neither ${cyborg.name} nor ${target.name} can take lethal damage.`); return 0; } cyborg.hp -= moved; target.hp -= moved; if (logFn) logFn(`${cyborg.name} shifted ${moved} damage to ${target.name} (${cyborg.name}: ${cyborg.hp} HP, ${target.name}: ${target.hp} HP).`); return moved; }
 function cyRobotHeal(healer, target, amt, cost, logFn) { if (!healer || !target || !isRobotUnit(target)) return false; const need = cost || 0; if ((healer.battery || 0) < need) { if (logFn) logFn(`${healer.name} needs ${need} Battery.`); return false; } healer.battery = Math.max(0, (healer.battery || 0) - need); const before = target.hp; target.hp = Math.min(target.maxHp || target.hp + amt, target.hp + amt); const healed = target.hp - before; if (logFn) logFn(`${healer.name} repaired ${target.name} for +${healed} HP (Battery: ${healer.battery}/4).`); return true; }
  function cyBlink(u, friendTarget, log) {
  if (!u || u.hp <= 0) return false;
  if (!friendTarget || friendTarget.hp <= 0) return false;
  return true;
  }
  
// Online PeerJS 1v1 State
let peer = null;
let conn = null;
let myRole = null; // 'host' | 'guest'
let activeRoomCode = '';
let confusionSession = null;

function switchTab(tab) {
  ['draft', 'battle', 'codex', 'online'].forEach((t) => {
    document.getElementById('tab' + t[0].toUpperCase() + t.slice(1)).classList.toggle('active-tab', t === tab);
    document.getElementById('panel' + t[0].toUpperCase() + t.slice(1)).classList.toggle('active', t === tab);
  });
}

function usedSlots() {
  return squad.reduce((sum, id) => sum + (ROSTER[id]?.slots || 1), 0);
}

function isUnlocked(u) {
  if (!u) return false;
  if (u.adminOnly) return Boolean(admin);
  if (u.winsReq && wins < u.winsReq && !admin) return false;
  return true;
}

function hasActiveBoss() {
  return squad.some((id) => Boolean(ROSTER[id]?.boss));
}

function canDraft(id) {
  const u = ROSTER[id];
  if (!u || id === 'paper_king' || squad.includes(id) || !isUnlocked(u)) return false;
  if (u.boss) return true;
  if (hasActiveBoss()) return (u.slots || 1) <= 4;
  return usedSlots() + (u.slots || 1) <= 5;
}

function toggleDraft(id) {
  const u = ROSTER[id];
  if (!u || id === 'paper_king') return;

  if (squad.includes(id)) {
    squad = squad.filter((x) => x !== id);
    if (u.boss && squad.length === 0) {
      squad = ['paper_king'];
    }
    renderAll();
    return;
  }

  if (!canDraft(id)) return;

  if (u.boss) {
    squad = [id];
  } else if (hasActiveBoss()) {
    squad = ['paper_king', id];
  } else {
    squad.push(id);
  }
  renderAll();
}

function resetSquad() {
  squad = ['paper_king'];
  renderAll();
}

function unlockAdmin() {
  if (document.getElementById('adminInput').value.trim() === 'paperadmin') {
    admin = true;
    localStorage.setItem('pgn_admin', '1');
  }
  renderAll();
}

function addWins(n) {
  wins = Math.min(50, wins + n);
  localStorage.setItem('pgn_wins', String(wins));
  renderAll();
}

function resetProgress() {
  wins = 0;
  admin = false;
  squad = ['paper_king'];
  localStorage.removeItem('pgn_wins');
  localStorage.removeItem('pgn_admin');
  renderAll();
}

function makeFighter(id, side, idx) {
  const base = ROSTER[id];
  return {
    uid: `${side}_${id}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    id,
    name: base.name,
    role: base.role,
    hp: base.hp,
    maxHp: base.hp,
    atk: base.atk,
    isKing: id === 'paper_king' || Boolean(base.boss),
    blood: 0,
    statuses: { burn: 0, freeze: 0, confused: false }
  };
}

function startMatch() {
  const player = squad.map((id, i) => makeFighter(id, 'p', i));
  const enemy = [
    makeFighter('paper_king', 'e', 0),
    makeFighter('sword_guy', 'e', 1),
    makeFighter('spellbook_guy', 'e', 2),
    makeFighter('battle_axe', 'e', 3),
    makeFighter('doodle_ninja', 'e', 4)
  ];
  match = {
    online: false,
    player,
    enemy,
    turnSide: 'player',
    turnIndex: 0,
    kingStreak: 0,
    over: false,
    logs: []
  };
  selectedAction = null;
  log('AI practice match started (5-slot enemy squad)!');
  switchTab('battle');
  renderBattle();
}

function startOnlineMatch() {
  if (!conn || !conn.open) {
    alert('Create or join a 4-character room in Online Room first!');
    switchTab('online');
    return;
  }
  const player = squad.map((id, i) => makeFighter(id, myRole || 'p', i));
  match = {
    online: true,
    player,
    enemy: [],
    turnSide: myRole === 'host' ? 'player' : 'enemy',
    turnIndex: 0,
    kingStreak: 0,
    over: false,
    logs: []
  };
  selectedAction = null;
  log('Online 1v1 match started! Syncing HP with opponent...');
  switchTab('battle');
  sendBattleSync(true);
  renderBattle();
}

function log(msg) {
  if (!match) return;
  match.logs.unshift(msg);
  renderBattle();
}

function getActiveFighter() {
  if (!match) return null;
  const list = match.turnSide === 'player' ? match.player : match.enemy;
  return list[match.turnIndex] || null;
}

function selectAction(mode) {
  selectedAction = mode;
  renderBattle();
}

function selectAttackerByUid(uid) {
  if (!match || match.over || match.turnSide !== 'player') return;
  const idx = match.player.findIndex((f) => f.uid === uid && f.hp > 0);
  if (idx === -1) return;
  match.turnIndex = idx;
  selectedAction = null;
  renderBattle();
}

function onEnemyCardClick(targetUid) {
  if (!match || match.over || match.turnSide !== 'player') return;
  const mode = selectedAction || 'atk';
  handlePlayerAction(targetUid, mode);
}

function handlePlayerAction(targetUid, forcedMode) {
  if (!match || match.over || match.turnSide !== 'player') return;
  const attacker = getActiveFighter();
  if (!attacker || attacker.hp <= 0) return;

  const modeToUse = forcedMode || selectedAction || 'atk';

  if (attacker.statuses.freeze > 0) {
    attacker.statuses.freeze -= 1;
    log(`${attacker.name} is Frozen and deals 0 DMG (${attacker.statuses.freeze} rounds left).`);
    selectedAction = null;
    sendBattleSync(true);
    nextTurn();
    return;
  }

  const execute = () => performAttack(targetUid, modeToUse);

  if (attacker.statuses.confused) {
    startConfusionMiniGame(attacker, execute, () => {
      selectedAction = null;
      sendBattleSync(true);
      nextTurn();
    });
    return;
  }

  execute();
}

function performAttack(targetUid, mode) {
  if (!match || match.over || match.turnSide !== 'player') return;
  const attacker = getActiveFighter();
  const target = match.enemy.find((f) => f.uid === targetUid && f.hp > 0);
    if (!attacker || attacker.hp <= 0) return;
  const friendTarget = match.player.find((f) => f.uid === targetUid && f.hp > 0);
  const allyTarget = [...match.player, ...match.enemy].find((f) => f.uid === targetUid && f.hp > 0);
  if (attacker.id === 'cyborg' && (mode === 'bt_link' || mode === 'bt_take' || mode === 'bt_give' || mode === 'battery_heal')) {
    if (mode === 'bt_link') {
      if (!friendTarget || friendTarget.uid === attacker.uid) {
        log('Bluetooth Connect can only link to a friendly unit!');
        return;
      }
      cyBtLink(attacker, friendTarget, log);
    } else if (mode === 'bt_take') {
      if (!allyTarget) return;
      cyBtTakeHp(attacker, allyTarget, 10, log);
    } else if (mode === 'bt_give') {
      if (!allyTarget) return;
      cyBtGiveDmg(attacker, allyTarget, 10, log);
    } else if (mode === 'battery_heal') {
      if (!allyTarget) return;
      cyRobotHeal(attacker, allyTarget, 20, 1, log);
    }
    selectedAction = null;
    checkOutcomeOrAdvance();
    return;
                                         }
               
  if (mode === 'burn' || mode === 'freeze' || mode === 'confusion') {
    target.statuses = target.statuses || { burn: 0, freeze: 0, confused: false };
    if (mode === 'burn') {
      target.statuses.burn = 4;
      log(`${attacker.name} cast Burn on ${target.name} (4 rounds, 5 DMG/round)!`);
    } else if (mode === 'freeze') {
      target.statuses.freeze = 4;
      log(`${attacker.name} cast Freeze on ${target.name} (4 rounds, 0 DMG)!`);
    } else if (mode === 'confusion') {
      target.statuses.confused = true;
      log(`${attacker.name} cast Confusion on ${target.name} (mini-game required to act)!`);
    }
    selectedAction = null;
    checkOutcomeOrAdvance();
    return;
  }

  let dmg = attacker.atk;
  if (attacker.id === 'giant') {
    if (mode === 'blood' && attacker.blood > 0) {
      const bonus = BLOOD_TIERS[Math.min(4, attacker.blood)] || 0;
      dmg += bonus;
      log(`${attacker.name} spent ${attacker.blood} Blood for +${bonus} DMG!`);
      attacker.blood = 0;
    } else {
      attacker.blood = Math.min(4, attacker.blood + 1);
    }
  }
  if (attacker.id === 'cyborg') { cyBatGain(attacker, 1, log); }
    
    dmg = cySplitDmg(target, dmg, [...match.player, ...match.enemy], (u, n) => { u.hp = Math.max(0, u.hp - n); return n; });
  
  log(`${attacker.name} hit ${target.name} for ${dmg} DMG.`);

  if (target.isKing) {
    match.kingStreak += 1;
    if (match.kingStreak >= 4) {
      target.hp = Math.min(target.maxHp, target.hp + 50);
      const myKing = match.player.find((f) => f.isKing && f.hp > 0);
      if (myKing) myKing.hp = Math.max(0, myKing.hp - 25);
      log('4th+ consecutive hit on enemy King! Enemy King +50 HP, your King -25 HP.');
    }
  } else {
    match.kingStreak = 0;
  }

  if (attacker.id === 'vampire_lord' && dmg > 0) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + 10);
    log('Vampire Lord siphoned +10 HP.');
  }
  if (attacker.id === 'eraser_monk') {
    const myKing = match.player.find((f) => f.isKing && f.hp > 0);
    if (myKing) {
      myKing.hp = Math.min(myKing.maxHp, myKing.hp + 15);
      log('Eraser Monk healed Paper King +15 HP.');
    }
  }

  selectedAction = null;
  checkOutcomeOrAdvance();
}

function tickBurnForSide(list) {
  list.forEach((u) => {
    if (u.hp > 0 && u.statuses && u.statuses.burn > 0) {
      u.hp = Math.max(0, u.hp - 5);
      u.statuses.burn -= 1;
      log(`${u.name} took 5 Burn damage (${u.statuses.burn} rounds left).`);
    }
  });
}

function checkOutcomeOrAdvance() {
  const myKing = match.player.find((f) => f.isKing);
  if (myKing && myKing.hp <= 0) {
    document.getElementById('koModal').classList.add('open');
    sendBattleSync(false);
    renderBattle();
    return;
  }
  const enemyKing = match.enemy.find((f) => f.isKing);
  const enemiesAlive = match.enemy.some((f) => f.hp > 0);
  if (match.enemy.length > 0 && ((enemyKing && enemyKing.hp <= 0) || !enemiesAlive)) {
    addWins(1);
    endMatch(true);
    return;
  }

  nextTurn();
}

function continueMatch() {
  const myKing = match.player.find((f) => f.isKing);
  if (myKing) myKing.hp = 100;
  match.kingStreak = 0;
  document.getElementById('koModal').classList.remove('open');
  log('Leader continued with 100 HP!'); 
  nextTurn();
}

function endMatch(won) {
  match.over = true;
  if (!match.online && typeof recordPaperAiOutcome === 'function') {
    recordPaperAiOutcome(match.player, !won);
  }
  document.getElementById('koModal').classList.remove('open');
  log(won ? 'Victory! +1 Win recorded.' : 'Defeat. Match ended.');
  sendBattleSync(false);
  renderAll();
}

function nextTurn() {
  const sideList = match.turnSide === 'player' ? match.player : match.enemy;
  for (let i = match.turnIndex + 1; i < sideList.length; i++) {
    if (sideList[i].hp > 0) {
      match.turnIndex = i;
      sendBattleSync(false);
      renderBattle();
      return;
    }
  }
  match.turnSide = match.turnSide === 'player' ? 'enemy' : 'player';
  match.turnIndex = 0;
  const nextList = match.turnSide === 'player' ? match.player : match.enemy;
  tickBurnForSide(nextList);

  const firstAlive = nextList.findIndex((f) => f.hp > 0);
  if (firstAlive === -1) {
    checkOutcomeOrAdvance();
    return;
  }
  match.turnIndex = firstAlive;
  sendBattleSync(true);
  renderBattle();

  if (!match.online && match.turnSide === 'enemy' && !match.over) {
    setTimeout(runEnemyStep, 350);
  }

}
function runEnemyStep() {
  if (!match || match.over || match.turnSide !== 'enemy' || match.online) return;
  const attacker = match.enemy[match.turnIndex];
  if (!attacker || attacker.hp <= 0) {
    nextTurn();
    return;
  }

  assignCopiedAbilities(attacker);
  attacker.statuses = attacker.statuses || { burn: 0, freeze: 0, confused: false };

  if (attacker.statuses.freeze > 0) {
    attacker.statuses.freeze -= 1;
    log(`${attacker.name} is Frozen and cannot act (${attacker.statuses.freeze} rounds left).`);
    nextTurn();
    return;
  }

  if (attacker.statuses.confused) {
    const rpsChoices = ['rock', 'paper', 'scissors'];
    const playerChoice = typeof window.prompt === 'function'
      ? (window.prompt('Enemy is Confused! Pick Rock, Paper, or Scissors to disrupt its attack:', 'rock') || 'rock').toLowerCase().trim()
      : 'rock';
    const enemyChoice = rpsChoices[Math.floor(Math.random() * rpsChoices.length)];
    const wins =
      (playerChoice === 'rock' && enemyChoice === 'scissors') ||
      (playerChoice === 'paper' && enemyChoice === 'rock') ||
      (playerChoice === 'scissors' && enemyChoice === 'paper');

    attacker.statuses.confused = false;
    if (wins) {
      log(`Confusion RPS: You (${playerChoice}) beat ${attacker.name} (${enemyChoice})! ${attacker.name} missed its turn.`);
      nextTurn();
      return;
    }
    log(`Confusion RPS: ${attacker.name} (${enemyChoice}) beat you (${playerChoice})! ${attacker.name} attacks.`);
  }

  const alivePlayers = match.player.filter((f) => f.hp > 0);
  if (!alivePlayers.length) {
    checkOutcomeOrAdvance();
    return;
  }

  const chosenAttacker =
    typeof window.choosePaperAiAttacker === 'function'
      ? window.choosePaperAiAttacker(match, attacker)
      : attacker;
  const activeEnemy = chosenAttacker && chosenAttacker.hp > 0 ? chosenAttacker : attacker;

  const target =
    typeof window.choosePaperAiTarget === 'function'
      ? window.choosePaperAiTarget(match, activeEnemy, alivePlayers)
      : alivePlayers[0];

  const chosenTarget = target && target.hp > 0 ? target : alivePlayers[0];
  let dmg = activeEnemy.atk;
  if (activeEnemy.id === 'giant') {
    activeEnemy.blood = Math.min(4, (activeEnemy.blood || 0) + 1);
  }

  chosenTarget.hp = Math.max(0, chosenTarget.hp - dmg);
  log(`Enemy ${activeEnemy.name} hit ${chosenTarget.name} for ${dmg} DMG.`);

  if (activeEnemy.id === 'vampire_lord' && dmg > 0) {
    activeEnemy.hp = Math.min(activeEnemy.maxHp, activeEnemy.hp + 10);
    log(`Enemy ${activeEnemy.name} siphoned +10 HP.`);
  }
  if (activeEnemy.id === 'eraser_monk') {
    const eKing = match.enemy.find((f) => f.isKing && f.hp > 0);
    if (eKing) {
      eKing.hp = Math.min(eKing.maxHp, eKing.hp + 15);
      log(`Enemy ${activeEnemy.name} healed ${eKing.name} +15 HP.`);
    }
  }

  if (typeof window.recordPaperAiOutcome === 'function') {
    window.recordPaperAiOutcome(match, activeEnemy, chosenTarget, dmg);
  }

  checkOutcomeOrAdvance();
}




// Confusion 2/3 Rock-Paper-Scissors Mini-Game
function startConfusionMiniGame(unit, onWin, onLose) {
  confusionSession = { unit, round: 1, wins: 0, losses: 0, onWin, onLose };
  document.getElementById('confusionTitle').textContent = `${unit.name} is Confused!`;
  document.getElementById('confusionScore').textContent = 'Round 1 of 3 • Wins: 0 | Losses: 0';
  document.getElementById('confusionRoundLog').textContent = 'Win 2 out of 3 rounds to act!';
  document.getElementById('confusionMiniModal').classList.add('open');
}

function pickConfusionMove(playerMove) {
  if (!confusionSession) return;
  const moves = ['Rock', 'Paper', 'Scissors'];
  const aiMove = moves[Math.floor(Math.random() * moves.length)];
  let outcome = 'tie';
  if (
    (playerMove === 'Rock' && aiMove === 'Scissors') ||
    (playerMove === 'Paper' && aiMove === 'Rock') ||
    (playerMove === 'Scissors' && aiMove === 'Paper')
  ) outcome = 'win';
  else if (playerMove !== aiMove) outcome = 'lose';

  if (outcome === 'win') confusionSession.wins += 1;
  if (outcome === 'lose') confusionSession.losses += 1;

  document.getElementById('confusionRoundLog').textContent =
    `You chose ${playerMove} vs. Mind-Fog ${aiMove} → ${outcome.toUpperCase()}.`;

  if (confusionSession.wins >= 2 || confusionSession.losses >= 2 || confusionSession.round >= 3) {
    const won = confusionSession.wins > confusionSession.losses;
    const { unit, onWin, onLose } = confusionSession;
    unit.statuses.confused = false;
    confusionSession = null;
    document.getElementById('confusionMiniModal').classList.remove('open');
    if (won) {
      log(`${unit.name} won the Confusion mini-game and acts!`);
      if (onWin) onWin();
    } else {
      log(`${unit.name} lost the Confusion mini-game and wasted their turn!`);
      if (onLose) onLose();
    }
    return;
  }

  confusionSession.round += 1;
  document.getElementById('confusionScore').textContent =
    `Round ${confusionSession.round} of 3 • Wins: ${confusionSession.wins} | Losses: ${confusionSession.losses}`;
}

// PeerJS Online 1v1 Room + Live HP + Chat
function setupConnectionHandlers(connection) {
  conn = connection;
  conn.on('open', () => {
    document.getElementById('roomPill').textContent = `Room: ${activeRoomCode} (Connected!)`;
    appendChatLine('System', 'Connected! Live HP and room chat are active.');
    if (match && match.online) sendBattleSync(false);
  });
  conn.on('data', (data) => {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'chat_msg') {
      appendChatLine(data.sender || 'Friend', data.text);
    } else if (data.type === 'battle_sync') {
      applyRemoteBattleSync(data);
    }
  });
  conn.on('close', () => {
    document.getElementById('roomPill').textContent = `Room: ${activeRoomCode} (Disconnected)`;
    appendChatLine('System', 'Opponent disconnected.');
  });
}

function createOnlineRoom() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  activeRoomCode = code;
  myRole = 'host';
  document.getElementById('roomInput').value = code;
  document.getElementById('roomPill').textContent = `Room: ${code} (Waiting...)`;
  if (peer) peer.destroy();
  peer = new Peer('pgn-room-' + code);
  peer.on('open', () => appendChatLine('System', `Room ${code} created! Share code ${code} with your friend.`));
  peer.on('connection', (incoming) => setupConnectionHandlers(incoming));
}

function joinOnlineRoom() {
  const code = document.getElementById('roomInput').value.trim().toUpperCase();
  if (code.length !== 4) return;
  activeRoomCode = code;
  myRole = 'guest';
  document.getElementById('roomPill').textContent = `Room: ${code} (Joining...)`;
  if (peer) peer.destroy();
  peer = new Peer();
  peer.on('open', () => setupConnectionHandlers(peer.connect('pgn-room-' + code)));
}

function sendOnlineChat() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  appendChatLine('You', text);
  if (conn && conn.open) conn.send({ type: 'chat_msg', sender: 'Friend', text });
  input.value = '';
}

function appendChatLine(sender, text) {
  const box = document.getElementById('chatBox');
  if (!box) return;
  box.innerHTML += `<div><strong>${sender}:</strong> ${text}</div>`;
  box.scrollTop = box.scrollHeight;
}

function sendBattleSync(passTurnToOpponent) {
  if (!conn || !conn.open || !match || !match.online) return;
  conn.send({
    type: 'battle_sync',
    mySquad: match.player.map((u) => ({ ...u })),
    updatedOpponent: match.enemy.map((u) => ({ ...u })),
    passTurn: Boolean(passTurnToOpponent),
    latestLog: match.logs[0] || ''
  });
}

function applyRemoteBattleSync(data) {
  if (!match) {
    const player = squad.map((id, i) => makeFighter(id, myRole || 'p', i));
    match = { online: true, player, enemy: [], turnSide: 'player', turnIndex: 0, kingStreak: 0, over: false, logs: [] };
    switchTab('battle');
  }
  if (Array.isArray(data.mySquad)) {
    match.enemy = data.mySquad.map((u) => ({ ...u }));
  }
  if (Array.isArray(data.updatedOpponent) && data.updatedOpponent.length > 0) {
    match.player = data.updatedOpponent.map((u) => ({ ...u }));
  }
  if (data.passTurn) {
    match.turnSide = 'player';
    const firstAlive = match.player.findIndex((f) => f.hp > 0);
    match.turnIndex = firstAlive === -1 ? 0 : firstAlive;
  }
  if (data.latestLog && match.logs[0] !== data.latestLog) {
    match.logs.unshift(data.latestLog);
  }
  renderBattle();
}

function copyDiscordLink() {
  const link = document.getElementById('discordInput').value.trim();
  if (link && navigator.clipboard) navigator.clipboard.writeText(link);
}

 function renderBattle() {
  if (!match) return;
  const active = getActiveFighter();
  const canInteractEnemy = !match.over && match.turnSide === 'player' && active && active.hp > 0;

  document.getElementById('turnTitle').textContent = match.over
    ? 'Match Finished'
    : `${match.turnSide === 'player' ? 'Your' : 'Opponent'} Turn`;
  document.getElementById('turnStatus').textContent = active
    ? `Active: ${active.name} (${active.hp}/${active.maxHp} HP | ${active.atk} ATK)`
    : 'Waiting for opponent squad...';

  const drawSide = (list, elId, isEnemy) => {
    document.getElementById(elId).innerHTML = list.map((f) => {
      const pct = Math.max(0, Math.min(100, Math.round((f.hp / f.maxHp) * 100)));
      const isAct = active && active.uid === f.uid && f.hp > 0;
      const clickableEnemy = isEnemy && canInteractEnemy && f.hp > 0;
      const clickablePlayer = !isEnemy && canInteractEnemy && f.hp > 0;
      const isCyborgFriendlyMode =
  active &&
  active.id === 'cyborg' &&
  ['bt_link', 'bt_take', 'bt_give', 'battery_heal'].includes(selectedAction);

const cardStyle = clickableEnemy
  ? `style="cursor:pointer;outline:${selectedAction ? '2px dashed #e57373' : 'none'};"`
  : (clickablePlayer && isCyborgFriendlyMode)
  ? `style="cursor:pointer;outline:2px dashed #64b5f6;"`
  : clickablePlayer
  ? `style="cursor:pointer;outline:${isAct ? '2px solid #81c784' : 'none'};"`
  : '';

const cardClick = clickableEnemy
  ? `onclick="onEnemyCardClick('${f.uid}')"`
  : (clickablePlayer && isCyborgFriendlyMode)
  ? `onclick="onEnemyCardClick('${f.uid}')"`
  : clickablePlayer
  ? `onclick="selectAttackerByUid('${f.uid}')"`
  : '';

const tags = [];
if (f.statuses?.burn > 0) tags.push(`<span class="tag burn">Burn ${f.statuses.burn}r</span>`);
if (f.statuses?.freeze > 0) tags.push(`<span class="tag freeze">Freeze ${f.statuses.freeze}r</span>`);
if (f.statuses?.confused) tags.push(`<span class="tag confused">Confused</span>`);
if (f.id === 'giant') tags.push(`<span class="tag">Blood ${f.blood || 0}/4</span>`);
if (f.linkedUid) tags.push(`<span class="tag">Linked</span>`);

return `
  
        <div class="fighter-card ${isAct ? 'active' : ''} ${f.hp <= 0 ? 'ko' : ''}" ${cardStyle} ${cardClick}>
          <div><strong>${f.name}</strong> <span class="muted">[${f.role}]</span></div>
          <div class="hp-bar"><div class="hp-fill ${isEnemy ? 'enemy' : ''}" style="width:${pct}%"></div></div>
          <div class="muted">${f.hp} / ${f.maxHp} HP • ${f.atk} ATK</div>
          <div class="status-row">${tags.join('')}</div>
        </div>
      `;
    }).join('');
  };

  drawSide(match.player, 'playerTeam', false);
  drawSide(match.enemy, 'enemyTeam', true);

  const actionRow = document.getElementById('actionRow');
  const targetRow = document.getElementById('targetRow');
  if (!canInteractEnemy) {
    actionRow.innerHTML = '';
    targetRow.innerHTML = '';
  } else {
    const buttons = [
      `<button class="btn-small ${selectedAction === 'atk' ? 'active-tab' : ''}" onclick="selectAction('atk')">Attack (${active.atk})</button>`
    ];
    if (active.id === 'spellbook_guy') {
      buttons.push(
        `<button class="btn-small ${selectedAction === 'burn' ? 'active-tab' : ''}" onclick="selectAction('burn')">Burn Spell</button>`,
        `<button class="btn-small ${selectedAction === 'freeze' ? 'active-tab' : ''}" onclick="selectAction('freeze')">Freeze Spell</button>`,
        `<button class="btn-small ${selectedAction === 'confusion' ? 'active-tab' : ''}" onclick="selectAction('confusion')">Confusion Spell</button>`
      );
    }
    if (active.id === 'giant' && active.blood > 0) {
      const bonus = BLOOD_TIERS[Math.min(4, active.blood)] || 0;
      buttons.push(
        `<button class="btn-small btn-red ${selectedAction === 'blood' ? 'active-tab' : ''}" onclick="selectAction('blood')">Spend ${active.blood} Blood (+${bonus} DMG)</button>`
      );
    }
        if (active && active.id === 'cyborg') {
      const cyborgMoves = [
        { mode: 'bt_link', label: 'BT Link' },
        { mode: 'bt_take', label: 'BT Take HP' },
        { mode: 'bt_give', label: 'BT Give DMG' },
        { mode: 'battery_heal', label: 'Battery Heal' }
      ];
      cyborgMoves.forEach((m) => {
        buttons.push(
          `<button class="btn-small ${selectedAction === m.mode ? 'active-tab' : ''}" onclick="selectAction('${m.mode}')">${m.label}</button>`
        );
      });
        }
    actionRow.innerHTML = buttons.join('');
        const aliveEnemies = match.enemy.filter((f) => f.hp > 0);
        const isCyborgFriendlyTarget =
      active &&
      active.id === 'cyborg' &&
      ['bt_link', 'bt_take', 'bt_give', 'battery_heal'].includes(selectedAction);
    
      

    const targetPool = isCyborgFriendlyTarget
      ? [...match.player.filter((f) => f.hp > 0), ...aliveEnemies]
      : aliveEnemies;

    targetRow.innerHTML = targetPool
      .map((f) => `<button class="btn-small" onclick="onEnemyCardClick('${f.uid}')">Target: ${f.name} (${f.hp}/${f.maxHp} HP)</button>`)
      .join('');
                                      
  }

  document.getElementById('battleLog').innerHTML = match.logs.map((entry) => `<div>• ${entry}</div>`).join('');
}

function renderAll() {
  document.getElementById('winsPill').textContent = `Wins: ${wins} / 50`;
  document.getElementById('adminPill').textContent = `Admin: ${admin ? 'Unlocked' : 'Locked'}`;
  document.getElementById('slotsPill').textContent = `Slots: ${usedSlots()} / 5`;

  document.getElementById('selectedLineup').textContent = squad
    .map((id) => ROSTER[id]?.name || id)
    .join(', ');

  document.getElementById('draftGrid').innerHTML = Object.values(ROSTER).map((u) => {
    const inSquad = squad.includes(u.id);
    const unlocked = isUnlocked(u);
    const allowed = inSquad || canDraft(u.id);
    const label = u.id === 'paper_king'
      ? 'Leader'
      : inSquad
      ? 'Remove'
      : !unlocked
      ? (u.adminOnly ? 'Admin Only' : `${u.winsReq} Wins`)
      : allowed
      ? 'Add'
      : 'Slots Full';

    return `
      <div class="unit-card">
        <div><strong>${u.name}</strong> <span class="muted">[${u.role}]</span></div>
        <div class="muted">HP ${u.hp} | ATK ${u.atk} | ${u.slots} slot${u.slots > 1 ? 's' : ''}</div>
        <div class="muted" style="margin:6px 0;">${u.desc}</div>
        <button ${!allowed || u.id === 'paper_king' ? 'disabled' : ''} onclick="toggleDraft('${u.id}')">${label}</button>
      </div>
    `;
  }).join('');

  document.getElementById('codexGrid').innerHTML = Object.values(ROSTER).map((u) => `
    <div class="unit-card">
      <div><strong>${u.name}</strong> <span class="muted">[${u.role}]</span></div>
      <div class="muted">HP ${u.hp} | ATK ${u.atk} | Slots ${u.slots}</div>
      <div class="muted" style="margin-top:6px;">${u.desc}</div>
    </div>
  `).join('');
}

renderAll();
function enhancePaperGameFeatures() {
  if (typeof window.choosePaperAiAttacker !== 'function') {
    window.choosePaperAiAttacker = function choosePaperAiAttacker(_match, defaultAttacker) {
      return defaultAttacker;
    };
  }

  if (typeof window.choosePaperAiTarget !== 'function') {
    window.choosePaperAiTarget = function choosePaperAiTarget(_match, _attacker, alivePlayers) {
      if (!Array.isArray(alivePlayers) || !alivePlayers.length) return null;
      const king = alivePlayers.find((f) => f && f.isKing && f.hp > 0);
      if (king && Math.random() < 0.4) return king;
      return alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
    };
  }

  if (typeof window.recordPaperAiOutcome !== 'function') {
    window.recordPaperAiOutcome = function recordPaperAiOutcome() {};
  }
}

enhancePaperGameFeatures();
    function initPaperDevPanel() {
  if (document.getElementById('paperDevPanel')) return;

  const panel = document.createElement('div');
  panel.id = 'paperDevPanel';
  panel.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:9999;background:rgba(15,15,20,0.92);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:8px 10px;font-family:sans-serif;font-size:12px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;';

  const label = document.createElement('span');
  label.textContent = 'DEV';
  label.style.fontWeight = '700';
  panel.appendChild(label);

  function addBtn(text, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.style.cssText =
      'background:#2b2b38;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:5px;padding:4px 8px;cursor:pointer;font-size:11px;';
    btn.addEventListener('click', onClick);
    panel.appendChild(btn);
  }

  addBtn('Heal +50', () => {
    if (!match) return;
    match.player.forEach((f) => {
      if (f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + 50);
    });
    log('DEV: Healed active player units +50 HP.');
    renderBattle();
  });

  addBtn('Burn Enemy', () => {
    if (!match) return;
    const target = match.enemy.find((f) => f.hp > 0);
    if (!target) return;
    target.statuses = target.statuses || { burn: 0, freeze: 0, confused: false };
    target.statuses.burn = (target.statuses.burn || 0) + 2;
    log(`DEV: Applied 2 Burn to ${target.name}.`);
    renderBattle();
  });

  addBtn('Freeze Enemy', () => {
    if (!match) return;
    const target = match.enemy.find((f) => f.hp > 0);
    if (!target) return;
    target.statuses = target.statuses || { burn: 0, freeze: 0, confused: false };
    target.statuses.freeze = (target.statuses.freeze || 0) + 1;
    log(`DEV: Applied 1 Freeze to ${target.name}.`);
    renderBattle();
  });

  addBtn('Confuse Enemy', () => {
    if (!match) return;
    const target = match.enemy.find((f) => f.hp > 0);
    if (!target) return;
    target.statuses = target.statuses || { burn: 0, freeze: 0, confused: false };
    target.statuses.confused = true;
    log(`DEV: Confused ${target.name}.`);
    renderBattle();
  });

  addBtn('Hide', () => {
    panel.style.display = 'none';
  });

  document.body.appendChild(panel);
}

try {
  if (typeof enhancePaperGameFeatures === 'function') {
    enhancePaperGameFeatures();
  }
  if (typeof renderAll === 'function') {
    renderAll();
  }
  if (typeof initPaperDevPanel === 'function') {
    initPaperDevPanel();
  }
} catch (err) {
  console.error(err);
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;inset:12px;z-index:99999;background:#1b1b1b;color:#ff6b6b;padding:14px;overflow:auto;white-space:pre-wrap;font-size:13px;';
  box.textContent = 'Startup error: ' + (err && err.stack ? err.stack : err);
  (document.body || document.documentElement).appendChild(box);
}

          
