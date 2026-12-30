<div align="center">

# 🏠 INSPEC

**Move-in and move-out inspections, on a phone.**

AI suggests. The property manager decides.

</div>

---

## The problem
Comparing a rental unit before and after a tenancy by hand is slow and
easy to dispute. INSPEC puts both records side by side, room by room.

## How it works
| Step | What happens |
|---|---|
| 📋 **Move-in** | View the original record by room |
| 📷 **Move-out** | Rate each item, add a note and photos |
| 🔍 **Changes** | Review what changed and confirm a label |
| 📄 **Report** | See results, photos and maintenance items |

Labels are **Normal wear**, **Damage** or **Maintenance**. The AI only
suggests them, and a person makes the final call.

## Features
- **Move-in record:** loaded from the spreadsheet and grouped by room.
- **Phone-friendly walkthrough:** rate each item and add notes.
- **Photos:** upload or take a photo, tap to enlarge, or delete it.
- **Voice notes:** click Voice note, speak, then click Stop. Your words
  are tidied into a note and AI suggests a rating. Check both before saving.
- **Saved markers:** saved items get a ✓ and each room shows its progress.
- **AI label suggestions:** Normal wear, Damage or Maintenance, with a reason.
- **Manager control:** change and confirm any suggested label.
- **Honest comparisons:** shows "Can't compare" when a rating is missing.
- **Maintenance to-do list:** urgent items first, with checkboxes.
- **Printable report:** both dates, ratings, notes, labels and photos.

Voice notes work best in Chrome on a laptop and need internet.

## Quick start
You need Python, Node.js and a
[Gemini API key](https://aistudio.google.com).

Create `backend/.env`:
```
GEMINI_API_KEY=your-key-here
```

**Terminal 1: backend**
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

**Terminal 2: frontend**
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in Chrome and switch to phone view.

## Try a tricky case
Look at **Bedroom → Walls**. They weren't checked at move-in, so once
you record a move-out rating, INSPEC shows **Can't compare** instead of
assuming damage.

## Limitations
- Label suggestions don't look at photos and can be wrong.
- AI features need internet and may be rate limited.
- One apartment only, using made-up data.

## Built with
React · Vite · FastAPI · pandas · Pillow · Lucide · DM Sans · Gemini API

Claude helped write the code.

## Photo credits
[Say where each photo came from]
