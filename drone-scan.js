const droneGrid = 3;
const droneImageLimit = 8;
let droneResults = [];
let droneRun = 0;
const dronePositionNames = [
  'Top left','Top centre','Top right','Middle left','Centre','Middle right','Bottom left','Bottom centre','Bottom right'
];

function measureDronePixels(data, width, height) {
  const zones = Array.from({length:9}, () => ({green:0, pixels:0}));
  let green = 0;
  let pixels = 0;
  for (let y=0; y<height; y++) {
    const row = Math.floor(y*droneGrid/height);
    for (let x=0; x<width; x++) {
      const i = (y*width+x)*4;
      const r = data[i], g = data[i+1], b = data[i+2];
      const sum = r+g+b;
      if (data[i+3] < 128 || sum < 45 || sum > 740) continue;
      const zone = zones[row*droneGrid + Math.floor(x*droneGrid/width)];
      zone.pixels++;
      pixels++;
      if (g > r && g > b && (2*g-r-b)/sum >= 0.12) {
        zone.green++;
        green++;
      }
    }
  }
  const coverage = pixels >= width*height*0.5 ? 100*green/pixels : null;
  const percentages = zones.map(zone => zone.pixels >= width*height/18 ? 100*zone.green/zone.pixels : null);
  const usable = percentages.filter(value => value !== null).sort((a,b) => a-b);
  const middle = Math.floor(usable.length/2);
  const median = usable.length % 2 ? usable[middle] : (usable[middle-1]+usable[middle])/2;
  const flagged = coverage !== null && usable.length >= 5 && median >= 15
    ? percentages.flatMap((value,i) => value !== null && value <= median-15 ? [i] : []) : [];
  return {coverage, percentages, flagged};
}

function sampleDronePhoto() {
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b29b73';
  ctx.fillRect(0,0,540,360);
  for (let x=5; x<540; x+=18) {
    ctx.fillStyle = x%5 === 0 ? '#588b40' : '#467838';
    ctx.fillRect(x,0,12,360);
  }
  ctx.fillStyle = '#ad946c';
  ctx.fillRect(180,120,180,120);
  return canvas;
}

