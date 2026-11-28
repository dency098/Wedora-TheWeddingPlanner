
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const cloudinary = require('cloudinary').v2;

const createVenueUploadSignature = (req, res) => {
  const {
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: apiSecret,
    CLOUDINARY_UPLOAD_PRESET: uploadPreset,
  } = process.env;

  if (!cloudName || !apiKey || !apiSecret || !uploadPreset) {
    return res.status(503).json({
      success: false,
      message:
        'Venue image uploads are not configured. Set all four Cloudinary environment variables.',
    });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `wedding-planner/venues/${req.user.id}`;

  const signatureBase =
    `folder=${folder}&timestamp=${timestamp}&upload_preset=${uploadPreset}${apiSecret}`;

  const signature = crypto
    .createHash('sha1')
    .update(signatureBase)
    .digest('hex');

  return res.json({
    success: true,
    data: {
      cloudName,
      apiKey,
      timestamp,
      folder,
      uploadPreset,
      signature,
    },
  });
};

const uploadFileHandler = async (req, res, next) => {
  try {
    const {
      fileData,
      fileName = 'document.pdf',
      folder = 'menus',
    } = req.body;

    if (!fileData) {
      return res.status(400).json({
        success: false,
        message: 'No file data provided.',
      });
    }

    const {
      CLOUDINARY_CLOUD_NAME: cloudName,
      CLOUDINARY_API_KEY: apiKey,
      CLOUDINARY_API_SECRET: apiSecret,
    } = process.env;

    // Try Cloudinary if configured.
    if (cloudName && apiKey && apiSecret) {
      try {
        cloudinary.config({
          cloud_name: cloudName,
          api_key: apiKey,
          api_secret: apiSecret,
        });

        const uploadRes = await cloudinary.uploader.upload(fileData, {
          resource_type: 'auto',
          folder: `wedding-planner/${folder}/${req.user ? req.user.id : 'general'}`,
        });

        if (uploadRes.secure_url) {
          return res.json({
            success: true,
            url: uploadRes.secure_url,
            fileName:
              fileName || uploadRes.original_filename || 'document.pdf',
          });
        }
      } catch (cloudErr) {
        console.warn(
          'Cloudinary upload fallback to local storage:',
          cloudErr.message
        );
      }
    }

    // Local file storage fallback.
    const targetFolder = path.join(__dirname, '../../uploads', folder);

    if (!fs.existsSync(targetFolder)) {
      fs.mkdirSync(targetFolder, { recursive: true });
    }

    const sanitizedBase = path
      .basename(fileName)
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    const uniqueFileName =
      `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${sanitizedBase}`;

    const targetFilePath = path.join(targetFolder, uniqueFileName);

    // Strip Data URL prefix if present.
    const base64Data = fileData.includes(';base64,')
      ? fileData.split(';base64,')[1]
      : fileData;

    const buffer = Buffer.from(base64Data, 'base64');

    await fs.promises.writeFile(targetFilePath, buffer);

    const relativeUrl = `/uploads/${folder}/${uniqueFileName}`;

    return res.json({
      success: true,
      url: relativeUrl,
      fileName,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createVenueUploadSignature,
  uploadFileHandler,
};

