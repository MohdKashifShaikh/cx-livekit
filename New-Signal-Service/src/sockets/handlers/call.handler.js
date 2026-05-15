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
      // Both parties now in the room — tell everyone to stop ringing
      io.to(roomKey).emit('call:peer_joined');
    }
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
