// State
let sessions = JSON.parse(localStorage.getItem('swimtrack_data')) || [];
let chartInstance = null;
let caloriesChartInstance = null;

// DOM Elements
const form = document.getElementById('swimForm');
const totalSessionsEl = document.getElementById('totalSessionsStat');
const totalDistanceEl = document.getElementById('totalDistanceStat');
const entriesTable = document.querySelector('#entriesTable tbody');
const ctx = document.getElementById('distanceChart').getContext('2d');
const ctx2 = document.getElementById('caloriesChart')?.getContext('2d');

const logSwimCard = document.getElementById('logSwimCard');
const uploadZone = document.getElementById('uploadZone');
const csvFileInput = document.getElementById('csvFileInput');
const exportBackupBtn = document.getElementById('exportBackupBtn');
const restoreBackupInput = document.getElementById('restoreBackupInput');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Set today's date as default
    document.getElementById('dateInput').valueAsDate = new Date();
    
    updateDashboard();
    setupEventListeners();
});

function setupEventListeners() {
    form.addEventListener('submit', handleFormSubmit);
    
    // Template Download
    document.getElementById('downloadTemplate').addEventListener('click', (e) => {
        e.preventDefault();
        
        // Build vertical template
        let csvContent = "data:text/csv;charset=utf-8,Heading,Session 1,Session 2\n";
        csvContent += `Date,${new Date().toISOString().split('T')[0]},2023-11-01\n`;
        csvContent += "Distance (m),1500,2000\n";
        csvContent += "Duration (min),30,45\n";
        csvContent += "Calories,400,550\n";
        csvContent += "Avg HR,140,145\n";
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "swim_template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });
    
    // Drag & Drop
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('dragover');
    });
    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('dragover');
    });
    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            parseCSV(e.dataTransfer.files[0]);
        }
    });

    // File Input
    csvFileInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            parseCSV(e.target.files[0]);
        }
    });

    // Clear Data
    const clearBtn = document.getElementById('clearDataBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent card toggle if it was inside
            if (confirm("Are you sure you want to wipe ALL swimming data? This cannot be undone.")) {
                sessions = [];
                saveData();
                updateDashboard();
                alert("Data wiped successfully.");
            }
        });
    }

    // Toggle Expandable Card
    if (logSwimCard) {
        logSwimCard.addEventListener('click', (e) => {
            // Only toggle if clicking the header or the icon, not form elements
            if (!e.target.closest('form')) {
                logSwimCard.classList.toggle('collapsed');
            }
        });
    }
    // Full Backup - Export
    if (exportBackupBtn) {
        exportBackupBtn.addEventListener('click', handleExportBackup);
    }

    // Full Backup - Restore
    if (restoreBackupInput) {
        restoreBackupInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                handleRestoreBackup(e.target.files[0]);
            }
        });
    }
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const date = document.getElementById('dateInput').value;
    const distance = parseFloat(document.getElementById('distanceInput').value);
    const duration = document.getElementById('durationInput').value;
    const calories = document.getElementById('caloriesInput').value;
    const hr = document.getElementById('hrInput').value;

    const session = {
        id: Date.now().toString() + Math.random().toString(36).substring(7),
        date: date,
        distance: distance,
        duration: duration ? parseInt(duration) : null,
        calories: calories ? parseInt(calories) : null,
        heartRate: hr ? parseInt(hr) : null
    };

    sessions.push(session);
    saveData();
    updateDashboard();

    // Reset fields except date
    document.getElementById('distanceInput').value = '';
    document.getElementById('durationInput').value = '';
    document.getElementById('caloriesInput').value = '';
    document.getElementById('hrInput').value = '';
}

