let guidanceContext;
const cropNames = ['Wheat','Rice / Paddy','Tomato','Maize','Potato','Mustard'];
const symptomKeys = ['spots','yellow','wilting','holes','stunted'];
const cropVoices = {
  hi: {
    names:['गेहूँ','धान','टमाटर','मक्का','आलू','सरसों'],
    likely:'संभावित फसल', unclear:'फसल साफ़ पहचान में नहीं आई। साफ़ तस्वीर लें।',
    tips:[
      'पत्तियों पर धब्बे रोग या छिड़काव से हो सकते हैं। प्रभावित पत्तियों की तस्वीर लें और उपचार से पहले कृषि विशेषज्ञ से पूछें।',
      'पीले पत्तों के लिए मिट्टी की नमी और जल निकासी जाँचें। खाद देने से पहले मिट्टी की जाँच पर विचार करें।',
      'जड़ों के पास मिट्टी की नमी जाँचें। गीली मिट्टी में भी पौधा मुरझाए तो विशेषज्ञ से पूछें।',
      'पत्तियों के दोनों तरफ कीट या अंडे देखें। कीट की पहचान के बाद स्थानीय रूप से स्वीकृत उपाय अपनाएँ।',
      'बुवाई की तारीख, सिंचाई, जल निकासी और खाद की जानकारी देखें। मिट्टी की जाँच या खेत का निरीक्षण मदद कर सकता है।'
    ]
  },
  bho: {
    names:['गेहूँ','धान','टमाटर','मकई','आलू','सरसों'],
    likely:'ई फसल हो सकेला', unclear:'फसल साफ-साफ चिन्हाइल नइखे। एगो साफ फोटो लीं।',
    tips:[
      'दाग वाला पत्ता के फोटो लीं आ इलाज से पहिले खेती के जानकार से पूछीं।',
      'पियर पत्ता खातिर माटी के नमी आ पानी निकास देखीं। खाद डाले से पहिले माटी के जाँच पर विचार करीं।',
      'जड़ के लगे माटी के नमी देखीं। माटी गीला होखे तइयो पौधा मुरझाए त खेती के जानकार से पूछीं।',
      'पत्ता के दुनो ओर कीड़ा भा अंडा देखीं। कीड़ा चिन्हला के बादे मानल उपाय अपनाईं।',
      'बोआई के तारीख, सिंचाई, पानी निकास आ खाद के ब्योरा देखीं। माटी के जाँच भा खेत के मुआयना से मदद मिल सकेला।'
    ]
  },
  ta: {
    names:['கோதுமை','நெல்','தக்காளி','மக்காச்சோளம்','உருளைக்கிழங்கு','கடுகு'],
    likely:'இது இந்தப் பயிராக இருக்கலாம்', unclear:'பயிரைத் தெளிவாக அடையாளம் காண முடியவில்லை. தெளிவான படத்தை எடுக்கவும்.',
    tips:[
      'பாதிக்கப்பட்ட இலைகளைப் படம் எடுத்து, சிகிச்சைக்கு முன் வேளாண் நிபுணரை அணுகவும்.',
      'மண்ணின் ஈரத்தையும் வடிகாலையும் சரிபார்க்கவும். உரமிடுவதற்கு முன் மண் பரிசோதனையைப் பரிசீலிக்கவும்.',
      'வேருக்கு அருகே மண்ணின் ஈரத்தைச் சரிபார்க்கவும். ஈரமான மண்ணிலும் செடி வாடினால் நிபுணரை அணுகவும்.',
      'இலையின் இரு பக்கங்களிலும் பூச்சிகள் அல்லது முட்டைகள் உள்ளனவா என்று பார்க்கவும். பூச்சியை அடையாளம் கண்டபின் அங்கீகரிக்கப்பட்ட முறையைப் பயன்படுத்தவும்.',
      'விதைத்த நாள், நீர்ப்பாசனம், வடிகால் மற்றும் உரமிட்ட விவரங்களைச் சரிபார்க்கவும். மண் பரிசோதனை அல்லது வயல் ஆய்வு உதவும்.'
    ]
  },
  te: {
    names:['గోధుమ','వరి','టమాటా','మొక్కజొన్న','బంగాళదుంప','ఆవాలు'],
    likely:'ఇది ఈ పంట అయి ఉండవచ్చు', unclear:'పంటను స్పష్టంగా గుర్తించలేకపోయాం. మరింత స్పష్టమైన ఫోటో తీయండి.',
    tips:[
      'మచ్చలు ఉన్న ఆకులను ఫోటో తీసి, చికిత్సకు ముందు వ్యవసాయ నిపుణుడిని సంప్రదించండి.',
      'నేల తేమ, నీటి పారుదల చూడండి. ఎరువు వేసే ముందు నేల పరీక్షను పరిగణించండి.',
      'వేర్ల దగ్గర నేల తేమ చూడండి. తడి నేలలోనూ మొక్క వాడితే నిపుణుడిని సంప్రదించండి.',
      'ఆకుకు రెండు వైపులా పురుగులు లేదా గుడ్లు ఉన్నాయేమో చూడండి. పురుగును గుర్తించిన తర్వాత ఆమోదించిన పద్ధతినే వాడండి.',
      'విత్తిన తేదీ, నీటిపారుదల, నీరు బయటకు వెళ్లే తీరు, ఎరువు వివరాలు చూడండి. నేల పరీక్ష లేదా పొలం పరిశీలన ఉపయోగపడుతుంది.'
    ]
  }
};
let voiceRequest;
let voiceUrl;
let activeVoicePanel = 'crop';

