const { Server } = require('socket.io');
const config = require('../config');
const logger = require('../utils/logger');
const registerConnectionHandler = require('./handlers/connection.handler');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: config.CORS_OPTIONS,
    pingTimeout: config.SOCKET.pingTimeout,
    pingInterval: config.SOCKET.pingInterval,
    maxHttpBufferSize: config.SOCKET.maxHttpBufferSize,
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);
    registerConnectionHandler(io, socket);
  });

  logger.info('Socket.io initialized');
  return io;
}

function getSocketIO() {
  return io;
}

module.exports = { initSocket, getSocketIO };
