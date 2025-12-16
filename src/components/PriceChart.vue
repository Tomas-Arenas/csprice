<script setup lang="ts">
import { onMounted, watch, ref, nextTick } from 'vue';
import Plotly from 'plotly.js-dist-min';
import axios from 'axios';
import InputNumber from 'primevue/inputnumber';

const props = defineProps<{
  history: Array<{ date: string; name: string; wear: string; price: number; image?: string }>;
  isDark: boolean;
  minWidth: number;
}>();

const emit = defineEmits(['refresh', 'total-profit']);

// Extended Skin Interface
interface SkinData {
    key: string;
    name: string;
    wear: string;
    image: string;
    latestPrice: number;
    purchasePrice?: number;
    change7d: string; 
}

// Container for the index chart
const indexChartContainer = ref<HTMLElement | null>(null);
// Map of dynamic refs for each skin chart
const skinChartContainers = ref<Record<string, HTMLElement | null>>({});

// We need a list of skins to iterate over in the template
const uniqueSkins = ref<Array<SkinData>>([]);
const inventory = ref<Record<string, { purchasePrice: number }>>({});

const setSkinContainerRef = (el: any, key: string) => {
    if (el) {
        skinChartContainers.value[key] = el;
    }
};

const fetchInventory = async () => {
    try {
        const res = await axios.get('/api/inventory');
        inventory.value = res.data || {};
    } catch (e) {
        console.error("Failed to fetch inventory", e);
    }
};

const savePurchasePrice = async (skin: SkinData) => {
    if (skin.purchasePrice === undefined) return;
    try {
        // Optimistic update
        if (!inventory.value[skin.key]) {
             inventory.value[skin.key] = { purchasePrice: 0 };
        }
        const item = inventory.value[skin.key];
        if (item) {
            item.purchasePrice = skin.purchasePrice;
        }

        await axios.post('/api/inventory', {
            key: skin.key,
            purchasePrice: skin.purchasePrice
        });
    } catch (e) {
        console.error("Failed to save inventory", e);
    }
};

const getProfitClass = (current: number, purchase: number) => {
    const diff = current - purchase;
    return diff >= 0 ? 'text-green-500 font-bold ml-2' : 'text-red-500 font-bold ml-2';
};

const getProfitText = (current: number, purchase: number) => {
    const diff = current - purchase;
    const percent = ((diff / purchase) * 100).toFixed(1);
    const sign = diff >= 0 ? '+' : '';
    return `${sign}$${diff.toFixed(2)} (${sign}${percent}%)`;
};

