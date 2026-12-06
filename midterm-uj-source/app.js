'use strict';

// Electoral votes use 2020 census allocations. Margins are illustrative scenario inputs.
const states = {
  Alabama: [9,-25], Alaska: [3,-12], Arizona: [11,-3], Arkansas: [6,-28],
  California: [54,21], Colorado: [10,11], Connecticut: [7,14], Delaware: [3,14],
  'District of Columbia': [3,80], Florida: [30,-10], Georgia: [16,-2], Hawaii: [4,23],
  Idaho: [4,-31], Illinois: [19,12], Indiana: [11,-19], Iowa: [6,-12],
  Kansas: [6,-15], Kentucky: [8,-26], Louisiana: [8,-20], Maine: [4,6],
  Maryland: [10,28], Massachusetts: [11,26], Michigan: [15,-1], Minnesota: [10,4],
  Mississippi: [6,-20], Missouri: [10,-18], Montana: [4,-19], Nebraska: [5,-20],
  Nevada: [6,-2], 'New Hampshire': [4,3], 'New Jersey': [14,7], 'New Mexico': [5,6],
  'New York': [28,13], 'North Carolina': [16,-3], 'North Dakota': [3,-32],
  Ohio: [17,-10], Oklahoma: [7,-32], Oregon: [8,12], Pennsylvania: [19,-1],
  'Rhode Island': [4,14], 'South Carolina': [9,-17], 'South Dakota': [3,-28],
  Tennessee: [11,-25], Texas: [40,-11], Utah: [6,-22], Vermont: [3,31],
  Virginia: [13,5], Washington: [12,18], 'West Virginia': [4,-40],
  Wisconsin: [10,0], Wyoming: [3,-42],
};
const districtOffsets = { Maine: [9,-9], Nebraska: [9,27,-36] };
const parties = { DEM: 'Democratic', REP: 'Republican' };
const fields = {
  DEM: [
    { name: 'Jon Ossoff' },
    { name: 'Alexandria Ocasio-Cortez' },
    { name: 'Gavin Newsom' },
    { name: 'Pete Buttigieg' },
  ],
  REP: [
    { name: 'JD Vance' },
    { name: 'Marco Rubio' },
    { name: 'Ron DeSantis' },
    { name: 'Tucker Carlson' },
  ],
};
const races = Object.entries(states).map(([name, [electors, margin]]) => ({ name, electors, margin }));

const get = id => document.getElementById(id);
const map = get('map');
const picker = get('race');
const next = get('next');
const reset = get('reset');
const paths = new Map();
let phase = 'primary';
let selected = races.find(race => race.name === 'Arizona');
let countTimer;
let countTick = 0;
const countLength = 28;
const pollForm = get('poll-form');
const pollInput = get('poll-input');

const closingWaves = [
  ['Indiana', 'Kentucky', 'Georgia', 'South Carolina', 'Vermont', 'Virginia'],
  ['Ohio', 'North Carolina', 'West Virginia', 'Florida', 'Pennsylvania', 'Michigan'],
  ['Alabama', 'Connecticut', 'Delaware', 'District of Columbia', 'Illinois', 'Maine',
    'Maryland', 'Massachusetts', 'Mississippi', 'Missouri', 'New Hampshire', 'New Jersey',
    'Oklahoma', 'Rhode Island', 'Tennessee', 'Arkansas'],
  ['Arizona', 'Colorado', 'Iowa', 'Kansas', 'Louisiana', 'Minnesota', 'Nebraska',
    'New Mexico', 'New York', 'North Dakota', 'South Dakota', 'Texas', 'Wisconsin', 'Wyoming'],
  ['Montana', 'Nevada', 'Utah'],
  ['California', 'Idaho', 'Oregon', 'Washington'],
  ['Alaska', 'Hawaii'],
];
const waveByState = new Map(closingWaves.flatMap((states, index) =>
  states.map(state => [state, index])));
const clampShare = share => Math.min(99, Math.max(1, share));

function variation(scale) {
  return (Math.random() + Math.random() - 1) * scale;
}

let nominationResults;

function runPrimaries() {
  nominationResults = {};
  for (const [party, candidates] of Object.entries(fields)) {
    const momentum = candidates.map(() => variation(7));
    const totals = candidates.map(() => 0);
    for (const race of races) {
      const weights = candidates.map((_, index) => 30 + momentum[index] + variation(18));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      race.primaries ||= {};
      race.primaries[party] = candidates.map((candidate, index) => {
        const share = 100 * weights[index] / total;
        totals[index] += race.electors * share / 100;
        return { ...candidate, share };
      }).sort((a, b) => b.share - a.share);
    }
    nominationResults[party] = candidates.map((candidate, index) => ({
      ...candidate, party, share: 100 * totals[index] / 538,
    })).sort((a, b) => b.share - a.share);
  }
  for (const race of races) {
    race.poll = Math.round(clampShare(50 + race.margin / 2 + variation(3)) * 10) / 10;
  }
  phase = 'nominees';
  renderPrimaryChart();
  const slide = get('general-slide');
  slide.hidden = false;
  slide.classList.remove('slide-in');
  void slide.offsetWidth;
  slide.classList.add('slide-in');
}

