let state = {
  mode: '2P',
  qtr: 1,
  possession: 'Home',
  score: { Home: 0, Away: 0 },
  playsLeft: { Home: 2, Away: 2 },
  ballPos: 20,
  down: 1,
  dist: 10,
  needsKickoff: true,
  needsPAT: false,
  patMode: null,
  gameOver: false,
  isRolling: false
};

const pipSymbols = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function rollD6() {
  return Math.floor(Math.random() * 6) + 1;
}

function getDistToGoal() {
  return (state.possession === 'Home') ? (100 - state.ballPos) : state.ballPos;
}

function getFGTargetInfo() {
  const dist = getDistToGoal();
  if (dist <= 20) return { target: 4, label: 'Short (≥ 4)' };
  if (dist <= 34) return { target: 5, label: 'Medium (≥ 5)' };
  if (dist <= 45) return { target: 7, label: 'Long (≥ 7)' };
  if (dist <= 65) return { target: 9, label: 'Extreme (≥ 9)' };
  return { target: null, label: 'Out of Range' };
}

function getBadgeText(d1, d2, playType) {
  if (playType === 'RUN') {
    if (d1 === 6 && d2 === 6) return 'Breakaway!';
    if (d1 === d2) return 'Stuffed: -2';
    return `Diff: ${Math.abs(d1 - d2)}`;
  } else if (playType === 'LONG') {
    return `Prod: ${d1 * d2}`;
  } else {
    return `Sum: ${d1 + d2}`;
  }
}

function log(msg) {
  const logDiv = document.getElementById('log');
  logDiv.innerHTML = `<div class="log-entry">${msg}</div>` + logDiv.innerHTML;
}

function startGame(mode) {
  state.mode = mode;
  document.getElementById('setup-panel').style.display = 'none';
  document.getElementById('game-panel').style.display = 'block';
  log(`Game started in ${mode === '1P' ? 'Solo vs Automaton' : '2-Player'} mode.`);
  resetQuarterPlays();
  updateUI();
}

function resetQuarterPlays() {
  state.playsLeft.Home = 4;
  state.playsLeft.Away = 4;
}

function setButtonsDisabled(disabled) {
  const buttons = document.querySelectorAll('#action-controls button');
  buttons.forEach(btn => btn.disabled = disabled);
}

function animateDice(finalD1, finalD2, finalYellow, playType, callback) {
  state.isRolling = true;
  setButtonsDisabled(true);

  const die1El = document.getElementById('die1');
  const die2El = document.getElementById('die2');
  const yellowEl = document.getElementById('die-yellow');
  const sumEl = document.getElementById('dice-sum');

  die1El.classList.add('rolling');
  die2El.classList.add('rolling');
  yellowEl.classList.add('rolling');

  let duration = 600;
  let intervalTime = 50;
  let elapsed = 0;

  const timer = setInterval(() => {
    elapsed += intervalTime;
    
    const tempD1 = rollD6();
    const tempD2 = rollD6();
    
    die1El.innerText = pipSymbols[tempD1 - 1];
    die2El.innerText = pipSymbols[tempD2 - 1];
    yellowEl.innerText = pipSymbols[rollD6() - 1];
    sumEl.innerText = getBadgeText(tempD1, tempD2, playType);

    if (elapsed >= duration) {
      clearInterval(timer);
      
      die1El.classList.remove('rolling');
      die2El.classList.remove('rolling');
      yellowEl.classList.remove('rolling');

      die1El.innerText = pipSymbols[finalD1 - 1];
      die2El.innerText = pipSymbols[finalD2 - 1];
      yellowEl.innerText = pipSymbols[finalYellow - 1];
      sumEl.innerText = getBadgeText(finalD1, finalD2, playType);

      state.isRolling = false;
      setButtonsDisabled(false);
      
      callback();
    }
  }, intervalTime);
}

function triggerKickoff() {
  if (state.isRolling) return;
  const d1 = rollD6();
  const d2 = rollD6();
  const yellow = rollD6();

  animateDice(d1, d2, yellow, 'KICKOFF', () => {
    executeKickoffLogic(d1, d2);
  });
}

