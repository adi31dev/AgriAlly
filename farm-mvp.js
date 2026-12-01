
function readFarmState(key, fallback = {}) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveFarmState(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    toast('Could not save in this browser.');
    return false;
  }
}

const demoSources = [
  {id:'demo-well', name:'Meerut demonstration borewell', locality:'Meerut', type:'well', availability:'unknown', distance:1.8},
  {id:'demo-pond', name:'Meerut demonstration farm pond', locality:'Meerut', type:'pond', availability:'seasonal', distance:3.4},
  {id:'demo-canal', name:'Muradnagar demonstration canal outlet', locality:'Muradnagar', type:'canal', availability:'seasonal', distance:2.1},
  {id:'demo-tank', name:'Muradnagar demonstration community well', locality:'Muradnagar', type:'well', availability:'unknown', distance:4.2}
].map(source => ({...source, phone:'', notes:'Sample water source · verify access before use.', checked:new Date().toISOString()}));

function demoDate(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,10);
}

function seedFarmDemo(reset = false) {
  if (!reset && readFarmState('agriallyDemoInstalledV1',false)) return true;
  const inputs = {'area':'1','area-unit':'acre','bigha-size':'2500','target-mm':'10','efficiency':'.75','stage':'vegetative'};
  const seeds = [
    [irrigationKey, [{id:'demo-irrigation', field:'Meerut wheat field', date:demoDate(1), litres:53958, inputs, done:false}]],
    [waterKey, demoSources],
    [FARM_KEY, [{id:'demo-ledger',period:'month',date:demoDate(-14),crop:'Wheat',quantity:1720000,cost:18900,revenue:43000,profit:24100,nextCost:19500,disease:'none',times:0,lossQty:0,lossCost:0,notes:'Sample harvest · Meerut wheat field'}]],
    [DISEASE_HISTORY_KEY, [-24,-10].map(offset => ({id:'demo-disease'+offset,date:demoDate(offset),crop:'Wheat',problem:$('dh-problem').options[0].value,cause:$('dh-cause').options[0].value,times:1,status:$('dh-status').options[0].value,area:0.1,loss:18000,treatment:'Field scouting',outcome:'Monitor after local verification'}))],
    ['agriallyWorkersV1', [{id:'demo-worker',name:'Meerut harvest team (demo)',loc:'Meerut',skill:'Harvesting',wage:500,phone:'',avail:'Available this week'}]],
    ['agriallyCommunityV1', [
      {id:'demo-report-1',crop:'Wheat',issue:'Leaf spots',place:'Meerut',field:'North plot',x:36,y:40,verified:true},
      {id:'demo-report-2',crop:'Wheat',issue:'Leaf spots',place:'Meerut',field:'East plot',x:42,y:49,verified:true},
      {id:'demo-report-3',crop:'Tomato',issue:'Yellowing',place:'Muradnagar',field:'South plot',x:64,y:66,verified:false},
      {id:'demo-report-4',crop:'Wheat',issue:'Leaf spots',place:'Meerut',field:'West plot',x:35,y:57,verified:true}
    ]]
  ];
  for (const [key, samples] of seeds) {
    const existing = readFarmState(key, []);
    if (!Array.isArray(existing) || !saveFarmState(key,[...existing.filter(item =>
      !samples.some(sample => sample.id === item.id)), ...samples])) return false;
  }
  return saveFarmState('agriallyDemoInstalledV1',true);
}

function updateFarmMetrics() {
  let plans = [], sources = [];
  try { plans = readIrrigation(); } catch {}
  try { sources = readWaterSources(); } catch {}
  const open = plans.filter(plan => !plan.done).sort((a,b) => a.date.localeCompare(b.date));
  $('dash-plan-count').textContent = open.length;
  $('dash-completed').textContent = plans.length - open.length;
  $('dash-source-count').textContent = sources.length;
  $('dash-incidents').textContent = getDiseaseHistory().length;
  const next = open[0];
  $('dash-source').textContent = next?.source ? uiText('Water source') + ' · ' + next.source.name : '';
  $('dash-done').hidden = !next;
  $('dash-done').onclick = next ? () => {
    toggleIrrigation(next.id);
    toast('Irrigation marked done.');
  } : null;
}

