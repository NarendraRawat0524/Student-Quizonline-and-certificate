const socket = io();

let playerId = null;
let playerName = '';
let currentScore = 0;
let currentStreak = 0;
let selectedAnswer = null;
let timerInterval = null;
let timeRemaining = 15;

// Sound effects using Web Audio API
const audioContext = new (window.AudioContext || window.webkitAudioContext)();

function playBeep() {
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  
  oscillator.frequency.value = 800;
  oscillator.type = 'sine';
  
  gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
  
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.1);
}

function playSuccess() {
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  
  oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
  oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // E5
  oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // G5
  oscillator.type = 'sine';
  
  gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.4);
  
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.4);
}

function launchConfetti() {
  const duration = 3 * 1000;
  const animationEnd = Date.now() + duration;
  const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };

  function randomInRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  const interval = setInterval(function() {
    const timeLeft = animationEnd - Date.now();

    if (timeLeft <= 0) {
      return clearInterval(interval);
    }

    const particleCount = 50 * (timeLeft / duration);
    
    confetti(Object.assign({}, defaults, {
      particleCount,
      origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }
    }));
    confetti(Object.assign({}, defaults, {
      particleCount,
      origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }
    }));
  }, 250);
}

socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('join-success', (data) => {
  playerId = data.playerId;
  playerName = data.playerName;
  showWaitingScreen();
});

socket.on('question-started', (data) => {
  playBeep(); // Play beep when new question starts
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
  
  // Visual feedback on selected button
  const selectedButton = document.querySelector('.answer-btn.selected');
  if (selectedButton) {
    if (data.isCorrect) {
      selectedButton.classList.add('correct');
      selectedButton.classList.remove('selected');
      playSuccess(); // Play success sound
      launchConfetti(); // Launch confetti animation
      
      // Show streak bonus notice if applicable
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
  
  // Highlight correct answer
  const buttons = document.querySelectorAll('.answer-btn');
  buttons.forEach((btn, index) => {
    if (index === data.correctAnswer) {
      btn.classList.add('correct');
    }
  });
  
  // Wait a moment to show the correct answer, then show results screen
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

function joinGame() {
  const name = document.getElementById('player-name').value.trim();
  if (name) {
    socket.emit('player-join', name);
  } else {
    alert('Please enter your name!');
  }
}

function showWaitingScreen() {
  hideAllScreens();
  document.getElementById('waiting-screen').classList.remove('hidden');
  document.getElementById('player-name-display').textContent = playerName;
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
    button.onclick = () => selectAnswer(index, button);
    answersGrid.appendChild(button);
  });
  
  // Hide notices
  document.getElementById('time-up-notice').classList.add('hidden');
  document.getElementById('streak-notice').classList.add('hidden');
}

function selectAnswer(index, button) {
  if (selectedAnswer !== null) return; // Already answered
  
  selectedAnswer = index;
  button.classList.add('selected');
  
  // Disable all answer buttons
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
  
  // Auto-hide after 3 seconds
  setTimeout(() => {
    notice.classList.add('hidden');
  }, 3000);
}

function showStreakNotice() {
  const notice = document.getElementById('streak-notice');
  notice.classList.remove('hidden');
  
  // Auto-hide after 2 seconds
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
  
  if (myAnswer && myAnswer.isCorrect) {
    resultTitle.textContent = '✅ Correct!';
    resultMessage.textContent = `+${myAnswer.points} points`;
    resultMessage.className = 'result-message correct';
  } else {
    resultTitle.textContent = '❌ Incorrect';
    resultMessage.textContent = 'Better luck next time!';
    resultMessage.className = 'result-message incorrect';
  }
}

function showFinalScreen(player) {
  hideAllScreens();
  document.getElementById('final-screen').classList.remove('hidden');
  
  document.getElementById('final-score').textContent = player.score;
  document.getElementById('final-streak').textContent = player.streak;
}

function hideAllScreens() {
  document.querySelectorAll('.screen').forEach(screen => {
    screen.classList.add('hidden');
  });
}

// Handle Enter key on join screen
document.addEventListener('DOMContentLoaded', () => {
  const nameInput = document.getElementById('player-name');
  if (nameInput) {
    nameInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        joinGame();
      }
    });
  }
});
