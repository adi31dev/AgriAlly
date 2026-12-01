const cropLabels = {
  'wheat plant with grain heads': 'Wheat',
  'rice paddy plant': 'Rice / Paddy',
  'tomato plant': 'Tomato',
  'maize or corn plant': 'Maize',
  'potato plant': 'Potato',
  'mustard plant with yellow blossoms': 'Mustard',
  'another kind of plant': '',
  'a photo without a plant': ''
};
let cropModel;
let cropPhotoVersion = 0;
let cropPreviewUrl;
let cropReading = '';

function loadCropModel() {
  cropModel ??= import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1')
    .then(({pipeline, env}) => {
      env.allowLocalModels = false;
      return pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {dtype: 'q8'});
    })
    .catch(error => { cropModel = undefined; throw error; });
  return cropModel;
}

async function identifyCrop() {
  const version = ++cropPhotoVersion;
  const file = $('crop-file').files[0];
  const preview = $('crop-preview');
  const status = $('crop-identification');
  const retry = $('retry-crop');
  const listen = $('listen-crop');
  $('diag-result').classList.remove('show');
  lastDiag = '';
  resetCropAudio();
  cropReading = '';
  photoDiseaseMatch = undefined;
  symptomEditedDuringScan = false;
  $('symptom').value = '';
  $('symptom-voice-status').textContent = '';
  $('crop-photo-symptom').textContent = '';
  $('crop-disease-status').textContent = '';
  renderPhotoDisease();
  listen.disabled = true;
  retry.hidden = true;

  preview.removeAttribute('src');
  preview.style.display = 'none';
  if (cropPreviewUrl) URL.revokeObjectURL(cropPreviewUrl);
  cropPreviewUrl = undefined;
  if (!file || !file.type.startsWith('image/')) {
    status.textContent = file ? 'Choose an image file to identify a crop.' : 'Choose a photo to identify the crop.';
    return;
  }

  cropPreviewUrl = URL.createObjectURL(file);
  preview.src = cropPreviewUrl;
  status.textContent = 'Identifying crop… The first photo may take longer while the image model downloads.';
  try {
    await preview.decode();
  } catch {
    if (version === cropPhotoVersion) status.textContent = 'This image could not be opened. Try a JPEG or PNG photo.';
    return;
  }
  if (version !== cropPhotoVersion) return;
  preview.style.display = 'block';
  const imageUrl = cropPreviewUrl;

  try {
    const classify = await loadCropModel();
    if (version !== cropPhotoVersion) return;
    const [first, second] = await classify(imageUrl, Object.keys(cropLabels), {hypothesis_template: 'A photo of {}.'});
    if (version !== cropPhotoVersion) return;
    cropReading = cropLabels[first?.label] && first.score >= 0.5 && first.score - (second?.score ?? 0) >= 0.15
      ? cropLabels[first.label] : '';
    status.textContent = cropReading ? 'Likely crop: ' + cropReading
      : 'Crop unclear. Try a clear photo showing leaves and a fruit, flower, or grain head.';
    listen.disabled = false;
    await checkPhotoSymptoms(classify,imageUrl,version);
  } catch {
    if (version !== cropPhotoVersion) return;
    status.textContent = 'Crop recognition is unavailable. Check your connection and try again.';
    retry.hidden = false;
  }
}

const photoSymptomLabels = {
  'a close-up of a leaf with distinct brown or black spots': 'spots',
  'a close-up of a leaf with extensive yellow discoloration': 'yellow',
  'a visibly drooping or curled plant leaf': 'wilting',
  'a leaf with holes or chewed edges': 'holes',
  'a close-up of a healthy green leaf without obvious damage': 'clear',
  'a distant view, poor quality image, or a photo without a visible leaf': ''
};

const cropDiseaseNames = {
  earlyblight:['Early blight','अगेती झुलसा'],
  lateblight:['Late blight','पछेती झुलसा'],
  bacterialspot:['Bacterial spot','जीवाणु धब्बा'],
  leafmold:['Leaf mold','पत्ती की फफूंद'],
  septorialeafspot:['Septoria leaf spot','सेप्टोरिया पत्ती धब्बा'],
  targetspot:['Target spot','गोल धब्बा रोग'],
  tomatoyellowleafcurlvirus:['Yellow leaf curl','पीली पत्ती मोड़क रोग'],
  tomatomosaicvirus:['Tomato mosaic','टमाटर मोज़ेक'],
  spidermitestwospottedspidermite:['Spider mite damage','मकड़ी माइट का नुकसान'],
  cercosporaleafspotgrayleafspot:['Grey leaf spot','धूसर पत्ती धब्बा'],
  commonrust:['Common rust','सामान्य रतुआ'],
  northernleafblight:['Northern leaf blight','उत्तरी पत्ती झुलसा']
};
let cropDiseaseModel;
let photoDiseaseMatch;
let symptomEditedDuringScan = false;

function loadCropDiseaseModel() {
  cropDiseaseModel ??= import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1')
    .then(({pipeline,env}) => {
      env.allowLocalModels = false;
      return pipeline('image-classification','onnx-community/mobilenet_v2_1.0_224-plant-disease-identification-ONNX',{dtype:'fp32'});
    })
    .catch(error => { cropDiseaseModel = undefined; throw error; });
  return cropDiseaseModel;
}

