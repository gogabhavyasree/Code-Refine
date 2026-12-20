# CodeRefine

**AI-Powered Code Review, Optimization & Conversion Engine** built with **FastAPI**, **Groq AI**, **SQLite**, **ChromaDB**, and **React + Tailwind CSS**.

**Live Application:** [https://coderefine-frontend.onrender.com](https://coderefine-frontend.onrender.com)

---

## Features

- **Authentication & Live Users Online**: Sign in, create an account, or reset your password, with a real-time **Live Users Online** indicator powered by FastAPI WebSockets and heartbeat tracking.
- **AI Code Review**: Detect syntax/logical errors, security vulnerabilities, duplicate code, and quality issues with a Code Quality Score and Time/Space Complexity Analysis.
- **AI Code Optimization**: Automatically refactor and optimize source code with side-by-side comparison and complexity explanations.
- **Code Converter**: Translate code between supported languages (Python, C, C++, Java, JavaScript) while preserving logic and structure.
- **Review History**: Browse, filter, reopen, or delete past code reviews and optimizations stored in SQLite.
- **Settings & Profile**: Manage account details, notifications, and privacy/security controls.

---

## Screenshots

### Login & Live Users Online
![CodeRefine Login Page](docs/screenshots/login.jpg)

### Dashboard
![CodeRefine Dashboard](docs/screenshots/dashboard.jpg)

### Code Review Results
![CodeRefine Code Review Results](docs/screenshots/code-review.jpg)

### Code Optimization
![CodeRefine Code Optimization](docs/screenshots/code-optimization.jpg)

### Code Converter
![CodeRefine Code Converter](docs/screenshots/code-converter.jpg)

### Review History
![CodeRefine Review History](docs/screenshots/review-history.png)

### Settings
![CodeRefine Settings](docs/screenshots/settings.png)

### User Profile
![CodeRefine User Profile](docs/screenshots/user-profile.png)

---

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, Lucide Icons
- **Backend**: FastAPI, Uvicorn, WebSockets, SQLAlchemy (SQLite), Pydantic
- **AI & RAG**: Groq AI, ChromaDB, Sentence Transformers
- **Deployment**: Render (Static Site frontend + FastAPI Web Service backend)

---

## Deployment

- **Live Frontend**: [https://coderefine-frontend.onrender.com](https://coderefine-frontend.onrender.com)
- **Production API Configuration**: Set `VITE_API_BASE_URL` in `frontend/.env.production` to point to the deployed FastAPI backend `/api` base URL, and configure `CORS_ORIGINS` (or `DEFAULT_CORS_ORIGINS` in `backend/app/main.py`) to allow the frontend origin.

---

## Getting Started

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Configure `backend/.env` with your `GROQ_API_KEY` (see `backend/.env.example`).

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
