import {
  Coordinates,
  PriceType,
  SpotCategory,
  Toilet,
  ToiletStatus,
} from '../types';
import { getDistanceMeters } from '../utils/geo';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const PHOTON_BASE = 'https://photon.komoot.io/api/';

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface NominatimItem {
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  class?: string;
  type?: string;
  display_name: string;
  name?: string;
  extratags?: Record<string, string>;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    locality?: string;
    district?: string;
    city?: string;
    state?: string;
  };
}

function detectCategory(tags: Record<string, string>): SpotCategory {
  if (tags.amenity === 'toilets' || tags.toilets === 'yes') {
    return 'public_loo';
  }
  if (tags.amenity === 'fuel') {
    return 'petrol_pump';
  }
  if (
    tags.railway === 'station' ||
    tags.station === 'subway' ||
    tags.amenity === 'bus_station'
  ) {
    return 'metro_rail';
  }
  if (tags.shop === 'mall') {
    return 'mall_plaza';
  }
  return 'public_loo';
}

function parsePrice(
  tags: Record<string, string>,
  category: SpotCategory
): PriceType {
  const fee = (tags.fee || '').toLowerCase();
  const access = (tags.access || '').toLowerCase();
  if (fee === 'yes' || tags.charge) return 'Paid';
  if (access === 'customers' && category !== 'petrol_pump') {
    return 'Customers Only';
  }
  return 'Free';
}

function parseFacilities(
  tags: Record<string, string>,
  category: SpotCategory
): string[] {
  const facilities: string[] = [];
  const position = (tags['toilets:position'] || '').toLowerCase();
  if (position.includes('squat')) {
    facilities.push('Indian seat (Squat)');
  }
  if (position.includes('seated')) {
    facilities.push('Western commode');
  }
  if (tags.wheelchair === 'yes' || tags.wheelchair === 'designated') {
    facilities.push('Wheelchair accessible');
  }
  if (
    tags.changing_table === 'yes' ||
    tags.diaper === 'yes' ||
    tags['changing_table:location']
  ) {
    facilities.push('Baby changing');
  }
  if (tags.unisex === 'yes' || tags.gender_segregated === 'no') {
    facilities.push('Gender neutral');
  }
  if (tags.opening_hours === '24/7' || category === 'petrol_pump') {
    facilities.push('Open 24/7');
  }
  if (tags.supervised === 'yes' || tags.attendant === 'yes') {
    facilities.push('Attendant on duty');
  }
  if (
    tags.handwashing === 'yes' ||
    tags.drinking_water === 'yes' ||
    tags['toilets:handwashing'] === 'yes'
  ) {
    facilities.push('Water / Jet spray');
  }
  if (tags.female === 'yes' && tags.male !== 'only') {
    facilities.push('Women-safe & lit');
  }
  return Array.from(new Set(facilities));
}

