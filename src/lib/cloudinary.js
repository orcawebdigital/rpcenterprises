const cloudinary = require('cloudinary').v2;

const enabled = !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
if (enabled) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

function uploadBuffer(buffer) {
  return new Promise((resolve, reject) => {
    if (!enabled) return reject(Object.assign(new Error('Image upload is not set up yet. Add the CLOUDINARY_* variables to the backend environment.'), { status: 400 }));
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: process.env.CLOUDINARY_FOLDER || 'rpc-enterprises',
        resource_type: 'image',
        transformation: [{ width: 1200, height: 800, crop: 'limit', quality: 'auto', fetch_format: 'auto' }]
      },
      (err, result) => (err ? reject(Object.assign(new Error('Image upload failed: ' + (err.message || 'Cloudinary error')), { status: 502 })) : resolve({ url: result.secure_url, publicId: result.public_id }))
    );
    stream.end(buffer);
  });
}

async function destroy(publicId) {
  if (!enabled || !publicId) return;
  try { await cloudinary.uploader.destroy(publicId); } catch (e) { console.error('Cloudinary delete failed:', e.message); }
}

module.exports = { uploadBuffer, destroy, enabled };
