const { Router } = require('express');
const { createRoom } = require('../../controllers/signal.controller');

const router = Router();

router.post('/createRoom', createRoom);

module.exports = router;
