/* CMSC471 Assignment 3: local data, D3 joins, linked views, and explicit assumptions. */
const $ = id => document.getElementById(id);
const money = n => Number.isFinite(n) ? d3.format('$,.0f')(n) : 'No data';
const percent = n => Number.isFinite(n) ? d3.format('.1%')(n) : 'No data';
const colors = {
    home: '#ca583d',
    income: '#29857b'
};
const state = {
    year: null,
    income: 85000,
    down: 20,
    rate: 6.5,
    location: 'national',
    comparisonRate: 3
};
let years, national, locations, features, snapshots;
const tooltip = $('tooltip');

function payment(principal, annualRate) {
    const r = annualRate / 1200;
    return r === 0 ? principal / 360 : principal * r / -Math.expm1(-360 * Math.log1p(r));
}

function supportedPrice(income, down, rate) {
    return income / 12 * .3 / payment(1 - down / 100, rate);
}

function annualHomes(row) {
    const groups = d3.group(Object.entries(row)
        .filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && v.trim() !== '' && Number.isFinite(+v) && +v > 0), ([k]) => +k.slice(0, 4));
    return new Map([...groups].filter(([, values]) => values.length === 12)
        .map(([year, values]) => [year, d3.mean(values, ([, v]) => +v)]));
}

function annualSeries(rows, column) {
    return new Map(d3.rollups(rows.filter(d => d[column]?.trim() && Number.isFinite(+d[column])), v => d3.mean(v, d => +d[column]), d => +d.observation_date.slice(0, 4)));
}

function tip(event, text) {
    tooltip.textContent = text;
    tooltip.hidden = false;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2,
        y = event.clientY || rect.top;
    tooltip.style.left = Math.max(8, Math.min(x + 14, innerWidth - tooltip.offsetWidth - 8)) + 'px';
    tooltip.style.top = Math.max(8, Math.min(y + 14, innerHeight - tooltip.offsetHeight - 8)) + 'px';
}

function hideTip() {
    tooltip.hidden = true;
}

function setYear(year) {
    state.year = +year;
    $('year').value = year;
    render();
}

function lineChart(id, series, format, axisTitle, describe) {
    const W = 1000,
        H = 320,
        m = {
            top: 30,
            right: 24,
            bottom: 40,
            left: 76
        };
    const svg = d3.select('#' + id)
        .selectAll('svg')
        .data([null])
        .join('svg')
        .attr('viewBox', `0 0 ${W} ${H}`)
        .attr('role', 'img')
        .attr('aria-label', describe);
    svg.selectAll('*')
        .remove();
    svg.append('title')
        .text(describe);
    const x = d3.scaleLinear()
        .domain(d3.extent(years))
        .range([m.left, W - m.right]);
    const y = d3.scaleLinear()
        .domain([0, d3.max(series, s => d3.max(s.values, d => d.value)) * 1.1])
        .nice()
        .range([H - m.bottom, m.top]);
    svg.append('g')
        .attr('class', 'axis')
        .attr('transform', `translate(${m.left},0)`)
        .call(d3.axisLeft(y)
            .ticks(5)
            .tickSize(-(W - m.left - m.right))
            .tickFormat(format))
        .call(g => g.selectAll('text')
            .attr('dx', -8));
    svg.append('g')
        .attr('class', 'axis')
        .attr('transform', `translate(0,${H - m.bottom})`)
        .call(d3.axisBottom(x)
            .tickValues(years.filter(v => v % 5 === 0))
            .tickFormat(d3.format('d'))
            .tickSize(0)
            .tickPadding(12));
    svg.append('text')
        .attr('x', m.left)
        .attr('y', 15)
        .attr('fill', '#5e6c68')
        .attr('font-size', 12)
        .text(axisTitle);
    const line = d3.line()
        .defined(d => Number.isFinite(d.value))
        .x(d => x(d.year))
        .y(d => y(d.value));
    series.forEach(s => svg.append('path')
        .datum(s.values)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', 3)
        .attr('stroke-dasharray', s.dashed ? '7 5' : null)
        .attr('d', line));
    svg.append('line')
        .attr('x1', x(state.year))
        .attr('x2', x(state.year))
        .attr('y1', m.top)
        .attr('y2', H - m.bottom)
        .attr('stroke', '#536f61')
        .attr('stroke-dasharray', '4 4');
    series.forEach(s => {
        const d = s.values.find(d => d.year === state.year);
        svg.append('circle')
            .attr('cx', x(d.year))
            .attr('cy', y(d.value))
            .attr('r', 5)
            .attr('fill', s.color)
            .attr('stroke', 'white')
            .attr('stroke-width', 2);
    });
    svg.append('rect')
        .attr('x', m.left)
        .attr('y', m.top)
        .attr('width', W - m.left - m.right)
        .attr('height', H - m.top - m.bottom)
        .attr('fill', 'transparent')
        .on('pointermove', event => {
            const year = Math.max(years[0], Math.min(years.at(-1), Math.round(x.invert(d3.pointer(event, svg.node())[0]))));
            tip(event, year + '\n' + series.map(s => `${s.name}: ${format(s.values.find(d => d.year === year).value)}`)
                .join('\n'));
        })
        .on('pointerleave', hideTip)
        .on('click', event => {
            hideTip();
            setYear(Math.max(years[0], Math.min(years.at(-1), Math.round(x.invert(d3.pointer(event, svg.node())[0])))));
        });
}

