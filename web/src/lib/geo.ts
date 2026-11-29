export const GRESIK_CENTER = {
  lat: -7.155,
  lng: 112.657,
} as const;

export interface ReverseGeoResult {
  address: string;
  district?: string;
  village?: string;
}

const geoCache = new Map<string, ReverseGeoResult>();

export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeoResult> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = geoCache.get(key);
  if (cached) {
    return cached;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Geocoding gagal');
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        village?: string;
        suburb?: string;
        city_district?: string;
        county?: string;
      };
    };

    const addr = data.address;
    const village = addr?.village ?? addr?.suburb;
    const district = addr?.city_district ?? addr?.county;
    const shortParts = [addr?.road, village, district].filter(Boolean);
    const result: ReverseGeoResult = {
      address: shortParts.length > 0 ? shortParts.join(', ') : (data.display_name ?? 'Kabupaten Gresik'),
      district,
      village,
    };
    geoCache.set(key, result);
    return result;
  } catch {
    const fallback: ReverseGeoResult = {
      address: `Sekitar ${lat.toFixed(5)}, ${lng.toFixed(5)} (Gresik)`,
      district: 'Gresik',
    };
    geoCache.set(key, fallback);
    return fallback;
  }
}