function executeKickoffLogic(d1, d2) {
  const returnYards = d1 + d2 + 15;
  
  if (state.possession === 'Home') {
    state.ballPos = returnYards;
  } else {
    state.ballPos = 100 - returnYards;
  }
  
  state.down = 1;
  state.dist = 10;
  state.needsKickoff = false;
  
  log(`<b>${state.possession} Kickoff Return:</b> Rolled [${d1},${d2}] for ${returnYards} yards.`);
  updateUI();

  if (state.mode === '1P' && state.possession === 'Away') {
    setTimeout(automatonTurn, 1000);
  }
}

function triggerPunt() {
  if (state.gameOver || state.needsKickoff || state.needsPAT || state.down !== 4 || state.isRolling) return;

  const d1 = rollD6();
  const d2 = rollD6();
  const yellow = rollD6();

  animateDice(d1, d2, yellow, 'PUNT', () => {
    executePuntLogic(d1, d2, yellow);
  });
}

function executePuntLogic(d1, d2, yellowDie) {
  const sum = d1 + d2;
  state.playsLeft[state.possession]--;

  if (yellowDie === 1) {
    if (sum % 2 === 0) {
      log(`<span class="flag-text">YELLOW FLAG! Offense Holding on Punt (-10 yds, Replay 4th Down).</span>`);
      const direction = (state.possession === 'Home') ? -1 : 1;
      state.ballPos += (10 * direction);
    } else {
      log(`<span class="flag-text">YELLOW FLAG! Roughing the Punter (+15 yds, Automatic 1st Down!).</span>`);
      const direction = (state.possession === 'Home') ? 1 : -1;
      state.ballPos += (15 * direction);
      state.down = 1;
      state.dist = 10;
    }
    checkQuarterProgress();
    updateUI();
    return;
  }

  const puntYards = sum * 4 + 10;
  let landingPos = (state.possession === 'Home') ? (state.ballPos + puntYards) : (state.ballPos - puntYards);

  let isTouchback = false;
  if (state.possession === 'Home' && landingPos >= 100) {
    isTouchback = true;
    landingPos = 80;
  } else if (state.possession === 'Away' && landingPos <= 0) {
    isTouchback = true;
    landingPos = 20;
  }

  if (isTouchback) {
    log(`<b>PUNT:</b> Rolled [${d1},${d2}] for ${puntYards} yards. <span class="flag-text">TOUCHBACK!</span> Ball at Opponent 20.`);
  } else {
    log(`<b>PUNT:</b> Rolled [${d1},${d2}] for ${puntYards} yards.`);
  }

  state.ballPos = landingPos;
  switchPossession(false);
  checkQuarterProgress();
  updateUI();

  if (!state.gameOver && state.mode === '1P' && state.possession === 'Away') {
    setTimeout(automatonTurn, 1000);
  }
}

function triggerFG() {
  const fgInfo = getFGTargetInfo();
  if (state.gameOver || state.needsKickoff || state.needsPAT || state.down !== 4 || state.isRolling || fgInfo.target === null) return;

  const d1 = rollD6();
  const d2 = rollD6();
  const yellow = rollD6();

  animateDice(d1, d2, yellow, 'FG', () => {
    executeFGLogic(d1, d2, yellow);
  });
}

function executeFGLogic(d1, d2, yellowDie) {
  const fgInfo = getFGTargetInfo();
  const sum = d1 + d2;
  state.playsLeft[state.possession]--;

  if (yellowDie === 1) {
    if (sum % 2 === 0) {
      log(`<span class="flag-text">YELLOW FLAG! Offense Holding on FG (-10 yds).</span>`);
      const direction = (state.possession === 'Home') ? -1 : 1;
      state.ballPos += (10 * direction);
    } else {
      log(`<span class="flag-text">YELLOW FLAG! Defense Offside on FG (+5 yds, Automatic 1st Down).</span>`);
      const direction = (state.possession === 'Home') ? 1 : -1;
      state.ballPos += (5 * direction);
      state.down = 1;
      state.dist = 10;
    }
    checkQuarterProgress();
    updateUI();
    return;
  }

  if (fgInfo.target === null) {
    log(`<span class="loss-text">FIELD GOAL MISSED!</span> Kick from ${getDistToGoal()} yards is Out of Range (> 65 yds). Turnover at spot.`);
    switchPossession(false);
  } else if (d1 === 1 && d2 === 1) {
    log(`<span class="loss-text">BLOCKED FIELD GOAL on Double 1s! Turnover at spot.</span>`);
    switchPossession(false);
  } else if (sum >= fgInfo.target) {
    log(`<b>FIELD GOAL GOOD!</b> Rolled [${d1},${d2}] (Sum ${sum} ≥ ${fgInfo.target}). +3 Points.`);
    state.score[state.possession] += 3;
    switchPossession(true);
  } else {
    log(`<span class="loss-text">FIELD GOAL MISSED!</span> Rolled [${d1},${d2}] (Sum ${sum} < ${fgInfo.target}). Turnover at spot.`);
    switchPossession(false);
  }

  checkQuarterProgress();
  updateUI();

  if (!state.gameOver && state.mode === '1P' && state.possession === 'Away') {
    setTimeout(automatonTurn, 1000);
  }
}

