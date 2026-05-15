import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { io } from 'socket.io-client'
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from '@livekit/components-react'
import '@livekit/components-styles'

const SIGNAL_URL = 'http://localhost:7777'

function initials(name) {
  return (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('')
}

function DemoCallUI({ selfName, remoteName, selectedCamera, selectedMic, roomName, onEnd }) {
  const videoRef       = useRef(null)
  const remoteVideoRef = useRef(null)
  const streamRef      = useRef(null)
  const socketRef      = useRef(null)
  const pcRef          = useRef(null)
  const endedSelf      = useRef(false)
  const pendingOffer   = useRef(false)

  const [cameraOn,  setCameraOn]  = useState(false)
  const [micOn,     setMicOn]     = useState(false)
  const [hasCamera, setHasCamera] = useState(false)
  const [hasMic,    setHasMic]    = useState(false)
  const [remoteStream, setRemoteStream] = useState(null)

  // ── Socket + WebRTC signaling ──────────────────────────────────────────────
  useEffect(() => {
    const socket = io(SIGNAL_URL, { transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => socket.emit('call:join_room', { roomName }))

    socket.on('call:peer_joined', async ({ initiateOffer } = {}) => {
      if (!initiateOffer) return
      const pc = pcRef.current
      if (!pc) { pendingOffer.current = true; return }
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      socket.emit('call:webrtc_offer', { roomName, offer })
    })

    socket.on('call:webrtc_offer', async ({ offer }) => {
      const pc = pcRef.current
      if (!pc) return
      await pc.setRemoteDescription(new RTCSessionDescription(offer))
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      socket.emit('call:webrtc_answer', { roomName, answer })
    })

    socket.on('call:webrtc_answer', async ({ answer }) => {
      const pc = pcRef.current
      if (!pc) return
      await pc.setRemoteDescription(new RTCSessionDescription(answer))
    })

    socket.on('call:ice_candidate', async ({ candidate }) => {
      const pc = pcRef.current
      if (!pc) return
      try { await pc.addIceCandidate(new RTCIceCandidate(candidate)) } catch {}
    })

    socket.on('call:ended', () => {
      endedSelf.current = true
      onEnd()
    })

    return () => {
      if (!endedSelf.current) socket.emit('call:end', { roomName })
      socket.disconnect()
      pcRef.current?.close()
      pcRef.current = null
    }
  }, [roomName])

  // ── Outbound ringing — plays until agent joins or call ends ────────────────
  useEffect(() => {
    const audio = new Audio('/sound2.mp3')
    audio.loop  = true
    audio.volume = 0.6
    audio.play().catch(() => {})

    const stopRing = () => { audio.pause(); audio.currentTime = 0 }
    const onPeerJoined = () => stopRing()
    socketRef.current?.on('call:peer_joined', onPeerJoined)

    return () => {
      stopRing()
      socketRef.current?.off('call:peer_joined', onPeerJoined)
    }
  }, [])

  // ── Media + PeerConnection setup ───────────────────────────────────────────
  useEffect(() => {
    let mounted = true
    async function init() {
      let videoStream = null, audioStream = null
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: selectedCamera ? { deviceId: { exact: selectedCamera } } : true,
        })
      } catch {}
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({
          audio: selectedMic ? { deviceId: { exact: selectedMic } } : true,
        })
      } catch {}
      if (!mounted) {
        videoStream?.getTracks().forEach(t => t.stop())
        audioStream?.getTracks().forEach(t => t.stop())
        return
      }
      const combined = new MediaStream([
        ...(videoStream?.getVideoTracks() ?? []),
        ...(audioStream?.getAudioTracks() ?? []),
      ])
      streamRef.current = combined
      const gotCamera = !!(videoStream?.getVideoTracks().length)
      const gotMic    = !!(audioStream?.getAudioTracks().length)
      setHasCamera(gotCamera)
      setHasMic(gotMic)
      setCameraOn(gotCamera)
      setMicOn(gotMic)
      if (videoRef.current) videoRef.current.srcObject = combined

      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
      pcRef.current = pc

      combined.getTracks().forEach(track => pc.addTrack(track, combined))

      pc.ontrack = (event) => {
        if (event.streams?.[0]) setRemoteStream(event.streams[0])
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socketRef.current?.emit('call:ice_candidate', { roomName, candidate: event.candidate })
        }
      }

      if (pendingOffer.current && socketRef.current) {
        pendingOffer.current = false
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        socketRef.current.emit('call:webrtc_offer', { roomName, offer })
      }
    }
    init()
    return () => {
      mounted = false
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [])

  // ── Attach remote stream to video element ──────────────────────────────────
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream
    }
  }, [remoteStream])

  function toggleCamera() {
    const next = !cameraOn
    streamRef.current?.getVideoTracks().forEach(t => { t.enabled = next })
    setCameraOn(next)
  }

  function toggleMic() {
    const next = !micOn
    streamRef.current?.getAudioTracks().forEach(t => { t.enabled = next })
    setMicOn(next)
  }

  function handleEnd() {
    socketRef.current?.emit('call:end', { roomName })
    endedSelf.current = true
    onEnd()
  }

  const showVideo = cameraOn && hasCamera

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Top info bar */}
      <div className="flex items-center gap-3 px-6 py-4 bg-gray-900/80 border-b border-gray-800">
        <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
        <span className="text-gray-400 text-sm">Connected with</span>
        <span className="text-white font-semibold text-sm">{remoteName}</span>
        <span className="text-gray-500 text-xs">· Support Agent</span>
      </div>

      {/* Tiles */}
      <div className="flex-1 flex items-center justify-center p-6 gap-4">
        {/* Remote tile */}
        <div className="relative flex-1 max-w-lg bg-gray-800 rounded-2xl overflow-hidden" style={{ aspectRatio: '16/9' }}>
          <video ref={remoteVideoRef} autoPlay playsInline
            className={`w-full h-full object-cover ${remoteStream ? '' : 'hidden'}`} />
          {!remoteStream && (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3">
              <div className="w-20 h-20 rounded-full bg-indigo-600 flex items-center justify-center shadow-lg">
                <span className="text-2xl font-bold text-white">{initials(remoteName)}</span>
              </div>
              <span className="text-gray-300 font-medium text-sm">{remoteName}</span>
            </div>
          )}
          <div className="absolute bottom-3 left-4 text-white text-xs bg-black/40 px-2 py-0.5 rounded-md">{remoteName}</div>
        </div>

        {/* Self tile */}
        <div className="relative w-52 bg-gray-800 rounded-2xl overflow-hidden flex-shrink-0" style={{ aspectRatio: '16/9' }}>
          <video ref={videoRef} autoPlay muted playsInline className={`w-full h-full object-cover scale-x-[-1] ${showVideo ? '' : 'invisible'}`} />
          {!showVideo && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-full bg-slate-600 flex items-center justify-center">
                <span className="text-base font-bold text-white">{initials(selfName)}</span>
              </div>
              <span className="text-gray-400 text-xs">{selfName}</span>
            </div>
          )}
          <div className="absolute bottom-2 left-2 text-white text-xs bg-black/40 px-2 py-0.5 rounded-md">You</div>
          {!micOn && (
            <div className="absolute top-2 right-2 bg-red-600 rounded-full p-1">
              <MicOffIcon className="w-3 h-3 text-white" />
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 py-6 bg-gray-900/80 border-t border-gray-800">
        <ControlButton active={micOn} disabled={!hasMic} onClick={toggleMic}
          activeLabel="Mute" inactiveLabel="Unmute" ActiveIcon={MicOnIcon} InactiveIcon={MicOffIcon} />
        <ControlButton active={cameraOn} disabled={!hasCamera} onClick={toggleCamera}
          activeLabel="Camera Off" inactiveLabel="Camera On" ActiveIcon={CameraOnIcon} InactiveIcon={CameraOffIcon} />
        <button onClick={handleEnd} className="flex flex-col items-center gap-1 group">
          <div className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center transition-colors">
            <PhoneEndIcon className="w-6 h-6 text-white" />
          </div>
          <span className="text-xs text-gray-400 group-hover:text-gray-300">End Call</span>
        </button>
      </div>
    </div>
  )
}