async function analyseDroneImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (Math.min(image.naturalWidth, image.naturalHeight) < 72) throw new Error('Image too small');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 720/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width = Math.round(image.naturalWidth*scale);
    canvas.height = Math.round(image.naturalHeight*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function scanDroneCanvas(canvas, label) {
  const {width,height} = canvas;
  const ctx = canvas.getContext('2d');
  const readings = measureDronePixels(ctx.getImageData(0,0,width,height).data,width,height);
  return {...readings,canvas,label};
}

function droneText(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function renderDroneResult(result) {
  const card = document.createElement('article');
  card.className = 'drone-image-card';
  card.append(droneText('h4',result.label));
  if (!result.canvas) {
    card.append(droneText('p','Could not read this image. Try a clear JPG, PNG or WebP photo.','sub'));
    return card;
  }
  const photo = document.createElement('div');
  photo.className = 'drone-overlay';
  const grid = document.createElement('div');
  grid.className = 'drone-grid';
  const zoneDetail = droneText('p','Select a zone to inspect its visible green cover.','sub');
  zoneDetail.setAttribute('role','status');
  for (const [i,value] of result.percentages.entries()) {
    const flagged = result.flagged.includes(i);
    const tile = droneText('button', value === null ? '—' : Math.round(value)+'%', flagged ? 'drone-tile drone-flagged' : 'drone-tile');
    tile.type = 'button';
    tile.disabled = value === null;
    tile.setAttribute('aria-label',uiText(dronePositionNames[i]) + ' · ' + tile.textContent);
    tile.setAttribute('aria-pressed','false');
    tile.addEventListener('click', () => {
      for (const item of grid.children) item.setAttribute('aria-pressed',String(item === tile));
      zoneDetail.textContent = uiText(dronePositionNames[i]) + ' · ' + tile.textContent + ' · ' +
        uiText(flagged ? 'Check this area on foot' : 'Visible green cover');
    });
    grid.append(tile);
  }
  photo.append(result.canvas,grid);
  card.append(photo);
  if (result.coverage === null) {
    card.append(droneText('p','Too few usable pixels. Try a brighter, clearer photo.','sub'));
    return card;
  }
  const coverage = droneText('p','Visible green pixels · ' + Math.round(result.coverage)+'%','drone-green-count');
  card.append(coverage,zoneDetail);
  if (result.flagged.length) {
    const list = document.createElement('ul');
    for (const i of result.flagged) list.append(droneText('li',dronePositionNames[i] + ' · ' + Math.round(result.percentages[i])+'%'));
    card.append(droneText('p','Areas to check on foot'),list);
  } else {
    card.append(droneText('p','No noticeably less-green area was isolated in this photo.','sub'));
  }
  return card;
}

function droneSummaryText(language, usable, flagged) {
  switch (language) {
    case 'hi': return 'ड्रोन तस्वीरों की जाँच पूरी। उपयोगी तस्वीरें: '+usable+'। पैदल जाँच के लिए चिह्नित हिस्से: '+flagged+'। तस्वीरों के रंग से मिट्टी की नमी या रोग तय नहीं होता।';
    case 'bho': return 'ड्रोन के फोटो के जाँच पूरा भइल। काम के फोटो: '+usable+'। खेत में जा के देखे वाला हिस्सा: '+flagged+'। फोटो के रंग से माटी के नमी भा रोग पता ना चलेला।';
    case 'ta': return 'ட்ரோன் பட ஆய்வு முடிந்தது. பயன்படுத்தக்கூடிய படங்கள் '+usable+'. நேரில் பார்க்க வேண்டிய பகுதிகள் '+flagged+'. படத்தின் நிறம் மண் ஈரத்தையோ நோயையோ உறுதி செய்யாது.';
    case 'te': return 'డ్రోన్ చిత్రాల పరిశీలన పూర్తయింది. ఉపయోగపడే చిత్రాలు '+usable+'. పొలంలో పరిశీలించాల్సిన భాగాలు '+flagged+'. చిత్రం రంగు ద్వారా నేల తేమ లేదా తెగులు నిర్ధారించలేం.';
    default: return 'Drone photo scan complete. Usable photos: '+usable+'. Areas to check on foot: '+flagged+'. Photo colour cannot determine soil moisture or disease.';
  }
}

function resetDroneScan() {
  droneRun++;
  if (activeVoicePanel === 'drone') resetCropAudio();
  droneResults = [];
  $('drone-result').classList.remove('show');
  $('drone-images').replaceChildren();
  $('drone-status').textContent = '';
  $('drone-start').disabled = false;
}

async function analyseDrone(sample = false, importedFiles) {
  resetDroneScan();
  const files = importedFiles ?? [...$('drone-files').files];
  const area = $('drone-area');
  if (!sample && (!files.length || files.length > droneImageLimit || !area.validity.valid || !Number.isFinite(area.valueAsNumber))) {
    $('drone-status').textContent = 'Choose one to eight photos and enter a valid field area.';
    return;
  }
  const run = droneRun;
  const items = sample ? [null] : files;
  $('drone-start').disabled = true;
  $('drone-status').textContent = 'Checking photos…';
  const results = [];
  for (const file of items) {
    let result;
    try {
      if (file && file.size > 20000000) throw new Error('Image too large');
      const canvas = file ? await analyseDroneImage(file) : sampleDronePhoto();
      result = scanDroneCanvas(canvas, file?.name || 'Illustration · sample field');
    } catch {
      result = {label:file?.name || 'Illustration · sample field'};
    }
    if (run !== droneRun) return;
    results.push(result);
  }
  droneResults = results.filter(result => result.canvas && result.coverage !== null);
  const flagged = droneResults.reduce((sum,result) => sum+result.flagged.length,0);
  $('drone-images').replaceChildren(...results.map(renderDroneResult));
  $('drone-report').textContent = sample ? 'Illustration · sample field' :
    [$('drone-crop').value, area.value + ' acre', $('drone-stage').value].join(' · ');
  $('drone-totals').textContent = 'Usable photos · '+droneResults.length+' · Areas to check on foot · '+flagged;
  $('drone-listen').disabled = !droneResults.length;
  $('drone-result').classList.add('show');
  $('drone-status').textContent = droneResults.length ? 'Photo scan complete.' : 'No usable photos in this scan.';
  $('drone-start').disabled = false;
  if (droneResults.length) saveDroneSummary(sample);
}

$('drone-files').addEventListener('change',resetDroneScan);
$('drone-start').addEventListener('click',() => analyseDrone());
$('drone-sample').addEventListener('click',() => analyseDrone(true));
$('drone-listen').addEventListener('click',() => {
  const language = $('language').value;
  const flagged = droneResults.reduce((sum,result) => sum+result.flagged.length,0);
  playPanelVoice(droneSummaryText(language,droneResults.length,flagged),language,'drone');
});

let droneFolder;
let droneFolderTimer;
let droneFolderSignature;
let droneFolderVersion = 0;

function stopDroneFolder(clearStatus = true) {
  droneFolderVersion++;
  clearTimeout(droneFolderTimer);
  droneFolder = undefined;
  droneFolderSignature = undefined;
  $('drone-connect').disabled = false;
  $('drone-disconnect').hidden = true;
  if (clearStatus) $('drone-feed-status').textContent = 'Drone folder disconnected.';
}

async function readDroneFolder(version) {
  try {
    const files = [];
    for await (const entry of droneFolder.values()) {
      if (version !== droneFolderVersion) return;
      if (entry.kind === 'file' && /\.(jpe?g|png|webp)$/i.test(entry.name)) files.push(await entry.getFile());
    }
    if (version !== droneFolderVersion) return;
    const latest = files.sort((a,b) => b.lastModified-a.lastModified || a.name.localeCompare(b.name)).slice(0,droneImageLimit);
    const signature = JSON.stringify(latest.map(file => [file.name,file.size,file.lastModified]));
    if (!latest.length) {
      $('drone-feed-status').textContent = 'Waiting for photos in the drone export folder…';
    } else if (droneFolderSignature !== signature && !$('drone-start').disabled) {
      await analyseDrone(false,latest);
      if (version !== droneFolderVersion) return;
      droneFolderSignature = signature;
      $('drone-feed-status').textContent = 'Drone export folder connected. New photos will be scanned automatically.';
    }
    droneFolderTimer = setTimeout(() => readDroneFolder(version),6000);
  } catch {
    if (version !== droneFolderVersion) return;
    stopDroneFolder(false);
    $('drone-feed-status').textContent = 'The drone folder is unavailable. Reconnect it or add photos manually.';
  }
}

async function connectDroneFolder() {
  if (!window.showDirectoryPicker) {
    $('drone-feed-status').textContent = 'Folder connection needs a supported desktop browser. Add exported photos above.';
    return;
  }
  $('drone-connect').disabled = true;
  try {
    droneFolder = await window.showDirectoryPicker({mode:'read'});
    $('drone-disconnect').hidden = false;
    await readDroneFolder(++droneFolderVersion);
  } catch (error) {
    stopDroneFolder(false);
    if (error.name !== 'AbortError') $('drone-feed-status').textContent = 'The drone folder is unavailable. Reconnect it or add photos manually.';
  }
}

$('drone-connect').addEventListener('click',connectDroneFolder);
$('drone-disconnect').addEventListener('click',() => stopDroneFolder());