function confidentPhotoLabel(scores, min, margin) {
  const [first,second] = scores;
  return first?.score >= min && first.score-(second?.score ?? 0) >= margin ? first.label : '';
}

function diseaseForPhoto(crop, scores) {
  const label = confidentPhotoLabel(scores,0.85,0.2).toLowerCase().replace(/[^a-z]/g,'');
  const cropPrefixes = {Tomato:'tomato',Potato:'potato',Maize:'cornmaize'};
  const prefix = cropPrefixes[crop];
  if (!prefix || !label.startsWith(prefix)) return undefined;
  return cropDiseaseNames[label.slice(prefix.length)];
}

function renderPhotoDisease() {
  const element = $('crop-photo-disease');
  element.replaceChildren();
  if (!photoDiseaseMatch) return;
  const label = document.createTextNode('Possible disease match · ');
  const match = document.createElement('strong');
  match.textContent = photoDiseaseMatch[0];
  element.append(label,match);
}

async function checkPhotoSymptoms(classify, imageUrl, version) {
  try {
    const scores = await classify(imageUrl,Object.keys(photoSymptomLabels),{hypothesis_template:'This image shows {}.'});
    if (version !== cropPhotoVersion) return;
    const symptom = photoSymptomLabels[confidentPhotoLabel(scores,0.50,0.15)];
    if (symptom && symptom !== 'clear') {
      const option = Array.from($('symptom').options).find(item => item.value === symptom);
      $('crop-photo-symptom').textContent = 'Suggested visible symptom: '+originalOptionText(option);
      if (!symptomEditedDuringScan) {
        $('symptom').value = symptom;
        diagnose(true);
      }
    } else {
      $('crop-photo-symptom').textContent = symptom === 'clear'
        ? 'No obvious supported symptom was detected in this photo.'
        : 'The visible symptom is unclear. Try a closer photo or choose the symptom you see.';
    }
    if (['Tomato','Maize','Potato'].includes(cropReading) && symptom && symptom !== 'clear') {
      $('crop-disease-status').textContent = 'Checking for a possible disease match…';
      const diseaseClassifier = await loadCropDiseaseModel();
      if (version !== cropPhotoVersion) return;
      const diseaseScores = await diseaseClassifier(imageUrl,{top_k:3});
      if (version !== cropPhotoVersion) return;
      photoDiseaseMatch = diseaseForPhoto(cropReading,diseaseScores);
      renderPhotoDisease();
      $('crop-disease-status').textContent = photoDiseaseMatch
        ? 'Compare this match with a close-up of the affected leaf and confirm before treatment.'
        : 'No reliable disease match from the supported model.';
    }
  } catch {
    if (version !== cropPhotoVersion) return;
    $('crop-disease-status').textContent = 'A photo check could not finish. The symptom guide is still available.';
  }
}

function symptomFromSpeech(text) {
  const patterns = {
    spots: /spots?|lesions?|धब्ब|दाग/i,
    yellow: /yellow|पील/i,
    wilting: /wilt|curl|मुर्झ|मुरझ|सूख/i,
    holes: /holes?|insects?|chew|छेद|कीड़/i,
    stunted: /slow growth|not growing|stunted|कम बढ़|नहीं बढ़/i
  };
  return Object.keys(patterns).find(key => patterns[key].test(text));
}

function dictateSymptom() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const button = $('voice-symptom');
  const status = $('symptom-voice-status');
  if (!Recognition) {
    status.textContent = 'Microphone input is unavailable in this browser. Choose a symptom below.';
    return;
  }
  const recognition = new Recognition();
  const lang = $('language').value;
  recognition.lang = lang === 'hi' || lang === 'bho' ? 'hi-IN' : 'en-IN';
  button.disabled = true;
  status.textContent = 'Listening… Say the main symptom, such as “yellow leaves”.';
  let heardVoiceResult = false;
  recognition.onresult = event => {
    heardVoiceResult = true;
    const transcript = event.results[0][0].transcript;
    const symptom = symptomFromSpeech(transcript);
    if (symptom) {
      symptomEditedDuringScan = true;
      $('symptom').value = symptom;
      diagnose(true);
      status.textContent = 'Selected: ' + originalOptionText($('symptom').selectedOptions[0]);
    } else {
      status.textContent = 'Heard “' + transcript + '”. Try again or choose a symptom below.';
    }
  };
  recognition.onerror = () => {
    heardVoiceResult = true;
    status.textContent = 'Microphone input failed. Check permissions or choose a symptom below.';
  };
  recognition.onend = () => {
    button.disabled = false;
    if (!heardVoiceResult) status.textContent = 'No symptom heard. Try again or choose a symptom below.';
  };
  try { recognition.start(); }
  catch {
    button.disabled = false;
    status.textContent = 'Could not start the microphone. Choose a symptom below.';
  }
}

$('crop-file').addEventListener('change', identifyCrop);
$('retry-crop').addEventListener('click', identifyCrop);
$('voice-symptom').addEventListener('click', dictateSymptom);
$('listen-crop').addEventListener('click', () => playCropVoice('result'));

$('symptom').addEventListener('change',() => { symptomEditedDuringScan = true; });
