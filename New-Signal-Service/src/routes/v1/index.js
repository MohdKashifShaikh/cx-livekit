const { Router } = require('express');
const healthRoutes = require('./health.routes');
const signalRoutes = require('./signal.routes');

const router = Router();

router.use('/health', healthRoutes);
router.use('/signal', signalRoutes);

module.exports = router;