function triggerPATChoice(choice) {
  if (choice === '1PT') {
    const d1 = rollD6();
    const d2 = rollD6();
    const yellow = rollD6();

    animateDice(d1, d2, yellow, 'PAT', () => {
      executePATKick(d1, d2, yellow);
    });
  } else {
    state.patMode = '2PT';
    log(`<b>${state.possession} attempting 2-Point Conversion!</b> Select an offensive play.`);
    updateUI();
  }
}

function executePATKick(d1, d2, yellowDie) {
  const sum = d1 + d2;
  if (yellowDie === 1 && sum % 2 === 0) {
    log(`<span class="flag-text">YELLOW FLAG! Offense Penalty on Extra Point. Attempt Failed.</span>`);
  } else if (sum >= 4) {
    log(`<b>EXTRA POINT GOOD!</b> Rolled [${d1},${d2}] (Sum ${sum} ≥ 4). +1 Point.`);
    state.score[state.possession] += 1;
  } else {
    log(`<span class="loss-text">EXTRA POINT MISSED!</span> Rolled [${d1},${d2}] (Sum ${sum} < 4). 0 Points.`);
  }

  state.needsPAT = false;
  state.patMode = null;
  switchPossession(true);
  checkQuarterProgress();
  updateUI();

  if (!state.gameOver && state.mode === '1P' && state.possession === 'Away') {
    setTimeout(automatonTurn, 1000);
  }
}

function triggerPlay(playType) {
  if (state.gameOver || state.needsKickoff || (state.needsPAT && !state.patMode) || state.isRolling) return;
  
  const d1 = rollD6();
  const d2 = rollD6();
  const yellow = rollD6();

  animateDice(d1, d2, yellow, playType, () => {
    executePlayLogic(playType, d1, d2, yellow);
  });
}