function parseAddress(
  tags: Record<string, string>,
  lat: number,
  lon: number
): string {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'],
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  if (tags.description) return tags.description;
  if (tags.brand) return `${tags.brand} • ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  if (tags.operator) return `Operated by ${tags.operator}`;
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

function parseStatus(
  tags: Record<string, string>,
  category: SpotCategory
): {
  status: ToiletStatus;
  statusText: string;
} {
  if (
    tags.disused === 'yes' ||
    tags.abandoned === 'yes' ||
    tags.access === 'no'
  ) {
    return { status: 'closed', statusText: 'Marked closed on OpenStreetMap' };
  }
  if (category === 'petrol_pump') {
    return {
      status: 'open',
      statusText: tags.opening_hours
        ? `Petrol Pump (${tags.opening_hours}) • Tap to verify`
        : 'Petrol Pump Restroom • Tap to verify',
    };
  }
  if (category === 'metro_rail') {
    return {
      status: 'open',
      statusText: 'Station Restroom • Tap to verify',
    };
  }
  if (category === 'mall_plaza') {
    return {
      status: 'open',
      statusText: tags.opening_hours
        ? `Mall (${tags.opening_hours}) • Tap to verify`
        : 'Mall / Plaza Restroom • Tap to verify',
    };
  }
  if (tags.opening_hours === '24/7') {
    return { status: 'open', statusText: 'Open 24/7' };
  }
  if (tags.opening_hours) {
    return { status: 'open', statusText: `Hours: ${tags.opening_hours}` };
  }
  if (tags.access === 'customers') {
    return { status: 'caution', statusText: 'Customers only' };
  }
  return { status: 'open', statusText: 'Public access (OpenStreetMap)' };
}

function buildDisplayName(
  tags: Record<string, string>,
  category: SpotCategory
): string {
  const baseName = tags.name || tags['name:en'] || tags.brand || tags.operator;
  if (category === 'petrol_pump') {
    if (baseName && baseName.toLowerCase().includes('petrol')) return baseName;
    return baseName ? `${baseName} (Petrol Pump)` : 'Petrol Pump Restroom';
  }
  if (category === 'metro_rail') {
    if (baseName && baseName.toLowerCase().includes('station')) return baseName;
    return baseName ? `${baseName} Station` : 'Transit Station Restroom';
  }
  if (category === 'mall_plaza') {
    if (baseName && baseName.toLowerCase().includes('mall')) return baseName;
    return baseName ? `${baseName} (Mall)` : 'Shopping Mall Restroom';
  }
  if (baseName) return baseName;
  return 'Public Restroom';
}

function mapOsmElementToToilet(el: OsmElement): Toilet | null {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;

  const tags = el.tags || {};
  const category = detectCategory(tags);
  const name = buildDisplayName(tags, category);
  const { status, statusText } = parseStatus(tags, category);
  const price = parsePrice(tags, category);
  const facilities = parseFacilities(tags, category);
  const address = parseAddress(tags, lat, lon);

  return {
    id: `osm-${el.type}-${el.id}`,
    name,
    address,
    latitude: lat,
    longitude: lon,
    status,
    statusText,
    rating: null,
    reviewCount: 0,
    price,
    verified: category === 'public_loo',
    source: 'osm',
    spotCategory: category,
    lastUpdatedAt: new Date().toISOString(),
    facilities,
    cleanlinessBreakdown: null,
    photos: [],
    reviews: [],
    reports: [],
  };
}

function coordsToBbox(coords: Coordinates, radiusMeters: number) {
  const latDelta = radiusMeters / 111320;
  const lonScale = Math.max(0.2, Math.cos((coords.latitude * Math.PI) / 180));
  const lonDelta = radiusMeters / (111320 * lonScale);
  return {
    south: (coords.latitude - latDelta).toFixed(5),
    west: (coords.longitude - lonDelta).toFixed(5),
    north: (coords.latitude + latDelta).toFixed(5),
    east: (coords.longitude + lonDelta).toFixed(5),
  };
}

async function fetchNominatimBounded(
  coords: Coordinates,
  radiusMeters: number,
  searchTerm: string,
  expectedClass: string,
  expectedType: string
): Promise<Toilet[]> {
  const { south, west, north, east } = coordsToBbox(coords, radiusMeters);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `${NOMINATIM_BASE}/search?format=json&q=${encodeURIComponent(
      searchTerm
    )}&viewbox=${west},${north},${east},${south}&bounded=1&limit=40&extratags=1`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'LooFinderIndiaExpoApp/1.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as NominatimItem[];
    if (!Array.isArray(data)) return [];

    return data
      .filter((item) => {
        if (!item.lat || !item.lon) return false;
        // Keep items matching the expected OSM amenity/type
        if (expectedType && item.type === expectedType) return true;
        if (expectedClass && item.class === expectedClass) return true;
        return false;
      })
      .map((item): Toilet => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        const tags: Record<string, string> = {
          ...(item.extratags || {}),
          ...(item.class ? { [item.class]: item.type || '' } : {}),
          ...(item.name ? { name: item.name } : {}),
        };
        const category = detectCategory(tags);
        const name = buildDisplayName(tags, category);
        const { status, statusText } = parseStatus(tags, category);
        const price = parsePrice(tags, category);
        const facilities = parseFacilities(tags, category);
        const shortAddr = item.display_name
          .split(',')
          .slice(1, 4)
          .join(',')
          .trim();
        const osmType = item.osm_type || 'node';
        const osmId = item.osm_id || Math.round(lat * 1e6);

        return {
          id: `osm-${osmType}-${osmId}`,
          name,
          address: shortAddr || item.display_name,
          latitude: lat,
          longitude: lon,
          status,
          statusText,
          rating: null,
          reviewCount: 0,
          price,
          verified: category === 'public_loo',
          source: 'osm',
          spotCategory: category,
          lastUpdatedAt: new Date().toISOString(),
          facilities,
          cleanlinessBreakdown: null,
          photos: [],
          reviews: [],
          reports: [],
        };
      });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchPhotonNearby(
  coords: Coordinates,
  radiusMeters: number,
  queryWord: string,
  osmTag: string
): Promise<Toilet[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `${PHOTON_BASE}?q=${encodeURIComponent(queryWord)}&lat=${
      coords.latitude
    }&lon=${coords.longitude}&limit=20&osm_tag=${encodeURIComponent(osmTag)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as { features?: PhotonFeature[] };
    const features = Array.isArray(json.features) ? json.features : [];

    const results: Toilet[] = [];
    for (const f of features) {
      const pair = f.geometry?.coordinates;
      const p = f.properties;
      if (!pair || !p) continue;
      const lon = pair[0];
      const lat = pair[1];
      if (getDistanceMeters(coords, { latitude: lat, longitude: lon }) > radiusMeters) {
        continue;
      }
      const tags: Record<string, string> = {};
      if (p.osm_key && p.osm_value) tags[p.osm_key] = p.osm_value;
      if (p.name) tags.name = p.name;
      const category = detectCategory(tags);
      const name = buildDisplayName(tags, category);
      const { status, statusText } = parseStatus(tags, category);
      const price = parsePrice(tags, category);
      const addrParts = [
        [p.housenumber, p.street].filter(Boolean).join(' '),
        p.locality || p.district,
        p.city,
      ].filter(Boolean);

      const osmTypePrefix =
        p.osm_type === 'W' ? 'way' : p.osm_type === 'R' ? 'relation' : 'node';
      const osmId = p.osm_id || Math.round(lat * 1e6);

      results.push({
        id: `osm-${osmTypePrefix}-${osmId}`,
        name,
        address:
          addrParts.join(', ') || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
        latitude: lat,
        longitude: lon,
        status,
        statusText,
        rating: null,
        reviewCount: 0,
        price,
        verified: category === 'public_loo',
        source: 'osm',
        spotCategory: category,
        lastUpdatedAt: new Date().toISOString(),
        facilities: parseFacilities(tags, category),
        cleanlinessBreakdown: null,
        photos: [],
        reviews: [],
        reports: [],
      });
    }
    return results;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function runOverpassFallback(
  coords: Coordinates,
  radiusMeters: number
): Promise<Toilet[]> {
  const { south, west, north, east } = coordsToBbox(coords, radiusMeters);
  const query = `[out:json][timeout:10][bbox:${south},${west},${north},${east}];(nwr["amenity"~"^(toilets|fuel)$"];);out center 40;`;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const url = `${endpoint}?data=${encodeURIComponent(query)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'LooFinderIndiaExpoApp/1.0',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!response.ok) continue;
      const json = (await response.json()) as { elements?: OsmElement[] };
      const elements = Array.isArray(json.elements) ? json.elements : [];
      return elements
        .map(mapOsmElementToToilet)
        .filter((item): item is Toilet => item !== null);
    } catch {
      clearTimeout(timer);
    }
  }
  return [];
}

function deduplicateToilets(list: Toilet[]): Toilet[] {
  const seen = new Set<string>();
  return list.filter((t) => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
}

/**
 * Fetches real public toilets + India-reliable restroom hubs (petrol pumps,
 * stations, malls) from fast OpenStreetMap APIs (Photon + Nominatim bounded)
 * with Overpass fallback. Widens from 5 km to 10 km automatically if sparse.
 */
export async function fetchNearbyOsmToilets(
  coords: Coordinates,
  radiusMeters = 5000
): Promise<Toilet[]> {
  const queryOnce = async (radius: number) => {
    const [
      photonToilets,
      photonFuel,
      photonStation,
      nomToilets,
      nomFuel,
    ] = await Promise.all([
      fetchPhotonNearby(coords, radius, 'toilet', 'amenity:toilets'),
      fetchPhotonNearby(coords, radius, 'petrol', 'amenity:fuel'),
      fetchPhotonNearby(coords, radius, 'station', 'railway:station'),
      fetchNominatimBounded(
        coords,
        radius,
        '[amenity=toilets]',
        'amenity',
        'toilets'
      ),
      fetchNominatimBounded(coords, radius, '[amenity=fuel]', 'amenity', 'fuel'),
    ]);

    let combined = deduplicateToilets([
      ...nomToilets,
      ...photonToilets,
      ...nomFuel,
      ...photonFuel,
      ...photonStation,
    ]);

    if (combined.length === 0) {
      const overpass = await runOverpassFallback(coords, radius);
      combined = deduplicateToilets(overpass);
    }
    return combined;
  };

  const firstPass = await queryOnce(radiusMeters);
  if (firstPass.length > 0 || radiusMeters >= 10000) {
    return firstPass;
  }
  return queryOnce(10000);
}

export interface PlaceSearchResult {
  id: string;
  displayName: string;
  shortName: string;
  latitude: number;
  longitude: number;
}

/**
 * Searches real places/addresses via OpenStreetMap Nominatim.
 */
export async function searchPlacesNominatim(
  query: string
): Promise<PlaceSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `${NOMINATIM_BASE}/search?format=json&limit=5&q=${encodeURIComponent(
      trimmed
    )}`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'LooFinderIndiaExpoApp/1.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return [];

    const data = (await response.json()) as Array<{
      place_id: number;
      display_name: string;
      lat: string;
      lon: string;
    }>;
    return data.map((item) => ({
      id: String(item.place_id),
      displayName: item.display_name,
      shortName: item.display_name.split(',').slice(0, 2).join(',').trim(),
      latitude: Number(item.lat),
      longitude: Number(item.lon),
    }));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

/**
 * Reverse geocodes coordinates into a real street address using Nominatim.
 */
export async function reverseGeocodeNominatim(
  coords: Coordinates
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const url = `${NOMINATIM_BASE}/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'LooFinderIndiaExpoApp/1.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) {
      return `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
    }
    const data = (await response.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        house_number?: string;
        suburb?: string;
        city?: string;
        town?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const parts = [
        [addr.house_number, addr.road].filter(Boolean).join(' '),
        addr.suburb,
        addr.city || addr.town,
      ].filter(Boolean);
      if (parts.length > 0) return parts.join(', ');
    }
    return (
      data.display_name?.split(',').slice(0, 3).join(',').trim() ||
      `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
    );
  } catch {
    clearTimeout(timer);
    return `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
  }
}
