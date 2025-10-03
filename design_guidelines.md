# Design Guidelines: Kid-Friendly Live Quiz Game

## Design Approach: Reference-Based (Kahoot + Educational Gaming)

**Primary Inspiration:** Kahoot's playful, high-energy educational game interface
**Supporting References:** Duolingo (gamification), Prodigy (kid-friendly mechanics), Gimkit (modern quiz aesthetics)

**Core Principles:**
- High-energy visual design that excites and motivates young learners
- Instant visual feedback for every action (correct/incorrect, timer warnings)
- Clear visual hierarchy optimized for quick comprehension
- Celebration-focused design that rewards engagement

---

## Color Palette

**Primary Colors (Vibrant & Energetic):**
- **Action Blue:** 220 85% 55% - Primary buttons, timer active state
- **Success Green:** 145 75% 50% - Correct answer feedback, streak badges
- **Alert Red:** 0 85% 60% - Time warnings (last 5 seconds), incorrect answers
- **Warning Orange:** 30 90% 55% - Timer transitioning to danger zone (5-10s remaining)

**Background & Surface:**
- **Light Mode Base:** 210 20% 98% - Main background
- **Card Surface:** 0 0% 100% - Quiz cards, player panels
- **Dark Overlay:** 220 15% 15% 85% opacity - Modal backgrounds, notifications

**Accent Colors:**
- **Streak Gold:** 45 95% 60% - Streak counter highlights, achievement badges
- **Playful Purple:** 270 70% 65% - Host controls, special UI elements

**Text:**
- **Primary Text:** 220 15% 20% - Questions, main content
- **Secondary Text:** 220 10% 45% - Instructions, metadata
- **White Text:** 0 0% 100% - On colored buttons

---

## Typography

**Font Families:**
- **Primary:** 'Nunito', 'Poppins' fallback - Friendly, rounded, highly readable for kids
- **Display:** 'Fredoka One' or 'Baloo 2' - Bold, playful headings (question text, game title)
- **Monospace:** 'Courier New' - Timer display for clear digit reading

**Scale:**
- **Hero (Questions):** 2.5rem (40px) - Bold, 800 weight
- **Large (Timer):** 3rem (48px) - Extrabold, 900 weight
- **Button Text:** 1.25rem (20px) - Semibold, 600 weight
- **Body:** 1rem (16px) - Regular, 400 weight
- **Small (Meta):** 0.875rem (14px) - Medium, 500 weight

---

## Layout System

**Spacing Units (Tailwind):** Use 4, 6, 8, 12, 16 for consistent rhythm (p-4, m-8, gap-6, etc.)

**Player Screen:**
- Full viewport height sections for immersive experience
- Centered content with max-w-2xl constraint
- Question cards: Large, rounded (rounded-3xl), shadow-xl
- Answer buttons: Full width on mobile, grid 2x2 on desktop (grid-cols-2 gap-4)

**Host Screen:**
- Split layout: Question preview (left/top) + Player table (right/bottom)
- Player table: Sticky header, alternating row colors for readability
- Control panel: Fixed bottom bar with timer controls and next question button

**Common Patterns:**
- Rounded corners everywhere: buttons (rounded-2xl), cards (rounded-3xl), inputs (rounded-xl)
- Generous padding: p-8 for cards, p-6 for buttons
- Consistent gaps: gap-6 for vertical stacks, gap-4 for button grids

---

## Component Library

### Timer Display
- **Visual:** Large circular progress ring or bold numeric countdown
- **States:**
  - Normal (15-11s): Blue background, calm pulse animation
  - Warning (10-6s): Orange background, faster pulse
  - Danger (5-0s): Red background, urgent pulse + scale bounce
- **Position:** Top center of screen, always visible
- **Size:** 120px diameter circle or 3rem text

### Answer Buttons (Player)
- **Style:** Rounded-2xl, min-h-16, bold text, thick border (border-4)
- **Colors:** Each answer has distinct color:
  - Option A: Red (0 80% 60%)
  - Option B: Blue (220 80% 55%)
  - Option C: Yellow (50 95% 55%)
  - Option D: Green (145 75% 50%)
- **Hover:** Scale up 1.05, shadow-2xl
- **Selected:** Border turns white (border-white border-8), slight scale
- **Disabled (time up):** Opacity 50%, cursor-not-allowed

### Streak Badge
- **Design:** Pill-shaped badge with fire emoji 🔥
- **Display:** Shows current streak count (e.g., "🔥 3 Streak!")
- **Position:** Top right corner of player screen, floating above content
- **Colors:** Gradient from Streak Gold to Warning Orange
- **Animation:** Gentle pulse when streak increases

### Confetti Animation
- **Trigger:** Correct answer submission
- **Style:** Canvas-based particle explosion from center
- **Colors:** Match answer button colors + gold
- **Duration:** 3 seconds, particles fall with gravity
- **Density:** 100-150 particles for celebratory effect

### Notification Toasts
- **Time Up Notice:** 
  - Emoji prefix: ⏳
  - Text: "Time up! Answers locked."
  - Background: Alert Red with white text
  - Position: Top center, slide down animation
  - Auto-dismiss: 3 seconds
- **Streak Notice:**
  - Emoji: 🎉 or 🔥
  - Text: "+50 Streak Bonus!"
  - Background: Streak Gold
  - Position: Top right, fade in/out

### Host Player Table
- **Columns:** Player Name | Score | Streak | Last Answer
- **Streak Column:** Fire emoji + number (🔥 2), highlighted in gold if active
- **Styling:** Striped rows (odd: white, even: light gray 210 20% 96%)
- **Header:** Sticky, bold, background Action Blue with white text

---

## Animations & Transitions

**Philosophy:** Playful but not distracting. Enhance feedback without slowing gameplay.

**Transitions:**
- Button hovers: `transition-all duration-200 ease-out`
- State changes: `transition-colors duration-300 ease-in-out`
- Modal/toast entrances: `transition-transform duration-400 ease-out`

**Keyframe Animations:**
- **Timer Pulse:** Subtle scale 1.0 → 1.05 → 1.0 (2s loop during danger state)
- **Correct Answer:** Quick scale 1.0 → 1.1 → 1.0 (300ms)
- **Streak Badge:** Gentle bounce on increment
- **Confetti:** Canvas particles with physics (gravity, rotation)

**Sound Pairing:**
- New question beep: Quick fade-in of UI elements
- Correct answer tone: Confetti explosion + button scale animation
- Timer warning: Pulse intensifies in final 5 seconds

---

## Accessibility & Kid-Friendly Touches

- **High Contrast:** All text meets WCAG AA standards (4.5:1 minimum)
- **Large Touch Targets:** Buttons min 48px height for easy tapping
- **Clear Focus States:** Bold outline (outline-4) in contrasting color
- **Simple Language:** Short, encouraging messages
- **No Scary Visuals:** Even "incorrect" uses friendly orange/red, not harsh negative imagery
- **Instant Feedback:** Every interaction has immediate visual response

---

## Images

**No large hero images needed** - this is a functional game interface prioritizing interaction over marketing imagery.

**Icon Usage:**
- Timer icon: ⏱️ or clock SVG
- Streak: 🔥 emoji or flame icon
- Correct: ✅ checkmark
- Incorrect: ❌ X mark
- Use Heroicons for UI elements (arrows, settings, user icons)

---

## Overall Visual Identity

**Energy Level:** High - bright colors, bold shapes, immediate feedback
**Personality:** Friendly, encouraging, celebratory
**Sophistication:** Kid-appropriate (ages 8-14), not childish but fun
**Density:** Balanced - clear focus areas without clutter, generous whitespace around key elements