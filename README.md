# URL Shortener

A full-stack URL shortener application with Flask backend and React frontend.

## 📁 Project Structure

```
short-url/
├── README.md
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── .gitignore
│   └── urls.db (created automatically)
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    ├── .env
    ├── .gitignore
    └── src/
        ├── main.jsx
        ├── App.jsx
        └── App.css
```

## ✨ Features

- ✅ Shorten long URLs with Base62-encoded 6-character codes
- ✅ Automatic redirect from short URLs to long URLs
- ✅ View recently created links (last 20)
- ✅ Persistent SQLite database
- ✅ Collision-safe code generation
- ✅ URL validation (http/https, max 2048 chars)
- ✅ Clean, modern UI with gradient design
- ✅ Responsive layout

## 🚀 Setup & Run

### Backend (Flask)

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Create a virtual environment:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask app:**
   ```bash
   python app.py
   ```

   Backend will run on **http://localhost:5000**

### Frontend (React + Vite)

1. **Navigate to frontend directory (in a new terminal):**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```

   Frontend will run on **http://localhost:5173**

## 📖 Usage

1. Open **http://localhost:5173** in your browser
2. Paste a long URL (must start with http:// or https://)
3. Click "Shorten" to generate a short URL
4. Click the short URL to test the redirect
5. View all recent links in the "Recent Links" section

## 🔌 API Endpoints

- **POST /api/shorten** - Create a shortened URL
  - Request: `{ "long_url": "https://..." }`
  - Response: `{ "code": "aZ3kL9", "short_url": "http://localhost:5000/aZ3kL9", "long_url": "..." }`

- **GET /api/links** - Get last 20 links
  - Response: `{ "items": [...] }`

- **GET /<code>** - Redirect to long URL (302) or 404 if not found

## ⚙️ Configuration

To change the API base URL in the frontend, edit the `.env` file in the frontend directory:

```
VITE_API_BASE_URL=http://localhost:5000
```

## 🛠️ Tech Stack

**Backend:**
- Python 3
- Flask
- Flask-CORS
- SQLite

**Frontend:**
- React 18
- Vite
- Native fetch API

## 📝 Notes

- The backend runs in debug mode with auto-reload
- CORS is configured for multiple localhost ports (5173, 5174, 5175)
- Database (urls.db) is created automatically on first run
- All URLs are validated before shortening
- Short codes are Base62 encoded (a-z, A-Z, 0-9) for URL safety
