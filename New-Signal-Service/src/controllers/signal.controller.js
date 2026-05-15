const { randomUUID } = require('crypto');
const agentRegistry = require('../services/agentRegistry');
const livekitService = require('../services/livekit.service');
const { getSocketIO } = require('../sockets');
const logger = require('../utils/logger');
const config = require('../config');

async function createRoom(req, res, next) {
  try {
    const { name, email, mobile, serviceType } = req.body;
    if (!name || !email || !mobile || !serviceType) {
      return res.status(400).json({
        success: false,
        message: 'name, email, mobile, and serviceType are required',
      });
    }

    const availableAgent = agentRegistry.getAvailableAgent();
    if (!availableAgent) {
      return res.status(503).json({
        success: false,
        message: 'No agents are currently available. Please try again shortly.',
      });
    }

    const roomName = `room_${randomUUID()}`;
    const customerIdentity = `customer_${email.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const agentIdentity = `agent_${availableAgent.agentId}`;

    await livekitService.createRoom(roomName);

    const [customerToken, agentToken] = await Promise.all([
      livekitService.generateToken(roomName, name, customerIdentity),
      livekitService.generateToken(roomName, availableAgent.name, agentIdentity),
    ]);

    const io = getSocketIO();
    io.to(availableAgent.socketId).emit('call:incoming', {
      roomName,
      token: agentToken,
      livekitUrl: config.LIVEKIT.url,
      customer: { name, email, mobile, serviceType },
    });

    logger.info(`Room created: ${roomName} — agent: ${availableAgent.name}, customer: ${email}`);

    return res.status(200).json({
      success: true,
      data: {
        roomName,
        token: customerToken,
        livekitUrl: config.LIVEKIT.url,
        agent: { name: availableAgent.name },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { createRoom };
