const socket = io();

let currentQuiz = null;
let currentQuestionIndex = 0;
let timerInterval = null;
let timeRemaining = 15;
let totalPlayers = 0;
let answersReceived = 0;
let finalPlayers = {};

// Utility function for better notifications
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.textContent = message;
  
  const colors = {
    success: 'var(--success-green)',
    error: 'var(--alert-red)',
    info: 'var(--action-blue)',
    warning: 'var(--warning-orange)'
  };
  
  notification.style.cssText = `
    position: fixed; 
    top: 20px; 
    right: 20px; 
    background: ${colors[type] || colors.info}; 
    color: white; 
    padding: 1rem 2rem; 
    border-radius: 12px; 
    font-weight: 700; 
    z-index: 9999; 
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    animation: slideIn 0.3s ease-out;
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function setLoading(buttonId, isLoading) {
  const button = document.getElementById(buttonId);
  if (!button) return;
  
  if (isLoading) {
    button.disabled = true;
    button.dataset.originalText = button.textContent;
    button.textContent = 'Loading...';
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || button.textContent;
  }
}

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
    const playerId = Object.keys(data.players).find(id => data.players[id] === player);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>${player.name}</td>
      <td><strong>${player.score}</strong></td>
      <td class="streak-cell">${player.maxStreak || 0}</td>
      <td>
        <button onclick="generateCertificate('${playerId}')" class="btn btn-primary" style="padding: 0.5rem 1rem; background: var(--playful-purple);" data-testid="button-certificate-${playerId}">
          Download Certificate
        </button>
      </td>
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
      <td class="streak-cell">${player.streak > 0 ? player.streak : '-'}</td>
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
        ${badge.icon ? `<div style="font-size: 3rem; margin-bottom: 0.5rem;">${badge.icon}</div>` : ''}
        <div style="font-size: 1.25rem; font-weight: 900; margin-bottom: 0.25rem;">${badge.title}</div>
        <div style="font-size: 0.9rem; opacity: 0.9; margin-bottom: 0.75rem;">${badge.description}</div>
        <div style="font-size: 0.85rem; font-weight: 600;">${winnersText}</div>
      `;
      
      container.appendChild(badgeCard);
    });
    
    document.getElementById('badges-section').style.display = 'block';
  }
}

async function generateCertificate(playerId) {
  const player = finalPlayers[playerId];
  if (!player) {
    alert('Player data not found!');
    return;
  }
  
  if (!currentQuiz || !currentQuiz.questions || currentQuiz.questions.length === 0) {
    alert('Quiz data not available. Cannot generate certificate.');
    return;
  }
  
  const theme = document.getElementById('certificate-theme').value;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const totalQuestions = currentQuiz.questions.length;
  const correctAnswers = player.correctAnswers || 0;
  const percentage = Math.round((correctAnswers / totalQuestions) * 100);
  const quizTitle = currentQuiz ? currentQuiz.title : 'Quiz';
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  
  // Generate certificate based on selected theme
  if (theme === 'math-hero') {
    generateMathHeroCertificate(doc, pageWidth, pageHeight, player, quizTitle, correctAnswers, totalQuestions, percentage, today);
  } else if (theme === 'space-math') {
    generateSpaceMathCertificate(doc, pageWidth, pageHeight, player, quizTitle, correctAnswers, totalQuestions, percentage, today);
  } else if (theme === 'champion-gold') {
    generateChampionGoldCertificate(doc, pageWidth, pageHeight, player, quizTitle, correctAnswers, totalQuestions, percentage, today);
  }
  
  // Save PDF
  const themeName = theme.replace('-', '_');
  const fileName = `${player.name.replace(/[^a-z0-9]/gi, '_')}_${themeName}_Certificate.pdf`;
  doc.save(fileName);
}