function showDemoWater(place) {
  nearbySelection++;
  setNearbyBusy(false);
  $('nearby-places').replaceChildren();
  $('nearby-place').value = place;
  updateGoogleMapLink();
  $('nearby-origin').textContent = uiText('Sample water sources') + ' · ' + place;
  $('nearby-water-status').textContent = 'Demo results · access and availability unconfirmed.';
  const cards = demoSources.filter(source => source.locality === place).map(source => {
    const card = document.createElement('div');
    card.className = 'alert water-source-card';
    const detail = document.createElement('div');
    const name = document.createElement('b');
    const distance = document.createElement('small');
    name.textContent = source.name;
    distance.textContent = uiText(waterTypes[source.type]) + ' · ' + source.distance + ' km';
    detail.append(name,distance);
    card.append(detail,irrigationButton('Use in irrigation plan','btn btn-sm',() => selectPlanSource(source)));
    return card;
  });
  $('nearby-water-results').replaceChildren(...cards);
  toast('Demo location loaded.');
}

for (const button of document.querySelectorAll('[data-demo-place]')) {
  button.addEventListener('click', () => showDemoWater(button.dataset.demoPlace));
}

for (const id of ['dash-find-water','calc-find-water']) {
  $(id).addEventListener('click', () => {
    go('watersupply');
    $('nearby-place').focus();
  });
}

function selectPlanSource(source) {
  selectedPlanSource = {name:source.name, locality:source.locality, sample:source.id?.startsWith('demo-') ?? false};
  if (!editingPlan) saveFarmState('agriallyPlanSourceDraftV1', selectedPlanSource);
  renderPlanSource();
  go('soil');
  $('irrigation-field').focus();
  toast('Source added to your irrigation draft.');
}

function renderPlanSource() {
  $('plan-source').textContent = selectedPlanSource
    ? uiText('Selected water source') + ' · ' + selectedPlanSource.name : 'Choose a water source to attach it to the plan.';
}

function wireChecklist(container, storageKey, scope) {
  const checks = [...$(container).querySelectorAll('input[type=checkbox]')];
  function restore() {
    const values = readFarmState(storageKey)[scope()] ?? [];
    checks.forEach((check,i) => {check.checked = Boolean(values[i]);});
  }
  checks.forEach(check => check.addEventListener('change', () => {
    const state = readFarmState(storageKey);
    state[scope()] = checks.map(input => input.checked);
    saveFarmState(storageKey,state);
  }));
  restore();
  return restore;
}

const restoreDailyChecks = wireChecklist('daily-checklist','agriallyDailyChecksV1',todayForPlanning);
const restoreWaterChecks = wireChecklist('water-checklist','agriallyWaterChecksV1',() => editingPlan || 'draft');

function speechEstimate(litres, language) {
  const amount = litres.toLocaleString('en-IN');
  const phrases = {
    en:`Estimated water per irrigation: ${amount} litres.`,
    hi:`एक सिंचाई के लिए अनुमानित पानी ${amount} लीटर है।`,
    bho:`एक बेर सिंचाई खातिर लगभग ${amount} लीटर पानी चाहीं।`,
    ta:`ஒரு பாசனத்திற்கு தோராயமாக ${amount} லிட்டர் நீர் தேவை.`,
    te:`ఒకసారి నీటిపారుదలకు సుమారు ${amount} లీటర్ల నీరు అవసరం.`
  };
  return phrases[language] || phrases.en;
}

let farmVoiceRequest;

