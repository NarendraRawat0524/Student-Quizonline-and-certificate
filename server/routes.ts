import express, { type Express } from "express";
import { createServer, type Server } from "http";
import { Server as SocketIOServer } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer);

  // Helper function to generate 6-digit game code
  function generateGameCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // Game state
  let gameState = {
    players: {} as Record<string, any>,
    quiz: null as any,
    currentQuestion: 0,
    timerDuration: 15,
    answers: {} as Record<string, any>,
    quizActive: false,
    timerActive: false,
    gameCode: '' as string,
    questionStats: {} as Record<number, { correct: number, total: number }>,
    totalPlayersJoined: 0
  };

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('host-join', () => {
      socket.join('host');
      socket.emit('game-state', gameState);
    });

    socket.on('player-join', (data) => {
      const { playerName, gameCode } = data;
      
      // Validate game code if quiz is active
      if (gameState.quizActive && gameCode !== gameState.gameCode) {
        socket.emit('join-error', 'Invalid game code. Please check with your teacher.');
        return;
      }
      
      // If no quiz is active yet, allow joining without code (backwards compatibility)
      if (!gameState.quizActive && !gameCode) {
        // Allow joining
      }
      
      gameState.players[socket.id] = {
        id: socket.id,
        name: playerName,
        score: 0,
        streak: 0,
        maxStreak: 0,
        lastAnswer: null,
        correctAnswers: 0
      };
      
      if (gameState.quizActive) {
        gameState.totalPlayersJoined += 1;
      }
      
      socket.join('players');
      io.to('host').emit('player-joined', gameState.players);
      socket.emit('join-success', { playerId: socket.id, playerName });
    });

    socket.on('load-quiz', (quiz) => {
      gameState.quiz = quiz;
      gameState.currentQuestion = 0;
      gameState.quizActive = true;
      gameState.answers = {};
      gameState.gameCode = generateGameCode();
      gameState.questionStats = {};
      gameState.totalPlayersJoined = Object.keys(gameState.players).length;
      
      Object.keys(gameState.players).forEach(id => {
        gameState.players[id].score = 0;
        gameState.players[id].streak = 0;
        gameState.players[id].maxStreak = 0;
        gameState.players[id].lastAnswer = null;
        gameState.players[id].correctAnswers = 0;
      });
      
      io.to('host').emit('quiz-loaded', { 
        quiz, 
        players: gameState.players,
        gameCode: gameState.gameCode 
      });
    });

    socket.on('set-timer', (duration) => {
      gameState.timerDuration = duration;
      io.emit('timer-duration-updated', duration);
    });

    socket.on('start-question', () => {
      const question = gameState.quiz.questions[gameState.currentQuestion];
      gameState.answers = {};
      gameState.timerActive = true;
      
      Object.keys(gameState.players).forEach(id => {
        gameState.players[id].lastAnswer = null;
      });
      
      io.emit('question-started', {
        question,
        questionIndex: gameState.currentQuestion,
        timerDuration: gameState.timerDuration
      });
      
      setTimeout(() => {
        if (gameState.timerActive) {
          gameState.timerActive = false;
          io.emit('time-up');
          io.to('host').emit('answers-locked', gameState.answers);
        }
      }, gameState.timerDuration * 1000);
    });

    socket.on('end-question', () => {
      if (gameState.timerActive) {
        gameState.timerActive = false;
        io.emit('time-up');
        io.to('host').emit('answers-locked', gameState.answers);
      }
    });

    socket.on('submit-answer', (answerIndex) => {
      if (!gameState.timerActive) {
        socket.emit('answer-rejected', 'Time is up!');
        return;
      }
      
      const player = gameState.players[socket.id];
      if (!player) return;
      
      const question = gameState.quiz.questions[gameState.currentQuestion];
      const isCorrect = answerIndex === question.correctAnswer;
      
      // Track question statistics
      if (!gameState.questionStats[gameState.currentQuestion]) {
        gameState.questionStats[gameState.currentQuestion] = { correct: 0, total: 0 };
      }
      gameState.questionStats[gameState.currentQuestion].total += 1;
      if (isCorrect) {
        gameState.questionStats[gameState.currentQuestion].correct += 1;
      }
      
      let points = 0;
      if (isCorrect) {
        points = 100;
        
        if (player.streak >= 1) {
          points += 50;
        }
        
        player.streak += 1;
        player.score += points;
        player.correctAnswers += 1;
        
        // Update max streak if current streak is higher
        if (player.streak > player.maxStreak) {
          player.maxStreak = player.streak;
        }
      } else {
        player.streak = 0;
      }
      
      player.lastAnswer = isCorrect ? 'correct' : 'incorrect';
      
      gameState.answers[socket.id] = {
        playerName: player.name,
        answerIndex,
        isCorrect,
        points
      };
      
      socket.emit('answer-result', {
        isCorrect,
        points,
        streak: player.streak,
        totalScore: player.score
      });
      
      const answerCount = Object.keys(gameState.answers).length;
      io.to('host').emit('player-answered', {
        playerId: socket.id,
        playerName: player.name,
        answerIndex,
        isCorrect,
        players: gameState.players,
        answerCount: answerCount
      });
    });

    socket.on('show-results', () => {
      const question = gameState.quiz.questions[gameState.currentQuestion];
      io.emit('results', {
        question,
        correctAnswer: question.correctAnswer,
        answers: gameState.answers,
        players: gameState.players
      });
    });

    socket.on('next-question', () => {
      gameState.currentQuestion += 1;
      gameState.timerActive = false;
      
      if (gameState.currentQuestion < gameState.quiz.questions.length) {
        io.emit('next-question-ready', gameState.currentQuestion);
      } else {
        io.emit('quiz-finished', {
          players: gameState.players,
          questionStats: gameState.questionStats,
          quiz: gameState.quiz,
          totalPlayersJoined: gameState.totalPlayersJoined
        });
      }
    });

    socket.on('disconnect', () => {
      if (gameState.players[socket.id]) {
        delete gameState.players[socket.id];
        io.to('host').emit('player-left', gameState.players);
      }
      console.log('User disconnected:', socket.id);
    });
  });

  return httpServer;
}