function renderCharts() {
    const base = national.get(years[0]),
        selected = national.get(state.year);
    lineChart('growth-chart', [{
            name: 'Home value index',
            color: colors.home,
            values: years.map(year => ({
                year,
                value: national.get(year).home / base.home * 100
            }))
        },
        {
            name: 'Household income index',
            color: colors.income,
            values: years.map(year => ({
                year,
                value: national.get(year).income / base.income * 100
            }))
        }
    ], d3.format('.0f'), `${years[0]} = 100`, `National home value and household income growth, ${years[0]}–${years.at(-1)}. Use the year slider for exact summaries.`);
    $('growth-caption').textContent = `U.S. annual averages · nominal dollars · ${years[0]}–${years.at(-1)} · click the chart to select a year`;
    $('growth-insight').textContent = `From ${years[0]} to ${state.year}, typical home values changed ${percent(selected.home / base.home - 1)}, while median household income changed ${percent(selected.income / base.income - 1)}. A typical home was ${d3.format('.1f')(selected.home / selected.income)} times annual household income in ${state.year}.`;
    lineChart('payment-chart', [{
            name: 'Historical rate payment',
            color: colors.home,
            values: years.map(year => ({
                year,
                value: payment(national.get(year).home * .8, national.get(year).rate)
            }))
        },
        {
            name: `Payment at ${state.comparisonRate}%`,
            color: colors.income,
            dashed: true,
            values: years.map(year => ({
                year,
                value: payment(national.get(year).home * .8, state.comparisonRate)
            }))
        }
    ], d3.format('$,.0f'), 'Monthly principal & interest', `Historical monthly mortgage payments compared with a ${state.comparisonRate}% fixed-rate scenario.`);
    const actual = payment(selected.home * .8, selected.rate),
        scenario = payment(selected.home * .8, state.comparisonRate);
    $('payment-insight').textContent = `In ${state.year}, the average mortgage rate was ${selected.rate.toFixed(2)}%. Financing the typical home at that rate costs ${money(actual)}/month. At ${state.comparisonRate}%, the same loan costs ${money(scenario)}—${money(Math.abs(actual - scenario))} ${scenario < actual ? 'less' : scenario > actual ? 'more' : 'difference'} per month.`;
}
const mapColor = d3.scaleLinear()
    .domain([0, .15, .3, .45, .6])
    .range(['#d9e9df', '#86b4a4', '#edc779', '#cb6749', '#7c302b'])
    .clamp(true);

function renderMap() {
    const W = 650,
        H = 410;
    const svg = d3.select('#map-chart')
        .selectAll('svg')
        .data([null])
        .join('svg')
        .attr('viewBox', `0 0 ${W} ${H}`)
        .attr('role', 'group')
        .attr('aria-label', 'States colored by mortgage payment as a share of your entered income. Select a state or use the location dropdown.');
    const projection = d3.geoAlbersUsa()
        .fitExtent([
            [10, 10],
            [W - 10, H - 10]
        ], {
            type: 'FeatureCollection',
            features: features.filter(d => d.properties.name !== 'Puerto Rico')
        });
    const path = d3.geoPath(projection);
    svg.selectAll('path')
        .data(features.filter(d => d.properties.name !== 'Puerto Rico'), d => d.id)
        .join('path')
        .attr('class', d => 'state' + (state.location === 'state:' + d.properties.name ? ' selected' : ''))
        .attr('d', path)
        .attr('fill', d => {
            const home = locations.get('state:' + d.properties.name)
                ?.values.get(state.year);
            return home ? mapColor(payment(home * (1 - state.down / 100), state.rate) / (state.income / 12)) : '#d9ddda';
        })
        .attr('tabindex', 0)
        .attr('role', 'button')
        .attr('aria-label', d => mapText(d))
        .on('pointermove', (event, d) => tip(event, mapText(d)))
        .on('pointerleave', hideTip)
        .on('focus', (event, d) => tip(event, mapText(d)))
        .on('blur', hideTip)
        .on('click', (event, d) => chooseState(d))
        .on('keydown', (event, d) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                chooseState(d);
            }
            if (event.key === 'Escape') hideTip();
        });
}