const drawCharts = async () => {
    const textColor = props.isDark ? '#f8fafc' : '#1e293b';
    const gridColor = props.isDark ? '#334155' : '#e2e8f0';

    // 1. Group Data by Skin
    const skinsData: Record<string, { x: string[], y: number[], image: string }> = {};
    const latestPrices = new Map<string, number>();

    // Sort to ensure chronological order for charts and index
    const sortedHistory = [...props.history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Prepare Index Data vars
    const portfolioX: string[] = [];
    const portfolioY: number[] = [];

    // First Pass: Group data and Build Index
    sortedHistory.forEach(record => {
        const key = `${record.name} (${record.wear})`;
        
        // Update Skins Data
        if (!skinsData[key]) {
            skinsData[key] = { x: [], y: [], image: '' };
        }
        skinsData[key].x.push(record.date);
        skinsData[key].y.push(record.price);
        if (record.image) {
            skinsData[key].image = record.image;
        }

        // Update Index Data
        latestPrices.set(key, record.price);
        let total = 0;
        for (const price of latestPrices.values()) {
            total += price;
        }
        portfolioX.push(record.date);
        portfolioY.push(total);
    });

    // Update the uniqueSkins list for the template to render divs
    uniqueSkins.value = Object.keys(skinsData).map(key => {
        const match = key.match(/^(.+) \((.+)\)$/);
        const skinInfo = skinsData[key];
        
        if (!skinInfo) { // Should not happen
            return {
                key,
                name: (match && match[1]) ? match[1] : key,
                wear: (match && match[2]) ? match[2] : '',
                image: '',
                latestPrice: 0,
                change7d: '0.0',
                purchasePrice: undefined
            };
        }

        // Stats Calculation
        const prices = skinInfo.y;
        const dates = skinInfo.x;
        const latestPrice = prices.length > 0 ? (prices[prices.length - 1] ?? 0) : 0;
        
        // Find price ~7 days ago
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        let price7d = latestPrice; // Default to no change
        
        // Simple search for closest date
        for (let i = prices.length - 1; i >= 0; i--) {
            const dStr = dates[i];
            if (!dStr) continue;
            const d = new Date(dStr);
            if (d <= oneWeekAgo) {
                price7d = prices[i] ?? latestPrice;
                break;
            }
        }
        
        const changeVal = price7d !== 0 ? ((latestPrice - price7d) / price7d) * 100 : 0;
        const purchase = inventory.value[key]?.purchasePrice;

        return {
            key,
            name: (match && match[1]) ? match[1] : key,
            wear: (match && match[2]) ? match[2] : '',
            image: skinInfo ? skinInfo.image : '',
            latestPrice,
            change7d: changeVal.toFixed(1),
            purchasePrice: purchase
        };
    });

    // Wait for DOM to update with new divs
    await nextTick();

    // 2. Draw Index Chart
    if (indexChartContainer.value) {
        const indexTraces = [{
            x: portfolioX,
            y: portfolioY,
            name: 'Portfolio Index',
            type: 'scatter',
            mode: 'lines',
            fill: 'tozeroy',
            line: { color: '#10b981', width: 3 }
        }];

        const indexLayout = {
            title: { text: 'Portfolio Index Value', font: { color: textColor } },
            xaxis: { title: 'Date', color: textColor, gridcolor: gridColor },
            yaxis: { title: 'Total Value (USD)', color: textColor, gridcolor: gridColor },
            autosize: true,
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            margin: { t: 40, b: 40, l: 60, r: 20 }
        };

        Plotly.react(indexChartContainer.value, indexTraces as any, indexLayout as any, { responsive: true });
    }

    // 3. Draw Each Skin Chart
    let totalProfit = 0;

    for (const skin of uniqueSkins.value) {
        // Accumulate profit
        if (skin.purchasePrice !== undefined) {
            totalProfit += (skin.latestPrice - skin.purchasePrice);
        }

        const container = skinChartContainers.value[skin.key];
        const data = skinsData[skin.key];
        if (container && data) {
            const trace = {
                x: data.x,
                y: data.y,
                name: 'Price',
                type: 'scatter',
                mode: 'lines+markers',
                line: { color: '#3b82f6', width: 2 },
                marker: { size: 6 }
            };

            const layout = {
                // Title hidden in chart because we have a custom header with image
                margin: { t: 20, b: 40, l: 60, r: 20 },
                xaxis: { title: 'Date', color: textColor, gridcolor: gridColor },
                yaxis: { title: 'Price (USD)', color: textColor, gridcolor: gridColor },
                paper_bgcolor: 'rgba(0,0,0,0)',
                plot_bgcolor: 'rgba(0,0,0,0)',
                autosize: true,
                showlegend: false
            };

            Plotly.react(container, [trace] as any, layout as any, { responsive: true });

            // Click Handler
            (container as any).removeAllListeners('plotly_click'); // Prevent duplicates
            (container as any).on('plotly_click', async (evt: any) => {
                if (!evt || !evt.points || evt.points.length === 0) return;
                const pt = evt.points[0];
                const date = pt.x;
                const price = pt.y;

                if (confirm(`Delete point for ${skin.key} on ${date} ($${price})?`)) {
                    await deletePoint(date, skin.name, skin.wear, price);
                }
            });
        }
    }
    
    emit('total-profit', totalProfit);
};

const deletePoint = async (date: string, name: string, wear: string, price: number) => {
    try {
        await axios.delete('/api/point', {
            data: { date, name, wear, price }
        });
        emit('refresh');
    } catch (e: any) {
        alert('Failed to delete point: ' + (e.response?.data?.error || e.message));
    }
}

watch(() => [props.history, props.isDark, inventory.value], () => {
    drawCharts();
}, { deep: true });

onMounted(async () => {
    await fetchInventory();
    drawCharts();
    window.addEventListener('resize', drawCharts);
});
</script>

<template>
  <div class="charts-wrapper">
      <!-- Index Chart -->
      <div class="chart-card full-width">
          <div ref="indexChartContainer" class="chart-container"></div>
      </div>

      <!-- Individual Skin Charts Grid -->
      <div class="skins-grid" :style="{ '--min-chart-width': `${minWidth}px` }">
          <div v-for="skin in uniqueSkins" :key="skin.key" class="chart-card">
              <div class="chart-header">
                  <img v-if="skin.image" :src="skin.image" class="skin-image" alt="Skin" />
                  <div v-else class="skin-placeholder">?</div>
                  <div class="skin-title">
                      <h3>{{ skin.name }}</h3>
                      <span class="skin-wear">{{ skin.wear }}</span>
                  </div>
                  
                  <!-- Stats Section (Header) -->
                  <div class="skin-stats">
                      <div class="stat-group">
                        <span class="stat-label">Current:</span>
                        <span class="stat-value text-lg font-bold">${{ skin.latestPrice.toFixed(2) }}</span>
                      </div>
                      <div class="stat-group">
                        <span :class="['stat-change', parseFloat(skin.change7d) >= 0 ? 'text-green-500' : 'text-red-500']">
                            {{ parseFloat(skin.change7d) >= 0 ? '+' : '' }}{{ skin.change7d }}% (7d)
                        </span>
                      </div>
                  </div>
              </div>
              
              <div :ref="(el) => setSkinContainerRef(el, skin.key)" class="chart-container-small"></div>
              
              <!-- Footer: Profit/Loss & Input -->
              <div class="chart-footer">
                  <div class="p-inputgroup flex-1">
                      <span class="p-inputgroup-addon">$</span>
                      <InputNumber v-model="skin.purchasePrice" :minFractionDigits="2" :maxFractionDigits="2" placeholder="Purchase Price" @blur="savePurchasePrice(skin)" />
                  </div>
                  <div v-if="skin.purchasePrice" class="profit-display">
                      <span class="stat-label">Profit:</span>
                      <span :class="getProfitClass(skin.latestPrice, skin.purchasePrice)">
                          {{ getProfitText(skin.latestPrice, skin.purchasePrice) }}
                      </span>
                  </div>
              </div>
          </div>
      </div>
  </div>
</template>

<style scoped>
.charts-wrapper {
    display: flex;
    flex-direction: column;
    gap: 2rem;
    width: 100%;
}

.skins-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(var(--min-chart-width, 300px), 1fr));
    gap: 1.5rem;
    width: 100%; /* Explicit width */
}