function parseCSV(file) {
    Papa.parse(file, {
        header: false,
        skipEmptyLines: true,
        complete: function(results) {
            const rows = results.data;
            if (rows.length < 1) return;

            const colCount = rows[0].length;
            if (colCount < 2) {
                alert("CSV must have at least two columns (Headings in A, Data in B+).");
                return;
            }

            let newEntriesCount = 0;
            const normalize = (val) => val ? val.toLowerCase().trim() : '';

            // Loop through each data column
            for (let col = 1; col < colCount; col++) {
                let rDate, rDistance, rDuration, rCalories, rHR;

                rows.forEach(row => {
                    const heading = normalize(row[0]);
                    const val = row[col] ? row[col].toString().trim() : '';
                    if (!val) return;

                    if (heading.includes('date')) rDate = val;
                    else if (heading.includes('distance')) rDistance = parseFloat(val.replace(/[^\d.-]/g, ''));
                    else if (heading.includes('duration') || heading.includes('time')) rDuration = parseInt(val.replace(/[^\d.-]/g, ''));
                    else if (heading.includes('calorie')) rCalories = parseInt(val.replace(/[^\d.-]/g, ''));
                    else if (heading.includes('heart') || heading.includes('hr') || heading.includes('bpm')) rHR = parseInt(val.replace(/[^\d.-]/g, ''));
                });

                if (rDate && !isNaN(rDistance)) {
                    let d = new Date(rDate);
                    let formattedDate = !isNaN(d) ? d.toISOString().split('T')[0] : rDate;

                    sessions.push({
                        id: Date.now().toString() + Math.random(),
                        date: formattedDate,
                        distance: rDistance,
                        duration: rDuration || null,
                        calories: rCalories || null,
                        heartRate: rHR || null
                    });
                    newEntriesCount++;
                }
            }

            if (newEntriesCount > 0) {
                saveData();
                updateDashboard();
                alert(`Successfully imported ${newEntriesCount} sessions.`);
            } else {
                alert(`No valid swimming data found. Ensure Column A contains headers like 'Date' and 'Distance'.`);
            }
            
            csvFileInput.value = '';
        }
    });
}

function saveData() {
    // Sort by date ascending
    sessions.sort((a, b) => new Date(a.date) - new Date(b.date));
    localStorage.setItem('swimtrack_data', JSON.stringify(sessions));
}

function updateDashboard() {
    updateStats();
    renderChart();
    renderCaloriesChart();
    updateInsights();
    updateBestInsights();
    updateAverageInsights();
}

function renderCaloriesChart() {
    if (!ctx2) return;

    const sortedSessions = [...sessions].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    // Aggregate calories by date: (Total Calories / Total Duration) * 60
    const dailyVolume = {}; 
    sortedSessions.forEach(s => {
        if (s.duration && s.duration > 0 && s.calories) {
            if (!dailyVolume[s.date]) {
                dailyVolume[s.date] = { cal: 0, dur: 0 };
            }
            dailyVolume[s.date].cal += s.calories;
            dailyVolume[s.date].dur += s.duration;
        }
    });

    const labels = Object.keys(dailyVolume).sort((a, b) => new Date(a) - new Date(b));
    const dataPoints = labels.map(date => {
        const { cal, dur } = dailyVolume[date];
        // Calories/Hour = (cal / dur) * 60
        return parseFloat(((cal / dur) * 60).toFixed(0));
    });

    if (caloriesChartInstance) {
        caloriesChartInstance.destroy();
    }
    // Explicitly clear canvas
    ctx2.clearRect(0, 0, ctx2.canvas.width, ctx2.canvas.height);

    // Identify last indices for each year to ensure only one tick per year
    const lastYearIndices = {};
    labels.forEach((l, idx) => {
        const d = new Date(l);
        if (!isNaN(d)) {
            lastYearIndices[d.getFullYear()] = idx;
        }
    });

    const displayLabels = labels.map((l, idx) => {
        const d = new Date(l);
        const year = d.getFullYear();
        return lastYearIndices[year] === idx ? year.toString() : '';
    });

    // Reuse helper for year colors
    const getYearColor = (dateStr) => {
        const year = dateStr.split('-')[0];
        const colors = {
            '2023': '#fee440', '2024': '#ff453a', '2025': '#0077b6', '2026': '#32d74b'
        };
        return colors[year] || '#00f5d4';
    };

    const pointColors = labels.map(l => getYearColor(l));

    // Calculate Linear Regression for Trendline
    let trendData = [];
    if (dataPoints.length > 1) {
        const n = dataPoints.length;
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += dataPoints[i];
            sumXY += i * dataPoints[i];
            sumX2 += i * i;
        }
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        const intercept = (sumY - slope * sumX) / n;
        for (let i = 0; i < n; i++) {
            trendData.push(parseFloat((slope * i + intercept).toFixed(0)));
        }
    }

    const gradient = ctx2.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(0, 245, 212, 0.4)');
    gradient.addColorStop(1, 'rgba(0, 245, 212, 0.05)');

    caloriesChartInstance = new Chart(ctx2, {
        type: 'line',
        data: {
            labels: displayLabels,
            datasets: [
                {
                    label: 'Avg Calories/hr',
                    data: dataPoints,
                    borderColor: '#00f5d4',
                    segment: {
                        borderColor: (ctx) => {
                            const y1 = labels[ctx.p0DataIndex].split('-')[0];
                            const y2 = labels[ctx.p1DataIndex].split('-')[0];
                            return y1 === y2 ? getYearColor(labels[ctx.p0DataIndex]) : 'rgba(255,255,255,0.2)';
                        }
                    },
                    backgroundColor: gradient,
                    borderWidth: 3,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Trendline',
                    data: trendData,
                    borderColor: 'rgba(255, 255, 255, 0.3)',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false,
                    tension: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { bottom: 20 } },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(10, 17, 40, 0.9)',
                    titleColor: (ctx) => getYearColor(labels[ctx.tooltip.dataPoints[0].dataIndex]),
                    callbacks: {
                        title: (items) => labels[items[0].dataIndex]
                    },
                    padding: 12
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        maxRotation: 0,
                        autoSkip: false,
                        color: '#8e95ae',
                        font: { weight: '500' }
                    }
                },
                y: { grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false } }
            }
        }
    });
}

