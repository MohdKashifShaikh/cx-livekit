import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import CustomerForm from './pages/CustomerForm'
import MediaConfig from './pages/MediaConfig'
import CallRoom from './pages/CallRoom'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CustomerForm />} />
        <Route path="/media-config" element={<MediaConfig />} />
        <Route path="/call" element={<CallRoom />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