async function playFarmVoice(message, language) {
  farmVoiceRequest?.abort();
  resetCropAudio();
  const status = $('farm-voice-status');
  status.textContent = '';
  const voice = window.speechSynthesis?.getVoices().find(item => item.lang.toLowerCase().split(/[-_]/)[0] === language);
  if (voice || (language === 'en' && window.speechSynthesis)) {
    const utterance = new SpeechSynthesisUtterance(message);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'en-IN';
    utterance.onerror = event => {
      if (event.error !== 'interrupted' && event.error !== 'canceled') {
        status.textContent = 'The device voice could not play the audio.';
        toast(status.textContent);
      }
    };
    speechSynthesis.speak(utterance);
    return;
  }
  const request = new AbortController();
  farmVoiceRequest = request;
  status.textContent = 'Preparing regional audio…';
  try {
    const available = await fetch('/api/voice/status',{signal:AbortSignal.any([request.signal,AbortSignal.timeout(2500)])});
    if (!(await available.json()).configured) throw new Error('Voice unavailable');
    if (!request.signal.aborted) await playPanelVoice(message,language,'farm');
  } catch {
    if (!request.signal.aborted) {
      status.textContent = 'Playback needs a matching device voice or the configured Bhashini service.';
      toast(status.textContent);
    }
  }
}

function playFarmBriefing() {
  let plans = [];
  try { plans = readIrrigation(); } catch {}
  const next = plans.filter(plan => !plan.done).sort((a,b) => a.date.localeCompare(b.date))[0];
  const language = $('language').value;
  if (!next) {
    const noPlan = {en:'There are no pending irrigation plans.', hi:'कोई सिंचाई योजना बाकी नहीं है।',
      bho:'अब कवनो सिंचाई योजना बाकी नइखे।', ta:'நிலுவையில் பாசனத் திட்டம் இல்லை.', te:'పెండింగ్ నీటిపారుదల ప్రణాళికలు లేవు.'};
    playFarmVoice(noPlan[language], language);
    return;
  }
  const source = next.source?.name;
  const sourceChecked = readFarmState('agriallyWaterChecksV1')[next.id]?.[0];
  const copy = {
    en:[`Next irrigation for ${next.field} is on ${next.date}.`,'Water source','Availability checked.','Check availability before irrigating.','Choose a water source before irrigating.'],
    hi:[`अगली सिंचाई ${next.date}।`,'जल स्रोत','जल स्रोत की उपलब्धता जाँची गई है।','सिंचाई से पहले पानी की उपलब्धता जाँचें।','पहले पानी का स्रोत चुनें।'],
    bho:[`अगिला सिंचाई ${next.date} के बा।`,'पानी के स्रोत','पानी के उपलब्धता जाँच लिहल गइल बा।','सिंचाई से पहिले पानी के उपलब्धता जाँचीं।','पहिले पानी के स्रोत चुनीं।'],
    ta:[`அடுத்த பாசனம் ${next.date} அன்று.`,'நீர் ஆதாரம்','நீர் கிடைப்பது சரிபார்க்கப்பட்டது.','பாசனத்திற்கு முன் நீர் கிடைப்பதை சரிபார்க்கவும்.','ஒரு நீர் ஆதாரத்தைத் தேர்ந்தெடுக்கவும்.'],
    te:[`తదుపరి నీటిపారుదల ${next.date}న.`,'నీటి వనరు','నీటి లభ్యత తనిఖీ చేయబడింది.','నీటిపారుదలకు ముందు నీటి లభ్యత తనిఖీ చేయండి.','నీటి వనరును ఎంచుకోండి.']
  };
  const [intro, label, checked, check, choose] = copy[language];
  playFarmVoice([intro,speechEstimate(next.litres,language),
    source ? label+' · '+source+'. '+(sourceChecked ? checked : check) : choose].join(' '),language);
}

$('dash-briefing').addEventListener('click', playFarmBriefing);
$('calc-listen').addEventListener('click', () => {
  const litres = irrigationLitres();
  if (!litres) return toast('Enter a valid field size and planned irrigation depth.');
  const language = $('language').value;
  playFarmVoice(speechEstimate(litres,language),language);
});

