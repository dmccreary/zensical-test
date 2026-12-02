// Zensical Fleet Migration Status — horizontal bar chart
// CANVAS_HEIGHT: 300

document.addEventListener('DOMContentLoaded', function () {

  const container = document.querySelector('main');

  const CATEGORIES = [
    { label: 'Conversion Complete - No Errors', count: 90, color: 'rgba(40,160,90,0.85)', border: 'rgb(25,130,70)' },
    { label: 'Conversion Complete - Open Issues', count: 40, color: 'rgba(230,150,30,0.85)', border: 'rgb(190,120,15)' },
    { label: 'Conversion Failed', count: 2, color: 'rgba(210,60,60,0.85)', border: 'rgb(170,35,35)' },
  ];

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'font-family: sans-serif; background: #f8faff; padding: 10px; max-width: 100%;';
  container.appendChild(wrapper);

  const title = document.createElement('h2');
  title.textContent = 'Zensical Fleet Migration Status';
  title.style.cssText = 'text-align:center; color:#1a3a6c; margin:4px 0 2px; font-size:18px;';
  wrapper.appendChild(title);

  const subtitle = document.createElement('p');
  subtitle.textContent = `${CATEGORIES.reduce((s, c) => s + c.count, 0)} repositories migrated to Zensical`;
  subtitle.style.cssText = 'text-align:center; color:#666; font-size:12px; margin:0 0 10px;';
  wrapper.appendChild(subtitle);

  const chartCanvas = document.createElement('canvas');
  chartCanvas.id = 'statusChart';
  chartCanvas.style.cssText = 'max-height:220px; display:block; width:100%;';
  wrapper.appendChild(chartCanvas);

  // Draws each bar's count at the end of the bar. afterDatasetsDraw (not
  // afterDraw) so the count never paints on top of a tooltip.
  const dataLabelPlugin = {
    id: 'dataLabel',
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      chart.getDatasetMeta(0).data.forEach((bar, i) => {
        const value = chart.data.datasets[0].data[i];
        ctx.save();
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#222';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(value), bar.x + 8, bar.y);
        ctx.restore();
      });
    }
  };

  const ctx = chartCanvas.getContext('2d');
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: CATEGORIES.map(c => c.label),
      datasets: [{
        data: CATEGORIES.map(c => c.count),
        backgroundColor: CATEGORIES.map(c => c.color),
        borderColor: CATEGORIES.map(c => c.border),
        borderWidth: 2,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 30 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: c => ` ${c.raw} repositories`
          }
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: '#e8edf8' },
          ticks: { font: { size: 11 }, precision: 0 }
        },
        y: {
          ticks: { font: { size: 13 }, color: '#333' },
          grid: { display: false }
        }
      },
      animation: { duration: 400 }
    },
    plugins: [dataLabelPlugin]
  });
});
