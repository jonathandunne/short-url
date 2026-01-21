import { useState, useEffect } from 'react'
import Statistics from './Statistics'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

function App() {
  const [longUrl, setLongUrl] = useState('')
  const [customCode, setCustomCode] = useState('')
  const [shortUrl, setShortUrl] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [recentLinks, setRecentLinks] = useState([])
  const [deleting, setDeleting] = useState(null)
  const [statsOpen, setStatsOpen] = useState(null)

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
        body: JSON.stringify({ 
          long_url: longUrl,
          custom_code: customCode 
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setShortUrl(data.short_url)
        setLongUrl('')
        setCustomCode('')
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

  const handleDelete = async (code) => {
    if (!confirm(`Delete short URL "${code}"?`)) return
    
    setDeleting(code)
    try {
      const response = await fetch(`${API_BASE_URL}/api/links/${code}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        // Refresh recent links
        fetchRecentLinks()
      } else {
        const data = await response.json()
        alert(data.error || 'Failed to delete link')
      }
    } catch (err) {
      alert('Network error. Make sure the backend is running.')
    } finally {
      setDeleting(null)
    }
  }

  const handleShortLinkClick = async (e, link) => {
    e.preventDefault()
    
    try {
      // Track click on backend
      const response = await fetch(`${API_BASE_URL}/api/click/${link.code}`, {
        method: 'POST',
      })

      if (response.ok) {
        const data = await response.json()
        // Update the link's click count in the UI immediately
        setRecentLinks((prevLinks) =>
          prevLinks.map((l) =>
            l.code === link.code ? { ...l, clicks: data.clicks } : l
          )
        )
      }
    } catch (err) {
      console.error('Failed to track click:', err)
    }

    // Open link in new tab after tracking
    window.open(link.short_url, '_blank')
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
          </div>
          
          <div className="input-group">
            <input
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value)}
              placeholder="Custom short code (optional, 3-20 chars)"
              className="input input-custom"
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
                      <button
                        onClick={(e) => handleShortLinkClick(e, link)}
                        className="link-button"
                        title="Click to open in new tab (tracks click)"
                      >
                        {link.short_url}
                      </button>
                    </div>
                    <div className="link-row">
                      <span className="label">Long:</span>
                      <span className="long-url">{link.long_url}</span>
                    </div>
                    <div className="link-row">
                      <span className="label">Created:</span>
                      <span className="date">{formatDate(link.created_at)}</span>
                    </div>
                    <div className="link-row">
                      <span className="label">Clicks:</span>
                      <span className="clicks">{link.clicks || 0}</span>
                    </div>
                  </div>
                  <div className="link-actions">
                    <button 
                      className="stats-button"
                      onClick={() => setStatsOpen(link)}
                      title="View statistics"
                    >
                      📊
                    </button>
                    <button 
                      className="delete-button"
                      onClick={() => handleDelete(link.code)}
                      disabled={deleting === link.code}
                    >
                      {deleting === link.code ? '...' : '🗑️'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {statsOpen && (
        <Statistics 
          code={statsOpen.code}
          longUrl={statsOpen.long_url}
          onClose={() => setStatsOpen(null)}
        />
      )}
    </div>
  )
}

export default App
