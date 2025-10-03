// Quiz Creator Logic

let questionCount = 0;

// Initialize with one blank question
document.addEventListener('DOMContentLoaded', () => {
  addQuestion();
});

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
        🗑️ Remove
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