function spokenIrrigationFields(transcript) {
  const words = {
    zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10,
    twelve:12, fifteen:15, twenty:20, thirty:30, sixty:60, 'seventy five':75, ninety:90,
    'एक':1,'दो':2,'तीन':3,'चार':4,'पाँच':5,'पांच':5,'छह':6,'सात':7,'आठ':8,'नौ':9,'दस':10,
    'बारह':12,'पंद्रह':15,'बीस':20,'तीस':30,'साठ':60,'पचहत्तर':75,'नब्बे':90,'डेढ़':1.5,'ढाई':2.5
  };
  const normalized = transcript.toLowerCase().replace(/[०-९]/g,n => String(n.charCodeAt(0)-2406))
    .replace(/-/g,' ').replace(/(?<![\p{L}\p{M}])(?:seventy five|[\p{L}\p{M}]+)(?![\p{L}\p{M}])/gu,word => words[word] ?? word);
  const area = normalized.match(/(\d+(?:\.\d+)?)\s*(acre[s]?|hectare[s]?|bigha[s]?|एकड़|एकड़|हेक्टेयर|बीघा)/u);
  const depth = normalized.match(/(\d+(?:\.\d+)?)\s*(?:mm|millimet(?:ers?|res?)|मिलीमीटर|मिली मीटर|मिलिमीटर)/u);
  const efficiency = normalized.match(/(\d+)\s*(?:%|percent|per cent|प्रतिशत|फीसदी)/u);
  const unit = area && (/hectare|हेक्टेयर/u.test(area[2]) ? 'hectare' : /bigha|बीघा/u.test(area[2]) ? 'bigha' : 'acre');
  const ratio = efficiency && {60:'.6',75:'.75',90:'.9'}[efficiency[1]];
  return Object.fromEntries(Object.entries({area:area?.[1], 'area-unit':unit, 'target-mm':depth?.[1],efficiency:ratio})
    .filter(([,value]) => value));
}

$('calc-mic').addEventListener('click', () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = $('calc-speech-status');
  if (!Recognition || !window.isSecureContext) {
    status.textContent = 'Microphone input is unavailable. Enter the field details below.';
    return;
  }
  const recognition = new Recognition();
  recognition.lang = $('language').value === 'en' ? 'en-IN' : 'hi-IN';
  const button = $('calc-mic');
  recognition.onstart = () => { status.textContent = 'Listening for area, depth and efficiency…'; };
  recognition.onend = () => { button.disabled = false; };
  recognition.onerror = event => {
    status.textContent = event.error === 'not-allowed'
      ? 'Microphone permission was blocked. You can enter field details manually.'
      : 'Could not recognize field details. Try again or type them.';
  };
  recognition.onresult = event => {
    const fields = spokenIrrigationFields(event.results[0][0].transcript);
    for (const [id,value] of Object.entries(fields)) $(id).value = value;
    if (Object.keys(fields).length) {
      calcWater();
      saveCalculatorDraft();
    }
    status.textContent = Object.keys(fields).length
      ? 'Review the values before saving. Fields you did not say kept their previous values.'
      : 'Could not recognize field details. Try again or type them.';
    if (fields['area-unit'] === 'bigha') status.textContent = 'Check the local bigha conversion before saving.';
  };
  try {
    button.disabled = true;
    recognition.start();
  } catch {
    button.disabled = false;
    status.textContent = 'Microphone input is unavailable. Enter the field details below.';
  }
});

function saveCalculatorDraft() {
  saveFarmState('agriallyCalculatorDraftV1',Object.fromEntries(calculatorFields.map(id => [id,$(id).value])));
}

function saveSoilReading() {
  const ids = ['moisture-value','moisture-status','moisture-method','water-litres','water-mm','water-advice',
    'dash-moisture','dash-moisture-note','dash-status'];
  saveFarmState('agriallySoilReadingV1',{values:Object.fromEntries(ids.map(id => [id,$(id).textContent])),
    width:$('moisture-bar').style.width, advice:lastSoilAdvice});
}

function restoreSoilReading() {
  const reading = readFarmState('agriallySoilReadingV1',null);
  if (!reading) {
    $('dash-moisture').textContent = '34%';
    $('dash-moisture-note').textContent = 'Sample root-zone reading';
    $('dash-status').textContent = 'Check moisture';
    return;
  }
  for (const [id,value] of Object.entries(reading.values)) {
    if ($(id) && !['dash-water','dash-water-note'].includes(id)) $(id).textContent = value;
  }
  $('moisture-bar').style.width = reading.width;
  $('soil-result').classList.add('show');
  lastSoilAdvice = reading.advice;
}