function runGeneral() {
  clearInterval(countTimer);
  countTick = 0;
  const swing = variation(10);
  for (const race of races) {
    const share = clampShare(race.poll + (swing + variation(12)) / 2);
    const districts = districtOffsets[race.name] || [];
    race.count = {
      share,
      poll: race.poll,
      bias: variation(Math.min(14, share, 100 - share)),
      wave: waveByState.get(race.name) ?? 0,
      districts: districts.filter(offset => (share - 50) * 2 + offset + variation(5) >= 0).length,
    };
  }
  phase = 'counting';
  get('poll-message').textContent = '';
  countTimer = setInterval(() => advanceCount(countTick + 1), 330);
}

function advanceCount(tick) {
  countTick = tick;
  const restoreFocus = countTick >= countLength && document.activeElement === get('finish');
  if (countTick >= countLength) {
    clearInterval(countTimer);
    phase = 'general';
  }
  render();
  if (restoreFocus) next.focus();
}

function returns(race) {
  const count = race.count;
  const progress = Math.min(1, Math.max(0, (countTick - count.wave * 2) / 16));
  // Report a curved cumulative count with nonnegative votes in every batch.
  const demShare = count.share + count.bias * (1 - progress);
  const countedMargin = Math.abs(2 * demShare - 100) * progress;
  const called = progress === 1 || countedMargin > (1 - progress) * 100;
  const winner = called ? (demShare >= 50 ? 'DEM' : 'REP') : null;
  const districtCount = districtOffsets[race.name]?.length || 0;
  const statewide = race.electors - districtCount;
  return {
    progress, demShare, winner,
    dem: (winner === 'DEM' ? statewide : 0) + (progress === 1 ? count.districts : 0),
    rep: (winner === 'REP' ? statewide : 0) + (progress === 1 ? districtCount - count.districts : 0),
  };
}

function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

function showResults(panel, candidates, party, winnerLabel) {
  const list = add(panel, 'ul', '');
  candidates.forEach((candidate, index) => {
    const result = candidate.share === undefined ? '' :
      ' · ' + candidate.share.toFixed(1) + '%' + (index === 0 && winnerLabel ? ' · ' + winnerLabel : '');
    const row = add(list, 'li', candidate.name + (candidate.party ? ' (' + candidate.party + ')' : '') + result);
    row.className = (party || candidate.party) === 'DEM' ? 'dem' : 'rep';
    if (candidate.share !== undefined) {
      const bar = add(row, 'progress', '');
      bar.className = 'bar';
      bar.max = 100;
      bar.value = candidate.share;
      bar.setAttribute('aria-label', candidate.name + ' vote share');
    }
  });
}

function renderPrimaryChart() {
  const chart = get('primary-chart');
  chart.replaceChildren();
  for (const [party, name] of Object.entries(parties)) {
    const card = add(chart, 'section', '');
    card.className = 'primary-card ' + party.toLowerCase();
    if (phase !== 'primary') add(card, 'p', 'Nominee · ' + nominationResults[party][0].name).className = 'eyebrow';
    add(card, 'h3', name + ' primary');
    showResults(card, phase === 'primary' ? fields[party] : nominationResults[party], party, 'Nominated');
  }
}

function matchup(demShare) {
  return [
    { ...nominationResults.DEM[0], share: demShare },
    { ...nominationResults.REP[0], share: 100 - demShare },
  ];
}

