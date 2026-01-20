import { useState, useEffect } from 'react'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

function App() {
  const [longUrl, setLongUrl] = useState('')
  const [shortUrl, setShortUrl] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [recentLinks, setRecentLinks] = useState([])

  useEffect(() => {
    fetchRecentLinks()
  }, [])

  const fetchRecentLinks = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/links`)
      if (response.ok) {
        const data = await response.json()
        setRecentLinks(data.items)
      }
    } catch (err) {
      console.error('Failed to fetch recent links:', err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setShortUrl(null)
    setLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/api/shorten`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ long_url: longUrl }),
      })

      const data = await response.json()

      if (response.ok) {
        setShortUrl(data.short_url)
        setLongUrl('')
        // Refresh recent links
        fetchRecentLinks()
      } else {
        setError(data.error || 'Failed to shorten URL')
      }
    } catch (err) {
      setError('Network error. Make sure the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (isoString) => {
    try {
      const date = new Date(isoString)
      return date.toLocaleString()
    } catch {
      return isoString
    }
  }

  return (
    <div className="app">
      <div className="container">
        <h1>🔗 URL Shortener</h1>
        
        <form onSubmit={handleSubmit} className="form">
          <div className="input-group">
            <input
              type="text"
              value={longUrl}
              onChange={(e) => setLongUrl(e.target.value)}
              placeholder="Enter your long URL here..."
              className="input"
              disabled={loading}
            />
            <button type="submit" className="button" disabled={loading}>
              {loading ? 'Shortening...' : 'Shorten'}
            </button>
          </div>
          
          {error && <div className="error">{error}</div>}
          
          {shortUrl && (
            <div className="success">
              <p>✅ Short URL created:</p>
              <a href={shortUrl} target="_blank" rel="noopener noreferrer" className="short-link">
                {shortUrl}
              </a>
            </div>
          )}
        </form>

        <div className="recent-links">
          <h2>📋 Recent Links</h2>
          {recentLinks.length === 0 ? (
            <p className="empty">No links created yet.</p>
          ) : (
            <div className="links-list">
              {recentLinks.map((link) => (
                <div key={link.code} className="link-item">
                  <div className="link-info">
                    <div className="link-row">
                      <span className="label">Short:</span>
                      <a 
                        href={link.short_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="link"
                      >
                        {link.short_url}
                      </a>
                    </div>
                    <div className="link-row">
                      <span className="label">Long:</span>
                      <span className="long-url">{link.long_url}</span>
                    </div>
                    <div className="link-row">
                      <span className="label">Created:</span>
                      <span className="date">{formatDate(link.created_at)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