function renderCommunityReports() {
  const reports = loadLocalList('agriallyCommunityV1');
  const map = document.querySelector('.mapbox');
  map.querySelectorAll('.mapdot').forEach(dot => dot.remove());
  const rows = $('reports');
  rows.replaceChildren();
  const clusters = new Map();
  for (const report of reports) {
    const row = document.createElement('div');
    row.className = 'alert';
    const title = document.createElement('b');
    title.textContent = [uiText(report.crop),uiText(report.issue),report.place,report.field].join(' · ');
    const status = document.createElement('small');
    status.textContent = report.verified ? 'Verified sample report' : 'Unverified local report';
    row.append(title,status);
    rows.append(row);
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'mapdot';
    dot.style.cssText = `left:${report.x}%;top:${report.y}%;background:${report.verified?'#d04545':'#d97706'}`;
    dot.setAttribute('aria-label',title.textContent);
    dot.onclick = () => {
      rows.querySelectorAll('[aria-current]').forEach(item => item.removeAttribute('aria-current'));
      row.setAttribute('aria-current','true');
      row.scrollIntoView({block:'nearest'});
      toast(title.textContent);
    };
    map.append(dot);
    if (!report.verified) continue;
    const key = [report.place,report.crop,report.issue].join(' · ');
    if (!clusters.has(key)) clusters.set(key,new Set());
    clusters.get(key).add(report.field.toLowerCase());
  }
  const alert = [...clusters].find(([,farms]) => farms.size >= 3);
  $('community-alert').textContent = alert ? uiText('Sample cluster alert') + ' · ' + alert[0] : 'No verified cluster of three farms.';
}

function reportIssue() {
  const field = $('report-field').value.trim();
  if (!field) return toast('Enter a farm or field name.');
  const reports = loadLocalList('agriallyCommunityV1');
  const place = $('report-place').value;
  const report = {id:crypto.randomUUID(),crop:$('report-crop').value,issue:$('report-issue').value,
    place,field,verified:false,x:(place==='Meerut'?32:59) + (reports.length%4)*4,y:30 + (reports.length%6)*8};
  if (!saveFarmState('agriallyCommunityV1',[report,...reports])) return;
  $('report-field').value = '';
  renderCommunityReports();
  toast('Community report saved locally.');
}

const materialSamples = [
  {name:'Meerut demonstration farm supply',place:'Meerut',pin:'250001',categories:[0,1,2,6],
    products:'wheat seeds mustard compost fertilizer animal feed गेहूँ सरसों खाद चारा'},
  {name:'Meerut demonstration soil laboratory',place:'Meerut',pin:'250001',categories:[5],
    products:'soil testing soil sample ph testing मिट्टी जाँच'},
  {name:'Muradnagar demonstration irrigation supply',place:'Muradnagar',pin:'201206',categories:[3,4],
    products:'drip pipe sprinkler connector pump tool irrigation ड्रिप पाइप सिंचाई'},
  {name:'Muradnagar demonstration seed depot',place:'Muradnagar',pin:'201206',categories:[0,1,7],
    products:'maize wheat seed compost fertilizer मक्का गेहूँ बीज खाद'}
];

function findMaterials(notify = true) {
  const category = $('material-type').selectedIndex;
  const product = $('material-name').value.trim();
  const locality = $('material-location').value.trim().toLowerCase();
  const entries = materialSamples.filter(item => item.categories.includes(category) &&
    (!locality || (item.place + ' ' + item.pin).toLowerCase().includes(locality)) &&
    (!product || product.toLowerCase().split(/\s+/).every(word => item.products.includes(word))));
  const result = $('material-results');
  const heading = document.createElement('h4');
  heading.textContent = entries.length ? 'Sample suppliers' : 'No sample supplier matches this search.';
  result.replaceChildren(heading);
  for (const item of entries) {
    const row = document.createElement('p');
    row.textContent = [item.name,item.place,item.pin,product].filter(Boolean).join(' · ');
    result.append(row);
  }
  const help = document.createElement('p');
  help.textContent = 'Ask a local shop or KVK to confirm stock, price and quality.';
  result.append(help);
  result.classList.add('show');
  if (notify) {
    saveFarmState('agriallyMaterialSearchV1',true);
    toast('Material search updated.');
  }
}