function render() {
  const setup = phase === 'primary';
  const counting = phase === 'counting';
  const complete = phase === 'general';
  const showingReturns = counting || complete;
  get('phase').textContent = setup ? 'Stage 1 of 2' : 'Stage 2 of 2';
  get('stage').textContent = setup ? 'Primaries' : showingReturns ? 'Election night' : 'Presidential matchup';
  get('status').textContent = setup ? 'Explore eight contenders from Polymarket’s presidential winner market.' :
    showingReturns ? (complete ? 'Counting complete.' : 'Simulated votes are coming in across the country.') :
    'The nominees are in. Explore or edit their simulated state polls before election night.';
  next.textContent = setup ? 'Run primaries' : counting ? 'Counting votes…' :
    complete ? 'Rerun election night' : 'Start election night';
  next.disabled = counting;
  get('finish').hidden = !counting;
  reset.disabled = setup;
  get('general-slide').hidden = setup;
  pollForm.hidden = setup || counting;
  picker.value = selected.name;

  let democratic = 0;
  let republican = 0;
  let calls = 0;
  for (const race of races) {
    const result = showingReturns ? returns(race) : null;
    if (result) {
      democratic += result.dem;
      republican += result.rep;
      if (result.winner) calls++;
    }
    const path = paths.get(race.name);
    if (!path) continue;
    path.setAttribute('class', ['scheduled', result?.winner, result?.progress > 0 && !result.winner && 'reporting',
      selected === race && 'selected'].filter(Boolean).join(' '));
    path.setAttribute('aria-pressed', String(selected === race));
    path.setAttribute('aria-label', race.name +
      (result?.winner ? ', called for ' + parties[result.winner] : result ? ', ' + Math.floor(result.progress * 100) + '% counted' : ''));
  }

  for (const key of document.querySelectorAll('.legend > .dem, .legend > .rep')) key.hidden = !showingReturns;
  const score = get('score');
  score.hidden = !showingReturns;
  get('electoral-bar').hidden = !showingReturns;
  score.replaceChildren();
  if (showingReturns) {
    const remaining = 538 - democratic - republican;
    add(score, 'span', nominationResults.DEM[0].name + ' · ' + democratic).className = 'dem';
    add(score, 'span', nominationResults.REP[0].name + ' · ' + republican).className = 'rep';
    add(score, 'span', remaining + ' electoral votes uncalled · ' + calls + '/51 statewide calls');
    if (democratic >= 270 || republican >= 270) {
      add(score, 'strong', (democratic >= 270 ? nominationResults.DEM[0] : nominationResults.REP[0]).name + ' wins');
    } else if (complete) {
      add(score, 'strong', '269–269 · No electoral majority');
    }
    for (const [id, votes] of [['dem-segment', democratic], ['rep-segment', republican], ['uncalled-segment', remaining]]) {
      get(id).style.width = (100 * votes / 538) + '%';
    }
  }

  const panel = get('details');
  panel.replaceChildren();
  if (setup) return;
  add(panel, 'h3', selected.name + ' · ' + selected.electors + ' EV');
  add(panel, 'h4', showingReturns ? 'Poll used for this count' : 'Pre-election poll');
  showResults(panel, matchup(selected.count && showingReturns ? selected.count.poll : selected.poll));
  if (showingReturns) {
    const result = returns(selected);
    add(panel, 'h4', 'Votes counted · ' + Math.floor(result.progress * 100) + '%');
    if (result.progress) {
      const leaders = matchup(result.demShare).sort((a, b) => b.share - a.share);
      showResults(panel, leaders, null, result.winner ? 'Race called' : '');
      if (result.winner) {
        add(panel, 'p', result.dem + ' Democratic / ' + result.rep + ' Republican electoral votes');
      }
    } else {
      add(panel, 'p', 'Waiting for returns.');
    }
  }
}

function selectRace(race) {
  selected = race;
  pollInput.value = selected.poll ?? '';
  get('poll-message').textContent = '';
  render();
}

async function loadMap() {
  const response = await fetch('map.json');
  if (!response.ok) throw new Error('Map request failed');
  const geometry = await response.json();
  for (const state of geometry) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', state.path);
    const race = races.find(item => item.name === state.name);
    if (race) {
      paths.set(state.name, path);
      path.setAttribute('role', 'button');
      path.setAttribute('tabindex', '0');
      path.addEventListener('click', () => selectRace(race));
      path.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        selectRace(race);
      });
    } else {
      path.setAttribute('aria-hidden', 'true');
    }
    map.append(path);
  }
}

for (const race of races) add(picker, 'option', race.name);
picker.addEventListener('change', () => selectRace(races.find(race => race.name === picker.value)));
next.addEventListener('click', () => {
  if (phase === 'primary') {
    runPrimaries();
    pollInput.value = selected.poll;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      get('general-slide').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } else {
    runGeneral();
    get('finish').hidden = false;
    get('finish').focus();
  }
  render();
});

pollForm.addEventListener('submit', event => {
  event.preventDefault();
  if (phase !== 'nominees' && phase !== 'general') return;
  selected.poll = pollInput.valueAsNumber;
  get('poll-message').textContent = phase === 'general' ? 'Saved for the next run.' : 'Poll updated.';
  render();
});

get('finish').addEventListener('click', () => {
  advanceCount(countLength);
  next.focus();
});

reset.addEventListener('click', () => {
  clearInterval(countTimer);
  phase = 'primary';
  for (const race of races) {
    delete race.primaries;
    delete race.poll;
    delete race.count;
  }
  renderPrimaryChart();
  render();
  next.focus();
});

renderPrimaryChart();
render();
loadMap().then(render).catch(() => {
  map.hidden = true;
  add(map.parentElement, 'p', 'The map could not load. Use the state menu to explore races.');
});
