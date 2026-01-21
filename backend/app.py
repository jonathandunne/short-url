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
    """Initialize SQLite database with links and click_stats tables"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS links (
            code TEXT PRIMARY KEY,
            long_url TEXT NOT NULL,
            created_at TEXT NOT NULL,
            clicks INTEGER DEFAULT 0
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS click_stats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT NOT NULL,
            clicked_at TEXT NOT NULL,
            FOREIGN KEY (code) REFERENCES links(code) ON DELETE CASCADE
        )
    """)
    # Add clicks column to existing tables
    try:
        cursor.execute("ALTER TABLE links ADD COLUMN clicks INTEGER DEFAULT 0")
    except sqlite3.OperationalError:
        pass  # Column already exists
    conn.commit()
    conn.close()


def generate_code(length=4):
    """Generate a random Base62 code (default 4 chars, expandable on collisions)"""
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


def create_short_url(long_url, custom_code=None):
    """Create a new short URL with collision handling or custom code"""
    if custom_code:
        # Use custom code if provided
        if code_exists(custom_code):
            raise Exception(f"Custom code '{custom_code}' is already taken")
        code = custom_code
    else:
        # Generate random code starting at 4 chars; expand length if collisions occur
        code = None
        min_length = 4
        max_length = 10
        attempts_per_length = 20

        for length in range(min_length, max_length + 1):
            for _ in range(attempts_per_length):
                candidate = generate_code(length)
                if not code_exists(candidate):
                    code = candidate
                    break
            if code:
                break

        if not code:
            raise Exception("Failed to generate unique code after multiple attempts. Please try again or choose a custom code.")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    created_at = datetime.utcnow().isoformat()
    cursor.execute(
        "INSERT INTO links (code, long_url, created_at, clicks) VALUES (?, ?, ?, 0)",
        (code, long_url, created_at)
    )
    conn.commit()
    conn.close()
    return code


def validate_url(url):
    """Validate URL format"""
    if not url:
        return False, "URL is required"
    if not (url.startswith("http://") or url.startswith("https://")):
        return False, "URL must start with http:// or https://"
    if len(url) > 2048:
        return False, "URL too long (max 2048 characters)"
    return True, None


def validate_custom_code(code):
    """Validate custom code format"""
    if not code:
        return True, None  # Empty is OK, will auto-generate
    if len(code) < 3 or len(code) > 20:
        return False, "Custom code must be 3-20 characters"
    if not all(c in BASE62_CHARS for c in code):
        return False, "Custom code can only contain letters and numbers"
    return True, None


@app.route("/api/shorten", methods=["POST"])
def shorten():
    """POST endpoint to create a shortened URL"""
    data = request.get_json()
    
    if not data or "long_url" not in data:
        return jsonify({"error": "Missing long_url in request body"}), 400
    
    long_url = data["long_url"]
    custom_code = data.get("custom_code", "").strip()
    
    valid, error_msg = validate_url(long_url)
    if not valid:
        return jsonify({"error": error_msg}), 400
    
    valid, error_msg = validate_custom_code(custom_code)
    if not valid:
        return jsonify({"error": error_msg}), 400
    
    try:
        code = create_short_url(long_url, custom_code if custom_code else None)
        short_url = f"http://localhost:5000/{code}"
        
        return jsonify({
            "code": code,
            "short_url": short_url,
            "long_url": long_url,
            "clicks": 0
        }), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/links", methods=["GET"])
