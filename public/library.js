// ============ SOCKET CONNECTION ============
const socket = io();
let gameCode = null;

socket.on('connect', () => {
  console.log('Library connected to server');
});

// ============ NOTIFICATION SYSTEM ============
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.textContent = message;
  
  const colors = {
    success: 'var(--success-green)',
    error: 'var(--alert-red)',
    warning: 'var(--warning-orange)',
    info: 'var(--action-blue)'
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

// ============ TOPIC & QUIZ MANAGEMENT ============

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

// ============ QUIZ PREVIEW & START ============

let pendingQuizData = null;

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
  const contentContainer = document.getElementById('quiz-preview-content');
  
  const title = quizData.title || 'Quiz Preview';
  const questionCount = quizData.questions?.length || 0;
  
  contentContainer.innerHTML = `
    <div style="text-align: center; padding: 1.5rem; background: linear-gradient(135deg, hsl(220, 85%, 96%), hsl(270, 70%, 96%)); border-radius: 12px; margin-bottom: 1.5rem;">
      <h3 style="margin: 0 0 0.5rem 0; color: var(--action-blue); font-size: 1.5rem;">${title}</h3>
      <p style="margin: 0; color: var(--text-secondary); font-size: 1.1rem;">${questionCount} ${questionCount === 1 ? 'question' : 'questions'}</p>
    </div>
    
    <div id="preview-questions-container"></div>
  `;
  
  const questionsContainer = document.getElementById('preview-questions-container');
  const questionsToShow = (quizData.questions || []).slice(0, 3);
  
  questionsToShow.forEach((q, index) => {
    const questionDiv = document.createElement('div');
    questionDiv.className = 'preview-question';
    
    const questionTitle = document.createElement('div');
    questionTitle.className = 'preview-question-title';
    questionTitle.textContent = `Question ${index + 1}: ${q.question}`;
    questionDiv.appendChild(questionTitle);
    
    const answersDiv = document.createElement('div');
    answersDiv.className = 'preview-answers';
    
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

function confirmStartQuiz() {
  if (pendingQuizData) {
    // Save quiz to localStorage and redirect to host page
    localStorage.setItem('startQuiz', JSON.stringify(pendingQuizData));
    window.location.href = '/host.html';
  }
}

// ============ INITIALIZATION ============

document.addEventListener('DOMContentLoaded', () => {
  loadTopics();
});
