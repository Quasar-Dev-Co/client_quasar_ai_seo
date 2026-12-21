"use client";
import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { Chart, BarController, LineController, BarElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend } from "chart.js";

Chart.register(BarController, LineController, BarElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend);

const legendLabels = { usePointStyle: true, pointStyle: "circle", boxWidth: 7, boxHeight: 7, padding: 16, font: { size: 12.5, weight: "500" } };

/**
 * Bars on the left axis, an optional line on the right axis. Colors come from globals.css and follow the theme.
 * variant "gsc" is the weekly Search Console chart; "combo" is the generic one (months, AI).
 */
export function ComboChart({ labels, bars, barLabel, barColor = "--chart-bar", line = null, lineLabel = "", variant = "combo", pointRadius = 4, locale, ariaLabel, className = "chart-box" }) {
  const ref = useRef(null), theme = useSelector(s => s.portal.theme);
  const config = JSON.stringify({ labels, bars, barLabel, barColor, line, lineLabel, variant, pointRadius, locale, theme });

  useEffect(() => {
    const { labels, bars, barLabel, barColor, line, lineLabel, variant, pointRadius, locale, theme } = JSON.parse(config);
    // The theme class is set by the store, which can run just after this; so set it here before reading colors.
    document.documentElement.classList.toggle("dark", theme === "dark");
    const css = getComputedStyle(document.documentElement), color = name => css.getPropertyValue(name).trim();
    const nf = v => new Intl.NumberFormat(locale).format(v);
    const gsc = variant === "gsc";
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.color = color("--chart-text");

    const datasets = [{ type: "bar", label: barLabel, data: bars, backgroundColor: color(barColor), hoverBackgroundColor: color(barColor === "--chart-bar" ? "--chart-bar-hover" : "--chart-line"), borderRadius: 4, yAxisID: "y", order: 2, maxBarThickness: 40 }];
    if (line) datasets.push({ type: "line", label: lineLabel, data: line, borderColor: color("--chart-line"), backgroundColor: color("--chart-line"), tension: 0.35, borderWidth: 2, pointRadius, yAxisID: "y1", order: 1, ...(gsc ? { pointHoverRadius: 5 } : {}) });

    const chart = new Chart(ref.current, {
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: !!line, position: "bottom", labels: legendLabels },
          tooltip: { backgroundColor: "#0F172B", titleColor: "#fff", bodyColor: "#E2E8F0", padding: 10, cornerRadius: 8, usePointStyle: true, callbacks: { label: c => ` ${c.dataset.label}: ${c.raw == null ? "—" : nf(c.raw)}` } },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: gsc ? 6 : 7, font: { size: 11.5 } } },
          y: { grid: { color: color("--chart-grid") }, border: { display: false }, beginAtZero: true, ticks: { maxTicksLimit: 4, font: { size: 11.5 }, callback: v => nf(v) } },
          y1: { display: !!line, position: "right", grid: { display: false }, border: { display: false }, beginAtZero: true, ticks: { maxTicksLimit: 4, font: { size: 11.5 } } },
        },
      },
    });
    return () => chart.destroy();
  }, [config]);

  return <div className={className}><canvas ref={ref} role="img" aria-label={ariaLabel} /></div>;
}