function executePlayLogic(playType, d1, d2, yellowDie) {
  let yardsGained = 0;
  let turnover = false;
  let isPenalty = false;
  let replayDown = false;
  let desc = "";

  if (yellowDie === 1) {
    isPenalty = true;
    const sum = d1 + d2;
    if (sum % 2 === 0) {
      yardsGained = -10;
      replayDown = true;
      desc = `<span class="flag-text">YELLOW FLAG! Offensive Holding (-10 yds, Replay Down).</span>`;
    } else {
      yardsGained = 10;
      desc = `<span class="flag-text">YELLOW FLAG! Defensive Offside (+10 yds, Automatic 1st Down).</span>`;
    }
  } 
  else {
    if (playType === 'RUN') {
      if (d1 === 6 && d2 === 6) {
        const bonusD6 = rollD6();
        yardsGained = 6 + bonusD6;
        desc = `<b>BREAKAWAY RUN!</b> Double 6s + Bonus D6 [${bonusD6}]: Gained ${yardsGained} yards!`;
      } else if (d1 === d2) {
        yardsGained = -2;
        desc = `<span class="loss-text">RUN STUFFED!</span> Double ${d1}s: Lost 2 yards.`;
      } else {
        yardsGained = Math.abs(d1 - d2);
        desc = `Run Play [${d1},${d2}]: Gained ${yardsGained} yards.`;
      }
    } 
    else if (playType === 'SHORT') {
      if (d1 === 1 && d2 === 1) {
        turnover = true;
        desc = `<span class="loss-text">INTERCEPTION on Double 1s! Turnover!</span>`;
      } else if (d1 === 2 && d2 === 2) {
        yardsGained = -5;
        desc = `<span class="loss-text">SACKED on Double 2s! Lost 5 yards.</span>`;
      } else if (d1 === 6 && d2 === 6) {
        const bonusD6 = rollD6();
        yardsGained = 12 + bonusD6;
        desc = `<b>EXPLOSIVE SHORT PASS!</b> Double 6s + Bonus D6 [${bonusD6}]: Gained ${yardsGained} yards!`;
      } else {
        const sum = d1 + d2;
        if (sum >= 7) {
          yardsGained = sum;
          desc = `Short Pass Completed [${d1},${d2}]: Gained ${yardsGained} yards.`;
        } else {
          desc = `Short Pass Incomplete [${d1},${d2}] (Sum ${sum} < 7). 0 yards.`;
        }
      }
    } 
    else if (playType === 'LONG') {
      if ((d1 === 1 && d2 === 1) || (d1 === 2 && d2 === 2)) {
        turnover = true;
        desc = `<span class="loss-text">INTERCEPTION on Double ${d1}s! Turnover!</span>`;
      } else if ((d1 === 1 && d2 === 2) || (d1 === 2 && d1 === 1)) {
        yardsGained = -5;
        desc = `<span class="loss-text">SACKED on [${d1},${d2}]! Lost 5 yards.</span>`;
      } else {
        const prod = d1 * d2;
        if (prod >= 13) {
          yardsGained = prod;
          desc = `Long Pass Completed [${d1},${d2}]: Gained ${yardsGained} yards!`;
        } else {
          desc = `Long Pass Incomplete [${d1},${d2}] (Product ${prod} < 13). 0 yards.`;
        }
      }
    }
  }

  log(`<b>${state.possession} (${playType}):</b> ${desc}`);

  if (state.patMode === '2PT') {
    if (!turnover && yardsGained >= 2) {
      log(`<b>2-POINT CONVERSION SUCCESSFUL!</b> +2 Points.`);
      state.score[state.possession] += 2;
    } else {
      log(`<span class="loss-text">2-POINT CONVERSION FAILED.</span>`);
    }
    state.needsPAT = false;
    state.patMode = null;
    switchPossession(true);
    checkQuarterProgress();
    updateUI();

    if (!state.gameOver && state.mode === '1P' && state.possession === 'Away') {
      setTimeout(automatonTurn, 1000);
    }
    return;
  }

  state.playsLeft[state.possession]--;

  if (turnover) {
    switchPossession(false);
  } else {
    const direction = (state.possession === 'Home') ? 1 : -1;
    state.ballPos += (yardsGained * direction);

    if (state.ballPos >= 100 && state.possession === 'Home') {
      log(`<b>TOUCHDOWN HOME!</b> +6 Points.`);
      state.score.Home += 6;
      state.needsPAT = true;
    } else if (state.ballPos <= 0 && state.possession === 'Away') {
      log(`<b>TOUCHDOWN AWAY!</b> +6 Points.`);
      state.score.Away += 6;
      state.needsPAT = true;
    } else {
      if (isPenalty && yardsGained > 0) {
        state.down = 1;
        state.dist = 10;
        log(`<i>Automatic First Down from Penalty!</i>`);
      } else if (yardsGained >= state.dist) {
        state.down = 1;
        state.dist = 10;
        log(`<i>First Down achieved!</i>`);
      } else {
        if (!replayDown) {
          state.down++;
        }
        state.dist -= yardsGained;
        if (state.down > 4) {
          log(`<i>Turnover on Downs!</i>`);
          switchPossession(false);
        }
      }
    }
  }

  checkQuarterProgress();
  updateUI();

  if (!state.gameOver && state.mode === '1P' && state.possession === 'Away') {
    setTimeout(automatonTurn, 1000);
  }
}