.chart-card {
    background-color: var(--card-bg, #ffffff);
    padding: 1.5rem;
    border-radius: 0.75rem;
    box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0; /* Prevent flex/grid overflow */
}

.full-width {
    width: 100%;
}

.chart-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    border-bottom: 1px solid var(--border-color, #e2e8f0);
    padding-bottom: 1rem;
}

.skin-image {
    width: 64px;
    height: auto;
    object-fit: contain;
}

.skin-placeholder {
    width: 64px;
    height: 64px;
    background-color: var(--item-bg, #f1f5f9);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.5rem;
    font-weight: bold;
    color: var(--text-secondary);
}

.skin-title h3 {
    margin: 0;
    font-size: 1.1rem; /* Slightly smaller for grid */
    color: var(--text-color);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 250px;
}

.skin-wear {
    color: var(--text-secondary);
    font-size: 0.8rem;
}

.chart-container {
    width: 100%;
    height: 400px; /* Taller for the main index chart */
}

.chart-container-small {
    width: 100%;
    height: 300px; /* Compact for grid items */
}

/* Stats Styles */
.skin-stats {
    margin-left: auto; /* Push to right */
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.25rem;
    flex-shrink: 0; /* Prevent shrinking */
}

.stat-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    white-space: nowrap; /* Keep value and label together */
}

.stat-label {
    color: var(--text-secondary);
    font-size: 0.8rem;
}

.chart-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-top: 1rem;
    border-top: 1px solid var(--border-color, #e2e8f0);
}

.profit-display {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    white-space: nowrap;
}

.text-green-500 { color: #10b981; }
.text-red-500 { color: #ef4444; }
.font-bold { font-weight: 700; }
.text-lg { font-size: 1.125rem; }
.ml-2 { margin-left: 0.5rem; }
</style>
