# Kahoot-Style Quiz App

## Overview

This is a real-time, kid-friendly quiz game application inspired by Kahoot. The application enables live interactive quizzes where a host controls the game flow and multiple players compete simultaneously. The system features countdown timers, streak bonuses, visual feedback with confetti effects, and sound effects - all designed with a vibrant, playful interface optimized for young learners.

### Key Features

- **Topic-Based Quiz Library**: Teachers can create topics (e.g., "Fractions", "Grammar") and organize quizzes within them for easy management and reuse
- **Quiz Creator**: Visual quiz builder with no JSON required - create questions with multiple choice answers
- **Persistent Storage**: Quizzes are saved to PostgreSQL database and can be loaded anytime
- **Real-Time Gameplay**: Live multiplayer quiz sessions with countdown timers and instant feedback
- **Scoring System**: Points based on speed and accuracy, with streak bonuses for consecutive correct answers
- **Awards & Badges**: Perfect Score, Streak Master, and Top Scorer badges displayed on finish screen
- **Statistics Dashboard**: Completion rates, correct answer percentages, and CSV export for analysis

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Dual Interface Pattern**: The application uses two separate frontend approaches:

1. **React SPA (Vite + React)**: Modern single-page application setup using Vite as the build tool, React for the UI framework, and TanStack Query for data fetching. This includes shadcn/ui component library with Radix UI primitives and Tailwind CSS for styling. Located in `/client/src`.

2. **Vanilla HTML/CSS/JS**: Standalone quiz game interface with **3 dedicated pages** served from `/public`:
   - **Landing (index.html)**: 3 navigation buttons (Host, Join, Create) with colorful gradient styling
   - **Host (host.html)**: Dual-mode interface with toggle buttons
     - **Library Mode** (default): Browse saved quizzes organized by topics, create topics, start games from saved quizzes
     - **Quick Load Mode**: Paste JSON for immediate quiz hosting or save to library
   - **Creator (creator.html)**: Visual quiz builder for creating/editing quizzes, supports quicksave to library
   - **Player (player.html)**: Join games using 4-digit codes

**Page Separation & User Flows**:
- **Host Flow - Library Mode**: Browse topics → Select topic → View quizzes → Click "Start" → Quiz loads immediately
- **Host Flow - Quick Load Mode**: Paste JSON → Either "Start Quiz" immediately OR "Save to Library" for later use
- **Creator Flow**: Build quiz manually → Save to library with topic selection
- **Landing Flow**: Clear 3-button navigation for streamlined access to all features

**Rationale**: The dual approach allows flexibility - the React infrastructure is available for potential future features requiring complex state management, while the vanilla implementation keeps the core quiz game lightweight and performant. The consolidated 3-page structure with dual-mode host interface provides cleaner UX while maintaining all functionality.

### Backend Architecture

**Express + Socket.IO Server**: Node.js/Express server with Socket.IO for real-time bidirectional communication between hosts and players.

**Multi-Room Game Architecture** (Production-Ready): Supports concurrent isolated games using room-based state management:

- **gameRooms Map**: Stores isolated game state keyed by unique 4-digit game codes
- **socketToRoom Map**: Tracks which room (game code) each socket belongs to
- **Unique Game Codes**: Collision-safe generation ensures each game has a unique 4-digit code (1000-9999)
- **Room-Scoped Channels**: Socket.IO rooms (`game-${code}`, `host-${code}`, `players-${code}`) ensure event isolation
- **State Isolation**: All emitted objects are deep-cloned to prevent shared reference issues between rooms
- **Clean Lifecycle**: Host disconnect cleans up entire room (timers, state), player disconnect only removes from their room

**Key Game State Properties** (per room):
- `hostId`: Socket ID of the host
- `players`: Object mapping socket IDs to player data (name, score, streak)
- `quiz`: Currently loaded quiz with questions and answers
- `currentQuestion`: Index of active question
- `timerDuration`: Configurable countdown duration (5-60 seconds)
- `answers`: Player responses for current question
- `quizActive`, `timerActive`: Flags for game flow control
- `timerId`: NodeJS timeout reference for cleanup
- `questionStats`, `totalPlayersJoined`: Analytics data

### Real-Time Communication Pattern

**Socket.IO Events** (all room-scoped):
- **Host events**: `host-join`, `load-quiz`, `set-timer`, `start-question`, `show-results`, `next-question`
- **Player events**: `player-join` (with game code), `submit-answer`
- **Broadcast events**: `player-joined`, `player-left`, `question-started`, `time-up`, `player-answered`, `quiz-loaded`, `host-disconnected`

**Flow**: 
1. Host joins → Server generates unique game code → Creates isolated room
2. Players join with code → Server validates and adds to correct room
3. Host triggers actions → Server updates room state → Server broadcasts to room only
4. Complete isolation between concurrent games

### Design System

**Kid-Friendly Visual Design**: Inspired by Kahoot's high-energy educational game aesthetic:

- **Color-coded feedback**: Action Blue (primary), Success Green (correct), Alert Red (incorrect/time warnings), Warning Orange (10-second countdown), Streak Gold (achievements)
- **Typography**: Nunito/Poppins for readability, Fredoka One for playful headings
- **Interactive feedback**: Confetti animations on correct answers, pulsing animations for timer warnings, sound effects using Web Audio API
- **Responsive timer states**: Visual color transitions (blue → orange at 10s → red/pulsing at 5s)

**Design Files**: 
- `/design_guidelines.md`: Comprehensive design specifications including color palette, typography scale, and Kahoot-inspired principles
- `/tailwind.config.ts`: Extended Tailwind configuration with custom colors and border radius values
- `/client/src/index.css`: Global styles and CSS custom properties

### External Dependencies

**Real-Time Communication**:
- **Socket.IO**: WebSocket library for bidirectional event-based communication between hosts/players and server

**UI Framework (React Path)**:
- **Radix UI**: Accessible, unstyled component primitives (dialogs, dropdowns, toasts, etc.)
- **shadcn/ui**: Pre-styled component collection built on Radix UI
- **Tailwind CSS**: Utility-first CSS framework
- **TanStack Query**: Server state management and data fetching

**Database & Persistence**:
- **Drizzle ORM**: TypeScript ORM configured for PostgreSQL
- **@neondatabase/serverless**: Neon database driver for serverless PostgreSQL
- **Quiz Library Storage**: PostgreSQL database now actively used for persistent quiz storage with topic organization
  - **Topics**: Teachers create topics (e.g., "Fractions", "Grammar") to organize quizzes
  - **Quizzes**: Each quiz is saved with title, topic association, and questions (stored as JSONB)
  - **Schema**: `topics` table (id, name, userId) and `quizzes` table (id, title, topicId, questions, userId)
- **Game State**: Still ephemeral and memory-based for active gameplay (no persistence of live game sessions)

**Build Tools**:
- **Vite**: Fast frontend build tool and dev server
- **esbuild**: JavaScript bundler for production server build
- **tsx**: TypeScript execution for development

**Optional AI Integration**:
- **Google Gemini API**: Configured for potential future AI-powered quiz question generation (not currently implemented)
- **Setup**: Uses Replit Secrets for `GEMINI_API_KEY` environment variable

**Audio**:
- **Web Audio API**: Browser-native audio synthesis for beep and success sound effects (no external audio library dependencies)