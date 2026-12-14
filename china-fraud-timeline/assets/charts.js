// assets/charts.js — data visualizations for the timeline report
(function () {
  var style = getComputedStyle(document.documentElement);
  var accent = style.getPropertyValue('--accent').trim();
  var accent2 = style.getPropertyValue('--accent2').trim();
  var ink = style.getPropertyValue('--ink').trim();
  var muted = style.getPropertyValue('--muted').trim();
  var rule = style.getPropertyValue('--rule').trim();
  var bg2 = style.getPropertyValue('--bg2').trim();
  var catFood = style.getPropertyValue('--cat-food').trim();
  var catDrug = style.getPropertyValue('--cat-drug').trim();
  var catFin = style.getPropertyValue('--cat-fin').trim();
  var catAcad = style.getPropertyValue('--cat-acad').trim();
  var catFraud = style.getPropertyValue('--cat-fraud').trim();

  // --- Chart 1: events per era (bar) ---
  var elEra = document.getElementById('chart-era');
  if (elEra) {
    var chartEra = echarts.init(elEra, null, { renderer: 'svg' });
    chartEra.setOption({
      animation: false,
      grid: { top: 36, left: 42, right: 20, bottom: 40 },
      tooltip: { trigger: 'axis', appendToBody: true, formatter: '{b}：{c} 起' },
      xAxis: {
        type: 'category',
        data: ['1950年代', '1960年代', '1970年代', '1980年代', '1990年代', '2000年代', '2010年代', '2020年代'],
        axisLabel: { color: muted, fontSize: 11, interval: 0, rotate: 30 },
        axisLine: { lineStyle: { color: rule } },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        name: '起',
        nameTextStyle: { color: muted },
        axisLabel: { color: muted, fontSize: 11 },
        splitLine: { lineStyle: { color: rule, type: 'dashed' } },
        axisLine: { show: false }
      },
      series: [{
        type: 'bar',
        barWidth: '46%',
        data: [1, 0, 0, 0, 2, 14, 11, 10],
        itemStyle: { color: accent, borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: 'top', color: ink, fontSize: 11, fontWeight: 600, formatter: function (p) { return p.value === 0 ? '' : p.value; } }
      }]
    });
    window.addEventListener('resize', function () { chartEra.resize(); });
  }

  // --- Chart 2: category distribution (donut) ---
  var elCat = document.getElementById('chart-cat');
  if (elCat) {
    var chartCat = echarts.init(elCat, null, { renderer: 'svg' });
    chartCat.setOption({
      animation: false,
      tooltip: { trigger: 'item', appendToBody: true, formatter: '{b}：{c} 起（{d}%）' },
      legend: {
        orient: 'vertical',
        right: 8,
        top: 'middle',
        itemGap: 12,
        textStyle: { color: ink, fontSize: 12 }
      },
      color: [catFood, catDrug, catFin, catAcad, catFraud],
      series: [{
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['36%', '52%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: bg2, borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: false } },
        data: [
          { name: '食品安全', value: 21 },
          { name: '药品与疫苗', value: 6 },
          { name: '财务造假', value: 4 },
          { name: '商业欺诈与虚假宣传', value: 4 },
          { name: '学术造假', value: 3 }
        ]
      }]
    });
    window.addEventListener('resize', function () { chartCat.resize(); });
  }
})();
