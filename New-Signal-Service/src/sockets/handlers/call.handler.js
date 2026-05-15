const logger = require('../../utils/logger');

// socketId → roomName, so we can notify peers on unexpected disconnect
const socketCallRoom = new Map();

function registerCallHandler(io, socket) {
  socket.on('call:join_room', ({ roomName } = {}) => {
    if (!roomName) return;

    const roomKey = `call::${roomName}`;
    // Check peer presence BEFORE joining
    const room = io.sockets.adapter.rooms.get(roomKey);
    const peerAlreadyPresent = room && room.size > 0;

    socket.join(roomKey);
    socketCallRoom.set(socket.id, roomName);
    logger.info(`[call] ${socket.id} joined ${roomName}`);

    if (peerAlreadyPresent) {
      // Tell the waiting peer to initiate the WebRTC offer
      const [waitingSocketId] = room;
      io.to(waitingSocketId).emit('call:peer_joined', { initiateOffer: true });
      // Tell the newcomer their peer is present
      socket.emit('call:peer_joined', { initiateOffer: false });
    }
  });

  // ── WebRTC signaling relay ─────────────────────────────────────────────────
  socket.on('call:webrtc_offer', ({ roomName, offer } = {}) => {
    if (!roomName || !offer) return;
    socket.to(`call::${roomName}`).emit('call:webrtc_offer', { offer });
  });

  socket.on('call:webrtc_answer', ({ roomName, answer } = {}) => {
    if (!roomName || !answer) return;
    socket.to(`call::${roomName}`).emit('call:webrtc_answer', { answer });
  });

  socket.on('call:ice_candidate', ({ roomName, candidate } = {}) => {
    if (!roomName || !candidate) return;
    socket.to(`call::${roomName}`).emit('call:ice_candidate', { candidate });
  });

  socket.on('call:end', ({ roomName } = {}) => {
    if (!roomName) return;
    const roomKey = `call::${roomName}`;
    socket.to(roomKey).emit('call:ended', { reason: 'remote_hangup' });
    socket.leave(roomKey);
    socketCallRoom.delete(socket.id);
    logger.info(`[call] ${roomName} ended by ${socket.id}`);
  });

  // Handle tab close / network drop — notify the other party
  socket.on('disconnect', () => {
    const roomName = socketCallRoom.get(socket.id);
    if (roomName) {
      socket.to(`call::${roomName}`).emit('call:ended', { reason: 'connection_lost' });
      socketCallRoom.delete(socket.id);
      logger.info(`[call] ${roomName} ended due to disconnect of ${socket.id}`);
    }
  });
}

module.exports = registerCallHandler;
