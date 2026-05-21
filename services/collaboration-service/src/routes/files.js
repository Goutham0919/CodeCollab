const express  = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const ctrl     = require('../controllers/fileController');

const router = express.Router();

router.get('/:projectId/tree',        ctrl.getTree);
router.get('/file/:id',               ctrl.getFile);
router.get('/file/:id/versions',      ctrl.getVersions);
router.get('/file/:id/versions/:version', ctrl.getVersion);
router.post('/',                       [body('name').notEmpty(), body('projectId').isUUID()], validate, ctrl.createFile);
router.patch('/file/:id',              ctrl.updateFile);
router.delete('/file/:id',             ctrl.deleteFile);

module.exports = router;