function updateStats() {
    totalSessionsEl.innerText = sessions.length;
    const totalDistance = sessions.reduce((sum, s) => sum + (s.distance || 0), 0);
    totalDistanceEl.innerText = totalDistance.toLocaleString();
}

function updateInsights() {
    const insightsGrid = document.getElementById('insightsGrid');
    if (!insightsGrid || sessions.length < 2) {
        if (insightsGrid && sessions.length === 1) {
            insightsGrid.innerHTML = '<p class="empty-msg">Log your second swim to see performance insights!</p>';
        }
        return;
    }

    // Identify last session (by date, then by creation if dates same)
    const sorted = [...sessions].sort((a, b) => new Date(a.date) - new Date(b.date));
    const last = sorted[sorted.length - 1];
    
    // Calculate global averages (excluding the last session for a "previous vs current" feel? 
    // No, user said "global averages", usually means all-time.)
    const stats = sessions.reduce((acc, s) => {
        if (s.distance) { acc.dist.sum += s.distance; acc.dist.count++; }
        if (s.duration) { acc.dur.sum += s.duration; acc.dur.count++; }
        if (s.calories) { acc.cal.sum += s.calories; acc.cal.count++; }
        if (s.heartRate) { acc.hr.sum += s.heartRate; acc.hr.count++; }
        return acc;
    }, {
        dist: { sum: 0, count: 0 },
        dur: { sum: 0, count: 0 },
        cal: { sum: 0, count: 0 },
        hr: { sum: 0, count: 0 }
    });

    const averages = {
        dist: stats.dist.sum / stats.dist.count,
        dur: stats.dur.sum / stats.dur.count,
        cal: stats.cal.sum / stats.cal.count,
        speed: (stats.dist.sum * 0.06) / stats.dur.sum
    };

    const metrics = [
        { label: 'Speed', val: ((last.distance * 0.06) / last.duration).toFixed(1), avg: averages.speed, unit: 'km/h' },
        { label: 'Distance', val: last.distance, avg: averages.dist, unit: 'm' },
        { label: 'Duration', val: last.duration, avg: averages.dur, unit: 'min' },
        { label: 'Calories', val: last.calories, avg: averages.cal, unit: 'kcal' }
    ];

    insightsGrid.innerHTML = '';
    metrics.forEach(m => {
        if (m.val !== null && m.avg !== null && !isNaN(m.val) && !isNaN(m.avg)) {
            const diff = ((parseFloat(m.val) - m.avg) / m.avg) * 100;
            const isPos = diff >= 0;
            const trendClass = isPos ? 'trend-up' : 'trend-down';
            const arrow = isPos ? '↑' : '↓';
            
            const item = document.createElement('div');
            item.className = 'insight-item';
            item.innerHTML = `
                <div class="insight-label">${m.label}</div>
                <div class="insight-value">
                    ${m.val}${m.unit}
                    <span class="trend ${trendClass}">${arrow} ${Math.abs(diff).toFixed(1)}%</span>
                </div>
            `;
            insightsGrid.appendChild(item);
        }
    });
}

