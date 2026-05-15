import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'

const STATUS_OPTIONS = [
  { value: 'AVAILABLE', label: 'Available', badge: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'AWAY', label: 'Away', badge: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
]

export default function Dashboard() {
  const navigate = useNavigate()
  const { agent, logout } = useAuth()
  const { status, changeStatus, incomingCall, clearCall, connected } = useSocket()

  // Ringing audio — plays while incoming call modal is open
  const ringtoneRef = useRef(null)
  useEffect(() => {
    if (incomingCall) {
      const audio = new Audio('/sound2.mp3')
      audio.loop = true
      audio.volume = 0.7
      ringtoneRef.current = audio
      audio.play().catch(() => {})
    }
    return () => {
      ringtoneRef.current?.pause()
      ringtoneRef.current = null
    }
  }, [!!incomingCall])

  function handleAcceptCall() {
    const callData = { ...incomingCall }
    clearCall()
    navigate('/call', { state: callData })
  }

  function handleLogout() {
    logout()
    navigate('/login')
  }

  const currentStatus = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0]
  const isReady = status === 'AVAILABLE' && connected

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Incoming Call Modal */}
      {incomingCall && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
              <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 7V5z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-1">Incoming Call</h2>
            <p className="text-lg font-medium text-gray-800">{incomingCall.customer?.name}</p>
            <p className="text-sm text-gray-500">{incomingCall.customer?.serviceType}</p>
            <p className="text-sm text-gray-400">{incomingCall.customer?.email}</p>
            <div className="flex gap-3 mt-6">
              <button
                onClick={clearCall}
                className="flex-1 bg-red-100 hover:bg-red-200 text-red-700 font-semibold py-3 rounded-xl transition-colors"
              >
                Decline
              </button>
              <button
                onClick={handleAcceptCall}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900">CX Agent Dashboard</h1>
            <p className="text-sm text-gray-500">{agent?.name} · {agent?.email}</p>
          </div>
          <div className="flex items-center gap-4">
            <span className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
              connected ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
              {connected ? 'Connected' : 'Disconnected'}
            </span>
            <button
              onClick={handleLogout}
              className="text-sm text-gray-500 hover:text-red-600 font-medium transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          {/* Status Control */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">My Status</h2>
            <select
              value={status}
              onChange={e => changeStatus(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-lg border font-semibold focus:outline-none focus:ring-2 focus:ring-slate-400 cursor-pointer ${currentStatus.badge}`}
            >
              {STATUS_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-3">
              {status === 'AVAILABLE'
                ? 'You will receive incoming calls'
                : 'You will not receive new calls'}
            </p>
          </div>

          {/* Session Info */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Session</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Agent ID</span>
                <span className="text-gray-800 font-mono text-xs">{agent?.id?.slice(-8)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Signal</span>
                <span className={`font-medium ${connected ? 'text-green-600' : 'text-red-500'}`}>
                  {connected ? 'Live' : 'Reconnecting…'}
                </span>
              </div>
            </div>
          </div>

          {/* Readiness */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Readiness</h2>
            <div className={`flex items-center gap-3 p-3 rounded-xl transition-colors ${isReady ? 'bg-green-50' : 'bg-gray-50'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isReady ? 'bg-green-100' : 'bg-gray-200'}`}>
                <svg className={`w-5 h-5 ${isReady ? 'text-green-600' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 7V5z" />
                </svg>
              </div>
              <div>
                <p className={`font-semibold text-sm ${isReady ? 'text-green-700' : 'text-gray-500'}`}>
                  {isReady ? 'Ready for Calls' : 'Not Available'}
                </p>
                <p className="text-xs text-gray-400">
                  {isReady ? 'Waiting for customer…' : 'Change status to receive calls'}
                </p>
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>
  )
}
