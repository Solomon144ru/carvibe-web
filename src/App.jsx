import { useState, useEffect } from 'react'
import './App.css'
import {
  loginOrganizer,
  registerOrganizer,
  logoutOrganizer,
  getCurrentUser,
  createOrganizerOrganization
} from './auth'

function App() {
    const [user, setUser] = useState(null)
    const [showCabinet, setShowCabinet] = useState(false)
  const [authMode, setAuthMode] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [games, setGames] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [activeGame, setActiveGame] = useState(null)
  const [title, setTitle] = useState('')
  const [city, setCity] = useState('')
  const [pointTitle, setPointTitle] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [task, setTask] = useState('')

useEffect(() => {
  async function loadUser() {
    try {
      const currentUser = await getCurrentUser()

      if (currentUser) {
        setUser(currentUser)
        await createOrganizerOrganization(currentUser)
      }
    } catch (error) {
      alert(error.message + '\n' + (error.details || '') + '\n' + (error.hint || ''))
    }
  }

  loadUser()
}, [])
  function createGame(e) {
    e.preventDefault()
    if (!title.trim() || !city.trim()) return

    const game = {
      id: Date.now(),
      title,
      city,
      points: []
    }

    setGames([...games, game])
    setTitle('')
    setCity('')
    setShowForm(false)
  }

  function addPoint(e) {
    e.preventDefault()

    if (!pointTitle.trim() || !latitude || !longitude) {
      alert('Заполни название точки и координаты')
      return
    }

    const updated = games.map(game =>
      game.id === activeGame.id
        ? {
            ...game,
            points: [...game.points, {
              id: Date.now(),
              title: pointTitle,
              latitude,
              longitude,
              task
            }]
          }
        : game
    )

    setGames(updated)
    setActiveGame(updated.find(game => game.id === activeGame.id))
    setPointTitle('')
    setLatitude('')
    setLongitude('')
    setTask('')
  }

  return (
    <>
    {authMode && (
  <div className="auth-overlay">
    <div className="auth-box">
      <h2>Кабинет организатора</h2>

      {authMode === 'register' && (
        <input
          type="text"
          placeholder="Имя организатора"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
      )}

      <input
        type="email"
        placeholder="Электронная почта"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <input
        type="password"
        placeholder="Пароль"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      {authError && <p>{authError}</p>}

      {authMode === 'login' ? (
        <>
          <button onClick={async () => {
            try {
              setAuthLoading(true)
              setAuthError('')
              await loginOrganizer(email, password)
              setUser(await getCurrentUser())
              setAuthMode(null)
            } catch (error) {
              setAuthError(error.message)
            } finally {
              setAuthLoading(false)
            }
          }}>
            ВОЙТИ
          </button>

          <button onClick={() => {
            setAuthError('')
            setAuthMode('register')
          }}>
            РЕГИСТРАЦИЯ
          </button>
        </>
      ) : (
        <button onClick={async () => {
          try {
            setAuthLoading(true)
            setAuthError('')
            await registerOrganizer(email, password, fullName)
            setAuthError('Проверь почту для подтверждения регистрации.')
          } catch (error) {
            setAuthError(error.message)
          } finally {
            setAuthLoading(false)
          }
        }}>
          {authLoading ? 'ЗАГРУЗКА...' : 'ЗАРЕГИСТРИРОВАТЬСЯ'}
        </button>
      )}

      <button onClick={() => setAuthMode(null)}>
        ЗАКРЫТЬ
      </button>
    </div>
  </div>
)}
    <div className="app">
      <header className="header">
        <div className="logo">CAR<span>VIBE</span></div>
        <button
  className="profile"
  type="button"
onClick={() => {
  if (user) {
    setShowCabinet(true)
  } else {
    setAuthMode('login')
  }
}}
>
  {user ? 'МОЙ КАБИНЕТ' : 'ОРГАНИЗАТОР'}
</button>
      </header>

      {showCabinet && (
  <div style={{
    position: 'fixed',
    inset: 0,
    zIndex: 1000,
    background: '#080d14',
    color: 'white',
    padding: '30px',
    overflowY: 'auto'
  }}>
    <div style={{maxWidth: '1000px', margin: '0 auto'}}>
      <button onClick={() => setShowCabinet(false)}>
        ← НА ГЛАВНУЮ
      </button>

      <h1>КАБИНЕТ ОРГАНИЗАТОРА</h1>

      <p>Добро пожаловать, {user?.user_metadata?.full_name || user?.email}</p>

      <h2>УПРАВЛЕНИЕ АВТОКВЕСТАМИ</h2>

      <button onClick={() => {
        setShowCabinet(false)
        setShowForm(true)
      }}>
        + СОЗДАТЬ АВТОКВЕСТ
      </button>

      <h2>МОИ КВЕСТЫ</h2>
      <p>Здесь будут отображаться твои автоквесты.</p>

      <button onClick={async () => {
        await logoutOrganizer()
        setUser(null)
        setShowCabinet(false)
      }}>
        ВЫЙТИ ИЗ АККАУНТА
      </button>
    </div>
  </div>
)}
      <main className="main">
        <div className="hero">
          <p className="eyebrow">ПЛАТФОРМА АВТОКВЕСТОВ</p>
          <h1>ТВОЯ ДОРОГА.<br /><span>ТВОИ ПРАВИЛА.</span></h1>
          <p className="subtitle">
            Создавай маршруты, управляй командами и проводи автоквесты.
          </p>
          <button className="primary" onClick={() => setShowForm(true)}>
            ＋ СОЗДАТЬ АВТОКВЕСТ
          </button>
        </div>

        {showForm && (
          <section className="form-panel">
            <h2>НОВЫЙ АВТОКВЕСТ</h2>
            <form onSubmit={createGame}>
              <label>Название</label>
              <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Название квеста" />
              <label>Город</label>
              <input value={city} onChange={e => setCity(e.target.value)} placeholder="Город" />
              <button className="primary">СОЗДАТЬ</button>
              <button className="cancel" type="button" onClick={() => setShowForm(false)}>ОТМЕНА</button>
            </form>
          </section>
        )}

        {activeGame ? (
          <section className="form-panel">
            <button className="cancel" onClick={() => setActiveGame(null)}>← К МОИМ КВЕСТАМ</button>
            <h2>{activeGame.title}</h2>
            <p className="subtitle">📍 {activeGame.city}</p>
            <h3>КОНТРОЛЬНЫЕ ТОЧКИ ({activeGame.points.length})</h3>

            <form onSubmit={addPoint}>
              <label>Название точки</label>
              <input value={pointTitle} onChange={e => setPointTitle(e.target.value)} placeholder="Например, Старт" />
              <label>Широта</label>
              <input value={latitude} onChange={e => setLatitude(e.target.value)} placeholder="Например, 55.7500" />
              <label>Долгота</label>
              <input value={longitude} onChange={e => setLongitude(e.target.value)} placeholder="Например, 37.6200" />
              <label>Задание</label>
              <textarea value={task} onChange={e => setTask(e.target.value)} placeholder="Опиши задание для участников" />
              <button className="primary">＋ ДОБАВИТЬ ТОЧКУ</button>
            </form>

            {activeGame.points.map((point, index) => (
              <div className="game-card" key={point.id}>
                <b>{index + 1}. {point.title}</b>
                <small>GPS: {point.latitude}, {point.longitude}</small>
                <small>{point.task}</small>
              </div>
            ))}
          </section>
        ) : (
          <section className="menu">
            <h2>МОИ КВЕСТЫ ({games.length})</h2>
            {games.length === 0 && <p className="subtitle">Пока квестов нет.</p>}
            <div className="menu-grid">
              {games.map(game => (
                <button className="game-card" key={game.id} onClick={() => setActiveGame(game)}>
                  <b>{game.title}</b>
                  <small>📍 {game.city}</small>
                  <small>Контрольных точек: {game.points.length}</small>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
      </>
  )
}

export default App