function updateBestInsights() {
    const bestGrid = document.getElementById('bestInsightsGrid');
    if (!bestGrid || sessions.length === 0) return;

    // Find record-holding sessions for each metric
    const records = {
        speed: { val: 0, date: '', session: null },
        dist: { val: 0, date: '', session: null },
        dur: { val: 0, date: '', session: null },
        cal: { val: 0, date: '', session: null }
    };
    
    sessions.forEach(s => {
        // Speed
        if (s.duration && s.duration > 0) {
            const speed = (s.distance * 0.06) / s.duration;
            if (speed > records.speed.val) {
                records.speed.val = speed;
                records.speed.date = s.date;
                records.speed.session = s;
            }
        }
        // Distance
        if (s.distance > records.dist.val) {
            records.dist.val = s.distance;
            records.dist.date = s.date;
            records.dist.session = s;
        }
        // Duration
        if (s.duration > records.dur.val) {
            records.dur.val = s.duration;
            records.dur.date = s.date;
            records.dur.session = s;
        }
        // Calories
        if (s.calories > records.cal.val) {
            records.cal.val = s.calories;
            records.cal.date = s.date;
            records.cal.session = s;
        }
    });

    const stats = sessions.reduce((acc, s) => {
        if (s.distance) { acc.dist.sum += s.distance; acc.dist.count++; }
        if (s.duration) { acc.dur.sum += s.duration; acc.dur.count++; }
        if (s.calories) { acc.cal.sum += s.calories; acc.cal.count++; }
        if (s.heartRate) { acc.hr.sum += s.heartRate; acc.hr.count++; }
        return acc;
    }, {
        dist: { sum: 0, count: 0 }, dur: { sum: 0, count: 0 },
        cal: { sum: 0, count: 0 }, hr: { sum: 0, count: 0 }
    });

    const averages = {
        dist: stats.dist.sum / stats.dist.count,
        dur: stats.dur.sum / stats.dur.count,
        cal: stats.cal.sum / stats.cal.count,
        speed: (stats.dist.sum * 0.06) / stats.dur.sum
    };

    const metrics = [
        { label: 'PB Speed', val: records.speed.val.toFixed(2), date: records.speed.date, avg: averages.speed, unit: 'km/h' },
        { label: 'Longest Distance', val: records.dist.val, date: records.dist.date, avg: averages.dist, unit: 'm' },
        { label: 'Longest Duration', val: records.dur.val, date: records.dur.date, avg: averages.dur, unit: 'min' },
        { label: 'Max Calories', val: records.cal.val, date: records.cal.date, avg: averages.cal, unit: 'kcal' }
    ];

    bestGrid.innerHTML = '';
    metrics.forEach(m => {
        let diffHtml = '';
        if (m.avg) {
            const diff = ((m.val - m.avg) / m.avg) * 100;
            const isPos = diff >= 0;
            const trendClass = isPos ? 'trend-up' : 'trend-down';
            const arrow = isPos ? '↑' : '↓';
            diffHtml = `<span class="trend ${trendClass}">${arrow} ${Math.abs(diff).toFixed(1)}%</span>`;
        }

        const item = document.createElement('div');
        item.className = 'insight-item';
        item.innerHTML = `
            <div class="insight-label">${m.label} (${m.date})</div>
            <div class="insight-value">
                ${m.val}${m.unit}
                ${diffHtml}
            </div>
        `;
        bestGrid.appendChild(item);
    });
}

function updateAverageInsights() {
    const avgGrid = document.getElementById('averagesInsightsGrid');
    if (!avgGrid || sessions.length === 0) return;

    const stats = sessions.reduce((acc, s) => {
        if (s.distance) { acc.dist.sum += s.distance; acc.dist.count++; }
        if (s.duration) { acc.dur.sum += s.duration; acc.dur.count++; }
        if (s.calories) { acc.cal.sum += s.calories; acc.cal.count++; }
        return acc;
    }, {
        dist: { sum: 0, count: 0 }, dur: { sum: 0, count: 0 },
        cal: { sum: 0, count: 0 }
    });

    const averages = [
        { label: 'Avg Speed', val: ((stats.dist.sum * 0.06) / stats.dur.sum).toFixed(2), unit: 'km/h' },
        { label: 'Avg Distance', val: (stats.dist.sum / stats.dist.count).toFixed(0), unit: 'm' },
        { label: 'Avg Duration', val: (stats.dur.sum / stats.dur.count).toFixed(0), unit: 'min' },
        { label: 'Avg Calories', val: (stats.cal.sum / stats.cal.count).toFixed(0), unit: 'kcal' }
    ];

    avgGrid.innerHTML = '';
    averages.forEach(m => {
        if (!isNaN(m.val)) {
            const item = document.createElement('div');
            item.className = 'insight-item';
            item.innerHTML = `
                <div class="insight-label">${m.label}</div>
                <div class="insight-value">${m.val}${m.unit}</div>
            `;
            avgGrid.appendChild(item);
        }
    });
}

// Helper: only show the year label on the last data point of each year
// Returns null for non-year-end points to hide the tick mark entirely
function getYearTick(labels, index) {
    const dateStr = labels[index];
    if (!dateStr) return null;
    const year = dateStr.split('-')[0];

    // Check if the NEXT point belongs to a different year (or this is the last point)
    const nextDateStr = labels[index + 1];
    const nextYear = nextDateStr ? nextDateStr.split('-')[0] : null;

    return nextYear !== year ? year : null;
}

