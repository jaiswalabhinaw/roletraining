/* RoleBasedTraining.in calculators: one entry per calculator.
   Units: 1 TB = 1000 GB, 1 GB = 8000 megabits (decimal, as used by disks and network links). */
(function (root) {
  var N = function (k, label, def, unit, o) { return Object.assign({ k: k, label: label, type: 'number', def: def, unit: unit || '', min: 0 }, o || {}); };
  var S = function (k, label, opts, def) { return { k: k, label: label, type: 'select', opts: opts.map(function (o) { return { v: String(o[0]), label: o[1] }; }), def: String(def) }; };
  var out = function (label, value, unit, dp) { return { label: label, value: value, unit: unit || '', dp: dp === undefined ? 2 : dp }; };
  var fail = function (m) { throw new Error(m); };
  var up = function (x) { return Math.ceil(x - 1e-9); };
  var POS = { min: 0.0001 }, WHOLE = { min: 1, step: 1 }, WHOLE0 = { min: 0, step: 1 }, PCT = { min: 0, max: 100 }, PCT1 = { min: 1, max: 100 };
  var P = 'Power and cooling', C = 'Capacity and cost', B = 'Backup and DR', W = 'Network and storage', R = 'Compute and SLA', J = 'Salary and career';
  var T = [];
  var add = function (id, slug, group, name, fields, formula, calc, table) { T.push({ id: id, slug: slug, group: group, name: name, fields: fields, formula: formula, calc: calc, table: table }); };

  /* ---------- Power and cooling ---------- */
  add('rack-power', 'rack-power-calculator', P, 'Rack Power Calculator',
    [N('servers', 'Total servers', 100, 'servers', WHOLE), N('watts', 'Power per server (measured)', 450, 'W', POS), N('perRack', 'Servers per rack', 16, 'servers', WHOLE), N('head', 'Planning headroom', 20, '%')],
    'IT load (kW) = servers × watts ÷ 1000\nPlanning load = IT load × (1 + headroom)\nkW per rack = servers per rack × watts ÷ 1000\nRacks = servers ÷ servers per rack, rounded up',
    function (v) { var it = v.servers * v.watts / 1000, f = 1 + v.head / 100, r = v.perRack * v.watts / 1000;
      return [out('kW per rack (planned)', r * f, 'kW'), out('kW per rack (IT load)', r, 'kW'), out('Total IT load', it, 'kW'), out('Total planning load', it * f, 'kW'), out('Racks needed', up(v.servers / v.perRack), 'racks', 0)]; },
    ['watts', [250, 350, 450, 600, 800, 1200], [0, 2, 3]]);
  add('cooling-load', 'data-center-cooling-load-calculator', P, 'Data Center Cooling Load Calculator',
    [N('kw', 'IT load', 100, 'kW', POS), N('loss', 'UPS and distribution losses in the room', 5, '%'), N('people', 'People working in the room', 2, 'people', WHOLE0), N('area', 'Lit floor area', 200, 'sq m'), N('head', 'Design headroom', 20, '%')],
    'Room heat (kW) = IT kW × (1 + losses) + people × 0.1 + area × 0.01\nDesign load = room heat × (1 + headroom)\nTR = kW ÷ 3.517\nBTU/hr = kW × 3412.14\nAssumes 100 W per person and 10 W of lighting per sq m.',
    function (v) { var h = v.kw * (1 + v.loss / 100) + v.people * 0.1 + v.area * 0.01, d = h * (1 + v.head / 100);
      return [out('Cooling needed', d / 3.517, 'TR'), out('Design cooling load', d, 'kW'), out('Design cooling load', d * 3412.14, 'BTU/hr', 0), out('Heat in the room now', h, 'kW')]; },
    ['kw', [10, 25, 50, 100, 250, 500], [0, 1, 2]]);
  add('pue', 'pue-calculator', P, 'PUE Calculator',
    [N('total', 'Total facility power', 150, 'kW', POS), N('it', 'IT equipment power', 100, 'kW', POS), N('target', 'Target PUE', 1.4, '', { min: 1, step: 0.01 }), N('tariff', 'Electricity tariff', 8, '₹/kWh')],
    'PUE = total facility power ÷ IT power\nDCiE = IT power ÷ total power × 100\nYearly saving = (PUE − target PUE) × IT kW × 8760 × tariff',
    function (v) { if (v.total < v.it) fail('Total facility power must be equal to or more than IT power, because it includes IT power.');
      var p = v.total / v.it, s = Math.max(0, (p - v.target) * v.it * 8760);
      return [out('PUE', p, '', 3), out('DCiE', v.it / v.total * 100, '%', 1), out('Overhead power', v.total - v.it, 'kW'), out('Energy saved at target PUE', s, 'kWh/year', 0), out('Money saved at target PUE', s * v.tariff, '₹/year', 0)]; },
    ['total', [120, 130, 140, 150, 170, 200], [0, 1, 2]]);
  add('power-bill', 'data-center-power-cost-calculator', P, 'Data Center Power Cost Calculator',
    [N('kw', 'Average IT load', 100, 'kW', POS), N('pue', 'PUE', 1.6, '', { min: 1, step: 0.01 }), N('tariff', 'Energy tariff', 8, '₹/kWh'), N('demand', 'Demand charge', 0, '₹/kVA/month'), N('pf', 'Power factor', 0.95, '', { min: 0.1, max: 1, step: 0.01 })],
    'Energy per month (kWh) = IT kW × PUE × 730 hours\nEnergy cost = kWh × tariff\nDemand cost = IT kW × PUE ÷ power factor × demand charge\nMonthly bill = energy cost + demand cost',
    function (v) { var f = v.kw * v.pue, k = f * 730, m = k * v.tariff + f / v.pf * v.demand;
      return [out('Monthly power cost', m, '₹', 0), out('Yearly power cost', m * 12, '₹', 0), out('Energy per month', k, 'kWh', 0), out('Cost per IT kW per month', m / v.kw, '₹', 0)]; },
    ['kw', [5, 10, 25, 50, 100, 500], [0, 1, 2]]);
  add('generator', 'generator-sizing-calculator', P, 'Generator Sizing Calculator (DG kVA)',
    [N('kw', 'IT load', 100, 'kW', POS), N('pue', 'PUE', 1.6, '', { min: 1, step: 0.01 }), N('pf', 'Generator power factor', 0.8, '', { min: 0.1, max: 1, step: 0.01 }), N('factor', 'Safety and motor starting factor', 1.25, '×', { min: 1, step: 0.01 }), N('hours', 'Backup hours needed', 24, 'hours'), N('sfc', 'Fuel use', 0.27, 'litre/kWh', { step: 0.01 })],
    'Facility kW = IT kW × PUE\nkVA = facility kW ÷ power factor × safety factor\nStandard size = next step of 50 kVA\nDiesel (litres) = facility kW × hours × litres per kWh',
    function (v) { var f = v.kw * v.pue, k = f / v.pf * v.factor;
      return [out('Generator size to choose', up(k / 50) * 50, 'kVA', 0), out('Calculated size', k, 'kVA', 1), out('Facility load', f, 'kW', 1), out('Diesel needed', f * v.hours * v.sfc, 'litres', 0)]; },
    ['kw', [20, 50, 100, 200, 500, 1000], [2, 1, 0]]);
  add('ups-size', 'ups-sizing-calculator', P, 'UPS Sizing Calculator (kVA)',
    [N('kw', 'IT load', 100, 'kW', POS), N('growth', 'Growth allowance', 20, '%'), N('pf', 'UPS output power factor', 0.9, '', { min: 0.1, max: 1, step: 0.01 }), N('module', 'UPS or module size', 50, 'kVA', POS), N('extra', 'Redundant units', 1, 'units', WHOLE0)],
    'Required kVA = IT kW × (1 + growth) ÷ power factor\nUnits for load (N) = required kVA ÷ unit size, rounded up\nTotal units = N + redundant units\nLoad per unit = required kVA ÷ (total units × unit size)',
    function (v) { var q = v.kw * (1 + v.growth / 100) / v.pf, n = up(q / v.module), t = n + v.extra;
      return [out('Required UPS size', q, 'kVA', 1), out('Units for the load (N)', n, '', 0), out('Total units to install', t, '', 0), out('Installed capacity', t * v.module, 'kVA', 0), out('Load on each unit', q / (t * v.module) * 100, '%', 1)]; },
    ['kw', [5, 10, 20, 50, 100, 200], [0, 1, 2]]);
  add('ups-runtime', 'ups-battery-runtime-calculator', P, 'UPS Battery Runtime Calculator',
    [N('v', 'Battery bank voltage', 384, 'V', POS), N('ah', 'Battery capacity (rated)', 100, 'Ah', POS), N('strings', 'Parallel strings', 2, '', WHOLE), N('load', 'UPS load', 40, 'kW', POS), N('rate', 'Capacity available at this discharge speed', 55, '%', PCT1), N('age', 'Battery health', 80, '%', PCT1), N('eff', 'Inverter efficiency', 94, '%', PCT1)],
    'Rated energy (Wh) = volts × Ah × strings\nUsable energy = rated energy × discharge-rate factor × battery health × inverter efficiency\nRuntime (minutes) = usable Wh ÷ load W × 60',
    function (v) { var e = v.v * v.ah * v.strings, u = e * v.rate / 100 * v.age / 100 * v.eff / 100;
      return [out('Battery runtime', u / (v.load * 1000) * 60, 'minutes', 1), out('Rated energy', e / 1000, 'kWh'), out('Usable energy', u / 1000, 'kWh'), out('Runtime with new batteries', u / (v.age / 100) / (v.load * 1000) * 60, 'minutes', 1)]; },
    ['load', [10, 20, 30, 40, 60, 80], [0, 3]]);
  add('kva', 'kva-to-kw-amps-calculator', P, 'kVA to kW and Amps Calculator',
    [S('from', 'I know the', [['kva', 'kVA'], ['kw', 'kW'], ['a', 'Amps']], 'kva'), N('val', 'Value', 100, '', POS), S('ph', 'Supply', [['3', 'Three phase'], ['1', 'Single phase']], '3'), N('volt', 'Voltage', 415, 'V', POS), N('pf', 'Power factor', 0.9, '', { min: 0.1, max: 1, step: 0.01 })],
    'kW = kVA × power factor\nThree phase: amps = kVA × 1000 ÷ (1.732 × volts)\nSingle phase: amps = kVA × 1000 ÷ volts\nUse line-to-line volts for three phase.',
    function (v) { var m = (v.ph === '3' ? Math.sqrt(3) : 1) * v.volt / 1000, k = v.from === 'kva' ? v.val : v.from === 'kw' ? v.val / v.pf : v.val * m;
      return [out('Apparent power', k, 'kVA'), out('Real power', k * v.pf, 'kW'), out('Current', k / m, 'A', 1), out('Breaker rating at 125%', k / m * 1.25, 'A', 1)]; },
    ['val', [5, 10, 25, 50, 100, 250, 500], [0, 1, 2]]);
  add('server-btu', 'watts-to-btu-calculator', P, 'Watts to BTU Calculator for Servers',
    [N('watts', 'Power per server', 450, 'W', POS), N('count', 'Number of servers', 100, 'servers', WHOLE)],
    'Total watts = watts per server × servers\nBTU/hr = watts × 3.41214\nTR = BTU/hr ÷ 12000',
    function (v) { var w = v.watts * v.count, b = w * 3.41214; return [out('Heat output', b, 'BTU/hr', 0), out('Cooling equivalent', b / 12000, 'TR'), out('Total power', w / 1000, 'kW')]; },
    ['watts', [100, 250, 450, 600, 1000, 2000], [0, 1, 2]]);
  add('airflow', 'cfm-airflow-calculator', P, 'Server Airflow (CFM) Calculator',
    [N('kw', 'Heat load', 10, 'kW', POS), N('dT', 'Air temperature rise', 11, '°C', POS), N('leak', 'Extra air for leakage and bypass', 15, '%')],
    'ΔT in °F = ΔT in °C × 1.8\nCFM = kW × 3412.14 ÷ (1.08 × ΔT °F)\nm³/h = CFM × 1.699\nThe 1.08 factor is for air at sea level.',
    function (v) { var c = v.kw * 3412.14 / (1.08 * v.dT * 1.8), t = c * (1 + v.leak / 100); return [out('Airflow to supply', t, 'CFM', 0), out('Airflow to supply', t * 1.699, 'm³/h', 0), out('Airflow through the servers', c, 'CFM', 0), out('Airflow per kW', c / v.kw, 'CFM/kW', 0)]; },
    ['kw', [3, 5, 8, 10, 15, 20], [2, 0, 1]]);
  add('aisle-dt', 'server-rack-delta-t-calculator', P, 'Server Rack Delta T Calculator',
    [N('kw', 'Rack heat load', 10, 'kW', POS), N('cfm', 'Airflow through the rack', 1600, 'CFM', POS), N('inlet', 'Cold aisle temperature', 22, '°C', { min: -20 })],
    'ΔT °F = kW × 3412.14 ÷ (1.08 × CFM)\nΔT °C = ΔT °F ÷ 1.8\nHot aisle temperature = cold aisle + ΔT',
    function (v) { var f = v.kw * 3412.14 / (1.08 * v.cfm); return [out('Air temperature rise', f / 1.8, '°C', 1), out('Air temperature rise', f, '°F', 1), out('Hot aisle temperature', v.inlet + f / 1.8, '°C', 1)]; },
    ['cfm', [800, 1000, 1200, 1600, 2000, 2500], [0, 1, 2]]);
  add('crac-n1', 'crac-unit-n-plus-1-calculator', P, 'CRAC Unit Calculator (N+1)',
    [N('kw', 'Design cooling load', 300, 'kW', POS), N('unit', 'Sensible capacity per unit', 60, 'kW', POS), N('extra', 'Redundant units', 1, 'units', WHOLE0)],
    'N = load ÷ unit capacity, rounded up\nTotal units = N + redundant units\nLoad per unit = load ÷ (total units × capacity)',
    function (v) { var n = up(v.kw / v.unit), t = n + v.extra; return [out('Units to install', t, '', 0), out('Units for the load (N)', n, '', 0), out('Installed capacity', t * v.unit, 'kW', 0), out('Load on each unit, all running', v.kw / (t * v.unit) * 100, '%', 1)]; },
    ['kw', [50, 100, 200, 300, 500, 1000], [1, 0, 2]]);
  add('chiller', 'chiller-tonnage-calculator', P, 'Chiller Tonnage Calculator',
    [N('kw', 'Heat load', 300, 'kW', POS), N('safety', 'Safety margin', 10, '%'), N('unitTR', 'Chiller size', 100, 'TR', POS), N('extra', 'Redundant chillers', 1, 'units', WHOLE0)],
    'TR = heat kW × (1 + margin) ÷ 3.517\nN = TR ÷ chiller size, rounded up\nTotal chillers = N + redundant chillers',
    function (v) { var t = v.kw * (1 + v.safety / 100) / 3.517, n = up(t / v.unitTR); return [out('Cooling needed', t, 'TR', 1), out('Chillers for the load (N)', n, '', 0), out('Total chillers', n + v.extra, '', 0), out('Installed cooling', (n + v.extra) * v.unitTR, 'TR', 0)]; },
    ['kw', [100, 250, 500, 1000, 2000], [0, 1, 2]]);
  add('free-cooling', 'free-cooling-hours-calculator', P, 'Free Cooling Savings Calculator',
    [N('free', 'Free cooling hours in a year', 2000, 'hours', { min: 0, max: 8760 }), N('comp', 'Compressor power', 60, 'kW', POS), N('part', 'Compressor power saved in those hours', 80, '%', PCT), N('tariff', 'Electricity tariff', 8, '₹/kWh')],
    'Free cooling share = free hours ÷ 8760 × 100\nEnergy saved = compressor kW × free hours × saved share\nMoney saved = energy saved × tariff',
    function (v) { var e = v.comp * v.free * v.part / 100; return [out('Energy saved', e, 'kWh/year', 0), out('Money saved', e * v.tariff, '₹/year', 0), out('Share of the year', v.free / 87.6, '%', 1)]; },
    ['free', [500, 1000, 2000, 4000, 6000], [2, 0, 1]]);
  add('dew-point', 'dew-point-calculator', P, 'Dew Point Calculator',
    [N('t', 'Air temperature', 24, '°C', { min: -40, max: 60 }), N('rh', 'Relative humidity', 50, '%', PCT1), N('surf', 'Coldest surface or water temperature', 14, '°C', { min: -40, max: 60 })],
    'γ = ln(RH ÷ 100) + 17.62 × T ÷ (243.12 + T)\nDew point °C = 243.12 × γ ÷ (17.62 − γ)\nCondensation starts when a surface is at or below the dew point.',
    function (v) { var g = Math.log(v.rh / 100) + 17.62 * v.t / (243.12 + v.t), d = 243.12 * g / (17.62 - g); return [out('Dew point', d, '°C', 1), out('Dew point', d * 1.8 + 32, '°F', 1), out('Gap to the coldest surface', v.surf - d, '°C', 1), out('Condensation on that surface', v.surf > d ? 'No' : 'Yes')]; },
    ['rh', [20, 30, 40, 50, 60, 70, 80], [0, 1]]);
  add('clean-agent', 'fm200-clean-agent-calculator', P, 'FM-200 Clean Agent Calculator',
    [N('vol', 'Protected volume', 300, 'm³', POS), N('conc', 'Design concentration', 7, '%', { min: 1, max: 20 }), N('t', 'Lowest room temperature', 20, '°C', { min: -10, max: 60 }), N('cyl', 'Agent per cylinder', 60, 'kg', POS)],
    'Specific vapour volume s = 0.1269 + 0.000513 × T\nAgent (kg) = volume ÷ s × C ÷ (100 − C)\nCylinders = agent ÷ kg per cylinder, rounded up\nFor HFC-227ea at sea level.',
    function (v) { var k = v.vol / (0.1269 + 0.000513 * v.t) * v.conc / (100 - v.conc); return [out('Agent quantity', k, 'kg', 1), out('Cylinders', up(k / v.cyl), '', 0), out('Agent per cubic metre', k / v.vol, 'kg/m³', 3)]; },
    ['vol', [50, 100, 200, 300, 500, 1000], [0, 1]]);
  add('carbon', 'data-center-carbon-footprint-calculator', P, 'Data Center Carbon Footprint Calculator',
    [N('kw', 'Average IT load', 100, 'kW', POS), N('pue', 'PUE', 1.6, '', { min: 1, step: 0.01 }), N('ef', 'Grid emission factor', 0.71, 'kg CO₂/kWh', { step: 0.01 }), N('ren', 'Renewable energy share', 0, '%', PCT)],
    'Energy per year (kWh) = IT kW × PUE × 8760\nCO₂ (tonnes) = kWh × emission factor × (1 − renewable share) ÷ 1000',
    function (v) { var k = v.kw * v.pue * 8760, c = k * v.ef * (1 - v.ren / 100) / 1000; return [out('Carbon footprint', c, 'tonnes CO₂/year', 1), out('Energy used', k, 'kWh/year', 0), out('Avoided by renewables', k * v.ef * v.ren / 1e5, 'tonnes CO₂/year', 1), out('Per IT kW', c / v.kw, 'tonnes CO₂/year', 2)]; },
    ['kw', [10, 50, 100, 500, 1000], [0, 1]]);

  /* ---------- Capacity and cost ---------- */
  add('rack-density', 'rack-density-calculator', C, 'Rack Density Calculator',
    [N('kw', 'Power per rack', 8, 'kW', POS), N('area', 'Floor area per rack with aisles', 2.5, 'sq m', POS)],
    'kW per sq m = kW per rack ÷ floor area per rack\nW per sq ft = kW per sq m × 1000 ÷ 10.764',
    function (v) { var d = v.kw / v.area; return [out('Power density', d, 'kW/sq m'), out('Power density', d * 1000 / 10.7639, 'W/sq ft', 0), out('Rack class', v.kw < 5 ? 'Low' : v.kw <= 10 ? 'Medium' : v.kw <= 30 ? 'High' : 'Very high')]; },
    ['kw', [3, 5, 8, 10, 20, 40], [0, 1, 2]]);
  add('racks-per-hall', 'racks-per-data-hall-calculator', C, 'Racks per Data Hall Calculator',
    [N('area', 'Hall area', 500, 'sq m', POS), N('usable', 'Area usable for racks and aisles', 80, '%', PCT1), N('foot', 'Floor area per rack with aisles', 2.5, 'sq m', POS), N('hallKw', 'IT power available', 1000, 'kW', POS), N('cool', 'Cooling available', 1100, 'kW', POS), N('kwRack', 'Power per rack', 8, 'kW', POS)],
    'By space = area × usable share ÷ area per rack\nBy power = IT power ÷ kW per rack\nBy cooling = cooling ÷ kW per rack\nRacks possible = the smallest of the three, rounded down',
    function (v) { var a = Math.floor(v.area * v.usable / 100 / v.foot + 1e-9), p = Math.floor(v.hallKw / v.kwRack + 1e-9), c = Math.floor(v.cool / v.kwRack + 1e-9), m = Math.min(a, p, c); return [out('Racks possible', m, 'racks', 0), out('What limits you', m === a ? 'Space' : m === p ? 'Power' : 'Cooling'), out('Racks by space', a, '', 0), out('Racks by power', p, '', 0), out('Racks by cooling', c, '', 0)]; },
    ['kwRack', [3, 5, 8, 10, 15, 20], [0, 1]]);
  add('headroom-growth', 'capacity-growth-calculator', C, 'Capacity Growth Calculator',
    [N('cap', 'Total capacity', 500, 'kW', POS), N('cur', 'Used today', 320, 'kW', POS), N('g', 'Growth per year', 25, '%', { min: 0.1 }), N('trig', 'Start buying at', 80, '% used', PCT1)],
    'Years until full = ln(capacity ÷ used) ÷ ln(1 + growth)\nLoad after n years = used × (1 + growth)ⁿ\nThe unit can be kW, TB, vCPU or anything else.',
    function (v) { if (v.cur > v.cap) fail('Used today is more than the total capacity. Please check the values.'); var l = Math.log(1 + v.g / 100), t = Math.log(v.cap * v.trig / 100 / v.cur) / l; return [out('Years until full', Math.log(v.cap / v.cur) / l, 'years', 1), out('Start buying in', Math.max(0, t), 'years', 1), out('Used today', v.cur / v.cap * 100, '%', 1), out('Load after 1 year', v.cur * (1 + v.g / 100), 'kW', 1), out('Load after 3 years', v.cur * Math.pow(1 + v.g / 100, 3), 'kW', 1)]; },
    ['g', [5, 10, 15, 25, 40, 60], [0, 1]]);
  add('colo', 'colocation-cost-calculator', C, 'Colocation Cost Calculator',
    [N('racks', 'Racks', 10, 'racks', WHOLE), N('rent', 'Space rent per rack', 30000, '₹/month'), N('kw', 'Average power per rack', 5, 'kW', POS), N('pue', 'PUE billed', 1.6, '', { min: 1, step: 0.01 }), N('tariff', 'Power tariff', 9, '₹/kWh'), N('xc', 'Cross connects', 4, '', WHOLE0), N('xcr', 'Price per cross connect', 3000, '₹/month'), N('years', 'Contract length', 3, 'years', POS), N('esc', 'Yearly price increase', 5, '%')],
    'Space = racks × rent\nPower = racks × kW × PUE × 730 × tariff\nMonthly = space + power + cross connects\nContract total = sum of each year, raised by the yearly increase\nPrices shown are examples. Enter your own quote.',
    function (v) { var s = v.racks * v.rent, p = v.racks * v.kw * v.pue * 730 * v.tariff, m = s + p + v.xc * v.xcr, t = 0, y; for (y = 0; y < v.years; y++) t += m * 12 * Math.min(1, v.years - y) * Math.pow(1 + v.esc / 100, y); return [out('Monthly cost', m, '₹', 0), out('Contract total', t, '₹', 0), out('Cost per rack per month', m / v.racks, '₹', 0), out('Power share of the bill', p / m * 100, '%', 1)]; },
    ['racks', [1, 5, 10, 20, 50], [0, 1]]);
  add('tco', 'cloud-vs-on-premise-cost-calculator', C, 'Cloud vs On-Premise Cost Calculator',
    [N('capex', 'On-premise purchase cost', 5000000, '₹'), N('opex', 'On-premise running cost', 100000, '₹/month'), N('cloud', 'Cloud bill', 250000, '₹/month'), N('mig', 'Cloud migration cost', 500000, '₹'), N('g', 'Yearly growth in both monthly costs', 10, '%'), N('years', 'Years to compare', 5, 'years', { min: 1, max: 15, step: 1 })],
    'On-premise total = purchase + monthly running cost over the period\nCloud total = migration + monthly bill over the period\nMonthly costs rise by the growth rate every 12 months\nBreak-even = first month when total cloud cost is higher than on-premise',
    function (v) { var a = v.capex, b = v.mig, be = 0, i, f; for (i = 1; i <= v.years * 12; i++) { f = Math.pow(1 + v.g / 100, Math.floor((i - 1) / 12)); a += v.opex * f; b += v.cloud * f; if (!be && b > a) be = i; } return [out('Cheaper option', a === b ? 'Same cost' : a < b ? 'On-premise' : 'Cloud'), out('Difference', Math.abs(a - b), '₹', 0), out('On-premise total', a, '₹', 0), out('Cloud total', b, '₹', 0), out('On-premise becomes cheaper in', be ? 'Month ' + be : 'Not in this period')]; },
    ['years', [1, 2, 3, 5, 7], [0, 2, 3]]);

  /* ---------- Backup and DR ---------- */
  add('backup-storage', 'backup-storage-calculator', B, 'Backup Storage Calculator',
    [N('full', 'Data to protect', 20, 'TB', POS), N('fulls', 'Full backups kept', 4, 'copies', WHOLE), N('change', 'Daily change rate', 3, '%', PCT), N('incr', 'Daily incrementals kept', 30, 'days', WHOLE0), N('red', 'Compression and dedupe', 2, ': 1', { min: 1, step: 0.1 }), N('g', 'Data growth per year', 20, '%'), N('years', 'Years to plan for', 3, 'years'), N('copies', 'Copies of the backup', 2, 'copies', WHOLE)],
    'Raw = data × full copies + data × change rate × incrementals\nStored = raw ÷ reduction ratio\nAfter growth = stored × (1 + growth)^years\nTotal = after growth × number of copies',
    function (v) { var r = v.full * v.fulls + v.full * v.change / 100 * v.incr, s = r / v.red, g = s * Math.pow(1 + v.g / 100, v.years); return [out('Total storage to buy', g * v.copies, 'TB', 1), out('One copy today', s, 'TB', 1), out('One copy after growth', g, 'TB', 1), out('Before compression', r, 'TB', 1)]; },
    ['full', [1, 5, 10, 20, 50, 100], [3, 1, 0]]);
  add('backup-window', 'backup-window-calculator', B, 'Backup Window Calculator',
    [N('tb', 'Data to back up', 20, 'TB', POS), N('mbps', 'Speed per stream', 200, 'MB/s', POS), N('streams', 'Parallel streams', 4, '', WHOLE), N('win', 'Backup window', 8, 'hours', POS)],
    'Hours = TB × 1,000,000 ÷ (MB/s × streams) ÷ 3600\nSpeed needed = TB × 1,000,000 ÷ (window hours × 3600)',
    function (v) { var h = v.tb * 1e6 / (v.mbps * v.streams) / 3600, q = v.tb * 1e6 / (v.win * 3600); return [out('Backup time', h, 'hours', 1), out('Fits in the window', h <= v.win ? 'Yes' : 'No'), out('Total speed needed', q, 'MB/s', 0), out('Streams needed', up(q / v.mbps), '', 0)]; },
    ['tb', [1, 5, 10, 20, 50], [0, 2, 1]]);
  add('replication-bw', 'replication-bandwidth-calculator', B, 'DR Replication Bandwidth Calculator',
    [N('gb', 'Data changed per day', 500, 'GB', POS), N('win', 'Hours in which it changes', 10, 'hours', { min: 0.1, max: 24 }), N('peak', 'Peak factor', 2, '×', { min: 1, step: 0.1 }), N('red', 'WAN compression', 1.5, ': 1', { min: 1, step: 0.1 }), N('ovh', 'Protocol overhead', 15, '%')],
    'Average Mbps = GB × 8000 ÷ (hours × 3600)\nLink Mbps = average × peak factor ÷ compression × (1 + overhead)',
    function (v) { var a = v.gb * 8000 / (v.win * 3600), l = a * v.peak / v.red * (1 + v.ovh / 100); return [out('Link size needed', l, 'Mbps', 1), out('Average change rate', a, 'Mbps', 1), out('Peak change rate', a * v.peak, 'Mbps', 1), out('Data sent per month', v.gb / v.red * (1 + v.ovh / 100) * 30 / 1000, 'TB', 1)]; },
    ['gb', [50, 100, 250, 500, 1000, 5000], [1, 0]]);
  add('dr-rpo-rto', 'rpo-rto-calculator', B, 'RPO and RTO Calculator',
    [N('interval', 'Time between copies', 10, 'minutes', POS), N('lag', 'Time to send a copy', 3, 'minutes'), N('gb', 'Data to restore', 500, 'GB'), N('rs', 'Restore speed', 1000, 'Mbps', POS), N('decide', 'Time to detect and decide', 30, 'minutes'), N('boot', 'Time to start and test systems', 45, 'minutes'), N('rpo', 'Target RPO', 15, 'minutes', POS), N('rto', 'Target RTO', 240, 'minutes', POS)],
    'Worst data loss (RPO) = time between copies + time to send a copy\nRestore time = GB × 8000 ÷ Mbps ÷ 60\nRecovery time (RTO) = detect and decide + restore + start and test\nFor a live replica, enter 0 GB to restore.',
    function (v) { var p = v.interval + v.lag, r = v.gb * 8000 / v.rs / 60, t = v.decide + r + v.boot; return [out('RPO you can meet', p, 'minutes', 0), out('RPO target', p <= v.rpo ? 'Pass' : 'Fail'), out('RTO you can meet', t, 'minutes', 0), out('RTO target', t <= v.rto ? 'Pass' : 'Fail'), out('Restore time only', r, 'minutes', 1)]; },
    ['gb', [0, 100, 500, 1000, 5000], [4, 2, 3]]);

  /* ---------- Network and storage ---------- */
  var ipNum = function (s) { var p = String(s).trim().split('.'); if (p.length !== 4 || !p.every(function (x) { return /^\d{1,3}$/.test(x) && +x < 256; })) fail('Enter a valid IPv4 address, for example 192.168.1.10.'); return p.reduce(function (a, x) { return a * 256 + +x; }, 0); };
  var ipStr = function (n) { return [16777216, 65536, 256, 1].map(function (d) { return Math.floor(n / d) % 256; }).join('.'); };
  var inNet = function (n, a, b) { var s = Math.pow(2, 32 - b); return Math.floor(n / s) === Math.floor(ipNum(a) / s); };
  var prefixes = []; for (var i = 1; i <= 32; i++) prefixes.push([i, '/' + i + '  (' + ipStr(4294967296 - Math.pow(2, 32 - i)) + ')']);
  add('subnet', 'subnet-calculator', W, 'IP Subnet Calculator (IPv4 CIDR)',
    [{ k: 'ip', label: 'IP address', type: 'text', def: '192.168.1.10', unit: '' }, S('p', 'Prefix or subnet mask', prefixes, 24), S('np', 'Split into smaller subnets of', [[0, 'Do not split']].concat(prefixes), 26)],
    'Addresses in a subnet = 2^(32 − prefix)\nUsable hosts = addresses − 2\nA /31 has 2 usable addresses (point-to-point links) and a /32 has 1\nNumber of smaller subnets = 2^(new prefix − prefix)',
    function (v) { var n = ipNum(v.ip), p = +v.p, z = Math.pow(2, 32 - p), a = Math.floor(n / z) * z, b = a + z - 1, np = +v.np;
      if (np && np < p) fail('The smaller subnet must have a prefix of /' + p + ' or higher.');
      var u = p === 32 ? 1 : p === 31 ? 2 : z - 2, f = p >= 31 ? a : a + 1, l = p >= 31 ? b : b - 1;
      var kind = inNet(n, '10.0.0.0', 8) || inNet(n, '172.16.0.0', 12) || inNet(n, '192.168.0.0', 16) ? 'Private' : inNet(n, '127.0.0.0', 8) ? 'Loopback' : inNet(n, '169.254.0.0', 16) ? 'Link-local' : inNet(n, '100.64.0.0', 10) ? 'Carrier NAT (shared)' : inNet(n, '224.0.0.0', 4) ? 'Multicast' : inNet(n, '240.0.0.0', 4) || inNet(n, '0.0.0.0', 8) ? 'Reserved' : 'Public';
      var o = [out('Usable hosts', u, '', 0), out('Network address', ipStr(a) + '/' + p), out('Broadcast address', p >= 31 ? 'None' : ipStr(b)), out('Host range', ipStr(f) + ' to ' + ipStr(l)), out('Subnet mask', ipStr(4294967296 - z)), out('Wildcard mask', ipStr(z - 1)), out('Address type', kind)];
      if (np) o.push(out('Number of /' + np + ' subnets', Math.pow(2, np - p), '', 0), out('Usable hosts in each /' + np, np === 32 ? 1 : np === 31 ? 2 : Math.pow(2, 32 - np) - 2, '', 0));
      return o; },
    ['p', ['8', '16', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32'], [4, 0, 5]]);
  add('bandwidth', 'bandwidth-calculator', W, 'Bandwidth Calculator for Offices and Links',
    [N('users', 'Users', 200, 'users', WHOLE), N('conc', 'Active at the same time', 40, '%', PCT1), N('per', 'Bandwidth per active user', 2, 'Mbps', POS), N('fixed', 'Other fixed traffic', 20, 'Mbps'), N('ovh', 'Protocol overhead', 10, '%'), N('use', 'Highest link use you allow', 70, '%', PCT1)],
    'Peak traffic = users × active share × Mbps per user + fixed traffic\nWith overhead = peak × (1 + overhead)\nLink to buy = with overhead ÷ highest link use',
    function (v) { var p = v.users * v.conc / 100 * v.per + v.fixed, o = p * (1 + v.ovh / 100), l = o / (v.use / 100), s = [10, 20, 50, 100, 200, 300, 500, 1000, 2000, 5000, 10000, 20000, 40000, 100000].filter(function (x) { return x >= l; })[0]; return [out('Bandwidth to buy', l, 'Mbps', 0), out('Next common link size', s || up(l / 1e5) * 1e5, 'Mbps', 0), out('Peak traffic', p, 'Mbps', 0), out('Peak with overhead', o, 'Mbps', 0)]; },
    ['users', [25, 50, 100, 200, 500, 1000], [2, 0, 1]]);
  var SIZES = { MB: 0.001, GB: 1, TB: 1000, GiB: 1.073741824, TiB: 1099.511627776 };
  var dur = function (s) { if (s < 60) return s.toFixed(1) + ' sec'; s = Math.round(s); var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + ' d ' + h + ' h ' + m + ' min' : h ? h + ' h ' + m + ' min' : m + ' min ' + s % 60 + ' sec'; };
  add('transfer-time', 'data-transfer-time-calculator', W, 'Data Transfer Time Calculator',
    [N('size', 'Data size', 500, '', POS), S('u', 'Size unit', [['MB', 'MB'], ['GB', 'GB'], ['TB', 'TB'], ['GiB', 'GiB'], ['TiB', 'TiB']], 'GB'), N('sp', 'Link speed', 100, '', POS), S('su', 'Speed unit', [['1', 'Mbps'], ['1000', 'Gbps'], ['8', 'MB/s']], '1'), N('eff', 'Real speed compared to rated', 80, '%', PCT1)],
    'Seconds = size in GB × 8000 ÷ (Mbps × real speed share)\n1 byte = 8 bits, so 100 Mbps is 12.5 MB/s at best',
    function (v) { var m = v.sp * v.su, s = v.size * SIZES[v.u] * 8000 / (m * v.eff / 100); return [out('Transfer time', dur(s)), out('Transfer time', s / 3600, 'hours', 2), out('Real speed', m * v.eff / 800, 'MB/s', 1), out('Data moved per day', m * v.eff / 100 * 86400 / 8e6, 'TB', 2)]; },
    ['sp', [10, 50, 100, 300, 1000, 10000], [0, 2, 3]]);
  add('tb-tib', 'tb-to-tib-converter', W, 'TB to TiB Converter',
    [N('val', 'Size', 1, '', POS), S('u', 'Unit', [['1e9', 'GB'], ['1e12', 'TB'], ['1e15', 'PB'], ['1073741824', 'GiB'], ['1099511627776', 'TiB'], ['1125899906842624', 'PiB']], '1e12')],
    '1 TB = 1,000,000,000,000 bytes (disk makers)\n1 TiB = 1,099,511,627,776 bytes (Windows and most storage systems)\nTiB = TB × 0.9095',
    function (v) { var b = v.val * +v.u; return [out('TiB', b / 1099511627776, 'TiB', 4), out('TB', b / 1e12, 'TB', 4), out('GiB', b / 1073741824, 'GiB', 2), out('GB', b / 1e9, 'GB', 2), out('Difference shown on screen', (1 - 1e12 / 1099511627776) * 100, '% at TB level', 2)]; },
    ['val', [1, 2, 4, 8, 10, 16, 20, 100], [0, 2]]);
  add('raid', 'raid-calculator', W, 'RAID Calculator',
    [S('level', 'RAID level', [['0', 'RAID 0'], ['1', 'RAID 1'], ['5', 'RAID 5'], ['6', 'RAID 6'], ['10', 'RAID 10'], ['50', 'RAID 50 (2 groups)'], ['60', 'RAID 60 (2 groups)']], '5'), N('n', 'Disks in the array', 8, 'disks', WHOLE), N('d', 'Size of each disk', 4, 'TB', POS), N('sp', 'Hot spare disks (extra)', 1, 'disks', WHOLE0)],
    'RAID 0 = n × size\nRAID 1 = 1 × size (every disk holds the same data)\nRAID 5 = (n − 1) × size\nRAID 6 = (n − 2) × size\nRAID 10 = n ÷ 2 × size\nRAID 50 = (n − 2) × size, RAID 60 = (n − 4) × size, with 2 groups\nTiB = TB × 0.9095',
    function (v) { var L = v.level, n = v.n, mn = { 0: 2, 1: 2, 5: 3, 6: 4, 10: 4, 50: 6, 60: 8 }[L]; if (n < mn) fail('RAID ' + L + ' needs at least ' + mn + ' disks.'); if (+L >= 10 && n % 2) fail('RAID ' + L + ' needs an even number of disks.');
      var k = { 0: n, 1: 1, 5: n - 1, 6: n - 2, 10: n / 2, 50: n - 2, 60: n - 4 }[L], f = { 0: 'None', 1: (n - 1) + (n > 2 ? ' disks' : ' disk'), 5: '1 disk', 6: '2 disks', 10: '1 disk per pair', 50: '1 disk per group', 60: '2 disks per group' }[L];
      return [out('Usable capacity', k * v.d, 'TB'), out('Shown by the system', k * v.d * 0.9094947, 'TiB'), out('Disks that can fail', f), out('Space efficiency', k / n * 100, '%', 1), out('Lost to protection', (n - k) * v.d, 'TB'), out('Disks to buy', n + v.sp, '', 0)]; },
    ['level', ['0', '1', '5', '6', '10', '50', '60'], [0, 3, 2]]);
  add('iops', 'raid-iops-calculator', W, 'RAID IOPS Calculator',
    [N('disks', 'Disks in the array', 12, 'disks', WHOLE), N('iops', 'IOPS per disk', 150, 'IOPS', POS), N('rw', 'Read share', 70, '%', PCT), S('level', 'RAID level', [['1', 'RAID 0 (write penalty 1)'], ['2', 'RAID 1 or 10 (write penalty 2)'], ['4', 'RAID 5 (write penalty 4)'], ['6', 'RAID 6 (write penalty 6)']], '4'), N('need', 'IOPS your application needs', 1500, 'IOPS', POS), N('kb', 'Block size', 8, 'KB', POS)],
    'Raw IOPS = disks × IOPS per disk\nUsable IOPS = raw ÷ (read share + write share × write penalty)\nDisks needed = needed IOPS × (read share + write share × penalty) ÷ IOPS per disk\nThroughput MB/s = IOPS × block KB ÷ 1000',
    function (v) { var f = v.rw / 100 + (1 - v.rw / 100) * v.level, u = v.disks * v.iops / f; return [out('Usable IOPS', u, 'IOPS', 0), out('Raw IOPS', v.disks * v.iops, 'IOPS', 0), out('Meets the need', u >= v.need ? 'Yes' : 'No'), out('Disks needed', up(v.need * f / v.iops), 'disks', 0), out('Throughput', u * v.kb / 1000, 'MB/s', 1)]; },
    ['level', ['1', '2', '4', '6'], [0, 3, 2]]);
  add('cctv', 'cctv-storage-calculator', W, 'CCTV Storage Calculator',
    [N('cams', 'Cameras', 16, 'cameras', WHOLE), N('mb', 'Bitrate per camera', 4, 'Mbps', POS), N('hrs', 'Recording hours per day', 24, 'hours', { min: 0.1, max: 24 }), N('days', 'Days to keep', 30, 'days', WHOLE), N('mot', 'Time actually recorded', 100, '%', PCT1), N('disk', 'Disk size', 8, 'TB', POS)],
    'GB per camera per day = Mbps × hours × 3600 × recorded share ÷ 8000\nStorage (TB) = GB per day × cameras × days ÷ 1000\nNetwork load = cameras × Mbps',
    function (v) { var g = v.mb * v.hrs * 3600 * v.mot / 100 / 8000, t = g * v.cams * v.days / 1000; return [out('Storage needed', t, 'TB', 2), out('Per camera per day', g, 'GB', 1), out('Data disks (before RAID)', up(t / v.disk), 'disks', 0), out('Network load', v.cams * v.mb, 'Mbps', 0)]; },
    ['cams', [4, 8, 16, 32, 64, 128], [0, 3]]);
  add('cabling', 'structured-cabling-calculator', W, 'Structured Cabling Calculator',
    [N('nodes', 'Network points', 200, 'points', WHOLE), N('run', 'Average cable run', 45, 'm', { min: 1, max: 90 }), N('slack', 'Slack and waste', 10, '%'), N('box', 'Cable per box', 305, 'm', POS), N('pp', 'Ports per patch panel', 24, 'ports', WHOLE)],
    'Cable (m) = points × average run × (1 + slack)\nRuns per box = box length ÷ run with slack, rounded down\nBoxes = points ÷ runs per box, rounded up\nPatch panels = points ÷ ports, rounded up',
    function (v) { var r = v.run * (1 + v.slack / 100), k = Math.floor(v.box / r + 1e-9); if (k < 1) fail('One box is shorter than one cable run. Please check the box length.'); return [out('Cable boxes', up(v.nodes / k), 'boxes', 0), out('Total cable', v.nodes * r, 'm', 0), out('Full runs from one box', k, '', 0), out('Patch panels', up(v.nodes / v.pp), '', 0), out('Patch cords (both ends)', v.nodes * 2, '', 0)]; },
    ['nodes', [24, 48, 100, 200, 500, 1000], [0, 1, 3]]);
  add('fiber-budget', 'fiber-link-budget-calculator', W, 'Fiber Link Budget Calculator',
    [N('tx', 'Transmit power (lowest)', -8.2, 'dBm', { min: -60, max: 30, step: 0.1 }), N('rx', 'Receiver sensitivity', -14.4, 'dBm', { min: -60, max: 30, step: 0.1 }), N('km', 'Fiber length', 10, 'km', POS), N('att', 'Fiber loss', 0.35, 'dB/km', { step: 0.01 }), N('conn', 'Connector pairs', 2, '', WHOLE0), N('cl', 'Loss per connector pair', 0.5, 'dB', { step: 0.05 }), N('sp', 'Splices', 2, '', WHOLE0), N('sl', 'Loss per splice', 0.1, 'dB', { step: 0.05 }), N('mg', 'Safety margin', 1, 'dB', { step: 0.5 })],
    'Power budget = transmit power − receiver sensitivity\nLink loss = km × fiber loss + connectors × loss + splices × loss\nMargin left = budget − loss − safety margin\nThe link works on paper when the margin left is 0 dB or more.',
    function (v) { var b = v.tx - v.rx, l = v.km * v.att + v.conn * v.cl + v.sp * v.sl, m = b - l - v.mg; return [out('Result', m >= -1e-9 ? 'Pass' : 'Fail'), out('Margin left', m, 'dB'), out('Power budget', b, 'dB'), out('Total link loss', l, 'dB'), out('Longest fiber possible', v.att ? Math.max(0, (b - v.mg - v.conn * v.cl - v.sp * v.sl) / v.att) : NaN, 'km', 1)]; },
    ['km', [1, 2, 5, 10, 15, 20], [3, 1, 0]]);

  /* ---------- Compute and SLA ---------- */
  add('vm', 'vm-sizing-calculator', R, 'VM Sizing Calculator (Hosts and vCPU)',
    [N('vms', 'Virtual machines', 100, 'VMs', WHOLE), N('cpu', 'vCPU per VM', 4, 'vCPU', POS), N('ram', 'Memory per VM', 16, 'GB', POS), N('cores', 'Physical cores per host', 64, 'cores', WHOLE), N('hram', 'Memory per host', 768, 'GB', POS), N('ratio', 'vCPU per physical core', 4, ': 1', POS), N('util', 'Highest use of a host', 80, '%', PCT1), N('ha', 'Spare hosts for failure', 1, 'hosts', WHOLE0)],
    'Hosts by CPU = VMs × vCPU ÷ ratio ÷ (cores × highest use)\nHosts by memory = VMs × GB ÷ (host GB × highest use)\nHosts to buy = the larger of the two, rounded up, + spare hosts',
    function (v) { var c = up(v.vms * v.cpu / v.ratio / (v.cores * v.util / 100)), m = up(v.vms * v.ram / (v.hram * v.util / 100)), n = Math.max(c, m); return [out('Hosts to buy', n + v.ha, 'hosts', 0), out('What limits you', c === m ? 'Both equally' : c > m ? 'CPU' : 'Memory'), out('Hosts by CPU', c, '', 0), out('Hosts by memory', m, '', 0), out('Total vCPU', v.vms * v.cpu, 'vCPU', 0), out('Total memory', v.vms * v.ram, 'GB', 0)]; },
    ['vms', [20, 50, 100, 200, 500], [0, 2, 3]]);
  add('sla-uptime', 'uptime-sla-calculator', R, 'Uptime and SLA Calculator',
    [N('up', 'Uptime promised', 99.9, '%', { min: 0, max: 100, step: 0.001 }), N('used', 'Downtime already used this month', 0, 'minutes')],
    'Downtime allowed = (100 − uptime) ÷ 100 × period\nYear = 365 days, month = 30 days',
    function (v) { var f = (100 - v.up) / 100; return [out('Downtime per year', dur(f * 31536000)), out('Downtime per month', dur(f * 2592000)), out('Downtime per week', dur(f * 604800)), out('Downtime per day', dur(f * 86400)), out('Left this month', f * 43200 - v.used, 'minutes', 1), out('SLA this month', f * 43200 - v.used >= -1e-9 ? 'Pass' : 'Fail')]; },
    ['up', [99, 99.5, 99.9, 99.95, 99.99, 99.995, 99.999], [0, 1, 3]]);
  add('availability-chain', 'availability-calculator', R, 'System Availability Calculator',
    [N('a', 'Availability of one unit', 99.9, '%', { min: 0, max: 100, step: 0.001 }), N('n', 'Redundant units in each layer', 2, 'units', WHOLE), N('l', 'Layers in the chain', 3, 'layers', WHOLE)],
    'One layer = 1 − (1 − a)ⁿ, because any one unit is enough\nWhole system = one layer ^ number of layers, because every layer must work\nAssumes that units fail independently.',
    function (v) { var y = 1 - Math.pow(1 - v.a / 100, v.n), s = Math.pow(y, v.l), o = Math.pow(v.a / 100, v.l); return [out('System availability', s * 100, '%', 5), out('Downtime per year', dur((1 - s) * 31536000)), out('Each layer', y * 100, '%', 5), out('Without redundancy', o * 100, '%', 3), out('Downtime without redundancy', dur((1 - o) * 31536000))]; },
    ['n', [1, 2, 3], [0, 1]]);
  add('mtbf', 'mtbf-mttr-calculator', R, 'MTBF and MTTR Calculator',
    [N('hrs', 'Total running time', 8760, 'hours', POS), N('fails', 'Number of failures', 4, '', WHOLE), N('down', 'Total repair time', 10, 'hours')],
    'MTBF = (running time − repair time) ÷ failures\nMTTR = repair time ÷ failures\nAvailability = MTBF ÷ (MTBF + MTTR) × 100',
    function (v) { if (v.down > v.hrs) fail('Repair time cannot be more than the total running time.'); var b = (v.hrs - v.down) / v.fails, r = v.down / v.fails; return [out('MTBF', b, 'hours', 1), out('MTTR', r, 'hours', 2), out('Availability', b / (b + r) * 100, '%', 3), out('Failures per year at this rate', 8760 / (b + r), '', 1)]; },
    ['fails', [1, 2, 4, 6, 12], [0, 1, 2]]);

  root.RBT_TOOLS = T;
  if (typeof module !== 'undefined') module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
