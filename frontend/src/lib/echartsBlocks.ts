import * as echarts from "echarts/core";
import { BarChart, LineChart, RadarChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  RadarComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  BarChart,
  LineChart,
  RadarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  RadarComponent,
  CanvasRenderer,
]);

export function renderEChartsBlocks(container: HTMLElement): void {
  const blocks = container.querySelectorAll<HTMLPreElement>(
    'pre.echarts, pre[data-lang="echarts"]'
  );
  blocks.forEach((block) => {
    if (block.dataset.echartsRendered) return;
    const code = (block.textContent || "").trim();
    if (!code) return;

    let option: Record<string, unknown>;
    try {
      option = JSON.parse(code);
    } catch (e) {
      console.warn("Invalid ECharts JSON:", e);
      block.dataset.echartsRendered = "true";
      return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "echarts-rendered";
    wrapper.style.width = "100%";
    wrapper.style.height = `${Number(option._height || option.height || 340)}px`;

    const chartDiv = document.createElement("div");
    chartDiv.style.width = "100%";
    chartDiv.style.height = "100%";
    wrapper.appendChild(chartDiv);

    const caption = block.getAttribute("data-caption");
    if (caption) {
      const figure = document.createElement("figure");
      const figcap = document.createElement("figcaption");
      figcap.textContent = caption;
      figure.appendChild(wrapper);
      figure.appendChild(figcap);
      block.parentNode?.replaceChild(figure, block);
    } else {
      wrapper.style.margin = "1.5rem 0";
      block.parentNode?.replaceChild(wrapper, block);
    }

    block.dataset.echartsRendered = "true";

    requestAnimationFrame(() => {
      try {
        const chart = echarts.init(chartDiv);
        const clean = { ...option };
        delete clean._height;
        delete clean.height;
        chart.setOption(clean as echarts.EChartsCoreOption);
        const ro = new ResizeObserver(() => chart.resize());
        ro.observe(chartDiv);
      } catch (e) {
        console.warn("ECharts init failed:", e);
      }
    });
  });
}
