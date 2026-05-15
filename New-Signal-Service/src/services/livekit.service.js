const { AccessToken, RoomServiceClient } = require('livekit-server-sdk');
const config = require('../config');
const logger = require('../utils/logger');

const DEMO_MODE = !config.LIVEKIT.apiKey || config.LIVEKIT.apiKey === 'your_livekit_api_key';

async function createRoom(roomName) {
  if (DEMO_MODE) {
    logger.warn('LiveKit DEMO mode — set LIVEKIT_API_KEY + LIVEKIT_API_SECRET in .env for live calls');
    return { name: roomName, demo: true };
  }
  const svc = new RoomServiceClient(config.LIVEKIT.url, config.LIVEKIT.apiKey, config.LIVEKIT.apiSecret);
  return svc.createRoom({ name: roomName, emptyTimeout: 300, maxParticipants: 10 });
}

async function generateToken(roomName, participantName, participantIdentity) {
  if (DEMO_MODE) {
    return `demo_token_${participantIdentity}`;
  }
  const at = new AccessToken(config.LIVEKIT.apiKey, config.LIVEKIT.apiSecret, {
    identity: participantIdentity,
    name: participantName,
    ttl: '1h',
  });
  at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
  return at.toJwt();
}

module.exports = { createRoom, generateToken };