function resetCropAudio() {
  voiceRequest?.abort();
  const audio = $(activeVoicePanel + '-voice-audio');
  if (voiceUrl) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(voiceUrl);
    voiceUrl = undefined;
  }
  audio.hidden = true;
  window.speechSynthesis?.cancel();
  $(activeVoicePanel + '-voice-status').textContent = '';
}

function cropSpeechText(mode, language) {
  const crop = mode === 'result' ? cropReading : guidanceContext?.crop;
  const voice = cropVoices[language];
  if (!voice) return mode === 'guidance' ? lastDiag : crop ? 'Likely crop: ' + crop : 'Crop unclear. Try a clearer photo.';
  const name = voice.names[cropNames.indexOf(crop)];
  const label = name ? voice.likely + ': ' + name + '.' : '';
  if (mode === 'result') return label || voice.unclear;
  return [label, voice.tips[symptomKeys.indexOf(guidanceContext?.symptom)]].filter(Boolean).join(' ');
}

function playCropVoice(mode) {
  const language = $('language').value;
  let text = cropSpeechText(mode, language);
  if (mode === 'guidance' && text && photoDiseaseMatch) {
    if (language === 'hi') text = 'संभावित रोग: ' + photoDiseaseMatch[1] + '। इलाज से पहले पुष्टि करें। ' + text;
    if (language === 'en') text = 'Possible disease match: ' + photoDiseaseMatch[0] + '. Confirm before treatment. ' + text;
  }
  return playPanelVoice(text, language, 'crop');
}

async function playPanelVoice(text, language, panel) {
  resetCropAudio();
  activeVoicePanel = panel;
  if (!text) return;
  if (language === 'en') {
    speak(text, 'en-IN');
    return;
  }

  const status = $(panel + '-voice-status');
  const request = new AbortController();
  voiceRequest = request;
  if (location.protocol !== 'file:') {
    status.textContent = 'Preparing regional audio…';
    try {
      const availability = await fetch('/api/voice/status', {
        signal:AbortSignal.any([request.signal, AbortSignal.timeout(2500)])
      });
      if (!(await availability.json()).configured) throw new Error('Voice unavailable');
      const response = await fetch('/api/voice', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text, language}), signal:AbortSignal.any([request.signal, AbortSignal.timeout(9000)])
      });
      if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/')) throw new Error('Voice unavailable');
      const blob = await response.blob();
      if (request.signal.aborted) return;
      voiceUrl = URL.createObjectURL(blob);
      const audio = $(panel + '-voice-audio');
      audio.src = voiceUrl;
      audio.hidden = false;
      status.textContent = 'Bhashini audio ready.';
      audio.play().catch(() => {
        if (!request.signal.aborted) status.textContent = 'Press play below to hear the regional audio.';
      });
      return;
    } catch {
      if (request.signal.aborted) return;
    }
  }

  const voice = window.speechSynthesis?.getVoices().find(item =>
    item.lang.toLowerCase().split(/[-_]/)[0] === language);
  if (!voice) {
    status.textContent = 'Playback needs a matching device voice or the configured Bhashini service.';
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.onerror = () => {
    if (!request.signal.aborted) status.textContent = 'The device voice could not play the audio.';
  };
  status.textContent = 'Playing with a device voice.';
  window.speechSynthesis.speak(utterance);
}

$('language').addEventListener('change', resetCropAudio);
