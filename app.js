const boardElement = document.querySelector(".board");
const cells = Array.from(document.querySelectorAll(".cell"));
const statusElement = document.getElementById("status");
const resetButton = document.getElementById("reset");

const speechSupported = "speechSynthesis" in window;
const speechState = {
  enabled: speechSupported,
  lastText: "",
  lastSpokenAt: 0,
  introAnnounced: false,
};

const winningLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

let board = Array(9).fill("");
let currentPlayer = "X";
let gameOver = false;

function getSpeakText(target) {
  const explicit = target.getAttribute("data-speak");
  if (explicit) {
    return explicit.trim();
  }

  const ariaLabel = target.getAttribute("aria-label");
  if (ariaLabel) {
    return ariaLabel.trim();
  }

  const labelIds = target.getAttribute("aria-labelledby");
  if (labelIds) {
    const firstId = labelIds.split(" ")[0];
    const labelElement = document.getElementById(firstId);
    if (labelElement && labelElement.textContent) {
      return labelElement.textContent.trim();
    }
  }

  if (target.textContent) {
    return target.textContent.trim();
  }

  return "";
}

function speak(text, { force = false } = {}) {
  if (!speechState.enabled) {
    return;
  }

  const cleaned = text.trim();
  if (!cleaned) {
    return;
  }

  const now = Date.now();
  if (!force && cleaned === speechState.lastText && now - speechState.lastSpokenAt < 700) {
    return;
  }

  speechState.lastText = cleaned;
  speechState.lastSpokenAt = now;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  window.speechSynthesis.speak(utterance);
}

function attachSpeech(target) {
  const handler = () => speak(getSpeakText(target));
  target.addEventListener("pointerenter", handler);
  target.addEventListener("focus", handler);
}

function buildIntroText() {
  const introTargets = [
    document.querySelector("h1"),
    document.getElementById("controls-help"),
  ].filter(Boolean);

  return introTargets
    .map((target) => getSpeakText(target))
    .filter((text) => text.length > 0)
    .join(" ");
}

function speakIntro({ force = false } = {}) {
  if (!speechState.enabled) {
    return;
  }

  if (speechState.introAnnounced && !force) {
    return;
  }

  const introText = buildIntroText();
  if (!introText) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(introText);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  utterance.onstart = () => {
    speechState.introAnnounced = true;
  };
  utterance.onerror = () => {
    speechState.introAnnounced = false;
  };
  window.speechSynthesis.speak(utterance);
}

function setStatus(message) {
  statusElement.textContent = message;
}

function updateAriaLabel(index) {
  const row = Math.floor(index / 3) + 1;
  const col = (index % 3) + 1;
  const value = board[index] === "" ? "empty" : board[index];
  cells[index].setAttribute("aria-label", `Row ${row} Column ${col}, ${value}`);
}

function updateAllLabels() {
  cells.forEach((_, index) => updateAriaLabel(index));
}

function checkWinner() {
  for (const [a, b, c] of winningLines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return null;
}

function handleMove(index) {
  if (gameOver) {
    setStatus("Game over. Press Reset to play again.");
    return;
  }

  if (board[index]) {
    setStatus(`Cell already taken. ${currentPlayer}'s turn.`);
    cells[index].focus();
    return;
  }

  board[index] = currentPlayer;
  cells[index].textContent = currentPlayer;
  cells[index].disabled = true;
  updateAriaLabel(index);

  const winner = checkWinner();
  if (winner) {
    gameOver = true;
    setStatus(`${winner} wins! Press Reset to play again.`);
    cells.forEach((cell) => {
      cell.disabled = true;
    });
    resetButton.focus();
    return;
  }

  if (board.every((value) => value !== "")) {
    gameOver = true;
    setStatus("Draw. Press Reset to play again.");
    resetButton.focus();
    return;
  }

  currentPlayer = currentPlayer === "X" ? "O" : "X";
  setStatus(`${currentPlayer}'s turn.`);
}

function moveFocus(directionKey, index) {
  let row = Math.floor(index / 3);
  let col = index % 3;

  if (directionKey === "ArrowUp") {
    row = Math.max(0, row - 1);
  }
  if (directionKey === "ArrowDown") {
    row = Math.min(2, row + 1);
  }
  if (directionKey === "ArrowLeft") {
    col = Math.max(0, col - 1);
  }
  if (directionKey === "ArrowRight") {
    col = Math.min(2, col + 1);
  }

  const nextIndex = row * 3 + col;
  cells[nextIndex].focus();
}

function resetGame(shouldFocus = true) {
  board = Array(9).fill("");
  currentPlayer = "X";
  gameOver = false;

  cells.forEach((cell, index) => {
    cell.textContent = "";
    cell.disabled = false;
    updateAriaLabel(index);
  });

  setStatus("X's turn. Use arrow keys to move and Enter or Space to place.");

  if (shouldFocus) {
    cells[0].focus();
  }
}

cells.forEach((cell, index) => {
  cell.addEventListener("click", () => handleMove(index));
});

boardElement.addEventListener("keydown", (event) => {
  const key = event.key;

  if (key === "r" || key === "R") {
    event.preventDefault();
    resetGame();
    return;
  }

  if (!event.target.classList.contains("cell")) {
    return;
  }

  if (key.startsWith("Arrow")) {
    event.preventDefault();
    const index = Number(event.target.dataset.index);
    moveFocus(key, index);
  }
});

resetButton.addEventListener("click", () => resetGame());

const speakTargets = [
  document.querySelector("h1"),
  document.getElementById("controls-help"),
  statusElement,
  boardElement,
  resetButton,
  ...cells,
].filter(Boolean);

speakTargets.forEach((target) => attachSpeech(target));

speakIntro();
["pointerdown", "keydown", "touchstart"].forEach((eventName) => {
  window.addEventListener(
    eventName,
    () => {
      if (!speechState.introAnnounced) {
        speakIntro({ force: true });
      }
    },
    { once: true }
  );
});

updateAllLabels();
setStatus("X's turn. Use arrow keys to move and Enter or Space to place.");
