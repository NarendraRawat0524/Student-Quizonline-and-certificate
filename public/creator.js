// Quiz Creator Logic

let questionCount = 0;
let editMode = false;
let editingQuizId = null;

// Initialize with one blank question
document.addEventListener('DOMContentLoaded', () => {
  // Check if we're in edit mode or quicksave mode
  const urlParams = new URLSearchParams(window.location.search);
  const quizId = urlParams.get('edit');
  const quicksave = urlParams.get('quicksave');
  
  if (quizId) {
    editMode = true;
    editingQuizId = quizId;
    loadQuizForEditing(quizId);
  } else if (quicksave === 'true') {
    loadQuickSaveQuiz();
  } else {
    addQuestion();
  }
  
  loadTopics();
  
  // Update page title if in edit mode
  if (editMode) {
    document.title = 'Edit Quiz';
    const pageTitle = document.querySelector('h1');
    if (pageTitle) {
      pageTitle.textContent = 'Edit Quiz';
    }
  } else if (quicksave === 'true') {
    document.title = 'Save Quiz to Library';
    const pageTitle = document.querySelector('h1');
    if (pageTitle) {
      pageTitle.textContent = '💾 Save Quiz to Library';
    }
  }
});

async function loadQuizForEditing(quizId) {
  try {
    const response = await fetch(`/api/quizzes/${quizId}`);
    if (!response.ok) {
      throw new Error('Failed to load quiz');
    }
    
    const quiz = await response.json();
    
    // Set quiz title and topic
    document.getElementById('quiz-title').value = quiz.title;
    document.getElementById('topic-select').value = quiz.topicId;
    
    // Clear container
    document.getElementById('questions-container').innerHTML = '';
    questionCount = 0;
    
    // Load questions
    const quizData = quiz.questions;
    if (quizData && quizData.questions && Array.isArray(quizData.questions)) {
      quizData.questions.forEach((q, index) => {
        addQuestion();
        const questionCard = document.querySelector(`.question-card:nth-child(${index + 1})`);
        
        // Set question text
        questionCard.querySelector('.question-input').value = q.question;
        
        // Set answers
        const answerInputs = questionCard.querySelectorAll('.answer-input');
        q.answers.forEach((answer, ansIndex) => {
          if (answerInputs[ansIndex]) {
            answerInputs[ansIndex].value = answer;
          }
        });
        
        // Set correct answer
        const correctRadio = questionCard.querySelector(`input[type="radio"][value="${q.correctAnswer}"]`);
        if (correctRadio) {
          correctRadio.checked = true;
        }
      });
    }
    
    // Update save button text
    const saveButton = document.querySelector('[data-testid="button-save-library"]');
    if (saveButton) {
      saveButton.textContent = 'Update Quiz';
    }
  } catch (error) {
    console.error('Error loading quiz for editing:', error);
    alert('Failed to load quiz for editing. Redirecting to creator...');
    window.location.href = '/creator.html';
  }
}

function loadQuickSaveQuiz() {
  try {
    const quickLoadQuiz = localStorage.getItem('quickLoadQuiz');
    if (!quickLoadQuiz) {
      alert('No quiz found to save. Redirecting to creator...');
      window.location.href = '/creator.html';
      return;
    }
    
    const quizData = JSON.parse(quickLoadQuiz);
    localStorage.removeItem('quickLoadQuiz');
    
    // Set quiz title
    document.getElementById('quiz-title').value = quizData.title || '';
    
    // Clear container
    document.getElementById('questions-container').innerHTML = '';
    questionCount = 0;
    
    // Load questions
    if (quizData.questions && Array.isArray(quizData.questions)) {
      quizData.questions.forEach((q, index) => {
        addQuestion();
        const questionCard = document.querySelector(`.question-card:nth-child(${index + 1})`);
        
        // Set question text
        questionCard.querySelector('.question-input').value = q.question;
        
        // Set answers
        const answerInputs = questionCard.querySelectorAll('.answer-input');
        q.answers.forEach((answer, ansIndex) => {
          if (answerInputs[ansIndex]) {
            answerInputs[ansIndex].value = answer;
          }
        });
        
        // Set correct answer
        const correctRadio = questionCard.querySelector(`input[type="radio"][value="${q.correctAnswer}"]`);
        if (correctRadio) {
          correctRadio.checked = true;
        }
      });
    }
    
    // Show notification
    setTimeout(() => {
      const notification = document.createElement('div');
      notification.textContent = 'Quiz loaded! Choose a topic and click "Save to Library"';
      notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: var(--action-blue); color: white; padding: 1rem 2rem; border-radius: 12px; font-weight: 700; z-index: 9999; box-shadow: 0 4px 12px rgba(0,0,0,0.2);';
      document.body.appendChild(notification);
      
      setTimeout(() => notification.remove(), 4000);
    }, 300);
  } catch (error) {
    console.error('Error loading quick save quiz:', error);
    alert('Failed to load quiz. Redirecting to creator...');
    localStorage.removeItem('quickLoadQuiz');
    window.location.href = '/creator.html';
  }
}