function appendSchemeMatches() {
  const result = $('scheme-results');
  const state = $('state').selectedIndex;
  const profile = $('farmer-type').selectedIndex;
  const need = $('need').value;
  const add = text => {
    const item = document.createElement('p');
    item.textContent = text;
    result.append(item);
  };
  if (state === 0 && (need === 'water' || need === 'soil')) add('Uttar Pradesh · check district agriculture and irrigation support.');
  if (profile === 2) add('Tenant farmers · ask which tenancy or cultivation documents are accepted.');
  if (profile === 1 && (need === 'credit' || need === 'income')) add('Women farmers · ask the block office about self-help group support.');
  saveFarmState('agriallySchemeShortlistV1',result.textContent);
}

function updateLocalOffer(id) {
  const trades = readTrades();
  const trade = trades.find(item => item.id === id);
  if (!trade || trade.status !== 'Offer pending') return;
  trade.status = 'Offer withdrawn';
  if (saveFarmState(TRADE_KEY,trades)) {
    renderTradeActivity();
    toast('Offer withdrawn.');
  }
}

function confirmSprinklerCommand() {
  if (!$('sprinkler-command').textContent) return toast('Generate a suggested command first.');
  const confirmed = confirm(uiText('Save this schedule as a simulation?'));
  if (!confirmed) return;
  if (!saveFarmState('agriallySprinklerV1',{date:todayForPlanning(),text:$('sprinkler-command').textContent})) return;
  restoreFarmActivity();
  toast('Demo sprinkler schedule saved.');
}

function restoreFarmActivity() {
  const schedule = readFarmState('agriallySprinklerV1',null);
  const weather = readFarmState('agriallyWeatherV1',null);
  const scan = readFarmState('agriallyScanV1',null);
  $('sprinkler-saved').textContent = schedule ? uiText('Saved simulation')+' · '+schedule.date+' · '+schedule.text : '';
  $('dash-sprinkler').textContent = schedule ? uiText('Sprinkler simulation saved')+' · '+schedule.date : '';
  $('dash-weather').textContent = weather ? (weather.sample ? uiText('Sample weather') : uiText('Entered weather'))+
    ' · '+weather.date+' · '+weather.temp+' °C · '+weather.humidity+'%' : '';
  $('dash-scan').textContent = scan ? uiText('Latest aerial scan')+' · '+scan.date+' · '+scan.summary : '';
  if (weather) {
    $('risk-text').textContent = weather.text;
    $('risk-result').classList.toggle('show',Boolean(weather.text));
  }
}

document.querySelector('[onclick="checkRisk()"]').addEventListener('click', () => {
  if (!['temp','humidity'].every(id => $(id).value !== '' && $(id).validity.valid)) return;
  saveFarmState('agriallyWeatherV1',{date:todayForPlanning(),temp:$('temp').value,humidity:$('humidity').value,text:$('risk-text').textContent});
  restoreFarmActivity();
});

const alertsList = $('page-alerts').querySelector('.alert-list');
alertsList.id = 'prevention-actions';
for (const card of alertsList.children) {
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.setAttribute('aria-label',card.querySelector('b').textContent);
  card.append(check);
}
const restorePreventionChecks = wireChecklist('prevention-actions','agriallyPreventionV1',todayForPlanning);

$('save-drone-observation').addEventListener('click', () => {
  $('dh-date').value = todayForPlanning();
  $('dh-crop').value = originalOptionText($('drone-crop').selectedOptions[0]);
  $('dh-outcome').value = $('drone-totals').textContent;
  go('diseasehistory');
  $('dh-problem').focus();
  toast('Review the aerial observation before saving.');
});

$('show-crop-sample').addEventListener('click', () => {
  const sample = $('crop-sample-result');
  sample.classList.toggle('show');
  $('show-crop-sample').setAttribute('aria-expanded',String(sample.classList.contains('show')));
});

