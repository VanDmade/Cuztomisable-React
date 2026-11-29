// utils/formatters/user.ts
import { getConfig } from '../../providers/ConfigProvider';
import type { PhoneDTO, UserDTO } from '../../utils/types/user';
import { resolveImageUrl } from '../image';

type User = {
  id: number;
  admin: boolean;
  name: string;
  username?: string | null;
  email: string;
  phone: any;
  mfa: boolean;
  image: any;
  questionnaire_completed?: boolean;
};

function normalizePhone(phone: any): PhoneDTO {
  if (!phone) {
    return null;
  }
  return {
    countryCode: Number(phone.country_code ?? 1),
    number: String(phone.phone ?? phone.number ?? ''),
  };
}

function normalizeImage(image: any): string | null {
  if (!image) {
    return null;
  }
  // If image is just a URL string, return it directly
  if (typeof image === 'string') {
  } else {
    image = image.url ?? null;
  }
  // The server builds the URL from its APP_URL - http://localhost:8000 when it's running on a PC, which on a phone means
  // the phone itself - so that's swapped for the address the app reaches the server on
  try {
    return resolveImageUrl(image, String(getConfig().baseUrl ?? ''));
  } catch {
    return image;
  }
}

export function mapUserToUserDTO(user: User): UserDTO {
  return {
    id: user.id,
    name: user.name,
    username: user.username || null,
    email: user.email,
    phone: normalizePhone(user.phone),
    mfa: Boolean(user.mfa),
    image: normalizeImage(user.image),
    // Only false sends the user to the questionnaire - a backend without one leaves it out
    questionnaireCompleted: user.questionnaire_completed !== false,
  };
}