function addQuestion() {
  questionCount++;
  const container = document.getElementById('questions-container');
  
  const questionCard = document.createElement('div');
  questionCard.className = 'question-card';
  questionCard.id = `question-${questionCount}`;
  questionCard.dataset.questionId = questionCount;
  
  questionCard.innerHTML = `
    <div class="question-header">
      <div class="question-number">Question ${questionCount}</div>
      <button onclick="removeQuestion(${questionCount})" class="remove-question-btn" data-testid="button-remove-${questionCount}">
        Remove
      </button>
    </div>
    
    <input 
      type="text" 
      class="question-input" 
      placeholder="Enter your question here..."
      data-testid="input-question-${questionCount}"
    >
    
    <div class="answers-container">
      <div class="answer-row">
        <label class="correct-label">
          <input type="radio" name="correct-${questionCount}" value="0" class="correct-radio" data-testid="radio-correct-${questionCount}-0">
          Correct?
        </label>
        <input 
          type="text" 
          class="answer-input" 
          placeholder="Answer 1"
          data-testid="input-answer-${questionCount}-0"
        >
      </div>
      
      <div class="answer-row">
        <label class="correct-label">
          <input type="radio" name="correct-${questionCount}" value="1" class="correct-radio" data-testid="radio-correct-${questionCount}-1">
          Correct?
        </label>
        <input 
          type="text" 
          class="answer-input" 
          placeholder="Answer 2"
          data-testid="input-answer-${questionCount}-1"
        >
      </div>
      
      <div class="answer-row">
        <label class="correct-label">
          <input type="radio" name="correct-${questionCount}" value="2" class="correct-radio" data-testid="radio-correct-${questionCount}-2">
          Correct?
        </label>
        <input 
          type="text" 
          class="answer-input" 
          placeholder="Answer 3"
          data-testid="input-answer-${questionCount}-2"
        >
      </div>
      
      <div class="answer-row">
        <label class="correct-label">
          <input type="radio" name="correct-${questionCount}" value="3" class="correct-radio" data-testid="radio-correct-${questionCount}-3">
          Correct?
        </label>
        <input 
          type="text" 
          class="answer-input" 
          placeholder="Answer 4"
          data-testid="input-answer-${questionCount}-3"
        >
      </div>
    </div>
  `;
  
  container.appendChild(questionCard);
  
  // Auto-select first answer as correct by default
  const firstRadio = questionCard.querySelector('input[type="radio"]');
  if (firstRadio) {
    firstRadio.checked = true;
  }
}

function removeQuestion(id) {
  const questionCard = document.getElementById(`question-${id}`);
  if (questionCard) {
    questionCard.remove();
  }
  
  // Renumber remaining questions
  renumberQuestions();
}

function renumberQuestions() {
  const questions = document.querySelectorAll('.question-card');
  questions.forEach((card, index) => {
    const number = index + 1;
    const numberDiv = card.querySelector('.question-number');
    if (numberDiv) {
      numberDiv.textContent = `Question ${number}`;
    }
  });
}

