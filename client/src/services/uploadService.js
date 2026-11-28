import api from './api';

export async function getVenueUploadSignature() {
  const response = await api.post('/uploads/venue-signature');
  return response.data.data;
}

export async function uploadFileToServer(file, folder = 'menus') {
  const base64Data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file locally.'));
    reader.readAsDataURL(file);
  });

  const response = await api.post('/uploads/file', {
    fileData: base64Data,
    fileName: file.name,
    folder,
  });

  return response.data;
}
