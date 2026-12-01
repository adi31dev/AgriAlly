const nearbyPlaceCache = new Map();
const nearbyWaterCache = new Map();
const nearbyRadius = 5000;
let nearbySelection = 0;
let approximateLocation;

async function nearbyJson(url, timeout = 9000) {
  const response = await fetch(url, {signal:AbortSignal.timeout(timeout)});
  if (!response.ok) throw new Error('Map request failed');
  return response.json();
}

function waterProviders(lat, lon) {
  const global = 'https://overpass.private.coffee/api/interpreter';
  return lat >= 6 && lat <= 38 && lon >= 67 && lon <= 98
    ? ['https://ovp.dresel.systems/api-as/interpreter', global]
    : [global, 'https://overpass-api.de/api/interpreter'];
}

async function requestNearby(kind, params, validate) {
  const direct = kind === 'place'
    ? ['https://photon.komoot.io/api/?' + new URLSearchParams({q:params.q,limit:5})]
    : waterProviders(params.lat, params.lon).map(provider => provider + '?' + new URLSearchParams({data:nearbyQuery(params.lat,params.lon)}));
  const routes = location.protocol === 'file:' ? direct : [
    '/api/map/' + kind + '?' + new URLSearchParams(params), ...direct
  ];
  for (const route of routes) {
    try {
      const data = await nearbyJson(route, route.startsWith('/') ? 28000 : 13000);
      if (validate(data)) return data;
    } catch {
      // Try another route after a network error, rate limit, or timeout.
    }
  }
  throw new Error('Map providers unavailable');
}

function updateGoogleMapLink() {
  const place = $('nearby-place').value.trim();
  const url = new URL('https://www.google.com/maps/search/');
  url.searchParams.set('api','1');
  url.searchParams.set('query',place ? 'ponds wells and reservoirs near ' + place : 'ponds wells and reservoirs near me');
  $('nearby-google-maps').href = url.href;
}

function nearbyQuery(lat, lon) {
  const latDelta = 0.046;
  const lonDelta = Math.min(180, latDelta / Math.max(0.001, Math.cos(lat * Math.PI / 180)));
  const wrap = value => ((value + 540) % 360) - 180;
  const bbox = [
    Math.max(-90, lat-latDelta), lonDelta === 180 ? -180 : wrap(lon-lonDelta),
    Math.min(90, lat+latDelta), lonDelta === 180 ? 180 : wrap(lon+lonDelta)
  ].map(value => value.toFixed(5)).join(',');
  const tags = ['["natural"="water"]["water"~"^(pond|reservoir|lake|basin)$"]',
    '["landuse"="reservoir"]','["waterway"="canal"]["name"]','["man_made"="water_well"]',
    '["natural"="spring"]'];
  return '[out:json][timeout:8][bbox:' + bbox + '];(' + tags.map(tag => 'nwr' + tag + ';').join('') + ');out body center qt 500;';
}

function nearbyDistance(lat, lon, point) {
  const rad = Math.PI / 180;
  const a = Math.sin((point.lat-lat)*rad/2)**2 +
    Math.cos(lat*rad)*Math.cos(point.lat*rad)*Math.sin((point.lon-lon)*rad/2)**2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function mappedSourceLabel(tags) {
  if (tags.man_made === 'water_well') return 'Well / borewell';
  if (tags.natural === 'spring') return 'Spring';
  if (tags.waterway === 'canal') return 'Canal';
  if (tags.water === 'lake') return 'Lake';
  return 'Pond / reservoir';
}

function mappedWaterRows(elements, lat, lon) {
  const unique = new Map();
  for (const item of elements) {
    if (!['node','way','relation'].includes(item.type) || !Number.isSafeInteger(item.id)) continue;
    const point = item.center ?? item;
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon) || !item.tags) continue;
    const kilometres = nearbyDistance(lat, lon, point);
    if (kilometres > nearbyRadius/1000) continue;
    const label = mappedSourceLabel(item.tags);
    const name = item.tags['name:'+document.documentElement.lang] || item.tags.name;
    unique.set(item.type+'/'+item.id, {item, name, label, distance:kilometres});
  }
  return [...unique.values()].sort((a,b) => a.distance-b.distance).slice(0,25);
}

function showMappedWater(elements, lat, lon) {
  const list = $('nearby-water-results');
  list.replaceChildren();
  const rows = mappedWaterRows(elements, lat, lon);
  $('nearby-water-status').textContent = rows.length
    ? 'Mapped sources within 5 km'
    : 'No mapped sources found within 5 km. Check locally or try another area.';
  for (const row of rows) {
    const card = document.createElement('div');
    card.className = 'alert water-source-card';
    const details = document.createElement('div');
    const name = document.createElement('b');
    name.textContent = row.name || row.label;
    const info = document.createElement('small');
    const access = row.item.tags.access;
    info.textContent = [row.label, row.distance.toFixed(1)+' km', ['private','no'].includes(access)
      ? 'Restricted access' : 'Access and availability unconfirmed'].join(' · ');
    details.append(name,info);
    const map = document.createElement('a');
    map.href = 'https://www.openstreetmap.org/' + row.item.type + '/' + row.item.id;
    map.target = '_blank';
    map.rel = 'noopener noreferrer';
    map.textContent = 'View on map';
    card.append(details,map);
    card.append(irrigationButton('Use in irrigation plan', 'btn btn-sm', () => {
      selectPlanSource({name:row.name || row.label, locality:$('nearby-origin').textContent});
    }));
    list.append(card);
  }
}