function generateJSON() {
  const title = document.getElementById('quiz-title').value.trim() || 'Untitled Quiz';
  const questions = [];
  const questionCards = document.querySelectorAll('.question-card');
  
  let hasError = false;
  let errorMessage = '';
  
  questionCards.forEach((card, index) => {
    const questionInput = card.querySelector('.question-input');
    const answerInputs = card.querySelectorAll('.answer-input');
    const correctRadios = card.querySelectorAll('input[type="radio"]');
    
    const questionText = questionInput.value.trim();
    const answers = Array.from(answerInputs).map(input => input.value.trim());
    
    // Find selected correct answer
    let correctAnswer = 0;
    correctRadios.forEach((radio, i) => {
      if (radio.checked) {
        correctAnswer = i;
      }
    });
    
    // Validation
    if (!questionText) {
      hasError = true;
      errorMessage = `Question ${index + 1} is missing a question text!`;
      return;
    }
    
    if (answers.some(a => !a)) {
      hasError = true;
      errorMessage = `Question ${index + 1} has empty answer fields!`;
      return;
    }
    
    questions.push({
      question: questionText,
      answers: answers,
      correctAnswer: correctAnswer
    });
  });
  
  if (hasError) {
    alert(errorMessage);
    return null;
  }
  
  if (questions.length === 0) {
    alert('Please add at least one question!');
    return null;
  }
  
  const quiz = {
    title: title,
    questions: questions
  };
  
  const jsonString = JSON.stringify(quiz, null, 2);
  
  // Display JSON
  document.getElementById('json-output').value = jsonString;
  document.getElementById('json-container').classList.remove('hidden');
  
  // Scroll to JSON
  document.getElementById('json-container').scrollIntoView({ behavior: 'smooth' });
  
  return jsonString;
}

function copyToHost() {
  const jsonString = generateJSON();
  
  if (jsonString) {
    // Store in localStorage
    localStorage.setItem('pendingQuiz', jsonString);
    
    // Navigate to host page
    window.location.href = '/host.html';
  }
}

// ============ TOPIC MANAGEMENT ============

async function loadTopics() {
  try {
    const response = await fetch('/api/topics');
    const topics = await response.json();
    
    const select = document.getElementById('topic-select');
    select.innerHTML = '<option value="">Select a topic...</option>';
    
    topics.forEach(topic => {
      const option = document.createElement('option');
      option.value = topic.id;
      option.textContent = topic.name;
      select.appendChild(option);
    });
  } catch (error) {
    console.error('Error loading topics:', error);
  }
}

async function saveToLibrary() {
  const title = document.getElementById('quiz-title').value.trim();
  const topicId = document.getElementById('topic-select').value;
  
  if (!title) {
    alert('Please enter a quiz title!');
    return;
  }
  
  if (!topicId) {
    alert('Please select a topic to save this quiz to!');
    return;
  }
  
  // Build the quiz object (same as generateJSON but without displaying)
  const questions = [];
  let hasError = false;
  let errorMessage = '';
  
  const questionCards = document.querySelectorAll('.question-card');
  questionCards.forEach((card, index) => {
    const questionInput = card.querySelector('.question-input');
    const answerInputs = card.querySelectorAll('.answer-input');
    const correctRadio = card.querySelector('input[type="radio"]:checked');
    
    const questionText = questionInput.value.trim();
    if (!questionText) {
      hasError = true;
      errorMessage = `Question ${index + 1} is empty!`;
      return;
    }
    
    const answers = [];
    answerInputs.forEach(input => {
      const text = input.value.trim();
      if (!text) {
        hasError = true;
        errorMessage = `Question ${index + 1} has empty answers!`;
        return;
      }
      answers.push(text);
    });
    
    if (!correctRadio) {
      hasError = true;
      errorMessage = `Question ${index + 1} doesn't have a correct answer selected!`;
      return;
    }
    
    const correctAnswer = parseInt(correctRadio.value);
    
    questions.push({
      question: questionText,
      answers: answers,
      correctAnswer: correctAnswer
    });
  });
  
  if (hasError) {
    alert(errorMessage);
    return;
  }
  
  if (questions.length === 0) {
    alert('Please add at least one question!');
    return;
  }
  
  const quizData = {
    title: title,
    questions: questions
  };
  
  try {
    const url = editMode ? `/api/quizzes/${editingQuizId}` : '/api/quizzes';
    const method = editMode ? 'PUT' : 'POST';
    
    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title,
        topicId: topicId,
        questions: quizData
      })
    });
    
    if (response.ok) {
      if (editMode) {
        alert('Quiz updated successfully!');
        // Redirect back to host page
        window.location.href = '/host.html';
      } else {
        alert('Quiz saved to library!');
        // Optionally clear the form
        document.getElementById('quiz-title').value = '';
        document.getElementById('topic-select').value = '';
        // Clear questions
        document.getElementById('questions-container').innerHTML = '';
        questionCount = 0;
        addQuestion();
      }
    } else {
      const error = await response.json();
      alert(error.error || `Failed to ${editMode ? 'update' : 'save'} quiz`);
    }
  } catch (error) {
    console.error(`Error ${editMode ? 'updating' : 'saving'} quiz:`, error);
    alert(`Failed to ${editMode ? 'update' : 'save'} quiz`);
  }
}

