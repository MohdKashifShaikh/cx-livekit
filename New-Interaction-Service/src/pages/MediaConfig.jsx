import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

const SIGNAL_URL = 'http://localhost:7777/api/v1/signal/createRoom'

export default function MediaConfig() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const [cameras, setCameras] = useState([])
  const [mics, setMics] = useState([])
  const [selectedCamera, setSelectedCamera] = useState('')
  const [selectedMic, setSelectedMic] = useState('')
  const [mediaReady, setMediaReady] = useState(false)
  const [mediaWarning, setMediaWarning] = useState(null)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState(null)

  useEffect(() => {
    if (!state?.customerInfo) {
      navigate('/', { replace: true })
      return
    }
    initMedia()
    return () => stopStream()
  }, [])

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }

  async function startStream(videoDeviceId, audioDeviceId) {
    stopStream()
    const constraints = {
      video: videoDeviceId ? { deviceId: { exact: videoDeviceId } } : true,
      audio: audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true,
    }
    const stream = await navigator.mediaDevices.getUserMedia(constraints)
    streamRef.current = stream
    if (videoRef.current) videoRef.current.srcObject = stream
    return stream
  }

  async function initMedia() {
    // Request video and audio independently so a denial of one doesn't block the other
    let videoStream = null
    let audioStream = null

    try { videoStream = await navigator.mediaDevices.getUserMedia({ video: true }) } catch {}
    try { audioStream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch {}

    const combined = new MediaStream([
      ...(videoStream?.getVideoTracks() ?? []),
      ...(audioStream?.getAudioTracks() ?? []),
    ])
    streamRef.current = combined
    if (videoRef.current) videoRef.current.srcObject = combined

    if (!videoStream && !audioStream) {
      setMediaWarning('No camera or microphone detected. You can still proceed.')
    } else if (!videoStream) {
      setMediaWarning('No camera detected. Audio only.')
    } else if (!audioStream) {
      setMediaWarning('No microphone detected. Video only.')
    }

    const devices = await navigator.mediaDevices.enumerateDevices()
    const cams = devices.filter(d => d.kind === 'videoinput')
    const micsFound = devices.filter(d => d.kind === 'audioinput')
    setCameras(cams)
    setMics(micsFound)
    setSelectedCamera(videoStream?.getVideoTracks()[0]?.getSettings()?.deviceId || cams[0]?.deviceId || '')
    setSelectedMic(audioStream?.getAudioTracks()[0]?.getSettings()?.deviceId || micsFound[0]?.deviceId || '')
    setMediaReady(true)
  }

  async function handleCameraChange(deviceId) {
    setSelectedCamera(deviceId)
    try {
      await startStream(deviceId, selectedMic)
    } catch {
      setMediaWarning('Could not switch to the selected camera.')
    }
  }

  async function handleContinue() {
    setLoading(true)
    setApiError(null)
    try {
      const res = await fetch(SIGNAL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.customerInfo),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to connect')
      stopStream()
      navigate('/call', {
        state: { ...data.data, customerInfo: state.customerInfo, selectedCamera, selectedMic },
      })
    } catch (err) {
      setApiError(err.message)
      setLoading(false)
    }
  }

  if (!state?.customerInfo) return null

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Configure Your Setup</h1>
          <p className="text-gray-500 mt-1 text-sm">Make sure your camera and microphone are ready</p>
        </div>

        {mediaWarning && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 text-yellow-700 text-sm">{mediaWarning}</div>
        )}
        {apiError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 text-red-700 text-sm">{apiError}</div>
        )}

        <div className="relative bg-gray-900 rounded-xl overflow-hidden mb-4" style={{ aspectRatio: '16/9' }}>
          <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
          {!mediaReady && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex items-center gap-2 text-white text-sm">
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Requesting camera access...
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Camera</label>
            <select
              value={selectedCamera}
              onChange={e => handleCameraChange(e.target.value)}
              disabled={cameras.length === 0}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white disabled:opacity-50"
            >
              {cameras.length === 0 && <option>Detecting cameras...</option>}
              {cameras.map(c => <option key={c.deviceId} value={c.deviceId}>{c.label || 'Camera'}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Microphone</label>
            <select
              value={selectedMic}
              onChange={e => setSelectedMic(e.target.value)}
              disabled={mics.length === 0}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white disabled:opacity-50"
            >
              {mics.length === 0 && <option>Detecting microphones...</option>}
              {mics.map(m => <option key={m.deviceId} value={m.deviceId}>{m.label || 'Microphone'}</option>)}
            </select>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => { stopStream(); navigate('/') }}
            className="flex-1 border border-gray-300 text-gray-700 font-semibold py-3 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Back
          </button>
          <button
            onClick={handleContinue}
            disabled={loading}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {loading && (
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            )}
            {loading ? 'Connecting...' : 'Join Call'}
          </button>
        </div>
      </div>
    </div>
  )
}
