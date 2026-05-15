const logger = require('../../utils/logger');
const registerAgentHandler = require('./agent.handler');
const registerCallHandler = require('./call.handler');

function registerConnectionHandler(io, socket) {
  registerAgentHandler(io, socket);
  registerCallHandler(io, socket);

  socket.on('disconnect', (reason) => {
    logger.info(`Socket disconnected: ${socket.id} — reason: ${reason}`);
  });

  socket.on('error', (err) => {
    logger.error(`Socket error [${socket.id}]:`, err.message);
  });
}

module.exports = registerConnectionHandler;
