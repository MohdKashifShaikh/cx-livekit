const isDev = process.env.NODE_ENV !== 'production';

const LEVELS = { info: 'INFO', warn: 'WARN', error: 'ERROR', debug: 'DEBUG' };

function format(level, ...args) {
  const ts = new Date().toISOString();
  return `[${ts}] [${level}]`;
}

const logger = {
  info: (...args) => console.log(format(LEVELS.info), ...args),
  warn: (...args) => console.warn(format(LEVELS.warn), ...args),
  error: (...args) => console.error(format(LEVELS.error), ...args),
  debug: (...args) => { if (isDev) console.debug(format(LEVELS.debug), ...args); },
};

module.exports = logger;
