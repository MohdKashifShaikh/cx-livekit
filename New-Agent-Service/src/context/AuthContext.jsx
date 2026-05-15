import { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [agent, setAgent] = useState(() => {
    try {
      const stored = localStorage.getItem('cx_agent')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  function login(agentData) {
    localStorage.setItem('cx_agent', JSON.stringify(agentData))
    setAgent(agentData)
  }

  function logout() {
    localStorage.removeItem('cx_agent')
    setAgent(null)
  }

  return (
    <AuthContext.Provider value={{ agent, login, logout, isAuthenticated: !!agent }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
