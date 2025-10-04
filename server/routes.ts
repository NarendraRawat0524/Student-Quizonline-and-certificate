import express, { type Express } from "express";
import { createServer, type Server } from "http";
import { Server as SocketIOServer } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";
import { storage } from "./storage";
import { insertTopicSchema, insertQuizSchema } from "@shared/schema";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer);

  // Helper function to generate unique 4-digit game code
  function generateGameCode(existingCodes: Set<string>): string {
    let code: string;
    do {
      code = Math.floor(1000 + Math.random() * 9000).toString();
    } while (existingCodes.has(code));
    return code;
  }

  // Track multiple game rooms by game code
  const gameRooms = new Map<string, {
    hostId: string;
    players: Record<string, any>;
    quiz: any;
    currentQuestion: number;
    timerDuration: number;
    answers: Record<string, any>;
    quizActive: boolean;
    timerActive: boolean;
    questionStats: Record<number, { correct: number, total: number }>;
    totalPlayersJoined: number;
    timerId?: NodeJS.Timeout;
  }>();

  // Track which room each socket is in
  const socketToRoom = new Map<string, string>();

  // Helper to get game state for a socket
  function getGameState(socketId: string) {
    const gameCode = socketToRoom.get(socketId);
    if (!gameCode) return null;
    return gameRooms.get(gameCode);
  }

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('host-join', () => {
      // Generate unique game code for this host
      const gameCode = generateGameCode(new Set(gameRooms.keys()));
      
      // Create new game room
      gameRooms.set(gameCode, {
        hostId: socket.id,
        players: {},
        quiz: null,
        currentQuestion: 0,
        timerDuration: 15,
        answers: {},
        quizActive: false,
        timerActive: false,
        questionStats: {},
        totalPlayersJoined: 0
      });
      
      socketToRoom.set(socket.id, gameCode);
      socket.join(`game-${gameCode}`);
      socket.join(`host-${gameCode}`);
      
      const gameState = gameRooms.get(gameCode)!;
      // Send deep clone to avoid shared reference issues
      socket.emit('game-state', JSON.parse(JSON.stringify(gameState)));
    });

    socket.on('player-join', (data) => {
      const { playerName, gameCode } = data;
      
      // Validate game code exists
      if (!gameCode || !gameRooms.has(gameCode)) {
        socket.emit('join-error', 'Invalid game code. Please check with your teacher.');
        return;
      }
      
      const gameState = gameRooms.get(gameCode)!;
      
      // Add player to room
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
      
      socketToRoom.set(socket.id, gameCode);
      socket.join(`game-${gameCode}`);
      socket.join(`players-${gameCode}`);
      
      io.to(`host-${gameCode}`).emit('player-joined', JSON.parse(JSON.stringify(gameState.players)));
      socket.emit('join-success', { playerId: socket.id, playerName });
    });

    socket.on('load-quiz', (quiz) => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      
      const gameCode = socketToRoom.get(socket.id)!;
      
      gameState.quiz = quiz;
      gameState.currentQuestion = 0;
      gameState.quizActive = true;
      gameState.answers = {};
      gameState.questionStats = {};
      gameState.totalPlayersJoined = Object.keys(gameState.players).length;
      
      Object.keys(gameState.players).forEach(id => {
        gameState.players[id].score = 0;
        gameState.players[id].streak = 0;
        gameState.players[id].maxStreak = 0;
        gameState.players[id].lastAnswer = null;
        gameState.players[id].correctAnswers = 0;
      });
      
      io.to(`host-${gameCode}`).emit('quiz-loaded', { 
        quiz, 
        players: JSON.parse(JSON.stringify(gameState.players)),
        gameCode: gameCode 
      });
    });

    socket.on('set-timer', (duration) => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      const gameCode = socketToRoom.get(socket.id)!;
      
      gameState.timerDuration = duration;
      io.to(`game-${gameCode}`).emit('timer-duration-updated', duration);
    });

    socket.on('start-question', () => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      const gameCode = socketToRoom.get(socket.id)!;
      
      const question = gameState.quiz.questions[gameState.currentQuestion];
      gameState.answers = {};
      gameState.timerActive = true;
      
      Object.keys(gameState.players).forEach(id => {
        gameState.players[id].lastAnswer = null;
      });
      
      io.to(`game-${gameCode}`).emit('question-started', {
        question,
        questionIndex: gameState.currentQuestion,
        timerDuration: gameState.timerDuration
      });
      
      // Clear existing timer if any
      if (gameState.timerId) {
        clearTimeout(gameState.timerId);
      }
      
      gameState.timerId = setTimeout(() => {
        if (gameState.timerActive) {
          gameState.timerActive = false;
          io.to(`game-${gameCode}`).emit('time-up');
          io.to(`host-${gameCode}`).emit('answers-locked', JSON.parse(JSON.stringify(gameState.answers)));
        }
      }, gameState.timerDuration * 1000);
    });

    socket.on('end-question', () => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      const gameCode = socketToRoom.get(socket.id)!;
      
      if (gameState.timerActive) {
        gameState.timerActive = false;
        if (gameState.timerId) {
          clearTimeout(gameState.timerId);
        }
        io.to(`game-${gameCode}`).emit('time-up');
        io.to(`host-${gameCode}`).emit('answers-locked', JSON.parse(JSON.stringify(gameState.answers)));
      }
    });

    socket.on('submit-answer', (answerIndex) => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      const gameCode = socketToRoom.get(socket.id)!;
      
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
      io.to(`host-${gameCode}`).emit('player-answered', {
        playerId: socket.id,
        playerName: player.name,
        answerIndex,
        isCorrect,
        players: JSON.parse(JSON.stringify(gameState.players)),
        answerCount: answerCount
      });
    });

    socket.on('show-results', () => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      const gameCode = socketToRoom.get(socket.id)!;
      
      const question = gameState.quiz.questions[gameState.currentQuestion];
      io.to(`game-${gameCode}`).emit('results', {
        question,
        correctAnswer: question.correctAnswer,
        answers: JSON.parse(JSON.stringify(gameState.answers)),
        players: JSON.parse(JSON.stringify(gameState.players))
      });
    });

    socket.on('next-question', () => {
      const gameState = getGameState(socket.id);
      if (!gameState) return;
      const gameCode = socketToRoom.get(socket.id)!;
      
      gameState.currentQuestion += 1;
      gameState.timerActive = false;
      
      if (gameState.currentQuestion < gameState.quiz.questions.length) {
        io.to(`game-${gameCode}`).emit('next-question-ready', gameState.currentQuestion);
      } else {
        // Calculate badges for each player
        const playerArray = Object.values(gameState.players);
        const totalQuestions = gameState.quiz.questions.length;
        const maxScore = Math.max(...playerArray.map(p => p.score));
        const maxStreakValue = Math.max(...playerArray.map(p => p.maxStreak || 0));
        
        // Add badges to each player
        const playersWithBadges = { ...gameState.players };
        for (const playerId in playersWithBadges) {
          const player = playersWithBadges[playerId];
          player.badges = [];
          
          // Perfect Score badge
          if (player.correctAnswers === totalQuestions) {
            player.badges.push({
              icon: '💯',
              title: 'Perfect Score',
              description: 'Got all questions correct!'
            });
          }
          
          // Streak Master badge
          if (player.maxStreak > 0 && player.maxStreak === maxStreakValue) {
            player.badges.push({
              icon: '🔥',
              title: 'Streak Master',
              description: `${player.maxStreak} question streak!`
            });
          }
          
          // Top Scorer badge (everyone gets it in 1-to-1!)
          if (player.score === maxScore) {
            player.badges.push({
              icon: '👑',
              title: 'Top Scorer',
              description: `${player.score} points!`
            });
          }
        }
        
        io.to(`game-${gameCode}`).emit('quiz-finished', {
          players: JSON.parse(JSON.stringify(playersWithBadges)),
          questionStats: JSON.parse(JSON.stringify(gameState.questionStats)),
          quiz: gameState.quiz,
          totalPlayersJoined: gameState.totalPlayersJoined
        });
      }
    });

    socket.on('disconnect', () => {
      const gameCode = socketToRoom.get(socket.id);
      if (!gameCode) {
        console.log('User disconnected:', socket.id);
        return;
      }
      
      const gameState = gameRooms.get(gameCode);
      if (!gameState) return;
      
      // If host disconnects, clean up the room
      if (gameState.hostId === socket.id) {
        if (gameState.timerId) {
          clearTimeout(gameState.timerId);
        }
        gameRooms.delete(gameCode);
        io.to(`game-${gameCode}`).emit('host-disconnected');
        console.log(`Host disconnected, room ${gameCode} cleaned up`);
      } 
      // If player disconnects, remove from players
      else if (gameState.players[socket.id]) {
        delete gameState.players[socket.id];
        io.to(`host-${gameCode}`).emit('player-left', JSON.parse(JSON.stringify(gameState.players)));
      }
      
      socketToRoom.delete(socket.id);
      console.log('User disconnected:', socket.id);
    });
  });

  // REST API Routes for Topics and Quizzes
  
  // Topics
  app.get("/api/topics", async (req, res) => {
    try {
      const topics = await storage.getTopics();
      res.json(topics);
    } catch (error) {
      console.error("Error fetching topics:", error);
      res.status(500).json({ error: "Failed to fetch topics" });
    }
  });

  app.post("/api/topics", async (req, res) => {
    try {
      const topic = insertTopicSchema.parse(req.body);
      const newTopic = await storage.createTopic(topic);
      res.status(201).json(newTopic);
    } catch (error) {
      console.error("Error creating topic:", error);
      res.status(400).json({ error: "Failed to create topic" });
    }
  });

  app.delete("/api/topics/:id", async (req, res) => {
    try {
      await storage.deleteTopic(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting topic:", error);
      res.status(500).json({ error: "Failed to delete topic" });
    }
  });

  // Quizzes
  app.get("/api/quizzes", async (req, res) => {
    try {
      const quizzes = await storage.getQuizzes();
      res.json(quizzes);
    } catch (error) {
      console.error("Error fetching quizzes:", error);
      res.status(500).json({ error: "Failed to fetch quizzes" });
    }
  });

  app.get("/api/topics/:topicId/quizzes", async (req, res) => {
    try {
      const quizzes = await storage.getQuizzesByTopic(req.params.topicId);
      res.json(quizzes);
    } catch (error) {
      console.error("Error fetching quizzes by topic:", error);
      res.status(500).json({ error: "Failed to fetch quizzes" });
    }
  });

  app.get("/api/quizzes/:id", async (req, res) => {
    try {
      const quiz = await storage.getQuiz(req.params.id);
      if (!quiz) {
        return res.status(404).json({ error: "Quiz not found" });
      }
      res.json(quiz);
    } catch (error) {
      console.error("Error fetching quiz:", error);
      res.status(500).json({ error: "Failed to fetch quiz" });
    }
  });

  app.post("/api/quizzes", async (req, res) => {
    try {
      const quiz = insertQuizSchema.parse(req.body);
      const newQuiz = await storage.createQuiz(quiz);
      res.status(201).json(newQuiz);
    } catch (error) {
      console.error("Error creating quiz:", error);
      res.status(400).json({ error: "Failed to create quiz" });
    }
  });

  app.put("/api/quizzes/:id", async (req, res) => {
    try {
      const quiz = insertQuizSchema.partial().parse(req.body);
      const updatedQuiz = await storage.updateQuiz(req.params.id, quiz);
      if (!updatedQuiz) {
        return res.status(404).json({ error: "Quiz not found" });
      }
      res.json(updatedQuiz);
    } catch (error) {
      console.error("Error updating quiz:", error);
      res.status(400).json({ error: "Failed to update quiz" });
    }
  });

  app.delete("/api/quizzes/:id", async (req, res) => {
    try {
      await storage.deleteQuiz(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting quiz:", error);
      res.status(500).json({ error: "Failed to delete quiz" });
    }
  });

  return httpServer;
}
