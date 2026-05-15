// In-memory registry of connected agents. Replace with Redis for multi-instance deployments.
const agents = new Map();

function registerAgent(socketId, { agentId, name }) {
  agents.set(socketId, { agentId, name, socketId, status: 'AVAILABLE' });
}

function removeAgent(socketId) {
  agents.delete(socketId);
}

function updateAgentStatus(socketId, status) {
  const agent = agents.get(socketId);
  if (agent) agents.set(socketId, { ...agent, status });
}

function getAvailableAgent() {
  for (const [, agent] of agents) {
    if (agent.status === 'AVAILABLE') return agent;
  }
  return null;
}

function getAgentCount() {
  return agents.size;
}

module.exports = { registerAgent, removeAgent, updateAgentStatus, getAvailableAgent, getAgentCount };
