import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from './supabase'
import './App.css'

function App() {
  const mapElementRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const teamMapElementRef = useRef(null)
  const teamMapInstanceRef = useRef(null)
  const [user, setUser] = useState(null)
  const [organization, setOrganization] = useState(null)
  const [games, setGames] = useState([])
  const [selectedGame, setSelectedGame] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [authOpen, setAuthOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [teamJoinCode, setTeamJoinCode] = useState('')
  const [teamName, setTeamName] = useState('')
  const [joinedTeam, setJoinedTeam] = useState(null)
  const [joiningTeam, setJoiningTeam] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [teamAccessToken, setTeamAccessToken] = useState('')
  const [teamSession, setTeamSession] = useState(null)
  const [teamProgress, setTeamProgress] = useState([])
  const [teamLoading, setTeamLoading] = useState(false)
  const [teamError, setTeamError] = useState('')
  const [submissionBusyId, setSubmissionBusyId] = useState(null)
  const [submissionMessages, setSubmissionMessages] = useState({})
  const [reviewSubmissions, setReviewSubmissions] = useState([])
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [liveLocations, setLiveLocations] = useState([])
  const [liveLoading, setLiveLoading] = useState(false)
  const [liveError, setLiveError] = useState('')
  const [liveHistoryTeam, setLiveHistoryTeam] = useState(null)
  const [liveHistoryPoints, setLiveHistoryPoints] = useState([])
  const [liveHistoryLoading, setLiveHistoryLoading] = useState(false)
  const [liveHistoryViewOnly, setLiveHistoryViewOnly] = useState(false)
  const liveHistoryLineRef = useRef(null)
  const liveMapElementRef = useRef(null)
  const liveMapInstanceRef = useRef(null)
  const [judgeEmail, setJudgeEmail] = useState('')
  const [judgeBusy, setJudgeBusy] = useState(false)
  const [organizationMembers, setOrganizationMembers] = useState([])
  const [isJudge, setIsJudge] = useState(false)
  const [fullName, setFullName] = useState('')
  const [authError, setAuthError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showGameForm, setShowGameForm] = useState(false)
  const [showPointForm, setShowPointForm] = useState(false)
  const [editingPointId, setEditingPointId] = useState(null)
  const [gameForm, setGameForm] = useState({ title: '', city: '', description: '', max_teams: 50 })
  const [pointForm, setPointForm] = useState({ title: '', latitude: '', longitude: '', task_description: '', score: 10, activation_radius: 50, reveal_next_location: false })
  const visibleTeamCheckpoints = (teamSession?.checkpoints || []).filter(point => {
    const progress = teamProgress.find(item => item.checkpoint_id === point.id)
    return progress?.is_unlocked || progress?.is_completed
  })
  const teamMapCheckpoints = visibleTeamCheckpoints.filter((point, index) => {
    if (teamProgress.find(item => item.checkpoint_id === point.id)?.is_completed) return true
    if (index === 0) return true
    return Boolean(visibleTeamCheckpoints[index - 1]?.reveal_next_location)
  })

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive && data.session?.user) {
        setUser(data.session.user)
        loadWorkspace(data.session.user)
      }
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (nextUser) loadWorkspace(nextUser)
      else {
        setOrganization(null)
        setGames([])
        setSelectedGame(null)
      }
    })
    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!selectedGame || !mapElementRef.current) return
    const map = L.map(mapElementRef.current, { scrollWheelZoom: false })
    mapInstanceRef.current = map
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map)
    const validPoints = (selectedGame.points || []).filter(point =>
      Number.isFinite(Number(point.latitude)) &&
      Number.isFinite(Number(point.longitude)) &&
      Math.abs(Number(point.latitude)) <= 90 &&
      Math.abs(Number(point.longitude)) <= 180
    )
    const coordinates = validPoints.map(point => [Number(point.latitude), Number(point.longitude)])
    coordinates.forEach((coordinate, index) => {
      const point = validPoints[index]
      const popupContent = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = `${index + 1}. ${point.title || 'Контрольная точка'}`
      popupContent.appendChild(title)
      const task = document.createElement('p')
      task.textContent = point.task_description || 'Для этой точки задание пока не добавлено.'
      task.style.margin = '6px 0 0'
      popupContent.appendChild(task)
      const marker = L.circleMarker(coordinate, {
        radius: 10,
        color: '#06202a',
        weight: 2,
        fillColor: '#00cde9',
        fillOpacity: 1
      }).addTo(map)
      marker.bindTooltip(String(index + 1), { permanent: true, direction: 'center', className: 'carvibe-map-label' })
      marker.bindPopup(popupContent)
    })
    if (coordinates.length > 1) {
      L.polyline(coordinates, { color: '#00cde9', weight: 4, opacity: 0.9 }).addTo(map)
      map.fitBounds(coordinates, { padding: [35, 35] })
    } else if (coordinates.length === 1) {
      map.setView(coordinates[0], 15)
    } else {
      map.setView([55.7500, 37.6200], 11)
    }
    const timer = window.setTimeout(() => map.invalidateSize(), 100)
    return () => {
      window.clearTimeout(timer)
      map.remove()
      if (mapInstanceRef.current === map) mapInstanceRef.current = null
    }
  }, [selectedGame?.id, selectedGame?.points])

  useEffect(() => {
    if (!teamSession || !teamMapElementRef.current) return
    const points = teamMapCheckpoints
    const validPoints = points.filter(point =>
      Number.isFinite(Number(point.latitude)) &&
      Number.isFinite(Number(point.longitude)) &&
      Math.abs(Number(point.latitude)) <= 90 &&
      Math.abs(Number(point.longitude)) <= 180
    )
    const coordinates = validPoints.map(point => [Number(point.latitude), Number(point.longitude)])
    const map = L.map(teamMapElementRef.current, { scrollWheelZoom: false })
    teamMapInstanceRef.current = map
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map)
    validPoints.forEach((point, index) => {
      const marker = L.circleMarker(coordinates[index], {
        radius: 10, color: '#06202a', weight: 2, fillColor: '#00cde9', fillOpacity: 1
      }).addTo(map)
      marker.bindTooltip(String(index + 1), { permanent: true, direction: 'center', className: 'carvibe-map-label' })
      marker.bindPopup(`<strong>${index + 1}. ${String(point.title || 'Контрольная точка').replace(/[<>&]/g, '')}</strong>`)
    })
    if (coordinates.length > 1) {
      L.polyline(coordinates, { color: '#00cde9', weight: 4, opacity: 0.9 }).addTo(map)
      map.fitBounds(coordinates, { padding: [35, 35] })
    } else if (coordinates.length === 1) {
      map.setView(coordinates[0], 15)
    } else {
      map.setView([55.7500, 37.6200], 11)
    }
    const timer = window.setTimeout(() => map.invalidateSize(), 100)
    return () => {
      window.clearTimeout(timer)
      map.remove()
      if (teamMapInstanceRef.current === map) teamMapInstanceRef.current = null
    }
  }, [teamSession?.game?.id, teamSession?.checkpoints, teamProgress])

  useEffect(() => {
    if (!teamSession || !teamAccessToken) return
    const timer = window.setInterval(() => {
      refreshTeamProgress(teamAccessToken)
    }, 15000)
    return () => window.clearInterval(timer)
  }, [teamSession?.team?.id, teamAccessToken])

  useEffect(() => {
    if (!teamSession || !teamAccessToken) return
    if (!navigator.geolocation) {
      setTeamError('Это устройство не поддерживает определение местоположения.')
      return
    }
    const watchId = navigator.geolocation.watchPosition(
      async position => {
        const { latitude, longitude, accuracy } = position.coords
        const { error } = await supabase.rpc('update_carvibe_team_location', {
          p_access_token: teamAccessToken,
          p_latitude: latitude,
          p_longitude: longitude,
          p_accuracy: accuracy
        })
        if (error) setTeamError('Не удалось передать GPS: ' + error.message)
        else setTeamError('')
      },
      error => setTeamError(error.code === 1
        ? 'Разреши доступ к геопозиции в настройках браузера.'
        : 'Не удалось определить GPS. Проверь геолокацию устройства.'),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [teamSession?.team?.id, teamAccessToken])

  function getLiveStatus(recordedAt) {
    const ageSeconds = Math.max(0, (Date.now() - new Date(recordedAt).getTime()) / 1000)
    if (ageSeconds <= 60) return { label: 'АКТИВНА', color: '#00e0a4' }
    if (ageSeconds <= 300) return { label: 'ДАВНО НЕ ОБНОВЛЯЛАСЬ', color: '#ffb020' }
    return { label: 'НЕТ СИГНАЛА GPS', color: '#ff5b6b' }
  }

  function getTeamRouteStats(points) {
    if (!points?.length) return { distance: '—', duration: '—', lastActivity: '—', currentSpeed: '—', maxSpeed: '—' }
    const toRad = value => value * Math.PI / 180
    let distanceMeters = 0
    let currentSpeed = null
    let maxSpeed = 0
    for (let i = 1; i < points.length; i += 1) {
      const previous = points[i - 1]
      const current = points[i]
      const lat1 = Number(previous.latitude)
      const lat2 = Number(current.latitude)
      const deltaLat = toRad(lat2 - lat1)
      const deltaLon = toRad(Number(current.longitude) - Number(previous.longitude))
      const a = Math.sin(deltaLat / 2) ** 2
        + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(deltaLon / 2) ** 2
      const segmentMeters = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      const elapsedSeconds = (new Date(current.recorded_at).getTime() - new Date(previous.recorded_at).getTime()) / 1000
      if (segmentMeters >= 5) distanceMeters += segmentMeters
      if (elapsedSeconds > 0 && segmentMeters >= 5) {
        const speedKmh = segmentMeters / elapsedSeconds * 3.6
        if (speedKmh <= 160) {
          maxSpeed = Math.max(maxSpeed, speedKmh)
          if (i === points.length - 1) currentSpeed = speedKmh
        }
      }
    }
    const firstTime = new Date(points[0].recorded_at).getTime()
    const lastPoint = points[points.length - 1]
    const lastTime = new Date(lastPoint.recorded_at).getTime()
    const totalMinutes = Math.max(0, Math.floor((lastTime - firstTime) / 60000))
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return {
      distance: distanceMeters >= 1000
        ? (distanceMeters / 1000).toFixed(2) + ' км'
        : Math.round(distanceMeters) + ' м',
      duration: hours ? hours + ' ч ' + minutes + ' мин' : minutes + ' мин',
      lastActivity: new Date(lastTime).toLocaleString('ru-RU'),
      currentSpeed: currentSpeed === null ? '—' : currentSpeed.toFixed(1) + ' км/ч',
      maxSpeed: maxSpeed > 0 ? maxSpeed.toFixed(1) + ' км/ч' : '—'
    }
  }

  async function loadTeamLocationHistory(team) {
    if (!selectedGame?.id || !team?.team_id) return
    setLiveHistoryLoading(true)
    setLiveError('')
    setLiveHistoryTeam(team)
    try {
      const { data, error } = await supabase
        .from('team_locations')
        .select('latitude, longitude, recorded_at')
        .eq('game_id', selectedGame.id)
        .eq('team_id', team.team_id)
        .order('recorded_at', { ascending: true })
        .limit(1000)
      if (error) throw error
      setLiveHistoryPoints(data || [])
    } catch (error) {
      setLiveError(error.message || 'Не удалось загрузить историю команды')
      setLiveHistoryPoints([])
    } finally {
      setLiveHistoryLoading(false)
    }
  }

  async function loadLiveLocations(game) {
    if (!game?.id) return
    setLiveLoading(true)
    setLiveError('')
    try {
      const { data: locations, error } = await supabase
        .from('team_locations')
        .select('id, team_id, latitude, longitude, accuracy, recorded_at')
        .eq('game_id', game.id)
        .order('recorded_at', { ascending: false })
      if (error) throw error
      const latestByTeam = new Map()
      for (const location of locations || []) {
        if (!latestByTeam.has(location.team_id)) latestByTeam.set(location.team_id, location)
      }
      const latest = [...latestByTeam.values()]
      const ids = latest.map(item => item.team_id)
      const { data: teams, error: teamsError } = ids.length
        ? await supabase.from('teams').select('id, team_name').in('id', ids)
        : { data: [], error: null }
      if (teamsError) throw teamsError
      const names = Object.fromEntries((teams || []).map(team => [team.id, team.team_name]))
      setLiveLocations(latest.map(item => ({ ...item, team_name: names[item.team_id] || 'Команда' })))
    } catch (error) {
      setLiveError(error.message || 'Не удалось загрузить GPS-команды')
    } finally {
      setLiveLoading(false)
    }
  }

  useEffect(() => {
    if (!isJudge || !selectedGame?.id) {
      setLiveLocations([])
      return
    }
    loadLiveLocations(selectedGame)
    const timer = window.setInterval(() => loadLiveLocations(selectedGame), 15000)
    return () => window.clearInterval(timer)
  }, [isJudge, selectedGame?.id])

  useEffect(() => {
    if (!isJudge || !selectedGame?.id || !liveHistoryTeam?.team_id) return
    const timer = window.setInterval(() => loadTeamLocationHistory(liveHistoryTeam), 15000)
    return () => window.clearInterval(timer)
  }, [isJudge, selectedGame?.id, liveHistoryTeam?.team_id])

  useEffect(() => {
    if (!isJudge || !selectedGame?.id || !liveMapElementRef.current) return
    const map = L.map(liveMapElementRef.current, { scrollWheelZoom: false })
    liveMapInstanceRef.current = map
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map)
    const timer = window.setTimeout(() => map.invalidateSize(), 100)
    return () => {
      window.clearTimeout(timer)
      map.remove()
      if (liveMapInstanceRef.current === map) liveMapInstanceRef.current = null
    }
  }, [isJudge, selectedGame?.id])

  useEffect(() => {
    const map = liveMapInstanceRef.current
    if (!map) return
    map.eachLayer(layer => {
      if (layer instanceof L.CircleMarker) map.removeLayer(layer)
    })
    if (liveHistoryLineRef.current) {
      map.removeLayer(liveHistoryLineRef.current)
      liveHistoryLineRef.current = null
    }
    const points = liveLocations.filter(item =>
      Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude))
    )
    if (!liveHistoryViewOnly) points.forEach(item => {
      const status = getLiveStatus(item.recorded_at)
      const marker = L.circleMarker([Number(item.latitude), Number(item.longitude)], {
        radius: 9, color: '#06202a', weight: 2, fillColor: status.color, fillOpacity: 1
      }).addTo(map)
      marker.bindPopup('<strong>' + String(item.team_name || 'Команда').replace(/[<>&]/g, '') +
        '</strong><br>' + status.label + '<br>' + new Date(item.recorded_at).toLocaleString('ru-RU'))
    })
    if (liveHistoryPoints.length > 1) {
      const route = liveHistoryPoints
        .filter(item => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)))
        .map(item => [Number(item.latitude), Number(item.longitude)])
      if (route.length > 1) {
        liveHistoryLineRef.current = L.polyline(route, { color: '#36a3ff', weight: 5, opacity: 0.9 }).addTo(map)
        map.fitBounds(liveHistoryLineRef.current.getBounds(), { padding: [40, 40], maxZoom: 16 })
      }
    } else if (points.length) {
      const bounds = L.latLngBounds(points.map(item => [Number(item.latitude), Number(item.longitude)]))
      map.fitBounds(bounds, { padding: [35, 35], maxZoom: 15 })
    } else {
      map.setView([55.7500, 37.6200], 11)
    }
  }, [liveLocations, liveHistoryPoints, liveHistoryViewOnly])

  async function loadWorkspace(currentUser) {
    try {
      // If this account is a judge in another organization, open that workspace first.
      const { data: judgeMembership, error: judgeMembershipError } = await supabase
        .from('organization_members')
        .select('organization_id, organizations(id, name, created_by)')
        .eq('user_id', currentUser.id)
        .eq('role', 'judge')
        .limit(1)
        .maybeSingle()
      if (judgeMembershipError) throw judgeMembershipError

      const hasJudgeRole = Boolean(judgeMembership?.organizations)
      setIsJudge(hasJudgeRole)
      let org = judgeMembership?.organizations || null

      if (!org) {
        const { data: ownedOrg, error: ownedOrgError } = await supabase
          .from('organizations')
          .select('id, name, created_by')
          .eq('created_by', currentUser.id)
          .limit(1)
          .maybeSingle()
        if (ownedOrgError) throw ownedOrgError
        org = ownedOrg
      }

      if (!org) {
        const { data: membership, error: membershipError } = await supabase
          .from('organization_members')
          .select('organization_id, organizations(id, name, created_by)')
          .eq('user_id', currentUser.id)
          .limit(1)
          .maybeSingle()
        if (membershipError) throw membershipError
        org = membership?.organizations || null
      }

      if (!org) {
        const { data: created, error: createError } = await supabase
          .from('organizations')
          .insert({
            name: currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || 'Моя организация',
            created_by: currentUser.id
          })
          .select('id, name, created_by')
          .single()
        if (createError) throw createError
        org = created

        const { error: memberError } = await supabase.from('organization_members').insert({
          organization_id: org.id,
          user_id: currentUser.id,
          role: 'owner'
        })
        if (memberError) throw memberError
      }
      setOrganization(org)
      await loadGames(org.id)
      if (org.created_by === currentUser.id) {
        await loadOrganizationMembers(org.id)
      } else {
        setOrganizationMembers([])
      }
    } catch (error) {
      setNotice('Не удалось открыть кабинет: ' + (error.message || 'ошибка базы данных'))
    }
  }

  async function loadOrganizationMembers(orgId) {
    const { data, error } = await supabase
      .from('organization_members')
      .select('user_id, role')
      .eq('organization_id', orgId)
      .order('role')
    if (error) throw error
    setOrganizationMembers(data || [])
  }

  async function addJudge(event) {
    event.preventDefault()
    if (!judgeEmail.trim()) return
    setJudgeBusy(true)
    setNotice('')
    try {
      const { data, error } = await supabase.rpc('add_carvibe_judge', {
        p_email: judgeEmail.trim()
      })
      if (error) throw error
      setJudgeEmail('')
      await loadOrganizationMembers(organization.id)
      setNotice(typeof data === 'string' ? data : 'Судья добавлен в организацию.')
    } catch (error) {
      setNotice('Не удалось добавить судью: ' + (error.message || 'ошибка'))
    } finally {
      setJudgeBusy(false)
    }
  }

  async function openJudgeGame(game) {
    setSelectedGame({ ...game, points: [] })
    setReviewSubmissions([])
    await loadReviewSubmissions(game)
  }

  async function loadGames(orgId) {
    const { data, error } = await supabase
      .from('games')
      .select('id, title, city, description, duration_minutes, max_teams, status, join_code, created_at, checkpoints(id)')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
    if (error) throw error
    setGames(data || [])
  }

  async function loadPoints(game) {
    const { data, error } = await supabase
      .from('checkpoints')
      .select('*')
      .eq('game_id', game.id)
      .order('sort_order', { ascending: true })
    if (error) {
      setNotice('Не удалось загрузить точки: ' + error.message)
      return
    }
    setSelectedGame({ ...game, points: data || [] })
  }

  async function submitAuth(event) {
    event.preventDefault()
    setLoading(true)
    setAuthError('')
    try {
      if (authMode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } }
        })
        if (error) throw error
        if (!data.session) {
          setAuthError('Регистрация создана. Подтверди адрес по письму, затем войди.')
        } else {
          setAuthOpen(false)
          setNotice('Аккаунт создан. Добро пожаловать в CarVibe!')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        setAuthOpen(false)
        setNotice('Вход выполнен.')
      }
    } catch (error) {
      setAuthError(error.message || 'Не удалось выполнить действие')
    } finally {
      setLoading(false)
    }
  }

  async function joinGame(event) {
    event.preventDefault()
    setJoiningTeam(true)
    setJoinError('')
    setJoinedTeam(null)
    try {
      const { data, error } = await supabase.rpc('join_carvibe_game', {
        p_code: teamJoinCode.trim().toUpperCase(),
        p_team_name: teamName.trim()
      })
      if (error) throw error
      const result = Array.isArray(data) ? data[0] : data
      if (!result) throw new Error('Не удалось получить данные команды')
      setJoinedTeam(result)
      setTeamJoinCode('')
      setTeamName('')
    } catch (error) {
      setJoinError(error.message || 'Не удалось присоединиться к квесту')
    } finally {
      setJoiningTeam(false)
    }
  }

  async function openTeamSession(token) {
    setTeamLoading(true)
    setTeamError('')
    try {
      const { data, error } = await supabase.rpc('get_carvibe_team_session', {
        p_access_token: token.trim()
      })
      if (error) throw error
      if (!data?.team || !data?.game) throw new Error('Команда не найдена или квест пока недоступен')
      const { data: progress, error: progressError } = await supabase.rpc('get_carvibe_team_progress', {
        p_access_token: token.trim()
      })
      if (progressError) throw progressError
      setTeamProgress(Array.isArray(progress) ? progress : [])
      setTeamSession(data)
      setTeamAccessToken(token.trim())
      setJoinedTeam(null)
    } catch (error) {
      setTeamError(error.message || 'Не удалось открыть кабинет команды')
    } finally {
      setTeamLoading(false)
    }
  }

  async function refreshTeamProgress(token = teamAccessToken) {
    if (!token) return
    const { data, error } = await supabase.rpc('get_carvibe_team_progress', {
      p_access_token: token
    })
    if (error) {
      setTeamError(error.message || 'Не удалось обновить прогресс команды')
      return
    }
    setTeamProgress(Array.isArray(data) ? data : [])
    setTeamError('')
  }

  async function submitCheckpoint(event, point) {
    event.preventDefault()
    const form = event.currentTarget
    const file = form.elements.photo?.files?.[0]
    const comment = form.elements.comment?.value?.trim() || ''
    if (!file) {
      setSubmissionMessages(previous => ({ ...previous, [point.id]: 'Выбери фотографию перед отправкой.' }))
      return
    }
    if (!file.type.startsWith('image/')) {
      setSubmissionMessages(previous => ({ ...previous, [point.id]: 'Можно отправить только изображение.' }))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmissionMessages(previous => ({ ...previous, [point.id]: 'Фотография должна быть не больше 5 МБ.' }))
      return
    }
    setSubmissionBusyId(point.id)
    setSubmissionMessages(previous => ({ ...previous, [point.id]: '' }))
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const photoPath = `${teamSession.team.id}/${point.id}/${crypto.randomUUID()}-${safeName}`
      const { error: uploadError } = await supabase.storage
        .from('carvibe-evidence')
        .upload(photoPath, file, { contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      const { error: submitError } = await supabase.rpc('submit_carvibe_checkpoint', {
        p_access_token: teamAccessToken,
        p_checkpoint_id: point.id,
        p_photo_path: photoPath,
        p_comment: comment || null
      })
      if (submitError) throw submitError
      setSubmissionMessages(previous => ({ ...previous, [point.id]: 'Фотография отправлена! Ожидает проверки судьёй.' }))
      await refreshTeamProgress()
      form.reset()
    } catch (error) {
      setSubmissionMessages(previous => ({ ...previous, [point.id]: 'Не удалось отправить: ' + (error.message || 'ошибка') }))
    } finally {
      setSubmissionBusyId(null)
    }
  }

  async function loadReviewSubmissions(game) {
    setReviewLoading(true)
    setReviewError('')
    try {
      let submissionsQuery = supabase
        .from('team_submissions')
        .select('*')
        .eq('game_id', game.id)
        .order('created_at', { ascending: false })
      const { data: submissions, error } = await submissionsQuery
      if (error) throw error

      const teamIds = [...new Set((submissions || []).map(item => item.team_id))]
      const checkpointIds = [...new Set((submissions || []).map(item => item.checkpoint_id))]
      const [{ data: teams, error: teamsError }, { data: checkpoints, error: checkpointsError }] = await Promise.all([
        teamIds.length ? supabase.from('teams').select('id, team_name').in('id', teamIds) : Promise.resolve({ data: [], error: null }),
        checkpointIds.length ? supabase.from('checkpoints').select('id, title, score').in('id', checkpointIds) : Promise.resolve({ data: [], error: null })
      ])
      if (teamsError) throw teamsError
      if (checkpointsError) throw checkpointsError

      const teamById = Object.fromEntries((teams || []).map(item => [item.id, item]))
      const checkpointById = Object.fromEntries((checkpoints || []).map(item => [item.id, item]))
      const enriched = await Promise.all((submissions || []).map(async item => {
        const { data: photo, error: photoError } = await supabase.storage
          .from('carvibe-evidence')
          .createSignedUrl(item.photo_path, 3600)
        return {
          ...item,
          team_name: teamById[item.team_id]?.team_name || 'Команда',
          checkpoint_title: checkpointById[item.checkpoint_id]?.title || 'Контрольная точка',
          checkpoint_score: checkpointById[item.checkpoint_id]?.score || 0,
          photo_url: photoError ? null : photo?.signedUrl
        }
      }))
      setReviewSubmissions(enriched)
    } catch (error) {
      setReviewError(error.message || 'Не удалось загрузить заявки')
    } finally {
      setReviewLoading(false)
    }
  }

  async function reviewSubmission(submission, decision) {
    setReviewError('')
    const { error } = await supabase.rpc('review_carvibe_submission', {
      p_submission_id: submission.id,
      p_decision: decision
    })
    if (error) {
      setReviewError(error.message || 'Не удалось сохранить решение')
      return
    }
    await loadReviewSubmissions(selectedGame)
    setNotice(decision === 'approved'
      ? `Заявка одобрена. Начислено баллов: ${submission.checkpoint_score}`
      : 'Заявка отклонена.')
  }

  async function signOutTeam() {
    setTeamSession(null)
    setTeamProgress([])
    setTeamAccessToken('')
    setTeamError('')
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setNotice(error.message)
    else setNotice('Ты вышел из аккаунта.')
  }

  async function createGame(event) {
    event.preventDefault()
    if (!organization) {
      setNotice('Кабинет организации ещё загружается. Обнови страницу через несколько секунд.')
      return
    }
    setSaving(true)
    const { data, error } = await supabase.from('games').insert({
      organization_id: organization.id,
      created_by: user.id,
      title: gameForm.title.trim(),
      city: gameForm.city.trim(),
      description: gameForm.description.trim() || null,
      max_teams: Number(gameForm.max_teams),
      status: 'draft'
    }).select('id, title, city, description, duration_minutes, max_teams, status, join_code, created_at').single()
    setSaving(false)
    if (error) {
      setNotice('Не удалось сохранить автоквест: ' + error.message)
      return
    }
    const newGame = { ...data, checkpoints: [] }
    setGames(previous => [newGame, ...previous])
    setGameForm({ title: '', city: '', description: '', max_teams: 50 })
    setShowGameForm(false)
    setSelectedGame({ ...newGame, points: [] })
    setNotice('Автоквест сохранён в Supabase.')
  }

  async function createPoint(event) {
    event.preventDefault()
    if (!selectedGame) return
    setSaving(true)
    const pointData = {
      game_id: selectedGame.id,
      title: pointForm.title.trim(),
      latitude: Number(pointForm.latitude),
      longitude: Number(pointForm.longitude),
      task_description: pointForm.task_description.trim() || null,
      score: Number(pointForm.score),
      activation_radius: Number(pointForm.activation_radius),
      reveal_next_location: Boolean(pointForm.reveal_next_location),
      sort_order: editingPointId
        ? selectedGame.points.find(point => point.id === editingPointId)?.sort_order ?? 0
        : selectedGame.points.length
    }
    const query = editingPointId
      ? supabase.from('checkpoints').update(pointData).eq('id', editingPointId).select('*').single()
      : supabase.from('checkpoints').insert(pointData).select('*').single()
    const { data, error } = await query
    setSaving(false)
    if (error) {
      setNotice('Не удалось сохранить контрольную точку: ' + error.message)
      return
    }
    const points = editingPointId
      ? selectedGame.points.map(point => point.id === editingPointId ? data : point)
      : [...selectedGame.points, data]
    const updated = { ...selectedGame, points }
    setSelectedGame(updated)
    if (!editingPointId) {
      setGames(previous => previous.map(game => game.id === updated.id
        ? { ...game, checkpoints: [...(game.checkpoints || []), { id: data.id }] }
        : game))
    }
    setPointForm({ title: '', latitude: '', longitude: '', task_description: '', score: 10, activation_radius: 50, reveal_next_location: false })
    setEditingPointId(null)
    setShowPointForm(false)
    setNotice(editingPointId ? 'Изменения точки сохранены.' : 'Контрольная точка сохранена.')
  }

  async function deletePoint(point) {
    const confirmed = window.confirm(`Удалить точку «${point.title}»? Это действие нельзя отменить.`)
    if (!confirmed || !selectedGame) return
    setSaving(true)
    const { error } = await supabase.from('checkpoints').delete().eq('id', point.id)
    setSaving(false)
    if (error) {
      setNotice('Не удалось удалить точку: ' + error.message)
      return
    }
    const updated = {
      ...selectedGame,
      points: selectedGame.points.filter(item => item.id !== point.id)
    }
    setSelectedGame(updated)
    setGames(previous => previous.map(game => game.id === updated.id
      ? { ...game, checkpoints: (game.checkpoints || []).filter(item => item.id !== point.id) }
      : game))
    if (editingPointId === point.id) {
      setEditingPointId(null)
      setShowPointForm(false)
      setPointForm({ title: '', latitude: '', longitude: '', task_description: '', score: 10, activation_radius: 50 })
    }
    setNotice('GPS-точка удалена.')
  }

  async function movePoint(index, direction) {
    if (!selectedGame || saving) return
    const points = [...selectedGame.points]
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= points.length) return
    ;[points[index], points[targetIndex]] = [points[targetIndex], points[index]]
    setSaving(true)
    for (let position = 0; position < points.length; position += 1) {
      const { error } = await supabase
        .from('checkpoints')
        .update({ sort_order: position })
        .eq('id', points[position].id)
      if (error) {
        setSaving(false)
        setNotice('Не удалось изменить порядок точек: ' + error.message)
        await loadPoints(selectedGame)
        return
      }
      points[position] = { ...points[position], sort_order: position }
    }
    setSelectedGame({ ...selectedGame, points })
    setSaving(false)
    setNotice('Порядок GPS-точек сохранён.')
  }

  function startEditPoint(point) {
    setPointForm({
      title: point.title || '',
      latitude: String(point.latitude ?? ''),
      longitude: String(point.longitude ?? ''),
      task_description: point.task_description || '',
      score: point.score ?? 10,
      activation_radius: point.activation_radius ?? 50,
      reveal_next_location: Boolean(point.reveal_next_location)
    })
    setEditingPointId(point.id)
    setShowPointForm(true)
  }

  async function changeStatus(game, status) {
    const joinCode = status === 'published'
      ? (game.join_code || crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase())
      : game.join_code
    const { data, error } = await supabase
      .from('games')
      .update({ status, ...(status === 'published' ? { join_code: joinCode } : {}) })
      .eq('id', game.id)
      .select('join_code')
      .single()
    if (error) {
      setNotice('Не удалось изменить статус: ' + error.message)
      return
    }
    const updatedGame = { ...game, status, join_code: data.join_code || joinCode }
    setGames(previous => previous.map(item => item.id === game.id ? updatedGame : item))
    if (selectedGame?.id === game.id) setSelectedGame({ ...selectedGame, status, join_code: updatedGame.join_code })
    setNotice(status === 'published' ? `Квест опубликован. Код для участников: ${updatedGame.join_code}` : 'Квест сохранён как черновик.')
  }

  async function copyJoinCode(code) {
    try {
      await navigator.clipboard.writeText(code)
      setNotice('Код квеста скопирован: ' + code)
    } catch {
      setNotice('Код квеста: ' + code + ' (скопируй его вручную)')
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => { setSelectedGame(null); setShowGameForm(false) }} aria-label="CarVibe главная">
          <span className="brand-mark">CV</span><span>CAR<span className="brand-accent">VIBE</span></span>
        </a>
        <nav className="top-nav"><a href="#features">Возможности</a><a href="#how">Как это работает</a></nav>
        {user ? <button className="outline-button" onClick={signOut}>Выйти</button> : <button className="outline-button" onClick={() => { setAuthMode('login'); setAuthOpen(true) }}>Кабинет организатора</button>}
      </header>

      <main>
        {teamSession ? (
          <section className="dashboard team-dashboard">
            <div className="dashboard-heading">
              <div><div className="section-kicker">CARVIBE / TEAM ACCESS</div><h1>КАБИНЕТ<br /><span>УЧАСТНИКА</span></h1><p>{teamSession.game.title} · {teamSession.game.city || 'Город не указан'}</p></div>
              <button className="outline-button" onClick={signOutTeam}>ВЫЙТИ ИЗ КАБИНЕТА КОМАНДЫ</button>
            </div>
            <div className="team-welcome-panel">
              <div className="section-kicker">ТВОЯ КОМАНДА</div>
              <h2>{teamSession.team.team_name}</h2>
              <p>{teamSession.game.description || 'Добро пожаловать в автоквест! Изучи маршрут и задания.'}</p>
              <div className="team-progress"><b>{teamProgress.filter(item => item.is_completed).length}/{teamSession.checkpoints?.length || 0}</b><span>ТОЧЕК ПРОЙДЕНО</span></div>
            </div>
            <section className="map-panel">
              <div className="map-panel-heading"><div><div className="section-kicker">CARVIBE / GPS MAP</div><h3>КАРТА ТВОЕГО МАРШРУТА</h3></div><span>{visibleTeamCheckpoints.length} ИЗ {teamSession.checkpoints?.length || 0} ТОЧЕК ОТКРЫТО</span></div>
              <div ref={teamMapElementRef} className="organizer-map" />
              {teamError && <p className="join-error" role="alert">{teamError}</p>}
              <p className="map-hint">Для передачи координат разреши CarVibe доступ к геопозиции устройства.</p>
              <p className="map-hint">На карте отмечены контрольные точки автоквеста. Соблюдай правила дорожного движения.</p>
            </section>
            <div className="team-task-heading"><div className="section-kicker">ТВОИ ЗАДАНИЯ</div><h2>КОНТРОЛЬНЫЕ ТОЧКИ</h2></div>
            <div className="team-task-list">
              {(teamSession.checkpoints || []).length === 0 ? <div className="empty-state">Организатор ещё не добавил контрольные точки.</div> : visibleTeamCheckpoints.map((point, index) => (
                <article className="team-task-card" key={point.id}>
                  <div className="team-task-number">{String(index + 1).padStart(2, '0')}</div>
                  <div className="team-task-content"><div className="section-kicker">КОНТРОЛЬНАЯ ТОЧКА</div><h3>{point.title}</h3><p>{point.task_description || 'Задание для этой точки пока не добавлено.'}</p><div className="team-task-meta"><span>{point.score} БАЛЛОВ</span><span>РАДИУС {point.activation_radius} М</span></div>{(() => { const pointIndex = (teamSession.checkpoints || []).findIndex(item => item.id === point.id); const previousPoint = pointIndex > 0 ? teamSession.checkpoints[pointIndex - 1] : null; const locationVisible = pointIndex === 0 || Boolean(previousPoint?.reveal_next_location); return locationVisible && !teamProgress.find(item => item.checkpoint_id === point.id)?.is_completed ? <div style={{ display: 'block', clear: 'both', marginTop: 16, marginBottom: 12 }}><a className="primary-button compact" style={{ display: 'inline-flex', position: 'relative' }} href={`https://yandex.ru/maps/?rtext=~${point.latitude},${point.longitude}&rtt=auto`} target="_blank" rel="noopener noreferrer">НА СЛЕДУЮЩУЮ ТОЧКУ</a></div> : !teamProgress.find(item => item.checkpoint_id === point.id)?.is_completed ? <p className="map-hint">Геолокация этой точки пока скрыта организатором.</p> : null })()}{teamProgress.find(item => item.checkpoint_id === point.id)?.is_completed ? <p className="map-hint">✓ ТОЧКА ПРОЙДЕНА — ФОТОГРАФИЯ ОДОБРЕНА СУДЬЁЙ</p> : teamProgress.find(item => item.checkpoint_id === point.id)?.submission_status === 'pending' ? <p className="map-hint">ФОТОГРАФИЯ НА ПРОВЕРКЕ У СУДЬИ. Следующая точка откроется после одобрения.</p> : <form className="editor-form team-submit-form" onSubmit={event => submitCheckpoint(event, point)}><label>ФОТОГРАФИЯ ВЫПОЛНЕННОГО ЗАДАНИЯ<input required type="file" name="photo" accept="image/jpeg,image/png,image/webp" capture="environment" /></label><label>КОММЕНТАРИЙ (НЕОБЯЗАТЕЛЬНО)<textarea name="comment" rows="2" placeholder="Добавь пояснение к фотографии" /></label><button className="primary-button compact" type="submit" disabled={submissionBusyId === point.id}>{submissionBusyId === point.id ? 'ОТПРАВЛЯЕМ…' : 'ОТПРАВИТЬ НА ПРОВЕРКУ'}</button>{teamProgress.find(item => item.checkpoint_id === point.id)?.submission_status === 'rejected' && <p className="join-error" role="status">Судья отклонил фотографию. Исправь задание и отправь фото повторно.</p>}{submissionMessages[point.id] && <p className="join-error" role="status">{submissionMessages[point.id]}</p>}</form>}</div>
                </article>
              ))}
            </div>
          </section>
        ) : !user ? (
          <>
            <section className="hero">
              <div className="hero-copy">
                <div className="eyebrow"><span className="pulse-dot"></span> ПЛАТФОРМА АВТОКВЕСТОВ НОВОГО ПОКОЛЕНИЯ</div>
                <h1>ТВОЯ ДОРОГА.<br /><span>ТВОИ ПРАВИЛА.</span></h1>
                <p>Создавай автомобильные приключения, отмечай контрольные точки на карте и управляй командами в реальном времени.</p>
                <div className="hero-actions">
                  <button className="primary-button" onClick={() => { setAuthMode('register'); setAuthOpen(true) }}>Создать первый квест <span>↗</span></button>
                  <a className="text-link" href="#features">Узнать больше ↓</a>
                </div>
                <form className="join-game-form" onSubmit={joinGame}>
                  <div className="section-kicker">УЧАСТНИКАМ / ВХОД ПО КОДУ</div>
                  <label>Код автоквеста<input required maxLength="8" value={teamJoinCode} onChange={event => setTeamJoinCode(event.target.value.toUpperCase())} placeholder="Например, A1B2C3D4" /></label>
                  <label>Название команды<input required minLength="2" value={teamName} onChange={event => setTeamName(event.target.value)} placeholder="Название вашей команды" /></label>
                  {joinError && <div className="join-error">{joinError}</div>}
                  <button className="primary-button" disabled={joiningTeam}>{joiningTeam ? 'ПОДКЛЮЧАЕМ…' : 'ПРИСОЕДИНИТЬСЯ К КВЕСТУ'}</button>
                </form>
                <form className="team-access-form" onSubmit={event => { event.preventDefault(); openTeamSession(teamAccessToken) }}>
                  <div className="section-kicker">УЖЕ ЗАРЕГИСТРИРОВАНЫ?</div>
                  <label>Персональный код доступа команды<input required value={teamAccessToken} onChange={event => setTeamAccessToken(event.target.value)} placeholder="Вставь сохранённый код доступа" /></label>
                  {teamError && <div className="join-error">{teamError}</div>}
                  <button className="primary-button" disabled={teamLoading}>{teamLoading ? 'ОТКРЫВАЕМ…' : 'ВОЙТИ В КАБИНЕТ КОМАНДЫ'}</button>
                </form>
                {joinedTeam && <div className="joined-team-panel"><div className="section-kicker">КОМАНДА ЗАРЕГИСТРИРОВАНА</div><h3>{joinedTeam.game_title}</h3><p>{joinedTeam.city || 'Город не указан'} · Команда: {joinedTeam.team_name}</p><small>Сохрани код доступа команды: <b>{joinedTeam.access_token}</b></small><button className="primary-button team-open-button" type="button" onClick={() => openTeamSession(joinedTeam.access_token)}>ОТКРЫТЬ КАБИНЕТ КОМАНДЫ ↗</button></div>}
                <div className="hero-proof"><span>01 / ПЛАНИРУЙ</span><span>02 / ЗАПУСКАЙ</span><span>03 / ПОБЕЖДАЙ</span></div>
              </div>
              <div className="hero-visual">
                <div className="visual-glow"></div>
                <div className="route-label label-top">LIVE ROUTE <b>● ACTIVE</b></div>
                <div className="route-map">
                  <div className="map-grid"></div>
                  <svg viewBox="0 0 520 420" role="img" aria-label="Схема маршрута автоквеста">
                    <path className="route-shadow" d="M75 330 C110 260 155 300 185 220 S270 150 315 205 S395 255 445 95" />
                    <path className="route-line" d="M75 330 C110 260 155 300 185 220 S270 150 315 205 S395 255 445 95" />
                    <path className="route-dash" d="M75 330 C110 260 155 300 185 220 S270 150 315 205 S395 255 445 95" />
                  </svg>
                  <span className="map-point point-one">01</span><span className="map-point point-two">02</span><span className="map-point point-three">03</span><span className="map-point point-four">04</span>
                  <div className="map-car">▰</div>
                  <div className="map-coordinates">55°45' N<br />37°37' E</div>
                </div>
                <div className="route-label label-bottom"><span className="live-wave"></span> МАРШРУТ ПОСТРОЕН <b>04 ТОЧКИ</b></div>
              </div>
              <div className="hero-bottom"><span>CARVIBE / DRIVE YOUR STORY</span><span>СОЗДАНО ДЛЯ ТЕХ, КТО В ДВИЖЕНИИ</span></div>
            </section>
            <section className="feature-section" id="features">
              <div className="section-kicker">01 — ИНСТРУМЕНТЫ ОРГАНИЗАТОРА</div>
              <h2>ВСЁ ДЛЯ ТВОЕГО<br /><span>АВТОПРИКЛЮЧЕНИЯ</span></h2>
              <div className="feature-grid">
                <article className="feature-card"><span className="feature-number">01</span><div className="feature-icon">⌖</div><h3>GPS-МЕТКИ</h3><p>Добавляй контрольные точки с координатами, радиусом активации и заданиями.</p></article>
                <article className="feature-card"><span className="feature-number">02</span><div className="feature-icon">◉</div><h3>КОМАНДЫ</h3><p>Готовь игру до 50 команд и задавай параметры каждого автоквеста.</p></article>
                <article className="feature-card"><span className="feature-number">03</span><div className="feature-icon">▤</div><h3>УПРАВЛЕНИЕ</h3><p>Создавай, редактируй и публикуй свои игровые маршруты из одного кабинета.</p></article>
              </div>
            </section>
            <section className="how-section" id="how"><div><div className="section-kicker">02 — ТВОЙ СТАРТ</div><h2>ИДЕЯ СТАНОВИТСЯ<br /><span>МАРШРУТОМ</span></h2></div><button className="primary-button" onClick={() => { setAuthMode('register'); setAuthOpen(true) }}>Начать бесплатно ↗</button></section>
          </>
        ) : (
          <section className="dashboard">
            <div className="dashboard-heading">
              <div><div className="section-kicker">CARVIBE / WORKSPACE</div><h1>КАБИНЕТ<br /><span>{isJudge ? 'СУДЬИ' : 'ОРГАНИЗАТОРА'}</span></h1><p>Привет, {user.user_metadata?.full_name || user.email}. Готовим следующий маршрут?</p></div>
              <div className="dashboard-mark">CV<span> / LIVE</span></div>
            </div>
            {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
            {!organization && <div className="notice">Подключаем рабочее пространство… Если загрузка затянулась, проверь политики доступа Supabase.</div>}
            {!isJudge && organization && organization.created_by === user.id && (
              <section className="map-panel" style={{ marginBottom: '24px' }}>
                <div className="map-panel-heading">
                  <div><div className="section-kicker">CARVIBE / TEAM ACCESS</div><h3>УПРАВЛЕНИЕ СУДЬЯМИ</h3></div>
                  <span>{organizationMembers.filter(member => member.role === 'judge').length} СУДЕЙ</span>
                </div>
                <form className="editor-form" onSubmit={addJudge}>
                  <label>Электронная почта зарегистрированного пользователя
                    <input type="email" required value={judgeEmail} onChange={event => setJudgeEmail(event.target.value)} placeholder="judge@example.com" />
                  </label>
                  <button className="primary-button" disabled={judgeBusy}>{judgeBusy ? 'ДОБАВЛЯЕМ…' : '＋ ДОБАВИТЬ СУДЬЮ'}</button>
                  <small>Судья должен заранее создать аккаунт CarVibe с этим адресом электронной почты.</small>
                </form>
                <div className="point-list">
                  {organizationMembers.filter(member => member.role === 'judge').length === 0
                    ? <div className="empty-state">Судьи пока не добавлены.</div>
                    : organizationMembers.filter(member => member.role === 'judge').map(member => (
                      <article className="point-row" key={member.user_id}>
                        <div className="game-info"><b>Судья</b><span>{member.user_id}</span></div>
                        <span className="status-pill active">ДОСТУП АКТИВЕН</span>
                      </article>
                    ))}
                </div>
              </section>
            )}
            {selectedGame ? (
              <div className="workspace-panel">
                <button className="back-link" onClick={() => { setSelectedGame(null); setShowPointForm(false); setReviewSubmissions([]) }}>← {isJudge ? 'К СПИСКУ КВЕСТОВ' : 'К МОИМ КВЕСТАМ'}</button>
                <div className="workspace-title"><div><div className="section-kicker">МАРШРУТ / {selectedGame.city || 'ГОРОД НЕ УКАЗАН'}</div><h2>{selectedGame.title}</h2></div><span className={'status-pill ' + selectedGame.status}>{selectedGame.status === 'published' ? 'ОПУБЛИКОВАН' : selectedGame.status === 'active' ? 'АКТИВЕН' : 'ЧЕРНОВИК'}</span></div>
                {!isJudge && selectedGame.status === 'published' && selectedGame.join_code && <div className="join-code-panel"><div><div className="section-kicker">КОД ДЛЯ УЧАСТНИКОВ</div><strong>{selectedGame.join_code}</strong><small>Передай этот код командам для входа в квест.</small></div><button className="primary-button compact" onClick={() => copyJoinCode(selectedGame.join_code)}>СКОПИРОВАТЬ КОД</button></div>}
                {!isJudge && <div className="game-toolbar"><span>КОНТРОЛЬНЫЕ ТОЧКИ <b>{selectedGame.points?.length || 0}</b></span><button className="primary-button compact" onClick={() => { setEditingPointId(null); setPointForm({ title: '', latitude: '', longitude: '', task_description: '', score: 10, activation_radius: 50 }); setShowPointForm(!showPointForm) }}>＋ Добавить точку</button></div>}
                {!isJudge && showPointForm && <form className="editor-form" onSubmit={createPoint}>
                  <label>Название точки<input required value={pointForm.title} onChange={e => setPointForm({ ...pointForm, title: e.target.value })} placeholder="Например, Старт" /></label>
                  <div className="form-row"><label>Широта<input required type="number" step="any" value={pointForm.latitude} onChange={e => setPointForm({ ...pointForm, latitude: e.target.value })} placeholder="55.7500" /></label><label>Долгота<input required type="number" step="any" value={pointForm.longitude} onChange={e => setPointForm({ ...pointForm, longitude: e.target.value })} placeholder="37.6200" /></label></div>
                  <label>Задание<textarea value={pointForm.task_description} onChange={e => setPointForm({ ...pointForm, task_description: e.target.value })} placeholder="Что должна сделать команда?" /></label>
                  <div className="form-row"><label>Баллы<input type="number" min="0" value={pointForm.score} onChange={e => setPointForm({ ...pointForm, score: e.target.value })} /></label><label>Радиус активации, м<input type="number" min="10" max="1000" value={pointForm.activation_radius} onChange={e => setPointForm({ ...pointForm, activation_radius: e.target.value })} /></label></div><label className="checkbox-label"><input type="checkbox" checked={pointForm.reveal_next_location} onChange={e => setPointForm({ ...pointForm, reveal_next_location: e.target.checked })} /> ПОСЛЕ ВЫПОЛНЕНИЯ ЭТОЙ ТОЧКИ ПОКАЗАТЬ КОМАНДЕ ГЕОЛОКАЦИЮ СЛЕДУЮЩЕЙ</label>
                  <button className="primary-button" disabled={saving}>{saving ? 'СОХРАНЯЕМ…' : editingPointId ? 'СОХРАНИТЬ ИЗМЕНЕНИЯ' : 'СОХРАНИТЬ ТОЧКУ'}</button><button type="button" className="row-action" onClick={() => { setShowPointForm(false); setEditingPointId(null); setPointForm({ title: '', latitude: '', longitude: '', task_description: '', score: 10, activation_radius: 50 }) }}>ОТМЕНА</button>
                </form>}
                {!isJudge && <><section className="map-panel">
                  <div className="map-panel-heading"><div><div className="section-kicker">CARVIBE / GPS MAP</div><h3>КАРТА МАРШРУТА</h3></div><span>{selectedGame.points?.length || 0} ТОЧЕК</span></div>
                  <div ref={mapElementRef} className="organizer-map" />
                  <p className="map-hint">Метки пронумерованы в порядке прохождения. Линия соединяет точки маршрута.</p>
                </section>
                <div className="point-list">{(selectedGame.points || []).length === 0 ? <div className="empty-state">На маршруте пока нет точек. Добавь первую GPS-метку.</div> : selectedGame.points.map((point, index) => <article className="point-row" key={point.id}><span className="point-index">{String(index + 1).padStart(2, '0')}</span><div><b>{point.title}</b><small>{point.latitude}, {point.longitude} · {point.score} баллов · радиус {point.activation_radius} м</small>{point.task_description && <p>{point.task_description}</p>}</div><button className="row-action" disabled={saving || index === 0} onClick={() => movePoint(index, -1)}>↑ ВЫШЕ</button><button className="row-action" disabled={saving || index === selectedGame.points.length - 1} onClick={() => movePoint(index, 1)}>↓ НИЖЕ</button><button className="row-action" onClick={() => startEditPoint(point)}>ИЗМЕНИТЬ</button><button className="row-action" disabled={saving} onClick={() => deletePoint(point)}>УДАЛИТЬ</button></article>)}</div></>}
                {isJudge && <section className="map-panel review-panel">
                  <div className="map-panel-heading">
                    <div><div className="section-kicker">CARVIBE / LIVE TRACKING</div><h3>LIVE-КАРТА КОМАНД</h3></div>
                    <button className="primary-button compact" type="button" onClick={() => loadLiveLocations(selectedGame)} disabled={liveLoading}>{liveLoading ? 'ОБНОВЛЯЕМ…' : 'ОБНОВИТЬ КАРТУ'}</button>
                  </div>
                  {liveError && <p className="join-error" role="alert">{liveError}</p>}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '12px 0 16px' }}>
                    <div className="stat-card"><small>КОМАНД С GPS</small><strong>{liveLocations.length}</strong></div>
                    <div className="stat-card"><small>АКТИВНЫ СЕЙЧАС</small><strong style={{ color: '#00e0a4' }}>{liveLocations.filter(item => getLiveStatus(item.recorded_at).label === 'АКТИВНА').length}</strong></div>
                    <div className="stat-card"><small>ПОСЛЕДНИЙ СИГНАЛ</small><strong style={{ fontSize: 13 }}>{liveLocations.length ? new Date(Math.max(...liveLocations.map(item => new Date(item.recorded_at).getTime()))).toLocaleTimeString('ru-RU') : '—'}</strong></div>
                  </div>
                  <div ref={liveMapElementRef} className="organizer-map" />
                  <p className="map-hint">Карта обновляется автоматически каждые 15 секунд. Координаты появятся, когда команды разрешат доступ к геопозиции.</p>
                  <div className="point-list">{liveLocations.length ? liveLocations.map(item => { const status = getLiveStatus(item.recorded_at); return <article className="point-row" key={item.team_id}><div><b>{item.team_name}</b><small>{Number(item.latitude).toFixed(5)}, {Number(item.longitude).toFixed(5)} · {new Date(item.recorded_at).toLocaleString('ru-RU')}</small></div><span style={{ color: status.color, border: '1px solid ' + status.color, borderRadius: 999, padding: '5px 9px', fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap' }}>{status.label}</span><button className="row-action" type="button" onClick={() => loadTeamLocationHistory(item)} disabled={liveHistoryLoading}>{liveHistoryTeam?.team_id === item.team_id && liveHistoryLoading ? 'ЗАГРУЖАЕМ…' : 'ИСТОРИЯ'}</button></article>}) : <div className="empty-state">Пока нет координат команд. Участники должны открыть кабинет команды и разрешить геолокацию.</div>}</div>
                  {liveHistoryTeam && <div style={{ marginTop: 14, padding: 14, border: '1px solid rgba(54,163,255,.35)', borderRadius: 12 }}>
                    <div className="map-panel-heading"><div><b>МАРШРУТ: {liveHistoryTeam.team_name}</b><small>{liveHistoryPoints.length} сохранённых GPS-точек</small></div><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{liveHistoryPoints.length > 1 && <button className="primary-button compact" type="button" onClick={() => setLiveHistoryViewOnly(value => !value)}>{liveHistoryViewOnly ? 'ВЕРНУТЬ LIVE-МЕТКИ' : 'ПОКАЗАТЬ ВЕСЬ МАРШРУТ'}</button>}<button className="row-action" type="button" onClick={() => { setLiveHistoryTeam(null); setLiveHistoryPoints([]); setLiveHistoryViewOnly(false) }}>СБРОСИТЬ</button></div></div>
                    {liveHistoryPoints.length > 0 && (() => { const stats = getTeamRouteStats(liveHistoryPoints); return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '12px 0' }}>
                      <div className="stat-card"><small>ПРОЙДЕНО</small><strong>{stats.distance}</strong></div>
                      <div className="stat-card"><small>ВРЕМЯ В ПУТИ</small><strong>{stats.duration}</strong></div>
                      <div className="stat-card"><small>ПОСЛЕДНЯЯ АКТИВНОСТЬ</small><strong style={{ fontSize: 12 }}>{stats.lastActivity}</strong></div>
                      <div className="stat-card"><small>ТЕКУЩАЯ СКОРОСТЬ</small><strong>{stats.currentSpeed}</strong></div>
                      <div className="stat-card"><small>МАКСИМАЛЬНАЯ СКОРОСТЬ</small><strong>{stats.maxSpeed}</strong></div>
                    </div> })()}
                    {liveHistoryLoading ? <p className="map-hint">Загружаем историю перемещения…</p> : liveHistoryPoints.length > 0 ? <p className="map-hint">Синяя линия показывает сохранённый маршрут. Период: {new Date(liveHistoryPoints[0].recorded_at).toLocaleString('ru-RU')} — {new Date(liveHistoryPoints[liveHistoryPoints.length - 1].recorded_at).toLocaleString('ru-RU')}. Расстояние приблизительное; GPS-погрешность менее 5 м на отрезке не учитывается.</p> : <p className="map-hint">Для этой команды пока нет сохранённой истории GPS.</p>}
                  </div>}
                </section>}
                <section className="map-panel review-panel">
                  <div className="map-panel-heading">
                    <div><div className="section-kicker">CARVIBE / JUDGE DESK</div><h3>ПРОВЕРКА ФОТОГРАФИЙ</h3></div>
                    <button className="primary-button compact" type="button" onClick={() => loadReviewSubmissions(selectedGame)} disabled={reviewLoading}>{reviewLoading ? 'ЗАГРУЖАЕМ…' : 'ОБНОВИТЬ ЗАЯВКИ'}</button>
                  </div>
                  {reviewError && <p className="join-error" role="alert">{reviewError}</p>}
                  {reviewSubmissions.length === 0 ? <div className="empty-state">Нажми «Обновить заявки», чтобы посмотреть отправленные фотографии.</div> : (
                    <div className="review-list">
                      {reviewSubmissions.map(item => (
                        <article className="point-row review-row" key={item.id}>
                          <div className="game-info">
                            <b>{item.team_name} · {item.checkpoint_title}</b>
                            <span>{new Date(item.created_at).toLocaleString('ru-RU')} · {item.status === 'pending' ? 'ОЖИДАЕТ ПРОВЕРКИ' : item.status === 'approved' ? 'ОДОБРЕНО' : 'ОТКЛОНЕНО'}</span>
                            {item.comment && <p>{item.comment}</p>}
                            {item.photo_url ? <a href={item.photo_url} target="_blank" rel="noreferrer"><img src={item.photo_url} alt="Фотография задания команды" style={{ display: 'block', width: '100%', maxWidth: '420px', maxHeight: '420px', objectFit: 'contain', marginTop: '12px', borderRadius: '12px' }} /></a> : <small>Фотография недоступна для просмотра.</small>}
                            <small>Баллы за точку: {item.checkpoint_score} · Начислено: {item.score_awarded || 0}</small>
                          </div>
                          {item.status === 'pending' && <div className="review-actions">
                            <button className="primary-button compact" type="button" onClick={() => reviewSubmission(item, 'approved')}>ОДОБРИТЬ</button>
                            <button className="row-action" type="button" onClick={() => reviewSubmission(item, 'rejected')}>ОТКЛОНИТЬ</button>
                          </div>}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <>
                <div className="dashboard-stats"><div><b>{games.length.toString().padStart(2, '0')}</b><span>{isJudge ? 'ДОСТУПНЫЕ КВЕСТЫ' : 'МОИ КВЕСТЫ'}</span></div>{!isJudge && <><div><b>{games.reduce((sum, game) => sum + (game.checkpoints?.length || 0), 0).toString().padStart(2, '0')}</b><span>GPS-МЕТОК</span></div><div><b>50</b><span>КОМАНД В ИГРЕ</span></div></>}</div>
                <div className="game-toolbar"><h2>{isJudge ? 'КВЕСТЫ ДЛЯ ПРОВЕРКИ' : 'МОИ АВТОКВЕСТЫ'}</h2>{!isJudge && <button className="primary-button compact" onClick={() => setShowGameForm(!showGameForm)}>＋ Создать автоквест</button>}</div>
                {!isJudge && showGameForm && <form className="editor-form" onSubmit={createGame}>
                  <div className="form-row"><label>Название квеста<input required value={gameForm.title} onChange={e => setGameForm({ ...gameForm, title: e.target.value })} placeholder="Ночной заезд" /></label><label>Город<input value={gameForm.city} onChange={e => setGameForm({ ...gameForm, city: e.target.value })} placeholder="Железнодорожный" /></label></div>
                  <label>Описание<textarea value={gameForm.description} onChange={e => setGameForm({ ...gameForm, description: e.target.value })} placeholder="Кратко опиши приключение" /></label>
                  <label>Максимум команд<input type="number" min="1" max="50" value={gameForm.max_teams} onChange={e => setGameForm({ ...gameForm, max_teams: e.target.value })} /></label>
                  <button className="primary-button" disabled={saving}>{saving ? 'СОХРАНЯЕМ…' : 'СОЗДАТЬ КВЕСТ'}</button>
                </form>}
                <div className="game-list">{games.length === 0 ? <div className="empty-state"><span className="empty-icon">⌖</span><h3>{isJudge ? 'ПОКА НЕТ ДОСТУПНЫХ КВЕСТОВ' : 'ТВОЙ ПЕРВЫЙ МАРШРУТ ЖДЁТ'}</h3><p>{isJudge ? 'Организатор ещё не предоставил доступ к автоквестам.' : 'Создай автоквест — добавь город, GPS-точки и задания для команд.'}</p>{!isJudge && <button className="text-link" onClick={() => setShowGameForm(true)}>＋ Создать первый квест</button>}</div> : games.map(game => <article className="game-row" key={game.id}><div className="game-symbol">⌖</div><div className="game-info"><b>{game.title}</b><span>{game.city || 'Город не указан'} · {game.checkpoints?.length || 0} точек · до {game.max_teams} команд</span></div><span className={'status-pill ' + game.status}>{game.status === 'published' ? 'ОПУБЛИКОВАН' : game.status === 'active' ? 'АКТИВЕН' : 'ЧЕРНОВИК'}</span>{game.status === 'published' && game.join_code && <button className="row-action" onClick={() => copyJoinCode(game.join_code)}>КОД: {game.join_code} ⧉</button>}<button className="row-action" onClick={() => isJudge ? openJudgeGame(game) : loadPoints(game)}>{isJudge ? 'ОТКРЫТЬ ЗАЯВКИ ↗' : 'ОТКРЫТЬ ↗'}</button>{!isJudge && game.status === 'draft' && <button className="row-action publish-action" onClick={() => changeStatus(game, 'published')}>ОПУБЛИКОВАТЬ</button>}</article>)}</div>
              </>
            )}
          </section>
        )}
      </main>
      <footer className="footer"><a className="brand" href="#"><span className="brand-mark">CV</span><span>CAR<span className="brand-accent">VIBE</span></span></a><span>DRIVE YOUR STORY. © 2026 CARVIBE</span><span>СОЗДАНО ДЛЯ ДОРОГИ</span></footer>

      {authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><div className="auth-modal" onClick={event => event.stopPropagation()}>
        <button className="modal-close" onClick={() => setAuthOpen(false)}>×</button><div className="section-kicker">CARVIBE / ACCESS</div><h2>{authMode === 'login' ? 'С ВОЗВРАЩЕНИЕМ' : 'СОЗДАЙ АККАУНТ'}</h2><p>{authMode === 'login' ? 'Войди, чтобы управлять своими автоквестами.' : 'Зарегистрируйся и создай своё первое приключение.'}</p>
        <form onSubmit={submitAuth}>
          {authMode === 'register' && <label>Имя организатора<input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Как к тебе обращаться" /></label>}
          <label>Электронная почта<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" /></label>
          <label>Пароль<input required type="password" minLength="6" value={password} onChange={e => setPassword(e.target.value)} placeholder="Не менее 6 символов" /></label>
          {authError && <div className="auth-error">{authError}</div>}
          <button className="primary-button full-width" disabled={loading}>{loading ? 'ПОДОЖДИ…' : authMode === 'login' ? 'ВОЙТИ В КАБИНЕТ' : 'СОЗДАТЬ АККАУНТ'}</button>
        </form>
        <button className="switch-auth" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError('') }}>{authMode === 'login' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}</button>
      </div></div>}
    </div>
  )
}

export default App
