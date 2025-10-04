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

socket.on('quiz-finished', (data) => {
  const player = data.players[playerId];
  if (player) {
    showFinalScreen(player);
  }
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
  
  if (!gameCode || gameCode.length !== 4) {
    const errorDiv = document.getElementById('join-error');
    errorDiv.textContent = 'Please enter a valid 4-digit game code!';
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
  badge.textContent = currentStreak > 0 ? `${currentStreak} Streak` : '0 Streak';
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
  
  // Update score and streak
  document.getElementById('final-score').textContent = player.score;
  document.getElementById('final-streak').textContent = player.maxStreak || 0;
  
  // Show rank message
  const rankText = document.getElementById('final-rank-text');
  if (player.badges && player.badges.some(b => b.title === 'Top Scorer')) {
    rankText.textContent = '🏆 Top Scorer! 🏆';
  } else {
    rankText.textContent = 'Great job!';
  }
  
  // Display badges if any
  if (player.badges && player.badges.length > 0) {
    const badgesSection = document.getElementById('badges-section');
    const badgesContainer = document.getElementById('player-badges-container');
    badgesContainer.innerHTML = '';
    
    player.badges.forEach((badge, index) => {
      const badgeCard = document.createElement('div');
      badgeCard.style.cssText = `
        padding: 1.5rem;
        background: linear-gradient(135deg, ${getBadgeColor(badge.title)});
        color: white;
        border-radius: 16px;
        text-align: center;
        transform: scale(0);
        animation: badgePop 0.5s ${index * 0.2}s forwards;
        box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      `;
      badgeCard.setAttribute('data-testid', `badge-${badge.title.toLowerCase().replace(' ', '-')}`);
      
      badgeCard.innerHTML = `
        <div style="font-size: 3.5rem; margin-bottom: 0.5rem;">${badge.icon}</div>
        <div style="font-size: 1.4rem; font-weight: 900; margin-bottom: 0.25rem;">${badge.title}</div>
        <div style="font-size: 0.95rem; opacity: 0.9;">${badge.description}</div>
      `;
      
      badgesContainer.appendChild(badgeCard);
    });
    
    badgesSection.style.display = 'block';
    
    // Trigger confetti after a short delay
    setTimeout(() => {
      launchConfetti();
      playSuccess();
    }, 500);
  }
}

function getBadgeColor(title) {
  switch(title) {
    case 'Perfect Score':
      return '#FFD700, #FFA500';
    case 'Streak Master':
      return '#FF4500, #FF8C00';
    case 'Top Scorer':
      return '#9b59b6, #8e44ad';
    default:
      return 'var(--action-blue), var(--playful-purple)';
  }
}

// Add badge pop animation to styles
if (!document.getElementById('badge-animation-style')) {
  const style = document.createElement('style');
  style.id = 'badge-animation-style';
  style.textContent = `
    @keyframes badgePop {
      0% {
        transform: scale(0) rotate(-180deg);
        opacity: 0;
      }
      50% {
        transform: scale(1.1) rotate(10deg);
      }
      100% {
        transform: scale(1) rotate(0deg);
        opacity: 1;
      }
    }
  `;
  document.head.appendChild(style);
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
