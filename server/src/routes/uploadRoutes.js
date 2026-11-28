const express = require('express');
const { createVenueUploadSignature, uploadFileHandler } = require('../controllers/uploadController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/venue-signature', authMiddleware, authorizeRoles('vendor'), createVenueUploadSignature);
router.post('/file', authMiddleware, authorizeRoles('vendor', 'admin'), uploadFileHandler);

module.exports = router;
