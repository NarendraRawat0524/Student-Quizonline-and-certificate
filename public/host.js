const socket = io();

let currentQuiz = null;
let currentQuestionIndex = 0;
let timerInterval = null;
let timeRemaining = 15;
let totalPlayers = 0;
let answersReceived = 0;
let finalPlayers = {};

// ============ SOCKET EVENT HANDLERS ============

socket.on('connect', () => {
  console.log('Host connected to server');
  socket.emit('host-join');
});

socket.on('player-joined', (players) => {
  totalPlayers = Object.keys(players).length;
  updatePlayersList(players);
  updateLeaderboard(players);
  updateAnswerProgress();
});

socket.on('player-left', (players) => {
  totalPlayers = Object.keys(players).length;
  updatePlayersList(players);
  updateLeaderboard(players);
  updateAnswerProgress();
});

socket.on('player-answered', (data) => {
  console.log('Player answered:', data);
  answersReceived = data.answerCount;
  updateLeaderboard(data.players);
  updateAnswerProgress();
  
  // Show end early button if not all players answered yet
  if (answersReceived < totalPlayers) {
    document.getElementById('end-early-btn').classList.remove('hidden');
  }
  
  // Auto-end if all players answered
  if (answersReceived === totalPlayers && totalPlayers > 0) {
    setTimeout(() => {
      endQuestionEarly();
    }, 1000);
  }
});

socket.on('question-started', (data) => {
  timeRemaining = data.timerDuration;
  startTimer();
});

socket.on('time-up', () => {
  stopTimer();
  document.getElementById('start-btn').classList.add('hidden');
  document.getElementById('end-early-btn').classList.add('hidden');
  document.getElementById('results-btn').classList.remove('hidden');
});

socket.on('quiz-loaded', (data) => {
  currentQuiz = data.quiz;
  currentQuestionIndex = 0;
  
  // Display game code on both setup and game screens
  if (data.gameCode) {
    document.getElementById('game-code').textContent = data.gameCode;
    document.getElementById('game-code-display').classList.remove('hidden');
    document.getElementById('game-code-active').textContent = data.gameCode;
    document.getElementById('game-code-display-active').classList.remove('hidden');
  }
  
  showGameScreen();
  displayQuestion(0);
  updateLeaderboard(data.players);
});