function mapText(d) {
    const home = locations.get('state:' + d.properties.name)
        ?.values.get(state.year);
    return `${d.properties.name} · ${state.year}\nTypical home: ${money(home)}\n${home ? percent(payment(home * (1 - state.down / 100), state.rate) / (state.income / 12)) + ' of your income' : 'No complete year of home-value data'}`;
}

function chooseState(d) {
    const key = 'state:' + d.properties.name;
    if (!locations.has(key)) return;
    state.location = key;
    $('location').value = key;
    hideTip();
    renderMap();
    renderBudget();
}

function renderBudget() {
    const location = locations.get(state.location),
        home = location.values.get(state.year),
        supported = supportedPrice(state.income, state.down, state.rate);
    $('result-year').textContent = `${state.year} annual home value · your custom budget`;
    $('home-value').textContent = money(home);
    $('monthly').textContent = home ? money(payment(home * (1 - state.down / 100), state.rate)) : 'No data';
    $('burden').textContent = home ? percent(payment(home * (1 - state.down / 100), state.rate) / (state.income / 12)) : 'No data';
    $('cash').textContent = home ? money(home * state.down / 100) : 'No data';
    $('affordable').textContent = money(supported);
    $('budget-insight').textContent = home ? `${location.name}’s typical home is ${money(Math.abs(home - supported))} ${home > supported ? 'above' : 'below'} the price supported by a 30% principal-and-interest budget. Your assumed rate is ${state.rate.toFixed(1)}%.` : `There are fewer than 12 monthly observations for this location in ${state.year}. Choose another year or location.`;
    const svg = d3.select('#budget-chart')
        .selectAll('svg')
        .data([null])
        .join('svg')
        .attr('viewBox', '0 0 330 105')
        .attr('role', 'img')
        .attr('aria-label', `Typical home ${money(home)}; price at 30% payment budget ${money(supported)}.`);
    const values = [{
        label: 'Typical home',
        value: home || 0,
        color: '#eea58b'
    }, {
        label: 'Your 30% payment budget',
        value: supported,
        color: '#d7e5b4'
    }];
    const x = d3.scaleLinear()
        .domain([0, Math.max(home || 0, supported)])
        .range([0, 330]);
    svg.selectAll('text')
        .data(values)
        .join('text')
        .attr('x', 0)
        .attr('y', (d, i) => 17 + i * 49)
        .attr('fill', '#d5e0d8')
        .attr('font-size', 11)
        .text(d => d.label);
    svg.selectAll('rect')
        .data(values)
        .join('rect')
        .attr('x', 0)
        .attr('y', (d, i) => 25 + i * 49)
        .attr('height', 13)
        .attr('rx', 2)
        .attr('width', d => x(d.value))
        .attr('fill', d => d.color);
}

function render() {
    $('year-label').textContent = state.year;
    d3.select('#presets')
        .selectAll('button')
        .classed('active', d => d === state.year)
        .attr('aria-pressed', d => d === state.year);
    d3.select('#year-comparison')
        .selectAll('article')
        .classed('active', d => d === state.year);
    renderCharts();
    renderMap();
    renderBudget();
}

