import { ASSETS } from './assets';

export const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
export const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '';

export function isCloudinaryConfigured(): boolean {
  return Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET);
}

export async function uploadImageToCloudinary(
  file: File,
  folder: 'askari/products' | 'askari/banners' | 'askari/categories'
): Promise<string> {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary preset is not configured in environment variables. Paste an image URL or select a built-in solar asset.'
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloudinary upload failed: ${errText || res.statusText}`);
  }

  const data = await res.json();
  return data.secure_url as string;
}

export const BUILTIN_SOLAR_IMAGES = [
  { label: 'Solar Panel 550W', url: ASSETS.solarPanel },
  { label: 'Hybrid Inverter 6kW', url: ASSETS.hybridInverter },
  { label: 'Lithium Battery 48V', url: ASSETS.solarBattery },
  { label: 'Complete 5kW Solar Kit', url: ASSETS.solarKit },
  { label: 'PV Cables & Breakers', url: ASSETS.solarAccessories },
  { label: 'Solar Home Banner', url: ASSETS.heroSolarHome },
];