$('save-crop-observation').addEventListener('click', () => {
  $('dh-date').value = todayForPlanning();
  $('dh-crop').value = cropReading || '';
  $('dh-outcome').value = [$('diag-title').textContent,$('diag-text').textContent].filter(Boolean).join(' · ');
  go('diseasehistory');
  $('dh-problem').focus();
  toast('Review the crop observation before saving.');
});

function saveDroneSummary(sample) {
  saveFarmState('agriallyScanV1',{date:todayForPlanning(),sample,summary:$('drone-totals').textContent});
  restoreFarmActivity();
}

function wireFormDrafts() {
  const omitted = new Set([...calculatorFields,'language','interface-language',
    'irrigation-field','irrigation-date','nearby-place']);
  const inputs = [...document.querySelectorAll('.page input[id], .page select[id], .page textarea[id]')]
    .filter(input => !omitted.has(input.id) && !input.closest('dialog') &&
      !['file','checkbox','radio','hidden','tel'].includes(input.type));
  const key = 'agriallyFormDraftsV1';
  const drafts = readFarmState(key);
  for (const input of inputs) {
    if (Object.hasOwn(drafts,input.id)) input.value = drafts[input.id];
    input.addEventListener('change', () => {
      saveFarmState(key,{...readFarmState(key),[input.id]:input.value});
    });
  }
}

function refreshFarmViews() {
  renderPlanSource();
  renderIrrigation();
  searchWaterSources();
  renderDiseaseHistory();
  renderFarmRecords();
  workerEntries = loadLocalList('agriallyWorkersV1');
  renderWorkers();
  renderCommunityReports();
  restoreDailyChecks();
  restoreWaterChecks();
  restorePreventionChecks();
  restoreFarmActivity();
}

$('reset-demo').addEventListener('click', () => {
  if (!confirm(uiText('Restore the original sample farm data?'))) return;
  if (!seedFarmDemo(true)) return;
  nearbySelection++;
  setNearbyBusy(false);
  for (const id of ['nearby-places','nearby-water-results','nearby-origin','nearby-water-status']) $(id).replaceChildren();
  if (editingPlan === 'demo-irrigation') newIrrigation();
  if (editingWaterId?.startsWith('demo-')) resetWaterForm();
  const waterChecks = readFarmState('agriallyWaterChecksV1');
  delete waterChecks['demo-irrigation'];
  saveFarmState('agriallyWaterChecksV1',waterChecks);
  refreshFarmViews();
  toast('Demo data restored.');
});

if (!readFarmState('agriallyDemoInstalledV1',false) && !readFarmState('agriallyWeatherV1',null)) {
  saveFarmState('agriallyWeatherV1',{date:todayForPlanning(),temp:28,humidity:82,sample:true,
    text:'Sample weather · warm and humid. Inspect leaves during field scouting.'});
}

seedFarmDemo();
wireFormDrafts();
for (const [id,value] of Object.entries(readFarmState('agriallyCalculatorDraftV1'))) if (calculatorFields.includes(id)) $(id).value = value;
for (const id of calculatorFields) $(id).addEventListener('input',saveCalculatorDraft);
const voicePreference = readFarmState('agriallyPlaybackV1',null);
if ([...$('language').options].some(option => option.value === voicePreference)) $('language').value = voicePreference;
$('language').addEventListener('change', () => {
  farmVoiceRequest?.abort();
  saveFarmState('agriallyPlaybackV1',$('language').value);
});
$('worker-availability').addEventListener('change', () => {
  $('worker-date-field').hidden = $('worker-availability').value !== 'Available from a chosen date';
});
$('worker-availability').dispatchEvent(new Event('change'));
if (readFarmState('agriallyMaterialSearchV1',false)) findMaterials(false);
const savedShortlist = readFarmState('agriallySchemeShortlistV1','');
if (savedShortlist) {
  $('scheme-results').textContent = savedShortlist;
  $('scheme-results').classList.add('show');
}
calcWater();
selectedPlanSource = readFarmState('agriallyPlanSourceDraftV1',null);
restoreSoilReading();
renderListings();
refreshFarmViews();
window.addEventListener('storage',refreshFarmViews);
