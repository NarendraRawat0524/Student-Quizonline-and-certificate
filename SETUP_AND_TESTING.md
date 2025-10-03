# 🎮 Kahoot-Style Quiz App - Setup & Testing Guide

## 🔐 Setting Up Gemini API Key (Optional - for future quiz generation)

To use Google's Gemini API for generating quiz questions:

1. **In Replit:**
   - Click on the **"Tools"** button in the left sidebar (looks like a wrench icon)
   - Select **"Secrets"** from the dropdown menu
   - Click **"New Secret"**
   - Set `Key` = **GEMINI_API_KEY**
   - Set `Value` = Your Gemini API key from Google AI Studio
   - Click **"Add Secret"**

2. **Get a Gemini API Key:**
   - Go to https://makersuite.google.com/app/apikey
   - Click "Create API Key"
   - Copy the key and paste it in Replit Secrets

> **Note:** The quiz app works perfectly without the API key using manually created quizzes. The API key is only needed if you want to add AI-powered quiz generation in the future.

---

## 🚀 How to Run the App

1. Click the **"Run"** button at the top of Replit
2. The server will start on port 5000
3. You'll see output like:
   ```
   🎮 Quiz server running on http://0.0.0.0:5000
   Host page: http://0.0.0.0:5000/host.html
   Player page: http://0.0.0.0:5000/player.html
   ```

---

## 🧪 Testing All New Features

### Test 1: Countdown Timer ⏱️

1. Open the **Host page** (`/host.html`)
2. **Set timer duration:**
   - Change "Question Timer" to different values (try 10, 15, 20 seconds)
   - Click "Set Timer"
3. Click "Generate Sample Quiz" then "Load Quiz"
4. Click "▶ Start Question"
5. **Verify:**
   - ✅ Timer counts down on both Host and Player screens
   - ✅ Timer turns orange at 10 seconds remaining
   - ✅ Timer turns red and pulses at 5 seconds remaining
   - ✅ "⏳ Time up! Answers locked" appears when timer reaches 0
   - ✅ Answer buttons become disabled when time expires

### Test 2: Streak Bonuses 🔥

1. Open **multiple Player windows** (use different browsers/incognito)
2. Join with different names
3. **Test correct answers:**
   - Answer Question 1 **correctly** → Should get +100 points
   - Answer Question 2 **correctly** → Should get +150 points (+100 base + 50 streak bonus)
   - Answer Question 3 **correctly** → Should get +150 points (streak continues)
4. **Test streak reset:**
   - Answer Question 4 **incorrectly** → Streak resets to 0
   - Answer Question 5 **correctly** → Should get +100 points (no bonus, streak = 1)
5. **Verify on Host screen:**
   - ✅ Host leaderboard shows "Streak" column with 🔥 icons
   - ✅ Streak increments only on consecutive correct answers
   - ✅ Streak resets to 0 on wrong answer

### Test 3: Confetti Animation 🎉

1. As a Player, answer a question **correctly**
2. **Verify:**
   - ✅ Colorful confetti particles explode from the screen
   - ✅ Confetti falls with gravity physics
   - ✅ Animation lasts ~3 seconds
   - ✅ No confetti on incorrect answers

### Test 4: Sound Effects 🔊

1. **Beep sound on new question:**
   - Click "Start Question" on Host
   - ✅ All players hear a short "beep" sound
2. **Success sound on correct answer:**
   - Answer correctly as a Player
   - ✅ Hear a pleasant three-tone success melody

### Test 5: Streak Bonus Notice 🎁

1. Get 2+ correct answers in a row
2. **Verify:**
   - ✅ "🎉 +50 Streak Bonus!" notice appears at top of player screen
   - ✅ Notice auto-dismisses after 2 seconds
   - ✅ Notice has gold gradient background

### Test 6: Kid-Friendly Design 🌈

1. **Check visual elements:**
   - ✅ Bright, cheerful colors (blue, green, yellow, orange, red)
   - ✅ Rounded corners on all buttons and cards
   - ✅ Large, readable text (Nunito font)
   - ✅ Smooth animations when hovering buttons
   - ✅ Answer buttons have distinct colors (Red, Blue, Yellow, Green)
2. **Test responsive design:**
   - ✅ Resize browser window - layout adapts
   - ✅ Works on mobile/tablet (use browser dev tools)

---

## 📋 Complete Testing Checklist

**Host Features:**
- [ ] Timer duration can be set (5-60 seconds)
- [ ] Sample quiz generates correctly
- [ ] Custom quiz JSON can be loaded
- [ ] Player count updates when players join/leave
- [ ] Timer displays and counts down correctly
- [ ] Timer color changes (blue → orange → red)
- [ ] Leaderboard shows players, scores, streaks
- [ ] Streak column shows 🔥 icon with number
- [ ] "Last Answer" column shows ✓ Correct or ✗ Wrong
- [ ] All control buttons work (Start, Results, Next)

**Player Features:**
- [ ] Can join with custom name
- [ ] Waiting screen shows player name
- [ ] Timer syncs with host timer
- [ ] Beep plays when question starts
- [ ] Answer buttons are large and colorful
- [ ] Can only select one answer
- [ ] Buttons disable after selection
- [ ] Confetti plays on correct answer
- [ ] Success sound plays on correct answer
- [ ] Streak badge updates in real-time
- [ ] Streak bonus notice appears (2+ streak)
- [ ] Time-up notice appears when timer expires
- [ ] Score updates immediately
- [ ] Results screen shows correct/incorrect
- [ ] Final score screen shows total and streak

**Multiplayer:**
- [ ] Multiple players can join simultaneously
- [ ] All players see timer at same time
- [ ] Scores update independently
- [ ] Host sees all player stats in real-time
- [ ] Leaderboard sorts by score (highest first)

---

## 🎯 Sample Quiz JSON Format

If you want to create custom quizzes, use this format:

```json
{
  "title": "My Awesome Quiz",
  "questions": [
    {
      "question": "What is 2 + 2?",
      "answers": ["3", "4", "5", "6"],
      "correctAnswer": 1
    },
    {
      "question": "What color is grass?",
      "answers": ["Blue", "Green", "Red", "Yellow"],
      "correctAnswer": 1
    }
  ]
}
```

- **correctAnswer** is the index (0-3) of the correct answer in the `answers` array

---

## 🐛 Troubleshooting

**No sound?**
- Check browser allows audio (click anywhere on page first)
- Check device volume is not muted

**Timer not syncing?**
- Refresh all browser windows
- Check network connection

**Players not appearing on host?**
- Ensure both windows are using the same Replit URL
- Refresh and rejoin

---

## 🎨 Design Features Implemented

✅ **Cheerful Colors:** Bright blues, greens, yellows, and oranges  
✅ **Rounded Buttons:** All buttons have 16px border radius  
✅ **Smooth Transitions:** 0.2-0.4s animations on all interactions  
✅ **Kid-Friendly Fonts:** Nunito (body), Fredoka One (headings)  
✅ **Visual Feedback:** Hover effects, scale animations, color changes  
✅ **Large Touch Targets:** Minimum 48px height for easy clicking  
✅ **High Contrast:** Excellent readability for all ages  

---

## 🎉 Enjoy Your Quiz Game!

Your quiz app now has everything needed to create an exciting, engaging experience for kids. The countdown timers add urgency, streak bonuses reward consistency, confetti celebrations make victories fun, and the kid-friendly design keeps everything accessible and cheerful!
