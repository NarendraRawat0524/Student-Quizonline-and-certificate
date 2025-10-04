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
  
  // Background gradient (using rectangles)
  doc.setFillColor(240, 248, 255); // Light blue
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  
  // Decorative border
  doc.setLineWidth(3);
  doc.setDrawColor(59, 130, 246); // Action blue
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20, 'S');
  
  doc.setLineWidth(1);
  doc.setDrawColor(168, 85, 247); // Purple
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24, 'S');
  
  // Stars decoration
  doc.setFillColor(255, 215, 0); // Gold
  [30, 60, 90, 230, 260].forEach(x => {
    doc.circle(x, 20, 3, 'F');
  });
  
  // Certificate title
  doc.setFontSize(48);
  doc.setTextColor(59, 130, 246);
  doc.setFont('helvetica', 'bold');
  doc.text('CERTIFICATE', pageWidth / 2, 40, { align: 'center' });
  
  doc.setFontSize(20);
  doc.setTextColor(100, 100, 100);
  doc.text('OF ACHIEVEMENT', pageWidth / 2, 52, { align: 'center' });
  
  // Award line
  doc.setFontSize(16);
  doc.setTextColor(80, 80, 80);
  doc.text('This certificate is proudly presented to', pageWidth / 2, 75, { align: 'center' });
  
  // Student name (highlighted)
  doc.setFontSize(36);
  doc.setTextColor(168, 85, 247); // Purple
  doc.setFont('helvetica', 'bold');
  doc.text(player.name, pageWidth / 2, 95, { align: 'center' });
  
  // Achievement details
  doc.setFontSize(18);
  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.text('for successfully completing', pageWidth / 2, 110, { align: 'center' });
  
  // Quiz title
  doc.setFontSize(24);
  doc.setTextColor(59, 130, 246);
  doc.setFont('helvetica', 'bold');
  const quizTitle = currentQuiz ? currentQuiz.title : 'Quiz';
  doc.text(quizTitle, pageWidth / 2, 125, { align: 'center' });
  
  // Score box
  doc.setFillColor(34, 197, 94); // Green
  doc.roundedRect(pageWidth / 2 - 50, 135, 100, 25, 5, 5, 'F');
  
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text(`${correctAnswers} out of ${totalQuestions} Correct!`, pageWidth / 2, 149, { align: 'center' });
  
  // Motivational message based on performance
  let message = '';
  if (percentage === 100) {
    message = 'PERFECT SCORE! Outstanding achievement!';
  } else if (percentage >= 80) {
    message = 'Excellent work! Keep it up!';
  } else if (percentage >= 60) {
    message = 'Great effort! You are doing awesome!';
  } else {
    message = 'Good try! Keep practicing!';
  }
  
  doc.setFontSize(18);
  doc.setTextColor(168, 85, 247);
  doc.text(message, pageWidth / 2, 170, { align: 'center' });
  
  // Date
  doc.setFontSize(14);
  doc.setTextColor(120, 120, 120);
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  doc.text(`Completed on ${today}`, pageWidth / 2, 185, { align: 'center' });
  
  // Save PDF
  const fileName = `${player.name.replace(/[^a-z0-9]/gi, '_')}_${quizTitle.replace(/[^a-z0-9]/gi, '_')}_Certificate.pdf`;
  doc.save(fileName);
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

// ============ TOPIC MANAGEMENT ============

let topics = [];
let quizzes = [];
let currentView = 'topics'; // 'topics' or 'quizzes'
let selectedTopic = null;