function renderInputs() {
    $('income-output').textContent = money(state.income);
    $('down-output').textContent = state.down + '%';
    $('rate-output').textContent = state.rate.toFixed(1) + '%';
    renderMap();
    renderBudget();
}
async function init() {
    if (typeof d3 === 'undefined' || typeof topojson === 'undefined') throw new Error('The local visualization libraries could not load.');
    const [metroRows, stateRows, incomeRows, rateRows, topology] = await Promise.all([
        d3.csv('data/Metro_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv'), d3.csv('data/State_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv'), d3.csv('data/MEHOINUSA646N.csv'), d3.csv('data/MORTGAGE30US.csv'), d3.json('data/states-10m.json')
    ]);
    const usRow = metroRows.find(d => d.RegionType === 'country' && d.RegionName === 'United States');
    if (!usRow) throw new Error('The national home-value row is missing.');
    const homes = annualHomes(usRow),
        incomes = annualSeries(incomeRows, 'MEHOINUSA646N'),
        rates = annualSeries(rateRows, 'MORTGAGE30US');
    years = [...homes.keys()].filter(y => incomes.has(y) && rates.has(y))
        .sort(d3.ascending);
    if (!years.length) throw new Error('The files have no shared complete years.');
    national = new Map(years.map(y => [y, {
        home: homes.get(y),
        income: incomes.get(y),
        rate: rates.get(y)
    }]));
    state.year = years.at(-1);
    state.rate = +rates.get(state.year)
        .toFixed(1);
    locations = new Map([
        ['national', {
            name: 'United States',
            type: 'National',
            values: homes
        }]
    ]);
    stateRows.sort((a, b) => d3.ascending(a.RegionName, b.RegionName))
        .forEach(d => locations.set('state:' + d.RegionName, {
            name: d.RegionName,
            type: 'States',
            values: annualHomes(d)
        }));
    metroRows.filter(d => d.RegionType !== 'country')
        .sort((a, b) => d3.ascending(a.RegionName, b.RegionName))
        .forEach(d => locations.set('metro:' + d.RegionID, {
            name: d.RegionName,
            type: 'Metro areas',
            values: annualHomes(d)
        }));
    for (const type of ['National', 'States', 'Metro areas']) {
        const group = document.createElement('optgroup');
        group.label = type;
        for (const [key, d] of locations) {
            if (d.type === type) group.append(new Option(d.name, key));
        }
        $('location')
            .append(group);
    }
    $('location').disabled = false;
    features = topojson.feature(topology, topology.objects.states).features.filter(d => locations.has('state:' + d.properties.name));
    const latest = national.get(state.year),
        first = national.get(years[0]);
    const metrics = [{
        value: money(latest.home),
        label: 'Typical U.S. home value',
        note: `${state.year} annual average`
    }, {
        value: money(latest.income),
        label: 'Median household income',
        note: `${state.year} · before taxes`
    }, {
        value: latest.rate.toFixed(2) + '%',
        label: 'Average 30-year mortgage rate',
        note: `${state.year} weekly observations averaged`
    }];
    d3.select('#hero-stats')
        .selectAll('*')
        .remove();
    const articles = d3.select('#hero-stats')
        .selectAll('article')
        .data(metrics)
        .join('article');
    articles.append('strong')
        .text(d => d.value);
    articles.append('span')
        .text(d => d.label);
    articles.append('small')
        .text(d => d.note);
    $('year').min = years[0];
    $('year').max = years.at(-1);
    $('year').value = state.year;
    $('year').disabled = false;
    $('first-year').textContent = years[0];
    $('last-year').textContent = years.at(-1);
    snapshots = [...new Set([years[0], 2010, 2020, years.at(-1)])].filter(y => national.has(y));
    d3.select('#presets')
        .selectAll('button')
        .data(snapshots)
        .join('button')
        .attr('type', 'button')
        .text(d => d)
        .on('click', (event, d) => setYear(d));
    const cards = d3.select('#year-comparison')
        .selectAll('article')
        .data(snapshots)
        .join('article')
        .attr('class', 'snapshot');
    cards.append('h3')
        .text(d => d);
    cards.each(function(year) {
        const d = national.get(year),
            p = payment(d.home * .8, d.rate),
            dl = d3.select(this)
            .append('dl');
        for (const [label, value, cls] of [
                ['Typical home', money(d.home), ''],
                ['Household income', money(d.income), ''],
                ['Mortgage rate', d.rate.toFixed(2) + '%', ''],
                ['Monthly payment', money(p), ''],
                ['Share of income', percent(p / (d.income / 12)), 'share']
            ]) {
            dl.append('dt')
                .text(label);
            dl.append('dd')
                .attr('class', cls)
                .text(value);
        }
    });
    cards.append('button')
        .attr('type', 'button')
        .text('Explore this year')
        .on('click', (event, d) => setYear(d));
    $('coverage').textContent = `Loaded ${metroRows.length} national/metro records and ${stateRows.length} state records, plus ${incomeRows.length} annual income observations and ${rateRows.length} weekly rate observations. Shared complete national coverage: ${years[0]}–${years.at(-1)}. The first housing year (2000) and final partial housing year are excluded because they have fewer than 12 months. Files are static snapshots supplied for this project.`;
    $('year')
        .addEventListener('input', event => setYear(event.target.value));
    $('comparison-rate')
        .addEventListener('change', event => {
            state.comparisonRate = +event.target.value;
            renderCharts();
        });
    for (const key of ['income', 'down', 'rate']) {
        $(key).value = state[key];
        $(key)
            .addEventListener('input', event => {
                state[key] = +event.target.value;
                renderInputs();
            });
    }
    $('historical-rate')
        .addEventListener('click', () => {
            state.rate = +national.get(state.year).rate.toFixed(1);
            $('rate').value = state.rate;
            renderInputs();
        });
    $('location')
        .addEventListener('change', event => {
            state.location = event.target.value;
            renderMap();
            renderBudget();
        });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') hideTip();
    });
    renderInputs();
    render();
}
init()
    .catch(error => {
        console.error(error);
        $('error').hidden = false;
        $('error').textContent = `Unable to load the visualization. Open this folder through a local web server (such as VS Code Live Server), rather than opening index.html directly. ${error.message}`;
        $('hero-stats').textContent = 'Data could not be loaded. See the message below.';
    });
