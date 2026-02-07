// static/dashboard.js

let chart, rmsChart, dbChart;

// Render anomaly chart
function renderChart() {
  const ctx = document.getElementById('anomalyChart').getContext('2d');
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Anomaly Confidence',
        data: [],
        borderColor: '#ff7f11',
        backgroundColor: 'rgba(255,127,17,0.2)',
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true }
      }
    }
  });
}

// Render RMS and dB charts
function renderSignalCharts() {
  const rmsCtx = document.getElementById("rmsChart").getContext("2d");
  const dbCtx = document.getElementById("dbChart").getContext("2d");

  rmsChart = new Chart(rmsCtx, {
    type: 'line',
    data: { labels: [], datasets: [{ label: 'RMS', data: [], borderColor: '#0077b6' }] },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });

  dbChart = new Chart(dbCtx, {
    type: 'line',
    data: { labels: [], datasets: [{ label: 'dB', data: [], borderColor: '#d62828' }] },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

// Update anomaly chart
function updateChart(data) {
  const recent = data.slice(-50);
  chart.data.labels = recent.map(f => f.timestamp.split(' ')[1]);
  chart.data.datasets[0].data = recent.map(f => f.confidence);
  chart.update();
}

// Update RMS and dB charts
function updateSignalCharts(data) {
  const ts = new Date().toLocaleTimeString();
  rmsChart.data.labels.push(ts);
  dbChart.data.labels.push(ts);
  rmsChart.data.datasets[0].data.push(data.rms);
  dbChart.data.datasets[0].data.push(data.db);
  rmsChart.update();
  dbChart.update();
}

// Update sensor panel
function updateSensorPanel(data) {
  document.getElementById("accel").innerText = `Accel: ${data.accel}`;
  document.getElementById("gyro").innerText = `Gyro: ${data.gyro}`;
  document.getElementById("rms").innerText = `RMS: ${data.rms}`;
  document.getElementById("db").innerText = `dB: ${data.db}`;
}

async function updateWeather() {
    try {
        const res = await fetch('weather.json', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        document.getElementById('weatherMetar').textContent = data.metar || 'N/A';
        document.getElementById('weatherEmotion').textContent = data.emotion || 'N/A';
        document.getElementById('weatherUpdated').textContent = data.updated || 'N/A';
    } catch (err) {
        console.error('Weather update failed:', err);
        document.getElementById('weatherMetar').textContent = '[error]';
        document.getElementById('weatherEmotion').textContent = '[error]';
        document.getElementById('weatherUpdated').textContent = '[error]';
    }
}

// Initial load
updateWeather();

// Refresh every minute
setInterval(updateWeather, 60000);

// Fetch and render flags
async function fetchFlags() {
  const res = await fetch('/feed');
  const data = await res.json();
  const list = document.getElementById('flag-list');
  list.innerHTML = '';

  data.slice(-50).reverse().forEach(flag => {
    const li = document.createElement('li');
    li.textContent = `${flag.timestamp} | ${flag.class} (${flag.confidence}) | ${flag.source}`;

    // Tooltip content
    li.title = `UID: ${flag.uid}\nEvent: ${flag.event}\nConfidence: ${flag.confidence}`;

    // Voice narration on hover
    li.onmouseenter = () => {
      fetch("/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `${flag.event} at ${flag.timestamp}` })
      });
    };

    // Expandable thumbnail link
    if (flag.details?.thumbs?.length > 5) {
      const expandLink = document.createElement("a");
      expandLink.textContent = " [+] Expand thumbnails";
      expandLink.href = `/thumbs/${flag.uid}`;
      expandLink.target = "_blank";
      expandLink.style.marginLeft = "10px";
      li.appendChild(expandLink);
    }

    list.appendChild(li);
  });

  updateChart(data);
}

// Fetch doctrine
async function fetchDoctrine() {
  const res = await fetch('/Shell.jsonc');
  const text = await res.text();
  document.getElementById('doctrine-json').textContent = text;
}

// WebSocket for sensor stream
const sensorSocket = new WebSocket("ws://localhost:8001/sensor_stream");

sensorSocket.onmessage = function(event) {
  const data = JSON.parse(event.data);
  updateSensorPanel(data);
  updateSignalCharts(data);
};

// Initial render
renderChart();
renderSignalCharts();
fetchFlags();
fetchDoctrine();

// Interval refresh
setInterval(fetchFlags, 5000);