socket.on('quiz-finished', (data) => {
  finalPlayers = data.players;
  const sortedPlayers = Object.values(data.players).sort((a, b) => b.score - a.score);
  const tbody = document.getElementById('final-scores');
  tbody.innerHTML = '';
  
  sortedPlayers.forEach((player, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>${player.name}</td>
      <td><strong>${player.score}</strong></td>
      <td class="streak-cell">🔥 ${player.maxStreak || 0}</td>
    `;
    tbody.appendChild(tr);
  });
  
  // Display statistics
  if (data.questionStats && data.quiz) {
    displayStatistics(data.players, data.questionStats, data.quiz, data.totalPlayersJoined);
  }
  
  // Display badges
  if (data.quiz) {
    displayBadges(data.players, data.quiz);
  }
  
  showFinishScreen();
});

// ============ GAME FUNCTIONS ============

function setTimer() {
  const duration = parseInt(document.getElementById('timer-duration').value);
  if (duration >= 5 && duration <= 60) {
    socket.emit('set-timer', duration);
    timeRemaining = duration;
    updateTimerDisplay();
  }
}

function generateSampleQuiz() {
  const sampleQuiz = {
    title: "Fun Kids Quiz",
    questions: [
      {
        question: "What color is the sky on a clear day?",
        answers: ["Red", "Blue", "Green", "Yellow"],
        correctAnswer: 1
      },
      {
        question: "How many legs does a spider have?",
        answers: ["6", "8", "10", "12"],
        correctAnswer: 1
      },
      {
        question: "What is 5 + 3?",
        answers: ["6", "7", "8", "9"],
        correctAnswer: 2
      },
      {
        question: "Which animal says 'meow'?",
        answers: ["Dog", "Cat", "Cow", "Pig"],
        correctAnswer: 1
      },
      {
        question: "How many sides does a triangle have?",
        answers: ["2", "3", "4", "5"],
        correctAnswer: 1
      }
    ]
  };
  
  document.getElementById('quiz-json').value = JSON.stringify(sampleQuiz, null, 2);
}

function loadQuiz() {
  try {
    const quizData = JSON.parse(document.getElementById('quiz-json').value);
    if (!quizData.questions || !Array.isArray(quizData.questions)) {
      alert('Invalid quiz format. Please include a "questions" array.');
      return;
    }
    socket.emit('load-quiz', quizData);
  } catch (e) {
    alert('Invalid JSON format. Please check your quiz data.');
  }
}

function showGameScreen() {
  document.getElementById('setup-screen').classList.add('hidden');
  document.getElementById('game-screen').classList.remove('hidden');
}

function displayQuestion(index) {
  const question = currentQuiz.questions[index];
  document.getElementById('question-number').textContent = `Question ${index + 1} of ${currentQuiz.questions.length}`;
  document.getElementById('question-text').textContent = question.question;
  
  const answersPreview = document.getElementById('answers-preview');
  answersPreview.innerHTML = '';
  question.answers.forEach((answer, i) => {
    const div = document.createElement('div');
    div.className = `answer-preview option-${i}`;
    div.textContent = answer;
    answersPreview.appendChild(div);
  });
  
  document.getElementById('start-btn').classList.remove('hidden');
  document.getElementById('end-early-btn').classList.add('hidden');
  document.getElementById('results-btn').classList.add('hidden');
  document.getElementById('next-btn').classList.add('hidden');
  document.getElementById('correct-answer-display').classList.add('hidden');
  
  answersReceived = 0;
  updateAnswerProgress();
  
  const timerDuration = parseInt(document.getElementById('timer-duration').value) || 15;
  timeRemaining = timerDuration;
  updateTimerDisplay();
}

function startQuestion() {
  playBeep();
  answersReceived = 0;
  updateAnswerProgress();
  document.getElementById('correct-answer-display').classList.add('hidden');
  socket.emit('start-question');
  document.getElementById('start-btn').classList.add('hidden');
  document.getElementById('end-early-btn').classList.remove('hidden');
}

function endQuestionEarly() {
  socket.emit('end-question');
  document.getElementById('end-early-btn').classList.add('hidden');
}

function startTimer() {
  stopTimer();
  updateTimerDisplay();
  
  timerInterval = setInterval(() => {
    timeRemaining--;
    updateTimerDisplay();
    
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

function updateTimerDisplay() {
  const display = document.getElementById('timer-display');
  display.textContent = timeRemaining;
  
  display.classList.remove('warning', 'danger');
  if (timeRemaining <= 5) {
    display.classList.add('danger');
  } else if (timeRemaining <= 10) {
    display.classList.add('warning');
  }
}

function showResults() {
  socket.emit('show-results');
  document.getElementById('results-btn').classList.add('hidden');
  document.getElementById('next-btn').classList.remove('hidden');
  
  // Show correct answer
  const question = currentQuiz.questions[currentQuestionIndex];
  const correctAnswerText = question.answers[question.correctAnswer];
  document.getElementById('correct-answer-text').textContent = correctAnswerText;
  document.getElementById('correct-answer-display').classList.remove('hidden');
}

function updateAnswerProgress() {
  const progress = document.getElementById('answer-progress');
  if (progress) {
    progress.textContent = `${answersReceived}/${totalPlayers} students answered`;
    
    // Add visual indicator
    if (answersReceived === totalPlayers && totalPlayers > 0) {
      progress.style.color = '#22c55e';
      progress.style.fontWeight = 'bold';
    } else {
      progress.style.color = '';
      progress.style.fontWeight = '';
    }
  }
}

function nextQuestion() {
  currentQuestionIndex++;
  
  if (currentQuestionIndex < currentQuiz.questions.length) {
    socket.emit('next-question');
    displayQuestion(currentQuestionIndex);
    document.getElementById('start-btn').disabled = false;
  } else {
    socket.emit('next-question');
    showFinishScreen();
  }
}

function showFinishScreen() {
  document.getElementById('game-screen').classList.add('hidden');
  document.getElementById('finish-screen').classList.remove('hidden');
}

// ============ UI UPDATE FUNCTIONS ============

function updatePlayersList(players) {
  const count = Object.keys(players).length;
  document.getElementById('player-count').textContent = count;
  
  const list = document.getElementById('waiting-players');
  list.innerHTML = '';
  Object.values(players).forEach(player => {
    const div = document.createElement('div');
    div.textContent = `👤 ${player.name}`;
    list.appendChild(div);
  });
}

function updateLeaderboard(players) {
  console.log('Updating leaderboard with players:', players);
  const sortedPlayers = Object.values(players).sort((a, b) => b.score - a.score);
  const tbody = document.getElementById('leaderboard-body');
  tbody.innerHTML = '';
  
  sortedPlayers.forEach(player => {
    const tr = document.createElement('tr');
    
    let statusHtml = '-';
    if (player.lastAnswer === 'correct') {
      statusHtml = '<span class="answer-status correct">✓ Correct</span>';
    } else if (player.lastAnswer === 'incorrect') {
      statusHtml = '<span class="answer-status incorrect">✗ Wrong</span>';
    }
    
    tr.innerHTML = `
      <td>${player.name}</td>
      <td><strong>${player.score}</strong></td>
      <td class="streak-cell">${player.streak > 0 ? '🔥 ' + player.streak : '-'}</td>
      <td>${statusHtml}</td>
    `;
    tbody.appendChild(tr);
  });
}

function displayStatistics(players, questionStats, quiz, totalPlayersJoined) {
  const playerArray = Object.values(players);
  
  // Calculate average score
  const totalScore = playerArray.reduce((sum, p) => sum + p.score, 0);
  const avgScore = playerArray.length > 0 ? Math.round(totalScore / playerArray.length) : 0;
  document.getElementById('stat-avg-score').textContent = avgScore;
  
  // Calculate completion rate (players who finished vs players who joined)
  const playersCompleted = playerArray.length;
  const completionRate = totalPlayersJoined > 0 
    ? Math.round((playersCompleted / totalPlayersJoined) * 100) 
    : 0;
  document.getElementById('stat-completion').textContent = `${completionRate}%`;
  
  // Find hardest question (lowest correct percentage)
  let hardestQuestion = null;
  let lowestCorrectRate = 100;
  
  Object.keys(questionStats).forEach(qIndex => {
    const stats = questionStats[qIndex];
    if (stats.total > 0) {
      const correctRate = (stats.correct / stats.total) * 100;
      if (correctRate < lowestCorrectRate) {
        lowestCorrectRate = correctRate;
        hardestQuestion = parseInt(qIndex) + 1;
      }
    }
  });
  
  if (hardestQuestion !== null) {
    document.getElementById('stat-hardest').textContent = `#${hardestQuestion}`;
  } else {
    document.getElementById('stat-hardest').textContent = '-';
  }
}

function displayBadges(players, quiz) {
  const playerArray = Object.values(players);
  
  // Skip if no players
  if (playerArray.length === 0) {
    return;
  }
  
  const badges = [];
  
  // Badge 1: Perfect Score (all questions correct)
  const totalQuestions = quiz.questions.length;
  const perfectPlayers = playerArray.filter(p => p.correctAnswers === totalQuestions);
  if (perfectPlayers.length > 0) {
    badges.push({
      icon: '💯',
      title: 'Perfect Score',
      description: 'Got all questions correct!',
      winners: perfectPlayers.map(p => p.name),
      color: 'linear-gradient(135deg, #FFD700, #FFA500)'
    });
  }
  
  // Badge 2: Streak Master (highest streak)
  const maxStreakValue = Math.max(...playerArray.map(p => p.maxStreak || 0));
  if (maxStreakValue > 0) {
    const streakMasters = playerArray.filter(p => p.maxStreak === maxStreakValue);
    badges.push({
      icon: '🔥',
      title: 'Streak Master',
      description: `${maxStreakValue} question streak!`,
      winners: streakMasters.map(p => p.name),
      color: 'linear-gradient(135deg, #FF4500, #FF8C00)'
    });
  }
  
  // Badge 3: Top Scorer (highest score)
  const maxScore = Math.max(...playerArray.map(p => p.score));
  const topScorers = playerArray.filter(p => p.score === maxScore);
  badges.push({
    icon: '👑',
    title: 'Top Scorer',
    description: `${maxScore} points!`,
    winners: topScorers.map(p => p.name),
    color: 'linear-gradient(135deg, #9b59b6, #8e44ad)'
  });
  
  // Display badges
  if (badges.length > 0) {
    const container = document.getElementById('badges-container');
    container.innerHTML = '';
    
    badges.forEach(badge => {
      const badgeCard = document.createElement('div');
      badgeCard.style.cssText = `
        padding: 1.25rem;
        background: ${badge.color};
        color: white;
        border-radius: 12px;
        text-align: center;
      `;
      badgeCard.setAttribute('data-testid', `badge-${badge.title.toLowerCase().replace(' ', '-')}`);
      
      const winnersText = badge.winners.length > 3 
        ? badge.winners.slice(0, 3).join(', ') + ` +${badge.winners.length - 3} more`
        : badge.winners.join(', ');
      
      badgeCard.innerHTML = `
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">${badge.icon}</div>
        <div style="font-size: 1.25rem; font-weight: 900; margin-bottom: 0.25rem;">${badge.title}</div>
        <div style="font-size: 0.9rem; opacity: 0.9; margin-bottom: 0.75rem;">${badge.description}</div>
        <div style="font-size: 0.85rem; font-weight: 600;">${winnersText}</div>
      `;
      
      container.appendChild(badgeCard);
    });
    
    document.getElementById('badges-section').style.display = 'block';
  }
}

function downloadCSV() {
  if (Object.keys(finalPlayers).length === 0) {
    alert('No player data available to export!');
    return;
  }
  
  const sortedPlayers = Object.values(finalPlayers).sort((a, b) => b.score - a.score);
  const totalQuestions = currentQuiz ? currentQuiz.questions.length : 0;
  
  // CSV Header
  let csv = 'Rank,Player Name,Final Score,Max Streak,Total Correct,Total Questions\n';
  
  // CSV Rows
  sortedPlayers.forEach((player, index) => {
    const rank = index + 1;
    const name = player.name.replace(/"/g, '""'); // Escape quotes
    const correctAnswers = player.correctAnswers || 0;
    const maxStreak = player.maxStreak || 0;
    csv += `${rank},"${name}",${player.score},${maxStreak},${correctAnswers},${totalQuestions}\n`;
  });
  
  // Create download
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  
  // Generate filename with date
  const date = new Date().toISOString().split('T')[0];
  const quizTitle = currentQuiz ? currentQuiz.title.replace(/[^a-z0-9]/gi, '_') : 'Quiz';
  a.download = `${quizTitle}_Results_${date}.csv`;
  
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', () => {
  // Check for pending quiz from creator
  const pendingQuiz = localStorage.getItem('pendingQuiz');
  if (pendingQuiz) {
    document.getElementById('quiz-json').value = pendingQuiz;
    localStorage.removeItem('pendingQuiz');
    
    // Show a notification
    setTimeout(() => {
      const notification = document.createElement('div');
      notification.textContent = '✅ Quiz loaded from creator! Click "Load Quiz" to start.';
      notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: var(--success-green); color: white; padding: 1rem 2rem; border-radius: 12px; font-weight: 700; z-index: 9999; box-shadow: 0 4px 12px rgba(0,0,0,0.2);';
      document.body.appendChild(notification);
      
      setTimeout(() => {
        notification.remove();
      }, 4000);
    }, 500);
  }
});