// Theme 1: Math Hero (Bright Blue & Yellow)
function generateMathHeroCertificate(doc, pageWidth, pageHeight, player, quizTitle, correctAnswers, totalQuestions, percentage, today) {
  // Background - bright blue
  doc.setFillColor(30, 144, 255); // Bright blue
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  
  // Yellow border
  doc.setLineWidth(5);
  doc.setDrawColor(255, 215, 0); // Gold yellow
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16, 'S');
  
  // Inner white area
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(15, 15, pageWidth - 30, pageHeight - 30, 8, 8, 'F');
  
  // Math icons decoration (rulers, pencils, calculators)
  doc.setFillColor(255, 215, 0);
  doc.setFontSize(24);
  doc.text('✏️', 25, 25);
  doc.text('📐', 265, 25);
  doc.text('🧮', 25, pageHeight - 20);
  doc.text('📏', 265, pageHeight - 20);
  doc.text('➕', 145, 25);
  
  // Trophy at top
  doc.setFontSize(50);
  doc.text('🏆', pageWidth / 2 - 10, 40);
  
  // Title
  doc.setFontSize(42);
  doc.setTextColor(30, 144, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('MATH HERO', pageWidth / 2, 65, { align: 'center' });
  
  doc.setFontSize(18);
  doc.setTextColor(255, 215, 0);
  doc.text('★ Certificate of Achievement ★', pageWidth / 2, 77, { align: 'center' });
  
  // Student name - BIG and BOLD
  doc.setFontSize(44);
  doc.setTextColor(30, 144, 255);
  doc.setFont('helvetica', 'bold');
  doc.text(player.name, pageWidth / 2, 105, { align: 'center' });
  
  // Achievement text
  doc.setFontSize(16);
  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.text('has successfully completed', pageWidth / 2, 120, { align: 'center' });
  
  doc.setFontSize(22);
  doc.setTextColor(30, 144, 255);
  doc.setFont('helvetica', 'bold');
  doc.text(quizTitle, pageWidth / 2, 135, { align: 'center' });
  
  // Score badge
  doc.setFillColor(255, 215, 0);
  doc.circle(pageWidth / 2, 155, 20, 'F');
  doc.setFillColor(30, 144, 255);
  doc.circle(pageWidth / 2, 155, 17, 'F');
  doc.setFontSize(28);
  doc.setTextColor(255, 255, 255);
  doc.text(`${percentage}%`, pageWidth / 2, 162, { align: 'center' });
  
  // Result text
  doc.setFontSize(16);
  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.text(`${correctAnswers} out of ${totalQuestions} questions correct!`, pageWidth / 2, 180, { align: 'center' });
  
  // Message
  const message = percentage === 100 ? '🌟 PERFECT SCORE! You are amazing! 🌟' : 
                  percentage >= 80 ? '⭐ Excellent work! Keep it up! ⭐' : 
                  '✨ Great effort! You are doing awesome! ✨';
  doc.setFontSize(14);
  doc.setTextColor(255, 215, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(message, pageWidth / 2, 195, { align: 'center' });
  
  // Date
  doc.setFontSize(12);
  doc.setTextColor(120, 120, 120);
  doc.text(today, pageWidth / 2, pageHeight - 20, { align: 'center' });
}

// Theme 2: Space Math (Dark Blue & Neon Green)
function generateSpaceMathCertificate(doc, pageWidth, pageHeight, player, quizTitle, correctAnswers, totalQuestions, percentage, today) {
  // Space background - dark blue
  doc.setFillColor(10, 25, 47); // Dark blue
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  
  // Neon green border
  doc.setLineWidth(5);
  doc.setDrawColor(57, 255, 20); // Neon green
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16, 'S');
  
  // Stars scattered around
  doc.setFillColor(255, 255, 255);
  [25, 45, 85, 120, 180, 220, 250, 270].forEach((x, i) => {
    const y = 20 + (i % 3) * 60;
    doc.circle(x, y, 1.5, 'F');
  });
  
  // Cosmic trophy with planets
  doc.setFontSize(55);
  doc.text('🏆', pageWidth / 2 - 12, 45);
  doc.setFontSize(20);
  doc.text('🪐', pageWidth / 2 - 35, 35);
  doc.text('🌟', pageWidth / 2 + 30, 30);
  doc.text('🚀', pageWidth / 2 + 25, 55);
  
  // Title
  doc.setFontSize(44);
  doc.setTextColor(57, 255, 20);
  doc.setFont('helvetica', 'bold');
  doc.text('SPACE MATH', pageWidth / 2, 75, { align: 'center' });
  
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('★ Galactic Achievement Award ★', pageWidth / 2, 87, { align: 'center' });
  
  // Student name - BIG and BOLD in neon green
  doc.setFontSize(46);
  doc.setTextColor(57, 255, 20);
  doc.setFont('helvetica', 'bold');
  doc.text(player.name, pageWidth / 2, 115, { align: 'center' });
  
  // Achievement text
  doc.setFontSize(15);
  doc.setTextColor(200, 200, 200);
  doc.setFont('helvetica', 'normal');
  doc.text('has conquered the cosmic challenge', pageWidth / 2, 130, { align: 'center' });
  
  doc.setFontSize(22);
  doc.setTextColor(57, 255, 20);
  doc.setFont('helvetica', 'bold');
  doc.text(quizTitle, pageWidth / 2, 145, { align: 'center' });
  
  // Score with rocket design
  doc.setFillColor(57, 255, 20);
  doc.circle(pageWidth / 2, 165, 22, 'F');
  doc.setFillColor(10, 25, 47);
  doc.circle(pageWidth / 2, 165, 19, 'F');
  doc.setFontSize(30);
  doc.setTextColor(57, 255, 20);
  doc.text(`${percentage}%`, pageWidth / 2, 173, { align: 'center' });
  
  // Result
  doc.setFontSize(15);
  doc.setTextColor(200, 200, 200);
  doc.setFont('helvetica', 'normal');
  doc.text(`${correctAnswers} of ${totalQuestions} missions completed!`, pageWidth / 2, 190, { align: 'center' });
  
  // Message
  const message = percentage === 100 ? '💫 STELLAR PERFORMANCE! 💫' : 
                  percentage >= 80 ? '🌟 Cosmic Excellence! 🌟' : 
                  '✨ Amazing Space Explorer! ✨';
  doc.setFontSize(14);
  doc.setTextColor(57, 255, 20);
  doc.setFont('helvetica', 'bold');
  doc.text(message, pageWidth / 2, 203, { align: 'center' });
  
  // Date
  doc.setFontSize(12);
  doc.setTextColor(150, 150, 150);
  doc.text(today, pageWidth / 2, pageHeight - 20, { align: 'center' });
}