// ─── Shared sub-components ────────────────────────────────────────────────────

function ControlButton({ active, disabled, onClick, activeLabel, inactiveLabel, ActiveIcon, InactiveIcon }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="flex flex-col items-center gap-1 group disabled:opacity-40 disabled:cursor-not-allowed">
      <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
        active ? 'bg-gray-700 hover:bg-gray-600' : 'bg-red-600/20 hover:bg-red-600/30 ring-1 ring-red-500/50'
      }`}>
        {active ? <ActiveIcon className="w-6 h-6 text-white" /> : <InactiveIcon className="w-6 h-6 text-red-400" />}
      </div>
      <span className="text-xs text-gray-400 group-hover:text-gray-300">{active ? activeLabel : inactiveLabel}</span>
    </button>
  )
}

function MicOnIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3z" />
  </svg>
}
function MicOffIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M5.586 5.586A3 3 0 0012 3a3 3 0 013 3v1M9 9v2a3 3 0 005.197 2.053M12 18a7 7 0 01-6.95-6M12 18v4m0 0H8m4 0h4M3 3l18 18" />
  </svg>
}
function CameraOnIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
  </svg>
}
function CameraOffIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2zM3 3l18 18" />
  </svg>
}
function PhoneEndIcon({ className }) {
  return <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z"/>
  </svg>
}

// ─── Main export ──────────────────────────────────────────────────────────────

export default function CallRoom() {
  const navigate = useNavigate()
  const { state } = useLocation()

  useEffect(() => {
    if (!state?.token) navigate('/', { replace: true })
  }, [])

  if (!state?.token) return null

  if (state.token.startsWith('demo_token_')) {
    return (
      <DemoCallUI
        selfName={state.customerInfo?.name || 'You'}
        remoteName={state.agent?.name || 'Support Agent'}
        selectedCamera={state.selectedCamera}
        selectedMic={state.selectedMic}
        roomName={state.roomName}
        onEnd={() => navigate('/')}
      />
    )
  }

  return (
    <LiveKitRoom serverUrl={state.livekitUrl} token={state.token}
      connect video audio onDisconnected={() => navigate('/')} style={{ height: '100vh' }}>
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  )
}