async function loadTopics() {
  const container = document.getElementById('topics-list');
  
  // Show loading state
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
      '<p class="empty-state">No quizzes in this topic yet. Create one in the Quiz Creator!</p>' :
      '<div class="quizzes-grid">' +
      topicQuizzes.map(quiz => `
        <div class="quiz-item" data-testid="quiz-${quiz.id}">
          <span class="quiz-title">${quiz.title}</span>
          <div class="quiz-actions">
            <button onclick="loadSavedQuiz('${quiz.id}')" class="btn btn-primary" data-testid="button-load-quiz-${quiz.id}">Load</button>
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
  // Navigate to creator page with quiz ID for editing
  window.location.href = `/creator.html?edit=${quizId}`;
}

async function deleteQuiz(quizId) {
  if (!confirm('Delete this quiz? This cannot be undone!')) {
    return;
  }
  
  const button = document.querySelector(`[data-testid="button-delete-quiz-${quizId}"]`);
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Loading...';
  
  try {
    const response = await fetch(`/api/quizzes/${quizId}`, {
      method: 'DELETE'
    });
    
    if (response.ok) {
      await loadTopics();
      // Stay in the quizzes view if we were there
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

let pendingQuizData = null;

async function loadSavedQuiz(quizId) {
  const button = document.querySelector(`[data-testid="button-load-quiz-${quizId}"]`);
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Loading...';
  
  try {
    const response = await fetch(`/api/quizzes/${quizId}`);
    
    if (!response.ok) {
      throw new Error('Failed to load quiz');
    }
    
    const quiz = await response.json();
    
    // Show preview modal with full quiz object
    showQuizPreview(quiz.questions);
    pendingQuizData = quiz.questions;
    
    button.disabled = false;
    button.textContent = originalText;
  } catch (error) {
    console.error('Error loading saved quiz:', error);
    showNotification('Failed to load quiz. Please try again.', 'error');
    button.disabled = false;
    button.textContent = originalText;
  }
}

function showQuizPreview(quizData) {
  const modal = document.getElementById('quiz-preview-modal');
  const title = document.getElementById('preview-title');
  const count = document.getElementById('preview-count');
  const questionsContainer = document.getElementById('preview-questions');
  
  title.textContent = quizData.title || 'Quiz Preview';
  count.textContent = quizData.questions?.length || 0;
  
  questionsContainer.innerHTML = '';
  
  // Show first 3 questions
  const questionsToShow = (quizData.questions || []).slice(0, 3);
  questionsToShow.forEach((q, index) => {
    const questionDiv = document.createElement('div');
    questionDiv.className = 'preview-question';
    
    // Create question title safely using textContent
    const questionTitle = document.createElement('div');
    questionTitle.className = 'preview-question-title';
    questionTitle.textContent = `Question ${index + 1}: ${q.question}`;
    questionDiv.appendChild(questionTitle);
    
    // Create answers container
    const answersDiv = document.createElement('div');
    answersDiv.className = 'preview-answers';
    
    // Create each answer safely
    q.answers.forEach((answer, i) => {
      const answerDiv = document.createElement('div');
      answerDiv.className = `preview-answer ${i === q.correctAnswer ? 'correct' : ''}`;
      answerDiv.textContent = `${answer} ${i === q.correctAnswer ? '✓' : ''}`;
      answersDiv.appendChild(answerDiv);
    });
    
    questionDiv.appendChild(answersDiv);
    questionsContainer.appendChild(questionDiv);
  });
  
  if (quizData.questions?.length > 3) {
    const moreDiv = document.createElement('div');
    moreDiv.style.cssText = 'text-align: center; color: var(--text-secondary); font-style: italic; margin-top: 1rem;';
    moreDiv.textContent = `+ ${quizData.questions.length - 3} more questions...`;
    questionsContainer.appendChild(moreDiv);
  }
  
  modal.classList.remove('hidden');
}

function closePreviewModal() {
  const modal = document.getElementById('quiz-preview-modal');
  modal.classList.add('hidden');
  pendingQuizData = null;
}

function confirmLoadQuiz() {
  if (pendingQuizData) {
    socket.emit('load-quiz', pendingQuizData);
    const title = pendingQuizData.title || 'Quiz';
    showNotification(`Quiz "${title}" loaded!`, 'success');
    closePreviewModal();
  }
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

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', () => {
  // Check for quiz from library (Start button clicked)
  const startQuiz = localStorage.getItem('startQuiz');
  if (startQuiz) {
    try {
      const quizData = JSON.parse(startQuiz);
      socket.emit('load-quiz', quizData);
      localStorage.removeItem('startQuiz');
      showNotification(`Quiz "${quizData.title || 'Quiz'}" loaded from library!`, 'success');
    } catch (error) {
      console.error('Error loading quiz from library:', error);
      localStorage.removeItem('startQuiz');
    }
  }
  
  // Check for pending quiz from creator
  const pendingQuiz = localStorage.getItem('pendingQuiz');
  if (pendingQuiz) {
    document.getElementById('quiz-json').value = pendingQuiz;
    localStorage.removeItem('pendingQuiz');
    showNotification('Quiz loaded from creator! Click "Start Quiz" to begin.', 'success');
  }
});