def get_links():
    """GET endpoint to retrieve last 20 links"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT code, long_url, created_at, clicks FROM links ORDER BY created_at DESC LIMIT 20"
    )
    rows = cursor.fetchall()
    conn.close()
    
    items = []
    for row in rows:
        items.append({
            "code": row["code"],
            "long_url": row["long_url"],
            "short_url": f"http://localhost:5000/{row['code']}",
            "created_at": row["created_at"],
            "clicks": row["clicks"] if row["clicks"] is not None else 0
        })
    
    return jsonify({"items": items})


@app.route("/<code>", methods=["GET"])
def redirect_to_url(code):
    """GET endpoint to redirect short code to long URL"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT long_url FROM links WHERE code = ?", (code,))
    row = cursor.fetchone()
    
    if row:
        # Increment click count and log timestamp
        cursor.execute("UPDATE links SET clicks = clicks + 1 WHERE code = ?", (code,))
        clicked_at = datetime.utcnow().isoformat()
        cursor.execute(
            "INSERT INTO click_stats (code, clicked_at) VALUES (?, ?)",
            (code, clicked_at)
        )
        conn.commit()
        conn.close()
        return redirect(row["long_url"], code=302)
    else:
        conn.close()
        return jsonify({"error": "Short URL not found"}), 404


@app.route("/api/links/<code>", methods=["DELETE"])
def delete_link(code):
    """DELETE endpoint to remove a short URL"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM links WHERE code = ?", (code,))
    deleted = cursor.rowcount
    conn.commit()
    conn.close()
    
    if deleted > 0:
        return jsonify({"message": "Link deleted successfully"}), 200
    else:
        return jsonify({"error": "Link not found"}), 404


@app.route("/api/stats/<code>/by-hour", methods=["GET"])
def get_stats_by_hour(code):
    """Get click stats grouped by hour for a specific date (YYYY-MM-DD)"""
    date = request.args.get("date")
    if not date:
        return jsonify({"error": "Missing date parameter (YYYY-MM-DD)"}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT strftime('%H', clicked_at) as hour, COUNT(*) as count
        FROM click_stats
        WHERE code = ? AND DATE(clicked_at) = ?
        GROUP BY hour
        ORDER BY hour
    """, (code, date))
    
    rows = cursor.fetchall()
    conn.close()
    
    stats = []
    for row in rows:
        stats.append({"hour": int(row["hour"]), "count": row["count"]})
    
    return jsonify({"date": date, "stats": stats})


@app.route("/api/stats/<code>/by-day", methods=["GET"])
def get_stats_by_day(code):
    """Get click stats grouped by day for a specific month (YYYY-MM)"""
    year_month = request.args.get("month")
    if not year_month:
        return jsonify({"error": "Missing month parameter (YYYY-MM)"}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT strftime('%d', clicked_at) as day, COUNT(*) as count
        FROM click_stats
        WHERE code = ? AND strftime('%Y-%m', clicked_at) = ?
        GROUP BY day
        ORDER BY day
    """, (code, year_month))
    
    rows = cursor.fetchall()
    conn.close()
    
    stats = []
    for row in rows:
        stats.append({"day": int(row["day"]), "count": row["count"]})
    
    return jsonify({"month": year_month, "stats": stats})


@app.route("/api/stats/<code>/by-month", methods=["GET"])
def get_stats_by_month(code):
    """Get click stats grouped by month for a specific year (YYYY)"""
    year = request.args.get("year")
    if not year:
        return jsonify({"error": "Missing year parameter (YYYY)"}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT strftime('%m', clicked_at) as month, COUNT(*) as count
        FROM click_stats
        WHERE code = ? AND strftime('%Y', clicked_at) = ?
        GROUP BY month
        ORDER BY month
    """, (code, year))
    
    rows = cursor.fetchall()
    conn.close()
    
    stats = []
    for row in rows:
        stats.append({"month": int(row["month"]), "count": row["count"]})
    
    return jsonify({"year": year, "stats": stats})


@app.route("/api/stats/<code>/by-year", methods=["GET"])
def get_stats_by_year(code):
    """Get click stats grouped by year"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT strftime('%Y', clicked_at) as year, COUNT(*) as count
        FROM click_stats
        WHERE code = ?
        GROUP BY year
        ORDER BY year
    """, (code,))
    
    rows = cursor.fetchall()
    conn.close()
    
    stats = []
    for row in rows:
        stats.append({"year": int(row["year"]), "count": row["count"]})
    
    return jsonify({"stats": stats})


if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000)
