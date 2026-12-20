import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class StartupErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('CarVibe startup error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100vh', padding: '32px 22px', boxSizing: 'border-box', background: '#080d13', color: '#f4f7fb', fontFamily: 'Arial, sans-serif' }}>
          <h1 style={{ color: '#a78bfa' }}>CarVibe</h1>
          <h2>Не удалось запустить приложение</h2>
          <p>Произошла ошибка при загрузке интерфейса. Закрой приложение и попробуй открыть его снова.</p>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: '#fca5a5', fontSize: '12px' }}>{String(this.state.error?.message || this.state.error)}</pre>
        </main>
      )
    }
    return this.props.children
  }
}

const rootElement = document.getElementById('root')
if (rootElement) {
  rootElement.innerHTML = '<main style="min-height:100vh;background:#080d13;color:#f4f7fb;display:grid;place-items:center;font-family:Arial,sans-serif"><div style="text-align:center"><h1 style="color:#a78bfa">CarVibe</h1><p>Запуск приложения…</p></div></main>'
  createRoot(rootElement).render(
    <StrictMode>
      <StartupErrorBoundary>
        <App />
      </StartupErrorBoundary>
    </StrictMode>,
  )
}
