const express  = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const auth     = require('../middleware/authMiddleware');
const ctrl     = require('../controllers/userController');

const router = express.Router();

router.get('/search', auth, ctrl.searchUsers);
router.get('/:id',   auth, ctrl.getUser);

router.patch('/me',  auth,
  [body('displayName').optional().isLength({ max: 100 })],
  validate,
  ctrl.updateProfile
);

router.post('/me/change-password', auth,
  [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 8 }),
  ],
  validate,
  ctrl.changePassword
);

module.exports = router;
