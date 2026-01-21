import { useState, useEffect } from 'react'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

function Statistics({ code, longUrl, onClose }) {
  const [viewMode, setViewMode] = useState('day') // 'year', 'month', 'day', 'hour'
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedDay, setSelectedDay] = useState(new Date().getDate())
  const [stats, setStats] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchStats()
  }, [viewMode, selectedYear, selectedMonth, selectedDay])

  const fetchStats = async () => {
    setLoading(true)
    setError('')
    try {
      let url = `${API_BASE_URL}/api/stats/${code}/`
      
      if (viewMode === 'hour') {
        const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`
        url += `by-hour?date=${dateStr}`
      } else if (viewMode === 'day') {
        const monthStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`
        url += `by-day?month=${monthStr}`
      } else if (viewMode === 'month') {
        url += `by-month?year=${selectedYear}`
      } else if (viewMode === 'year') {
        url += 'by-year'
      }

      const response = await fetch(url)
      const data = await response.json()
      setStats(data.stats || [])
    } catch (err) {
      setError('Failed to load statistics')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const totalClicks = stats.reduce((sum, stat) => sum + stat.count, 0)
  
  // Get user's timezone offset in hours
  const getTimezoneOffset = () => {
    const now = new Date()
    return -now.getTimezoneOffset() / 60
  }

  const formatHourWithTimezone = (utcHour) => {
    const offset = getTimezoneOffset()
    let localHour = (utcHour + offset) % 24
    if (localHour < 0) localHour += 24
    
    const offsetSign = offset >= 0 ? '+' : ''
    const offsetStr = offset % 1 === 0 ? `${offsetSign}${Math.floor(offset)}` : `${offsetSign}${offset.toFixed(1)}`
    
    return `${String(Math.floor(localHour)).padStart(2, '0')}:00 (UTC${offsetStr})`
  }

  return (
    <div className="statistics-overlay">
      <div className="statistics-modal">
        <div className="stats-header">
          <h2>📊 Statistics</h2>
          <button className="close-button" onClick={onClose}>✕</button>
        </div>

        <div className="stats-info">
          <div className="info-item">
            <span className="info-label">Short Code:</span>
            <span className="info-value">{code}</span>
          </div>
          <div className="info-item">
            <span className="info-label">URL:</span>
            <span className="info-value long-url-value">{longUrl}</span>
          </div>
        </div>

        <div className="stats-controls">
          <div className="view-mode-buttons">
            <button
              className={`mode-button ${viewMode === 'year' ? 'active' : ''}`}
              onClick={() => setViewMode('year')}
            >
              By Year
            </button>
            <button
              className={`mode-button ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              By Month
            </button>
            <button
              className={`mode-button ${viewMode === 'day' ? 'active' : ''}`}
              onClick={() => setViewMode('day')}
            >
              By Day
            </button>
            <button
              className={`mode-button ${viewMode === 'hour' ? 'active' : ''}`}
              onClick={() => setViewMode('hour')}
            >
              By Hour
            </button>
          </div>

          <div className="calendar-controls">
            {(viewMode === 'day' || viewMode === 'hour') && (
              <div className="control-group">
                <label>Month:</label>
                <select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}>
                  {monthNames.map((month, i) => (
                    <option key={i} value={i + 1}>{month}</option>
                  ))}
                </select>
              </div>
            )}

            {(viewMode === 'month' || viewMode === 'day' || viewMode === 'hour') && (
              <div className="control-group">
                <label>Year:</label>
                <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
                  {Array.from({ length: 11 }, (_, i) => 2026 + i).map((year) => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
            )}

            {viewMode === 'hour' && (
              <div className="control-group">
                <label>Day:</label>
                <select value={selectedDay} onChange={(e) => setSelectedDay(Number(e.target.value))}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>{day}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="stats-content">
          {loading && <div className="stats-loading">Loading...</div>}
          {error && <div className="stats-error">{error}</div>}

          {!loading && !error && (
            <>
              <div className="total-clicks">
                Total Clicks: <strong>{totalClicks}</strong>
              </div>

              {stats.length === 0 ? (
                <div className="no-stats">No clicks recorded for this period</div>
              ) : (
                <div className="stats-list">
                  {stats.map((stat, index) => {
                    let label = ''
                    if (viewMode === 'year') label = stat.year
                    else if (viewMode === 'month') label = monthNames[stat.month - 1]
                    else if (viewMode === 'day') label = `Day ${stat.day}`
                    else if (viewMode === 'hour') label = formatHourWithTimezone(stat.hour)

                    const maxCount = Math.max(...stats.map(s => s.count))
                    const percentage = maxCount > 0 ? (stat.count / maxCount) * 100 : 0

                    return (
                      <div key={index} className="stat-row">
                        <div className="stat-label">{label}</div>
                        <div className="stat-bar-container">
                          <div className="stat-bar" style={{ width: `${percentage}%` }}></div>
                        </div>
                        <div className="stat-count">{stat.count}</div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default Statistics
