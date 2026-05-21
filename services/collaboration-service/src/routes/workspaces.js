const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const ctrl     = require('../controllers/workspaceController');

const router = express.Router();

router.get('/',            ctrl.list);
router.post('/',           [body('name').notEmpty().isLength({ max: 100 })], validate, ctrl.create);
router.get('/:id',         ctrl.get);
router.get('/:id/members', ctrl.listMembers);
router.get('/:id/activity',ctrl.getActivity);
router.post('/:id/invite', [body('email').isEmail()], validate, ctrl.invite);
router.post('/join/:token', ctrl.joinByToken);

module.exports = router;
