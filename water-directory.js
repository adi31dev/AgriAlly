const waterKey = 'agriallyWaterSourcesV1';
const waterTypes = {canal:'Canal / public supply', well:'Well / borewell', pond:'Pond / reservoir', provider:'Water supplier / community'};
const waterAvailability = {unknown:'Availability unconfirmed', available:'Available', seasonal:'Seasonal', unavailable:'Unavailable'};
let editingWaterId;

function readWaterSources() {
  const sources = JSON.parse(localStorage.getItem(waterKey) ?? '[]');
  if (!Array.isArray(sources)) throw new TypeError('Invalid saved sources');
  return sources;
}

function waterFields() {
  return Object.fromEntries(['name','locality','type','availability','phone','notes'].map(key => [key,$('water-entry-'+key)]));
}

function resetWaterForm() {
  editingWaterId = undefined;
  $('water-directory-form').reset();
  $('water-save').textContent = 'Save source';
  $('water-cancel').hidden = true;
  $('water-form-status').textContent = '';
}

function editWaterSource(source) {
  editingWaterId = source.id;
  for (const [key,input] of Object.entries(waterFields())) input.value = source[key];
  $('water-save').textContent = 'Update source';
  $('water-cancel').hidden = false;
  $('water-form-status').textContent = '';
  $('water-entry-name').focus();
}

function saveWaterSource(event) {
  event.preventDefault();
  const source = Object.fromEntries(Object.entries(waterFields()).map(([key,input]) => [key,input.value.trim()]));
  const digits = source.phone.replace(/[^0-9]/g,'');
  if (!source.name || !source.locality) {
    $('water-form-status').textContent = 'Enter a source name and locality.';
    return;
  }
  if (source.phone && (!/^\+?[0-9 ()-]+$/.test(source.phone) || digits.length < 7 || digits.length > 15)) {
    $('water-form-status').textContent = 'Enter a valid contact phone number.';
    return;
  }
  try {
    const sources = readWaterSources();
    const previous = sources.find(item => item.id === editingWaterId);
    if (editingWaterId && !previous) {
      $('water-form-status').textContent = 'This source is no longer available. Cancel editing to add a new source.';
      return;
    }
    source.id = previous?.id ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    source.checked = new Date().toISOString();
    localStorage.setItem(waterKey, JSON.stringify([source,...sources.filter(item => item.id !== source.id)]));
  } catch {
    $('water-form-status').textContent = 'Could not save the water source in this browser.';
    return;
  }
  resetWaterForm();
  $('water-source-type').value = 'all';
  $('water-source-availability').value = 'all';
  $('water-locality').value = '';
  $('water-form-status').textContent = 'Water source saved in this browser.';
  searchWaterSources();
  toast('Water source saved in this browser.');
  updateFarmMetrics();
}

function searchWaterSources(event) {
  event?.preventDefault();
  const list = $('water-source-results');
  const query = $('water-locality').value.trim().toLowerCase();
  const type = $('water-source-type').value;
  const availability = $('water-source-availability').value;
  list.replaceChildren();
  let sources;
  try { sources = readWaterSources(); }
  catch {
    list.textContent = 'Could not load saved water sources.';
    return;
  }
  const matching = sources.filter(source =>
    (type === 'all' || type === source.type) &&
    (availability === 'all' || availability === source.availability) &&
    (!query || (source.name + ' ' + source.locality).toLowerCase().includes(query)));
  if (!matching.length) {
    list.textContent = sources.length ? 'No matching water sources.' : 'No water sources saved yet.';
    return;
  }
  for (const source of matching) {
    const card = document.createElement('article');
    card.className = 'alert water-source-card';
    const detail = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = source.name;
    const locality = document.createElement('p');
    locality.textContent = source.locality;
    const summary = document.createElement('small');
    summary.textContent = waterTypes[source.type] + ' · ' + waterAvailability[source.availability];
    const date = document.createElement('small');
    date.textContent = 'Last updated · ' + new Date(source.checked).toLocaleDateString('en-IN');
    detail.append(title,locality,summary,date);
    if (source.notes) {
      const notes = document.createElement('p');
      notes.className = 'water-source-notes';
      notes.textContent = source.notes;
      detail.append(notes);
    }
    if (source.phone) {
      const link = document.createElement('a');
      link.textContent = 'Call water source';
      link.href = 'tel:' + source.phone.replace(/[^+0-9]/g,'');
      detail.append(link);
    }
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn btn-dark btn-sm';
    edit.textContent = 'Edit source';
    edit.addEventListener('click', () => editWaterSource(source));
    card.append(detail,edit,irrigationButton('Use in irrigation plan','btn btn-sm',() => selectPlanSource(source)));
    list.append(card);
  }
}

$('water-directory-search').addEventListener('submit', searchWaterSources);
for (const id of ['water-locality','water-source-type','water-source-availability']) {
  $(id).addEventListener('input', searchWaterSources);
}
$('water-directory-form').addEventListener('submit', saveWaterSource);
$('water-cancel').addEventListener('click', resetWaterForm);
window.addEventListener('storage', event => {
  if (event.key === waterKey || event.key === null) searchWaterSources();
});
searchWaterSources();