function automatonTurn() {
  if (state.needsKickoff) {
    triggerKickoff();
    return;
  }

  if (state.needsPAT) {
    if (state.score.Away + 2 === state.score.Home || state.score.Away + 8 === state.score.Home) {
      triggerPATChoice('2PT');
      setTimeout(() => {
        let choice = Math.random() > 0.5 ? 'RUN' : 'SHORT';
        triggerPlay(choice);
      }, 1000);
    } else {
      triggerPATChoice('1PT');
    }
    return;
  }

  const distToGoal = getDistToGoal();

  if (state.down === 4) {
    if (distToGoal <= 45) {
      triggerFG();
    } else {
      triggerPunt();
    }
    return;
  }

  let choice = 'RUN';
  if (state.dist >= 10) {
    choice = Math.random() > 0.4 ? 'LONG' : 'SHORT';
  } else if (state.dist >= 5) {
    choice = Math.random() > 0.3 ? 'SHORT' : 'RUN';
  } else {
    choice = Math.random() > 0.2 ? 'RUN' : 'SHORT';
  }

  triggerPlay(choice);
}

function switchPossession(needsNewKickoff) {
  state.possession = state.possession === 'Home' ? 'Away' : 'Home';
  state.down = 1;
  state.dist = 10;
  state.needsKickoff = needsNewKickoff;
  state.needsPAT = false;
  state.patMode = null;
}

function checkQuarterProgress() {
  if (state.playsLeft.Home <= 0 && state.playsLeft.Away <= 0) {
    if (state.qtr < 4) {
      state.qtr++;
      resetQuarterPlays();
      log(`<b>--- END OF QUARTER ${state.qtr - 1} ---</b>`);
    } else {
      state.gameOver = true;
      log(`<b>=== GAME OVER ===</b> Final Score: Home ${state.score.Home} - Away ${state.score.Away}`);
    }
  }
}

function updateUI() {
  document.getElementById('home-score').innerText = state.score.Home;
  document.getElementById('away-score').innerText = state.score.Away;
  document.getElementById('home-plays').innerText = state.playsLeft.Home;
  document.getElementById('away-plays').innerText = state.playsLeft.Away;
  document.getElementById('qtr-num').innerText = state.qtr;

  const marker = document.getElementById('ball-marker');
  marker.style.left = `${Math.max(0, Math.min(100, state.ballPos))}%`;

  let locText = state.ballPos <= 50 ? `Own ${state.ballPos}` : `Opp ${100 - state.ballPos}`;
  
  if (state.needsPAT) {
    document.getElementById('down-status').innerText = `${state.possession} Touchdown! Select PAT Attempt.`;
  } else if (state.needsKickoff) {
    document.getElementById('down-status').innerText = `${state.possession} Kickoff Pending`;
  } else {
    document.getElementById('down-status').innerText = `${state.possession}'s Ball: Down ${state.down} & ${state.dist} at ${locText}`;
  }

  const fgInfo = getFGTargetInfo();
  const fgBtn = document.getElementById('fg-btn');
  fgBtn.innerText = `Field Goal (${fgInfo.label})`;

  const isFourthDown = (state.down === 4);
  fgBtn.style.display = isFourthDown ? 'inline-block' : 'none';
  fgBtn.disabled = (fgInfo.target === null);

  document.getElementById('punt-btn').style.display = isFourthDown ? 'inline-block' : 'none';

  const isAutoTurn = (state.mode === '1P' && state.possession === 'Away');
  
  document.getElementById('kickoff-controls').style.display = (state.needsKickoff && !isAutoTurn) ? 'block' : 'none';
  document.getElementById('pat-controls').style.display = (state.needsPAT && !state.patMode && !isAutoTurn) ? 'flex' : 'none';
  
  const showPlayControls = (!state.needsKickoff && (!state.needsPAT || state.patMode === '2PT') && !state.gameOver && !isAutoTurn);
  document.getElementById('play-controls').style.display = showPlayControls ? 'flex' : 'none';
}

/* --- MODAL CONTROLS --- */
function openRules() {
  document.getElementById('rules-modal').style.display = 'flex';
}

function closeRules() {
  document.getElementById('rules-modal').style.display = 'none';
}

// Close modal if user taps outside the dialog box
window.addEventListener('click', function(event) {
  const modal = document.getElementById('rules-modal');
  if (event.target === modal) {
    modal.style.display = 'none';
  }
});