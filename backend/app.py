import sqlite3
import string
import random
from datetime import datetime
from flask import Flask, request, jsonify, redirect
from flask_cors import CORS

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:5175"])

DB_NAME = "urls.db"
BASE62_CHARS = string.ascii_letters + string.digits


def init_db():
    """Initialize SQLite database with links table"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS links (
            code TEXT PRIMARY KEY,
            long_url TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()


def generate_code(length=6):
    """Generate a random Base62 code"""
    return ''.join(random.choices(BASE62_CHARS, k=length))


def get_db_connection():
    """Get SQLite database connection"""
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def code_exists(code):
    """Check if code already exists in database"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT code FROM links WHERE code = ?", (code,))
    result = cursor.fetchone()
    conn.close()
    return result is not None


def create_short_url(long_url):
    """Create a new short URL with collision handling"""
    max_attempts = 10
    for _ in range(max_attempts):
        code = generate_code()
        if not code_exists(code):
            conn = get_db_connection()
            cursor = conn.cursor()
            created_at = datetime.utcnow().isoformat()
            cursor.execute(
                "INSERT INTO links (code, long_url, created_at) VALUES (?, ?, ?)",
                (code, long_url, created_at)
            )
            conn.commit()
            conn.close()
            return code
    raise Exception("Failed to generate unique code after multiple attempts")


def validate_url(url):
    """Validate URL format"""
    if not url:
        return False, "URL is required"
    if not (url.startswith("http://") or url.startswith("https://")):
        return False, "URL must start with http:// or https://"
    if len(url) > 2048:
        return False, "URL too long (max 2048 characters)"
    return True, None


@app.route("/api/shorten", methods=["POST"])
def shorten():
    """POST endpoint to create a shortened URL"""
    data = request.get_json()
    
    if not data or "long_url" not in data:
        return jsonify({"error": "Missing long_url in request body"}), 400
    
    long_url = data["long_url"]
    valid, error_msg = validate_url(long_url)
    
    if not valid:
        return jsonify({"error": error_msg}), 400
    
    try:
        code = create_short_url(long_url)
        short_url = f"http://localhost:5000/{code}"
        
        return jsonify({
            "code": code,
            "short_url": short_url,
            "long_url": long_url
        }), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/links", methods=["GET"])
def get_links():
    """GET endpoint to retrieve last 20 links"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT code, long_url, created_at FROM links ORDER BY created_at DESC LIMIT 20"
    )
    rows = cursor.fetchall()
    conn.close()
    
    items = []
    for row in rows:
        items.append({
            "code": row["code"],
            "long_url": row["long_url"],
            "short_url": f"http://localhost:5000/{row['code']}",
            "created_at": row["created_at"]
        })
    
    return jsonify({"items": items})


@app.route("/<code>", methods=["GET"])
def redirect_to_url(code):
    """GET endpoint to redirect short code to long URL"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT long_url FROM links WHERE code = ?", (code,))
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return redirect(row["long_url"], code=302)
    else:
        return jsonify({"error": "Short URL not found"}), 404


if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000)
