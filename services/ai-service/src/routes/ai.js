const express  = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const ctrl     = require('../controllers/aiController');

const router = express.Router();

const codeBody = [
  body('code').notEmpty(),
  body('language').notEmpty(),
];

router.post('/complete',   codeBody, validate, ctrl.complete);
router.post('/bugs',       codeBody, validate, ctrl.detectBugs);
router.post('/refactor',   codeBody, validate, ctrl.refactor);
router.post('/explain',    codeBody, validate, ctrl.explain);
router.post('/docs',       codeBody, validate, ctrl.generateDocs);
router.post('/tests',      codeBody, validate, ctrl.generateTests);
router.post('/chat',        [body('messages').isArray({ min: 1 })], validate, ctrl.chat);
router.post('/agent/file',   [body('prompt').notEmpty()], validate, ctrl.agentCreateFile);
router.post('/agent/stream', [body('prompt').notEmpty()], validate, ctrl.agentStream);

module.exports = router;
