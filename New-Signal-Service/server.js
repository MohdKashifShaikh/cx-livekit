require('dotenv').config();

const http = require('http');
const app = require('./src/app');
const { initSocket } = require('./src/sockets');
const config = require('./src/config');
const logger = require('./src/utils/logger');

const server = http.createServer(app);

initSocket(server);

server.listen(config.PORT, () => {
  logger.info(`Server running in ${config.NODE_ENV} mode on port ${config.PORT}`);
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Rejection:', err.message);
  server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err.message);
  process.exit(1);
});