// ============ JSON IMPORT ============

function importFromJSON() {
  const jsonInput = document.getElementById('json-import').value.trim();
  
  if (!jsonInput) {
    alert('Please paste JSON code first!');
    return;
  }
  
  try {
    const quizData = JSON.parse(jsonInput);
    
    // Validate JSON structure
    if (!quizData.title || !quizData.questions || !Array.isArray(quizData.questions)) {
      alert('Invalid JSON format. Make sure it has "title" and "questions" array.');
      return;
    }
    
    // Set quiz title
    document.getElementById('quiz-title').value = quizData.title;
    
    // Clear existing questions
    document.getElementById('questions-container').innerHTML = '';
    questionCount = 0;
    
    // Add each question from JSON with validation
    let hasWarnings = false;
    const warnings = [];
    
    quizData.questions.forEach((q, index) => {
      // Validate question structure
      if (!q.question || !q.answers || !Array.isArray(q.answers)) {
        warnings.push(`Question ${index + 1}: Missing question text or answers`);
        hasWarnings = true;
        return;
      }
      
      if (q.answers.length !== 4) {
        warnings.push(`Question ${index + 1}: Must have exactly 4 answers (found ${q.answers.length})`);
        hasWarnings = true;
        return;
      }
      
      if (q.correctAnswer < 0 || q.correctAnswer > 3) {
        warnings.push(`Question ${index + 1}: correctAnswer must be 0-3 (found ${q.correctAnswer})`);
        hasWarnings = true;
        return;
      }
      
      addQuestion();
      
      const questionCard = document.querySelector(`#question-${questionCount}`);
      if (questionCard) {
        // Set question text
        questionCard.querySelector('.question-input').value = q.question;
        
        // Set answers
        const answerInputs = questionCard.querySelectorAll('.answer-input');
        q.answers.forEach((answer, i) => {
          if (answerInputs[i]) {
            answerInputs[i].value = answer;
          }
        });
        
        // Set correct answer
        const correctRadio = questionCard.querySelector(`input[name="correct-${questionCount}"][value="${q.correctAnswer}"]`);
        if (correctRadio) {
          correctRadio.checked = true;
        }
      }
    });
    
    // Clear the JSON input
    document.getElementById('json-import').value = '';
    
    // Show result message
    const importedCount = questionCount;
    if (hasWarnings) {
      alert(`Import completed with warnings:\n\n${warnings.join('\n')}\n\nImported ${importedCount} valid questions. Please fix the issues or remove invalid questions before saving.`);
    } else {
      alert(`Imported ${importedCount} questions! Now select a topic and save to library.`);
    }
  } catch (error) {
    console.error('JSON parse error:', error);
    alert('Invalid JSON format. Please check your JSON syntax and try again.');
  }
}