function nearbyPlaceChoices(features) {
  const seen = new Set();
  return features.flatMap(feature => {
    const p = feature.properties;
    if (!p?.name || p.osm_key === 'aeroway' || feature.geometry?.type !== 'Point' ||
        feature.geometry.coordinates?.length !== 2 ||
        !feature.geometry.coordinates.every(Number.isFinite)) return [];
    const label = [...new Set([p.name,p.city,p.district,p.state,p.country].filter(Boolean))].join(', ');
    const key = label.toLocaleLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    return [{label,coordinates:feature.geometry.coordinates}];
  });
}

function setNearbyBusy(busy) {
  $('nearby-search').disabled = false;
  $('nearby-location').disabled = busy;
  $('nearby-places').querySelectorAll('button').forEach(button => { button.disabled = busy; });
}

async function findNearbyWater(lat, lon, selection = ++nearbySelection) {
  setNearbyBusy(true);
  $('nearby-water-results').replaceChildren();
  $('nearby-water-status').textContent = 'Searching mapped water sources…';
  lat = Number(lat.toFixed(3));
  lon = Number(lon.toFixed(3));
  const key = lat+','+lon;
  try {
    let elements = nearbyWaterCache.get(key);
    if (!elements) {
      const response = await requestNearby('water', {lat,lon}, data => Array.isArray(data.elements) && !data.remark);
      elements = response.elements;
      nearbyWaterCache.set(key,elements);
    }
    if (selection !== nearbySelection) return;
    showMappedWater(elements,lat,lon);
  } catch {
    if (selection !== nearbySelection) return;
    $('nearby-water-status').textContent = 'In-app map search did not respond. Open Google Maps below or try again.';
  } finally {
    if (selection === nearbySelection) setNearbyBusy(false);
  }
}

async function searchNearbyPlace(event) {
  event.preventDefault();
  const text = $('nearby-place').value.trim();
  if (!text) return;
  const selection = ++nearbySelection;
  $('nearby-origin').textContent = '';
  const options = $('nearby-places');
  const status = $('nearby-water-status');
  options.replaceChildren();
  $('nearby-water-results').replaceChildren();
  setNearbyBusy(true);
  status.textContent = 'Finding that place…';
  try {
    const key = text.toLowerCase();
    let matches = nearbyPlaceCache.get(key);
    if (!matches) {
      const response = await requestNearby('place', {q:text}, data => Array.isArray(data.features));
      matches = nearbyPlaceChoices(response.features);
      nearbyPlaceCache.set(key,matches);
    }
    if (selection !== nearbySelection) return;
    status.textContent = matches.length ? 'Choose the matching place.' : 'No matching place. Add the district or state and try again.';
    for (const match of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-sm';
      button.textContent = match.label;
      button.addEventListener('click', () => {
        const [lon,lat] = match.coordinates;
        $('nearby-origin').textContent = match.label;
        findNearbyWater(lat,lon);
      });
      options.append(button);
    }
  } catch {
    if (selection !== nearbySelection) return;
    status.textContent = 'Place lookup did not respond. Open Google Maps below to search the typed place.';
  } finally {
    if (selection === nearbySelection) setNearbyBusy(false);
  }
}

function browserWaterPosition() {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !navigator.geolocation) {
      reject({code:0});
      return;
    }
    const timer = setTimeout(() => reject({code:3}), 8000);
    const finish = callback => value => {
      clearTimeout(timer);
      callback(value);
    };
    try {
      navigator.geolocation.getCurrentPosition(finish(resolve), finish(reject),
        {timeout:7000, maximumAge:300000, enableHighAccuracy:false});
    } catch (error) {
      finish(reject)(error);
    }
  });
}

async function locateNearbyWater() {
  const selection = ++nearbySelection;
  const status = $('nearby-water-status');
  const origin = $('nearby-origin');
  $('nearby-places').replaceChildren();
  $('nearby-water-results').replaceChildren();
  origin.textContent = '';
  setNearbyBusy(false);
  $('nearby-location').disabled = true;
  status.textContent = 'Getting your location…';
  try {
    const {coords} = await browserWaterPosition();
    if (selection !== nearbySelection) return;
    origin.textContent = 'Device location';
    findNearbyWater(coords.latitude, coords.longitude, selection);
  } catch (error) {
    if (selection !== nearbySelection) return;
    const messages = {
      0:'Device location is unavailable here.',
      1:'Location permission was blocked.',
      2:'The device could not get a position.',
      3:'Device location timed out.'
    };
    origin.textContent = messages[error.code] || messages[2];
    status.textContent = 'Trying approximate location by IP…';
    try {
      let place = approximateLocation?.expires > Date.now() ? approximateLocation.place : null;
      if (!place) {
        place = await nearbyJson('https://ipwho.is/?fields=success,city,region,latitude,longitude', 4500);
        if (!place.success || !place.city || !Number.isFinite(place.latitude) ||
            !Number.isFinite(place.longitude) || Math.abs(place.latitude) > 90 ||
            Math.abs(place.longitude) > 180) throw new Error('No city estimate');
        approximateLocation = {place, expires:Date.now() + 600000};
      }
      if (selection !== nearbySelection) return;
      origin.textContent = [uiText('Approximate IP location'), place.city, place.region,
        uiText('Distances from the city centre')].filter(Boolean).join(' · ');
      findNearbyWater(place.latitude, place.longitude, selection);
    } catch {
      if (selection !== nearbySelection) return;
      status.textContent = 'Approximate location is unavailable. Enter a place or choose a demo location.';
      setNearbyBusy(false);
    }
  }
}

$('nearby-water-form').addEventListener('submit', searchNearbyPlace);
$('nearby-location').addEventListener('click', locateNearbyWater);

$('nearby-place').addEventListener('input', updateGoogleMapLink);
updateGoogleMapLink();
