import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

const SIGNAL_URL = 'http://localhost:7777'

export function SocketProvider({ children }) {
  const { agent } = useAuth()
  const socketRef = useRef(null)
  const [status, setStatus] = useState('AVAILABLE')
  const [incomingCall, setIncomingCall] = useState(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!agent) return

    const socket = io(SIGNAL_URL, { transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => {
      setConnected(true)
      socket.emit('agent:register', { agentId: agent.id, name: agent.name })
    })

    socket.on('disconnect', () => setConnected(false))

    socket.on('agent:status_updated', ({ status: s }) => setStatus(s))

    socket.on('call:incoming', (data) => setIncomingCall(data))

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [agent])

  function changeStatus(newStatus) {
    setStatus(newStatus)
    socketRef.current?.emit('agent:status_change', { status: newStatus })
  }

  function clearCall() {
    setIncomingCall(null)
  }

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, status, changeStatus, incomingCall, clearCall, connected }}>
      {children}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  return useContext(SocketContext)
}
