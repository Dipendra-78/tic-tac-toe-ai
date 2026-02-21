// ═══════════════════════════════════════════════════════════
//  Tic Tac Toe — Next Level  |  game.js
// ═══════════════════════════════════════════════════════════

// ── State ────────────────────────────────────────────────────────────────────
let board, currentPlayer, gameOver, mode, difficulty;
let scores    = { X: 0, O: 0, draw: 0 };
let selectedMode = 'ai';
let selectedDiff = 'medium';
let aiThinking   = false;

// ── Win lines ─────────────────────────────────────────────────────────────────
const LINES = [
  [0,1,2],[3,4,5],[6,7,8],   // rows
  [0,3,6],[1,4,7],[2,5,8],   // cols
  [0,4,8],[2,4,6]            // diagonals
];

// ── Menu toggle buttons ───────────────────────────────────────────────────────
document.querySelectorAll('#modeGroup .toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#modeGroup .toggle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMode = btn.dataset.mode;
    document.getElementById('diffGroup').style.display = selectedMode === 'ai' ? '' : 'none';
  });
});

document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedDiff = btn.dataset.diff;
  });
});

// ── Start game ────────────────────────────────────────────────────────────────
function startGame() {
  mode       = selectedMode;
  difficulty = selectedDiff;
  board      = Array(9).fill('');
  currentPlayer = 'X';
  gameOver   = false;
  aiThinking = false;

  // Player name labels
  document.getElementById('xName').textContent = mode === 'two' ? 'Player X' : 'You (X)';
  document.getElementById('oName').textContent = mode === 'two' ? 'Player O'
    : (difficulty === 'hard' ? '💀 AI' : '🤖 AI');

  // Difficulty badge
  const badge = document.getElementById('diffBadge');
  if (mode === 'ai') {
    badge.className   = 'diff-badge ' + difficulty;
    badge.textContent = difficulty.toUpperCase() + ' MODE';
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  document.getElementById('menu').classList.add('hidden');
  document.getElementById('game').classList.remove('hidden');

  updateScoreDisplay();
  renderBoard();
  setStatus('Your turn');
  updateTurnHighlight();
}

// ── Return to menu ────────────────────────────────────────────────────────────
function goMenu() {
  document.getElementById('game').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  scores = { X: 0, O: 0, draw: 0 };
}

// ── Render board ──────────────────────────────────────────────────────────────
function renderBoard(winningCells = []) {
  const boardEl = document.getElementById('board');
  boardEl.innerHTML = '';

  board.forEach((val, i) => {
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (val === 'X') cell.classList.add('x-mark', 'taken');
    if (val === 'O') cell.classList.add('o-mark', 'taken');
    if (winningCells.includes(i)) cell.classList.add('winner-cell');
    if (gameOver) cell.classList.add('game-ended');
    cell.textContent = val;
    cell.addEventListener('click', () => handleClick(i));
    boardEl.appendChild(cell);
  });
}

// ── Handle player click ───────────────────────────────────────────────────────
function handleClick(index) {
  if (board[index] || gameOver || aiThinking) return;

  board[index] = currentPlayer;
  renderBoard();

  const result = checkWinner();
  if (result) { endGame(result); return; }

  if (mode === 'two') {
    // Two-player: just switch turns
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    setStatus(`Player ${currentPlayer}'s turn`);
    updateTurnHighlight();
  } else {
    // vs AI: trigger AI move after short delay
    currentPlayer = 'O';
    updateTurnHighlight();
    aiThinking = true;
    setStatus(
      `<span class="thinking">🤖 AI is thinking
        <div class="thinking-dots"><span></span><span></span><span></span></div>
      </span>`
    );

    setTimeout(() => {
      const move = getAIMove();
      board[move] = 'O';
      aiThinking  = false;
      currentPlayer = 'X';
      renderBoard();
      const r = checkWinner();
      if (r) { endGame(r); return; }
      setStatus('Your turn');
      updateTurnHighlight();
    }, getAIDelay());
  }
}

// ── AI delay (feels realistic) ────────────────────────────────────────────────
function getAIDelay() {
  if (difficulty === 'easy')   return 300  + Math.random() * 300;
  if (difficulty === 'medium') return 400  + Math.random() * 400;
  return 550 + Math.random() * 450; // hard: longer "thinking" pause
}

// ═════════════════════════════════════════════════════════════
//  AI LOGIC
// ═════════════════════════════════════════════════════════════

function getAIMove() {
  if (difficulty === 'easy')   return easyMove();
  if (difficulty === 'medium') return mediumMove();
  return hardMove();
}

// ── EASY: Mostly random, rarely strategic ─────────────────────────────────────
function easyMove() {
  if (Math.random() < 0.25) {
    const win   = findWin('O'); if (win   !== null) return win;
    const block = findWin('X'); if (block !== null) return block;
  }
  return randomEmpty();
}

// ── MEDIUM: Smart but makes occasional mistakes ───────────────────────────────
function mediumMove() {
  // 1. Take a winning move immediately
  const win = findWin('O');
  if (win !== null) return win;

  // 2. Block player's winning move
  const block = findWin('X');
  if (block !== null) return block;

  // 3. ~15% random mistake to stay beatable
  if (Math.random() < 0.15) return randomEmpty();

  // 4. Create a fork (two ways to win at once)
  const fork = findFork('O');
  if (fork !== null) return fork;

  // 5. Block player's fork
  const blockFork = findFork('X');
  if (blockFork !== null) return blockFork;

  // 6. Strategic positional play
  return strategicMove();
}

// ── HARD: Perfect minimax + alpha-beta. Unbeatable. ───────────────────────────
function hardMove() {
  let bestScore = -Infinity;
  let bestMove  = null;
  const order   = [4, 0, 2, 6, 8, 1, 3, 5, 7]; // center → corners → edges

  for (const i of order) {
    if (!board[i]) {
      board[i] = 'O';
      const score = minimax(board, 0, false, -Infinity, Infinity);
      board[i] = '';
      if (score > bestScore) { bestScore = score; bestMove = i; }
    }
  }
  return bestMove;
}

// Minimax with alpha-beta pruning
function minimax(b, depth, isMax, alpha, beta) {
  const result = checkWinnerOn(b);
  if (result === 'O')    return 10 - depth;
  if (result === 'X')    return depth - 10;
  if (result === 'draw') return 0;

  const order = [4, 0, 2, 6, 8, 1, 3, 5, 7];

  if (isMax) {
    let best = -Infinity;
    for (const i of order) {
      if (!b[i]) {
        b[i]  = 'O';
        best  = Math.max(best, minimax(b, depth + 1, false, alpha, beta));
        b[i]  = '';
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break; // prune
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (const i of order) {
      if (!b[i]) {
        b[i]  = 'X';
        best  = Math.min(best, minimax(b, depth + 1, true, alpha, beta));
        b[i]  = '';
        beta  = Math.min(beta, best);
        if (beta <= alpha) break; // prune
      }
    }
    return best;
  }
}

// ── Find an immediate winning move for player ─────────────────────────────────
function findWin(player) {
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = player;
      const w = checkWinnerOn(board);
      board[i] = '';
      if (w === player) return i;
    }
  }
  return null;
}

// ── Find a fork (≥2 ways to win simultaneously) ───────────────────────────────
function findFork(player) {
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = player;
      let wins = 0;
      for (let j = 0; j < 9; j++) {
        if (!board[j]) {
          board[j] = player;
          if (checkWinnerOn(board) === player) wins++;
          board[j] = '';
        }
      }
      board[i] = '';
      if (wins >= 2) return i;
    }
  }
  return null;
}