function renderChart() {
    if (!ctx) return;

    const sortedSessions = [...sessions].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    // Aggregate speed by date: (Total Distance / Total Duration)
    const dailyVolume = {}; // { date: { dist, dur } }
    sortedSessions.forEach(s => {
        if (s.duration && s.duration > 0) {
            if (!dailyVolume[s.date]) {
                dailyVolume[s.date] = { dist: 0, dur: 0 };
            }
            dailyVolume[s.date].dist += s.distance;
            dailyVolume[s.date].dur += s.duration;
        }
    });

    const labels = Object.keys(dailyVolume).sort((a, b) => new Date(a) - new Date(b));
    const dataPoints = labels.map(date => {
        const { dist, dur } = dailyVolume[date];
        // Speed (km/h) = (dist/1000) / (dur/60) = (dist * 0.06) / dur
        return parseFloat(((dist * 0.06) / dur).toFixed(2));
    });

    if (chartInstance) {
        chartInstance.destroy();
    }
    // Explicitly clear canvas
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Identify last indices for each year
    const lastYearIndices = {};
    labels.forEach((l, idx) => {
        const d = new Date(l);
        if (!isNaN(d)) {
            lastYearIndices[d.getFullYear()] = idx;
        }
    });

    const displayLabels = labels.map((l, idx) => {
        const d = new Date(l);
        const year = d.getFullYear();
        return lastYearIndices[year] === idx ? year.toString() : '';
    });

    Chart.defaults.color = '#8e95ae';
    Chart.defaults.font.family = 'Inter';

    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(0, 245, 212, 0.4)');
    gradient.addColorStop(1, 'rgba(0, 245, 212, 0.05)');

    // Calculate Linear Regression for Trendline
    let trendData = [];
    if (dataPoints.length > 1) {
        const n = dataPoints.length;
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += dataPoints[i];
            sumXY += i * dataPoints[i];
            sumX2 += i * i;
        }
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        const intercept = (sumY - slope * sumX) / n;
        
        for (let i = 0; i < n; i++) {
            trendData.push(parseFloat((slope * i + intercept).toFixed(2)));
        }
    }

    // Year color mapping
    const getYearColor = (dateStr) => {
        const year = dateStr.split('-')[0];
        const colors = {
            '2023': '#fee440', // Yellow
            '2024': '#ff453a', // Red
            '2025': '#0077b6', // Blue
            '2026': '#32d74b', // Green
        };
        return colors[year] || '#00f5d4'; // Default Aqua
    };

    const pointColors = labels.map(l => getYearColor(l));

    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: displayLabels,
            datasets: [
                {
                    label: 'Avg Speed (km/h)',
                    data: dataPoints,
                    borderColor: '#00f5d4',
                    segment: {
                        borderColor: (ctx) => {
                            const year1 = labels[ctx.p0DataIndex].split('-')[0];
                            const year2 = labels[ctx.p1DataIndex].split('-')[0];
                            return year1 === year2 ? getYearColor(labels[ctx.p0DataIndex]) : 'rgba(255,255,255,0.2)';
                        }
                    },
                    backgroundColor: gradient,
                    borderWidth: 3,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    fill: true,
                    tension: 0.4,
                    zIndex: 2
                },
                {
                    label: 'Trendline',
                    data: trendData,
                    borderColor: 'rgba(255, 255, 255, 0.3)',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false,
                    tension: 0,
                    zIndex: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { bottom: 20 } },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(10, 17, 40, 0.9)',
                    titleColor: (ctx) => getYearColor(labels[ctx.tooltip.dataPoints[0].dataIndex]),
                    callbacks: {
                        title: (items) => labels[items[0].dataIndex]
                    },
                    bodyColor: '#fff',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 12
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        maxRotation: 0,
                        autoSkip: false,
                        color: '#8e95ae',
                        font: { weight: '500' }
                    }
                },
                y: {
                    min: 1.5,
                    grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false }
                }
            }
        }
    });
}

function handleExportBackup() {
    if (sessions.length === 0) {
        alert("No data to export.");
        return;
    }

    const dataStr = JSON.stringify(sessions, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `swimtrack_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function handleRestoreBackup(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (!Array.isArray(imported)) throw new Error("Invalid format");

            if (confirm(`This will REPLACE all current data with ${imported.length} sessions from the backup. Continue?`)) {
                sessions = imported;
                saveData();
                updateDashboard();
                alert("Backup restored successfully!");
            }
        } catch (err) {
            alert("Error restoring backup: Please ensure the file is a valid SwimTrack backup (.json)");
            console.error(err);
        }
        restoreBackupInput.value = '';
    };
    reader.readAsText(file);
}
