const irrigationKey = 'agriallyIrrigationPlansV1';
const calculatorFields = ['area','area-unit','bigha-size','target-mm','efficiency','stage'];
let editingPlan;
let selectedPlanSource;

function areaSqM() {
  const area = $('area').valueAsNumber;
  const unit = $('area-unit').value;
  const sizes = {acre:4046.856, hectare:10000, bigha:$('bigha-size').valueAsNumber};
  return area >= 0.01 && sizes[unit] >= 1 ? area * sizes[unit] : 0;
}

function irrigationLitres() {
  const depth = $('target-mm');
  const bigha = $('bigha-size');
  if (!$('area').validity.valid || !depth.validity.valid ||
      ($('area-unit').value === 'bigha' && !bigha.validity.valid)) return 0;
  const litres = Math.round(areaSqM() * depth.valueAsNumber / Number($('efficiency').value));
  return Number.isSafeInteger(litres) && litres > 0 ? litres : 0;
}

function irrigationVolume(litres) {
  return litres.toLocaleString('en-IN') + ' L';
}

function calcWater() {
  $('bigha-field').hidden = $('area-unit').value !== 'bigha';
  const litres = irrigationLitres();
  $('calc-litres').textContent = $('dash-water').textContent = litres ? irrigationVolume(litres) : '— L';
  $('dash-water-note').textContent = 'Calculator estimate per irrigation';
  const area = $('area').value + ' ' + $('area-unit').value;
  $('dash-area').textContent = litres ? area : '—';
  $('calc-detail').textContent = litres
    ? area + ' · ' + $('target-mm').value + ' mm · ' + Math.round(100 * Number($('efficiency').value)) + '% application efficiency.'
    : 'Enter a valid field size and planned irrigation depth.';
}

function readIrrigation() {
  const plans = JSON.parse(localStorage.getItem(irrigationKey) ?? '[]');
  if (!Array.isArray(plans)) throw new TypeError('Invalid plans');
  return plans;
}

function writeIrrigation(plans) {
  localStorage.setItem(irrigationKey, JSON.stringify(plans));
}

function todayForPlanning() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
}

function saveIrrigation(event) {
  event.preventDefault();
  const field = $('irrigation-field').value.trim();
  const date = $('irrigation-date').value;
  const litres = irrigationLitres();
  if (!field || !date || !litres) {
    toast('Enter a field name, date and valid irrigation estimate.');
    return;
  }
  try {
    const plans = readIrrigation();
    const existing = plans.find(plan => plan.id === editingPlan);
    const id = existing?.id ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    const inputs = Object.fromEntries(calculatorFields.map(key => [key,$(key).value]));
    writeIrrigation([{id, field, date, litres, inputs, source:selectedPlanSource, done:existing?.done ?? false}, ...plans.filter(plan => plan.id !== id)]);
    saveFarmState('agriallyPlanSourceDraftV1', null);
    const checklists = readFarmState('agriallyWaterChecksV1');
    if (!existing && checklists.draft) {
      checklists[id] = checklists.draft;
      delete checklists.draft;
      saveFarmState('agriallyWaterChecksV1', checklists);
    }
    editingPlan = id;
    $('irrigation-submit').textContent = 'Update plan';
    $('irrigation-new').hidden = false;
    $('irrigation-status').textContent = 'Plan saved in this browser.';
    renderIrrigation();
    restoreWaterChecks();
    toast('Plan saved in this browser.');
  } catch {
    toast('Could not save the plan in browser storage.');
  }
}

function openIrrigation(plan) {
  editingPlan = plan.id;
  selectedPlanSource = plan.source;
  renderPlanSource();
  restoreWaterChecks();
  $('irrigation-field').value = plan.field;
  $('irrigation-date').value = plan.date;
  for (const id of calculatorFields) $(id).value = plan.inputs[id];
  $('irrigation-submit').textContent = 'Update plan';
  $('irrigation-new').hidden = false;
  $('irrigation-status').textContent = 'Editing ' + plan.field;
  go('soil');
  calcWater();
  $('irrigation-field').focus();
}

function newIrrigation() {
  editingPlan = undefined;
  selectedPlanSource = undefined;
  saveFarmState('agriallyPlanSourceDraftV1', null);
  renderPlanSource();
  restoreWaterChecks();
  $('irrigation-field').value = '';
  $('irrigation-date').value = todayForPlanning();
  $('irrigation-submit').textContent = 'Save plan';
  $('irrigation-new').hidden = true;
  $('irrigation-status').textContent = 'New plan. Review the current estimate before saving.';
  $('irrigation-field').focus();
}

function toggleIrrigation(id) {
  try {
    const plans = readIrrigation();
    const plan = plans.find(item => item.id === id);
    if (!plan) return;
    plan.done = !plan.done;
    writeIrrigation(plans);
    $('irrigation-status').textContent = plan.done ? 'Irrigation marked done.' : 'Irrigation returned to the plan list.';
    renderIrrigation(id);
  } catch {
    toast('Could not update this plan.');
  }
}

function irrigationButton(label, classes, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = classes;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function renderIrrigation(focusId) {
  const list = $('irrigation-list');
  const dashboard = $('dash-irrigation');
  list.replaceChildren();
  dashboard.replaceChildren();
  try {
    const plans = readIrrigation().sort((a,b) => Number(a.done)-Number(b.done) || a.date.localeCompare(b.date));
    const pending = plans.find(plan => !plan.done);
    const today = todayForPlanning();
    if (pending) {
      const label = pending.date < today ? 'Past due · ' : '';
      dashboard.append(irrigationButton(label + pending.field + ' · ' + pending.date + ' · ' + irrigationVolume(pending.litres),
        'text-btn', () => openIrrigation(pending)));
    } else {
      dashboard.textContent = 'No pending irrigation plans.';
    }
    if (!plans.length) list.textContent = 'No saved plans yet.';
    for (const plan of plans) {
      const card = document.createElement('div');
      card.className = 'alert irrigation-card';
      const details = document.createElement('div');
      const title = document.createElement('b');
      title.textContent = plan.field + ' · ' + irrigationVolume(plan.litres);
      const meta = document.createElement('small');
      const status = plan.done ? 'Done' : plan.date < today ? 'Past due' : 'Planned';
      meta.textContent = [plan.date, status, plan.inputs.area + ' ' + plan.inputs['area-unit'],
        plan.inputs['target-mm'] + ' mm', plan.source?.name].filter(Boolean).join(' · ');
      details.append(title, meta);
      const actions = document.createElement('div');
      actions.className = 'irrigation-actions';
      const open = irrigationButton('Open', 'btn btn-dark btn-sm', () => openIrrigation(plan));
      open.setAttribute('aria-label', 'Open irrigation plan for ' + plan.field);
      const done = irrigationButton(plan.done ? 'Mark planned' : 'Mark done', 'btn btn-sm', () => toggleIrrigation(plan.id));
      actions.append(open, done);
      card.append(details, actions);
      list.append(card);
      if (focusId === plan.id) done.focus();
    }
  } catch {
    list.textContent = dashboard.textContent = 'Could not load irrigation plans.';
  }
  if (typeof updateFarmMetrics === 'function') updateFarmMetrics();
}

$('irrigation-date').value = todayForPlanning();
$('irrigation-save').addEventListener('submit', saveIrrigation);
$('irrigation-new').addEventListener('click', newIrrigation);
for (const id of calculatorFields) $(id).addEventListener('input', calcWater);
window.addEventListener('storage', event => {
  if (event.key === irrigationKey || event.key === null) renderIrrigation();
});
calcWater();
renderIrrigation();
