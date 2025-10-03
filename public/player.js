const socket = io();

let playerId = null;
let playerName = '';
let currentScore = 0;
let currentStreak = 0;
let selectedAnswer = null;
let timerInterval = null;
let timeRemaining = 15;

// ============ SOCKET EVENT HANDLERS ============

socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('join-success', (data) => {
  playerId = data.playerId;
  playerName = data.playerName;
  document.getElementById('join-error').classList.add('hidden');
  showWaitingScreen();
});

socket.on('join-error', (message) => {
  const errorDiv = document.getElementById('join-error');
  errorDiv.textContent = message;
  errorDiv.classList.remove('hidden');
  playSound('wrong');
});

socket.on('question-started', (data) => {
  playBeep();
  showQuestionScreen(data);
  selectedAnswer = null;
  timeRemaining = data.timerDuration;
  startTimer();
});

socket.on('time-up', () => {
  stopTimer();
  disableAnswers();
  showTimeUpNotice();
});

socket.on('answer-result', (data) => {
  currentScore = data.totalScore;
  currentStreak = data.streak;
  
  document.getElementById('player-score').textContent = currentScore;
  updateStreakBadge();
  
  const selectedButton = document.querySelector('.answer-btn.selected');
  if (selectedButton) {
    if (data.isCorrect) {
      selectedButton.classList.add('correct');
      selectedButton.classList.remove('selected');
      playSuccess();
      launchConfetti();
      
      if (data.streak >= 2) {
        showStreakNotice();
      }
    } else {
      selectedButton.classList.add('incorrect');
      selectedButton.classList.remove('selected');
    }
  }
});

socket.on('results', (data) => {
  stopTimer();
  
  const buttons = document.querySelectorAll('.answer-btn');
  buttons.forEach((btn, index) => {
    if (index === data.correctAnswer) {
      btn.classList.add('correct');
    }
  });
  
  setTimeout(() => {
    showResultScreen(data);
  }, 2000);
});

socket.on('next-question-ready', (questionIndex) => {
  hideAllScreens();
  document.getElementById('waiting-screen').classList.remove('hidden');
});

socket.on('quiz-finished', (players) => {
  const player = players[playerId];
  showFinalScreen(player);
});

// ============ GAME FUNCTIONS ============

function joinGame() {
  const name = document.getElementById('player-name').value.trim();
  const gameCode = document.getElementById('game-code-input').value.trim();
  
  if (!name) {
    const errorDiv = document.getElementById('join-error');
    errorDiv.textContent = 'Please enter your name!';
    errorDiv.classList.remove('hidden');
    return;
  }
  
  if (!gameCode || gameCode.length !== 6) {
    const errorDiv = document.getElementById('join-error');
    errorDiv.textContent = 'Please enter a valid 6-digit game code!';
    errorDiv.classList.remove('hidden');
    return;
  }
  
  socket.emit('player-join', { playerName: name, gameCode: gameCode });
}

function showWaitingScreen() {
  hideAllScreens();
  document.getElementById('waiting-screen').classList.remove('hidden');
  document.getElementById('player-name-display').textContent = playerName;
  document.getElementById('player-correct-answer').classList.add('hidden');
}

function showQuestionScreen(data) {
  hideAllScreens();
  document.getElementById('question-screen').classList.remove('hidden');
  
  document.getElementById('player-question-number').textContent = 
    `Question ${data.questionIndex + 1}`;
  document.getElementById('player-question-text').textContent = data.question.question;
  
  const answersGrid = document.getElementById('answers-grid');
  answersGrid.innerHTML = '';
  
  data.question.answers.forEach((answer, index) => {
    const button = document.createElement('button');
    button.className = `answer-btn option-${index}`;
    button.textContent = answer;
    button.dataset.index = index;
    button.dataset.testid = `button-answer-${index}`;
    button.addEventListener('click', () => selectAnswer(index, button));
    answersGrid.appendChild(button);
  });
  
  document.getElementById('time-up-notice').classList.add('hidden');
  document.getElementById('streak-notice').classList.add('hidden');
  document.getElementById('player-correct-answer').classList.add('hidden');
}

function selectAnswer(index, button) {
  if (selectedAnswer !== null) return;
  
  selectedAnswer = index;
  button.classList.add('selected');
  
  document.querySelectorAll('.answer-btn').forEach(btn => {
    btn.disabled = true;
  });
  
  socket.emit('submit-answer', index);
}

function disableAnswers() {
  document.querySelectorAll('.answer-btn').forEach(btn => {
    btn.disabled = true;
  });
}

function showTimeUpNotice() {
  const notice = document.getElementById('time-up-notice');
  notice.classList.remove('hidden');
  
  setTimeout(() => {
    notice.classList.add('hidden');
  }, 3000);
}

function showStreakNotice() {
  const notice = document.getElementById('streak-notice');
  notice.classList.remove('hidden');
  
  setTimeout(() => {
    notice.classList.add('hidden');
  }, 2000);
}

function updateStreakBadge() {
  const badge = document.getElementById('streak-badge');
  badge.textContent = currentStreak > 0 ? `🔥 ${currentStreak} Streak` : '🔥 0 Streak';
}

function startTimer() {
  stopTimer();
  updatePlayerTimerDisplay();
  
  timerInterval = setInterval(() => {
    timeRemaining--;
    updatePlayerTimerDisplay();
    
    if (timeRemaining <= 0) {
      stopTimer();
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updatePlayerTimerDisplay() {
  const display = document.getElementById('player-timer');
  display.textContent = timeRemaining;
  
  display.classList.remove('warning', 'danger');
  if (timeRemaining <= 5) {
    display.classList.add('danger');
  } else if (timeRemaining <= 10) {
    display.classList.add('warning');
  }
}

function showResultScreen(data) {
  hideAllScreens();
  document.getElementById('result-screen').classList.remove('hidden');
  
  const myAnswer = data.answers[playerId];
  const resultTitle = document.getElementById('result-title');
  const resultMessage = document.getElementById('result-message');
  const correctAnswerDiv = document.getElementById('player-correct-answer');
  
  if (myAnswer && myAnswer.isCorrect) {
    resultTitle.textContent = '✅ Correct!';
    resultMessage.textContent = `+${myAnswer.points} points`;
    resultMessage.className = 'result-message correct';
  } else {
    resultTitle.textContent = '❌ Incorrect';
    resultMessage.textContent = 'Better luck next time!';
    resultMessage.className = 'result-message incorrect';
  }
  
  if (data.question && data.correctAnswer !== undefined) {
    const correctAnswerText = data.question.answers[data.correctAnswer];
    correctAnswerDiv.innerHTML = `<strong>Correct Answer:</strong> ${correctAnswerText}`;
    correctAnswerDiv.classList.remove('hidden');
  }
}

function showFinalScreen(player) {
  hideAllScreens();
  document.getElementById('final-screen').classList.remove('hidden');
  
  document.getElementById('final-score').textContent = player.score;
  document.getElementById('final-streak').textContent = player.streak;
}

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', () => {
  const nameInput = document.getElementById('player-name');
  const codeInput = document.getElementById('game-code-input');
  
  if (nameInput) {
    nameInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        joinGame();
      }
    });
  }
  
  if (codeInput) {
    codeInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        joinGame();
      }
    });
  }
});
