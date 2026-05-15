const agentRegistry = require('../../services/agentRegistry');
const logger = require('../../utils/logger');

const VALID_STATUSES = ['AVAILABLE', 'AWAY'];

function registerAgentHandler(io, socket) {
  socket.on('agent:register', ({ agentId, name } = {}) => {
    if (!agentId || !name) return;
    agentRegistry.registerAgent(socket.id, { agentId, name });
    logger.info(`Agent registered: ${name} (${agentId}) [socket: ${socket.id}]`);
    socket.emit('agent:registered', { status: 'AVAILABLE' });
    io.emit('agents:count', { count: agentRegistry.getAgentCount() });
  });

  socket.on('agent:status_change', ({ status } = {}) => {
    if (!VALID_STATUSES.includes(status)) return;
    agentRegistry.updateAgentStatus(socket.id, status);
    logger.info(`Agent [${socket.id}] status → ${status}`);
    socket.emit('agent:status_updated', { status });
  });

  socket.on('disconnect', () => {
    agentRegistry.removeAgent(socket.id);
    io.emit('agents:count', { count: agentRegistry.getAgentCount() });
  });
}

module.exports = registerAgentHandler;