// Theme 3: Champion Gold (Gold, Silver, Purple)
function generateChampionGoldCertificate(doc, pageWidth, pageHeight, player, quizTitle, correctAnswers, totalQuestions, percentage, today) {
  // Royal purple background
  doc.setFillColor(106, 13, 173); // Royal purple
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  
  // Gold border
  doc.setLineWidth(6);
  doc.setDrawColor(255, 215, 0); // Gold
  doc.rect(7, 7, pageWidth - 14, pageHeight - 14, 'S');
  
  // Silver inner border
  doc.setLineWidth(3);
  doc.setDrawColor(192, 192, 192); // Silver
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24, 'S');
  
  // White certificate area
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(18, 18, pageWidth - 36, pageHeight - 36, 10, 10, 'F');
  
  // Medals and ribbons decoration
  doc.setFontSize(28);
  doc.text('🥇', 30, 30);
  doc.text('🎖️', 260, 30);
  doc.text('🏅', 30, pageHeight - 22);
  doc.text('👑', 260, pageHeight - 22);
  
  // BIG 3D Trophy
  doc.setFontSize(60);
  doc.text('🏆', pageWidth / 2 - 13, 50);
  
  // Sparkles around trophy
  doc.setFontSize(20);
  doc.text('✨', pageWidth / 2 - 35, 40);
  doc.text('✨', pageWidth / 2 + 27, 40);
  doc.text('✨', pageWidth / 2 - 35, 60);
  doc.text('✨', pageWidth / 2 + 27, 60);
  
  // Title
  doc.setFontSize(46);
  doc.setTextColor(106, 13, 173);
  doc.setFont('helvetica', 'bold');
  doc.text('CHAMPION', pageWidth / 2, 78, { align: 'center' });
  
  doc.setFontSize(18);
  doc.setTextColor(255, 215, 0);
  doc.text('★ Certificate of Excellence ★', pageWidth / 2, 92, { align: 'center' });
  
  // Student name - HUGE and BOLD
  doc.setFontSize(48);
  doc.setTextColor(106, 13, 173);
  doc.setFont('helvetica', 'bold');
  doc.text(player.name, pageWidth / 2, 118, { align: 'center' });
  
  // Achievement text
  doc.setFontSize(16);
  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.text('has achieved championship status by completing', pageWidth / 2, 133, { align: 'center' });
  
  doc.setFontSize(24);
  doc.setTextColor(106, 13, 173);
  doc.setFont('helvetica', 'bold');
  doc.text(quizTitle, pageWidth / 2, 148, { align: 'center' });
  
  // Gold medal score
  doc.setFillColor(255, 215, 0);
  doc.circle(pageWidth / 2, 170, 24, 'F');
  doc.setFillColor(192, 192, 192);
  doc.circle(pageWidth / 2, 170, 21, 'F');
  doc.setFillColor(255, 215, 0);
  doc.circle(pageWidth / 2, 170, 18, 'F');
  doc.setFontSize(32);
  doc.setTextColor(106, 13, 173);
  doc.text(`${percentage}%`, pageWidth / 2, 178, { align: 'center' });
  
  // Result
  doc.setFontSize(16);
  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.text(`${correctAnswers} out of ${totalQuestions} - Outstanding!`, pageWidth / 2, 200, { align: 'center' });
  
  // Message
  const message = percentage === 100 ? '👑 LEGENDARY CHAMPION! 👑' : 
                  percentage >= 80 ? '🥇 GOLD MEDAL WINNER! 🥇' : 
                  '🌟 RISING STAR CHAMPION! 🌟';
  doc.setFontSize(15);
  doc.setTextColor(255, 215, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(message, pageWidth / 2, 213, { align: 'center' });
  
  // Date
  doc.setFontSize(12);
  doc.setTextColor(120, 120, 120);
  doc.text(today, pageWidth / 2, pageHeight - 20, { align: 'center' });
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

// ============ SAVE TO LIBRARY ============

async function saveQuizToLibrary() {
  const textarea = document.getElementById('quiz-json');
  const quizJSON = textarea.value.trim();
  
  if (!quizJSON) {
    showNotification('Please paste quiz JSON first!', 'warning');
    return;
  }
  
  try {
    const quizData = JSON.parse(quizJSON);
    
    if (!quizData.title || !quizData.questions || quizData.questions.length === 0) {
      showNotification('Invalid quiz format! Must have title and questions.', 'error');
      return;
    }
    
    // Redirect to creator page with quiz data to choose topic and save
    localStorage.setItem('quickLoadQuiz', quizJSON);
    window.location.href = '/creator.html?quicksave=true';
    
  } catch (error) {
    console.error('Invalid JSON:', error);
    showNotification('Invalid JSON format! Please check your quiz code.', 'error');
  }
}

// ============ MODE SWITCHING ============

function switchMode(mode) {
  const libraryMode = document.getElementById('library-mode');
  const quickloadMode = document.getElementById('quickload-mode');
  const btnLibrary = document.getElementById('btn-mode-library');
  const btnQuickload = document.getElementById('btn-mode-quickload');
  
  if (mode === 'library') {
    libraryMode.classList.remove('hidden');
    quickloadMode.classList.add('hidden');
    btnLibrary.classList.add('active');
    btnQuickload.classList.remove('active');
  } else {
    libraryMode.classList.add('hidden');
    quickloadMode.classList.remove('hidden');
    btnLibrary.classList.remove('active');
    btnQuickload.classList.add('active');
  }
}

// ============ LIBRARY FUNCTIONS ============

let topics = [];
let quizzes = [];
let currentView = 'topics';
let selectedTopic = null;

async function loadTopics() {
  const container = document.getElementById('topics-list');
  
  container.innerHTML = '<p class="empty-state">Loading quiz library...</p>';
  
  try {
    const [topicsRes, quizzesRes] = await Promise.all([
      fetch('/api/topics'),
      fetch('/api/quizzes')
    ]);
    
    if (!topicsRes.ok || !quizzesRes.ok) {
      throw new Error('Failed to load quiz library');
    }
    
    topics = await topicsRes.json();
    quizzes = await quizzesRes.json();
    
    displayTopics();
  } catch (error) {
    console.error('Error loading topics:', error);
    container.innerHTML = '<p class="empty-state" style="color: var(--alert-red);">Failed to load quiz library. Please refresh the page.</p>';
    showNotification('Failed to load quiz library. Please refresh the page.', 'error');
  }
}

function displayTopics() {
  const container = document.getElementById('topics-list');
  
  if (topics.length === 0) {
    container.innerHTML = '<p class="empty-state">No topics yet. Create one to organize your quizzes!</p>';
    return;
  }
  
  container.innerHTML = '';
  
  topics.forEach(topic => {
    const topicQuizzes = quizzes.filter(q => q.topicId === topic.id);
    
    const topicCard = document.createElement('div');
    topicCard.className = 'topic-card';
    topicCard.setAttribute('data-testid', `topic-${topic.id}`);
    topicCard.style.cursor = 'pointer';
    
    topicCard.innerHTML = `
      <div class="topic-header">
        <div style="flex: 1;" onclick="viewTopicQuizzes('${topic.id}')">
          <div class="topic-name">${topic.name}</div>
          <div style="color: var(--text-secondary); font-size: 0.9rem; margin-top: 0.25rem;">
            ${topicQuizzes.length} ${topicQuizzes.length === 1 ? 'quiz' : 'quizzes'}
          </div>
        </div>
        <button onclick="event.stopPropagation(); deleteTopic('${topic.id}')" class="btn btn-secondary" data-testid="button-delete-topic-${topic.id}">Delete</button>
      </div>
    `;
    
    container.appendChild(topicCard);
  });
}

function viewTopicQuizzes(topicId) {
  selectedTopic = topics.find(t => t.id === topicId);
  if (!selectedTopic) return;
  
  currentView = 'quizzes';
  const container = document.getElementById('topics-list');
  const topicQuizzes = quizzes.filter(q => q.topicId === topicId);
  
  container.innerHTML = `
    <div style="margin-bottom: 1.5rem;">
      <button onclick="backToTopics()" class="btn btn-secondary" data-testid="button-back-topics" style="margin-bottom: 1rem;">
        ← Back to Topics
      </button>
      <h3 style="color: var(--action-blue); margin: 0; font-size: 1.5rem;">${selectedTopic.name}</h3>
      <p style="color: var(--text-secondary); margin-top: 0.5rem;">${topicQuizzes.length} ${topicQuizzes.length === 1 ? 'quiz' : 'quizzes'}</p>
    </div>
    
    ${topicQuizzes.length === 0 ? 
      '<p class="empty-state">No quizzes in this topic yet. <a href="/creator.html" style="color: var(--action-blue); font-weight: 700;">Create one now!</a></p>' :
      '<div class="quizzes-grid">' +
      topicQuizzes.map(quiz => `
        <div class="quiz-item" data-testid="quiz-${quiz.id}">
          <span class="quiz-title">${quiz.title}</span>
          <div class="quiz-actions">
            <button onclick="loadSavedQuiz('${quiz.id}')" class="btn btn-primary" data-testid="button-start-quiz-${quiz.id}">▶ Start</button>
            <button onclick="editQuiz('${quiz.id}')" class="btn btn-secondary" style="padding: 0.5rem 0.75rem;" data-testid="button-edit-quiz-${quiz.id}">Edit</button>
            <button onclick="deleteQuiz('${quiz.id}')" class="btn btn-secondary" style="padding: 0.5rem 0.75rem;" data-testid="button-delete-quiz-${quiz.id}">Delete</button>
          </div>
        </div>
      `).join('') +
      '</div>'
    }
  `;
}

function backToTopics() {
  currentView = 'topics';
  selectedTopic = null;
  displayTopics();
}

async function createTopic() {
  const input = document.getElementById('new-topic-name');
  const name = input.value.trim();
  
  if (!name) {
    showNotification('Please enter a topic name!', 'warning');
    return;
  }
  
  const button = document.querySelector('[data-testid="button-create-topic"]');
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Creating...';
  
  try {
    const response = await fetch('/api/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    
    if (response.ok) {
      input.value = '';
      await loadTopics();
      showNotification(`Topic "${name}" created successfully!`, 'success');
    } else {
      const error = await response.json();
      showNotification(error.error || 'Failed to create topic', 'error');
    }
  } catch (error) {
    console.error('Error creating topic:', error);
    showNotification('Failed to create topic. Please try again.', 'error');
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function deleteTopic(topicId) {
  if (!confirm('Delete this topic and all its quizzes? This cannot be undone!')) {
    return;
  }
  
  const button = document.querySelector(`[data-testid="button-delete-topic-${topicId}"]`);
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Deleting...';
  
  try {
    const response = await fetch(`/api/topics/${topicId}`, {
      method: 'DELETE'
    });
    
    if (response.ok) {
      currentView = 'topics';
      selectedTopic = null;
      await loadTopics();
      showNotification('Topic deleted successfully!', 'success');
    } else {
      showNotification('Failed to delete topic', 'error');
      button.disabled = false;
      button.textContent = originalText;
    }
  } catch (error) {
    console.error('Error deleting topic:', error);
    showNotification('Failed to delete topic. Please try again.', 'error');
    button.disabled = false;
    button.textContent = originalText;
  }
}

function editQuiz(quizId) {
  window.location.href = `/creator.html?edit=${quizId}`;
}

async function deleteQuiz(quizId) {
  if (!confirm('Delete this quiz? This cannot be undone!')) {
    return;
  }
  
  const button = document.querySelector(`[data-testid="button-delete-quiz-${quizId}"]`);
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Deleting...';
  
  try {
    const response = await fetch(`/api/quizzes/${quizId}`, {
      method: 'DELETE'
    });
    
    if (response.ok) {
      await loadTopics();
      if (currentView === 'quizzes' && selectedTopic) {
        viewTopicQuizzes(selectedTopic.id);
      }
      showNotification('Quiz deleted successfully!', 'success');
    } else {
      showNotification('Failed to delete quiz', 'error');
      button.disabled = false;
      button.textContent = originalText;
    }
  } catch (error) {
    console.error('Error deleting quiz:', error);
    showNotification('Failed to delete quiz. Please try again.', 'error');
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function loadSavedQuiz(quizId) {
  const button = document.querySelector(`[data-testid="button-start-quiz-${quizId}"]`);
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Loading...';
  
  try {
    const response = await fetch(`/api/quizzes/${quizId}`);
    
    if (!response.ok) {
      throw new Error('Failed to load quiz');
    }
    
    const quiz = await response.json();
    
    // FIX: Save the full quiz.questions object (which contains title and questions)
    const quizData = quiz.questions;
    socket.emit('load-quiz', quizData);
    showNotification(`Quiz "${quizData.title || 'Quiz'}" loaded successfully!`, 'success');
    
    button.disabled = false;
    button.textContent = originalText;
  } catch (error) {
    console.error('Error loading saved quiz:', error);
    showNotification('Failed to load quiz. Please try again.', 'error');
    button.disabled = false;
    button.textContent = originalText;
  }
}

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', () => {
  // Load library data
  loadTopics();
  
  // Check for pending quiz from creator
  const pendingQuiz = localStorage.getItem('pendingQuiz');
  if (pendingQuiz) {
    // Switch to quick load mode
    switchMode('quickload');
    document.getElementById('quiz-json').value = pendingQuiz;
    localStorage.removeItem('pendingQuiz');
    showNotification('Quiz loaded from creator! Click "Start Quiz" to begin.', 'success');
  }
});
