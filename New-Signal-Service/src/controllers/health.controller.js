const { getSocketIO } = require('../sockets');

function getHealth(req, res) {
  const io = getSocketIO();
  res.json({
    success: true,
    data: {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      connectedClients: io ? io.engine.clientsCount : 0,
    },
  });
}

module.exports = { getHealth };