// ── Preferred positional move ─────────────────────────────────────────────────
function strategicMove() {
  // Center first
  if (!board[4]) return 4;

  // Opposite corner to player
  for (const [a, b] of [[0,8],[2,6]]) {
    if (board[a] === 'X' && !board[b]) return b;
    if (board[b] === 'X' && !board[a]) return a;
  }

  // Any empty corner
  const corners = [0,2,6,8].filter(i => !board[i]);
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];

  // Fallback: random
  return randomEmpty();
}

// ── Pick a random empty cell ──────────────────────────────────────────────────
function randomEmpty() {
  const empty = board.map((v,i) => v ? null : i).filter(v => v !== null);
  return empty[Math.floor(Math.random() * empty.length)];
}

// ═════════════════════════════════════════════════════════════
//  WIN DETECTION
// ═════════════════════════════════════════════════════════════

// Returns 'X' | 'O' | 'draw' | null  (operates on any board array)
function checkWinnerOn(b) {
  for (const [a,c,d] of LINES) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  if (b.every(v => v)) return 'draw';
  return null;
}

// Returns { winner, line } or null (operates on global board)
function checkWinner() {
  for (const line of LINES) {
    const [a,b,c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every(v => v)) return { winner: 'draw', line: [] };
  return null;
}

// ═════════════════════════════════════════════════════════════
//  END GAME
// ═════════════════════════════════════════════════════════════

function endGame(result) {
  gameOver = true;
  renderBoard(result.line);

  if (result.winner === 'draw') {
    scores.draw++;
    setStatus("🤝 It's a Draw!");

  } else if (result.winner === 'X') {
    scores.X++;
    setStatus(mode === 'ai' ? '🎉 You Won! Impressive!' : '🎉 Player X Wins!');

  } else {
    scores.O++;
    const msg = mode === 'ai'
      ? (difficulty === 'hard' ? '💀 AI Wins! Unbeatable.' : '🤖 AI Wins!')
      : '🎉 Player O Wins!';
    setStatus(msg);
  }

  updateScoreDisplay();
  updateTurnHighlight(true);
}

// ═════════════════════════════════════════════════════════════
//  UI HELPERS
// ═════════════════════════════════════════════════════════════

function setStatus(html) {
  document.getElementById('statusBar').innerHTML = html;
}

function updateTurnHighlight(clear = false) {
  document.getElementById('xCard').classList.remove('active-turn');
  document.getElementById('oCard').classList.remove('active-turn');
  if (!clear && !gameOver) {
    const id = currentPlayer === 'X' ? 'xCard' : 'oCard';
    document.getElementById(id).classList.add('active-turn');
  }
}

function updateScoreDisplay() {
  document.getElementById('xScore').textContent   = scores.X;
  document.getElementById('oScore').textContent   = scores.O;
  document.getElementById('drawCount').textContent = scores.draw;
}

// ── Restart (keep scores) ─────────────────────────────────────────────────────
function resetGame() {
  board         = Array(9).fill('');
  currentPlayer = 'X';
  gameOver      = false;
  aiThinking    = false;
  renderBoard();
  setStatus('Your turn');
  updateTurnHighlight();
}