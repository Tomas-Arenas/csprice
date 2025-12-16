<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';
import PriceChart from './components/PriceChart.vue';
import SkinManager from './components/SkinManager.vue';
import Button from 'primevue/button';
import Slider from 'primevue/slider';

interface PriceRecord {
    date: string;
    name: string;
    wear: string;
    price: number;
    image?: string;
}

const history = ref<PriceRecord[]>([]);
const loading = ref(false);
const status = ref('');
const isDark = ref(false);
const chartSize = ref(300);
const totalProfit = ref<number | null>(null);

const updateTotalProfit = (val: number) => {
    totalProfit.value = val;
};

const fetchHistory = async () => {
    try {
        const response = await axios.get('/api/history');
        // Ensure price is a number, not string from CSV
        history.value = response.data.map((r: any) => ({
            ...r,
            price: parseFloat(r.price)
        }));
    } catch (error) {
        console.error("Failed to fetch history", error);
    }
};

const refreshPrices = async () => {
    loading.value = true;
    status.value = "Refreshing prices...";
    try {
        const res = await axios.post('/api/refresh');
        status.value = `Updated ${res.data.updated} items.`;
        await fetchHistory();
    } catch (e: any) {
        status.value = "Error refreshing prices: " + (e.response?.data?.error || e.message);
        console.error(e);
    } finally {
        loading.value = false;
    }
};

const toggleTheme = () => {
    isDark.value = !isDark.value;
    const element = document.querySelector('html');
    if (element) {
        if (isDark.value) {
           element.classList.add('my-app-dark');
        } else {
           element.classList.remove('my-app-dark');
        }
    }
};

onMounted(async () => {
    try {
        await fetchHistory();
    } catch (e: any) {
        status.value = "Init Error: " + (e.response?.data?.error || e.message);
    }
    await refreshPrices();
});
</script>

<template>
  <div class="app-container">
    <header class="header">
        <h1 class="title">CS2 Price Tracker</h1>
        <div class="header-actions">
            <div v-if="totalProfit !== null" class="total-profit">
                <span class="profit-label">Total:</span>
                <span :class="totalProfit >= 0 ? 'text-green-500' : 'text-red-500'" class="profit-value">
                    {{ totalProfit >= 0 ? '+' : '' }}${{ totalProfit.toFixed(2) }}
                </span>
            </div>
            <div class="slider-container">
                <i class="pi pi-search-minus" style="font-size: 0.8rem"></i>
                <Slider v-model="chartSize" :min="200" :max="800" class="w-32" />
                <i class="pi pi-search-plus" style="font-size: 0.8rem"></i>
            </div>
            <span v-if="status" class="status-text">{{ status }}</span>
            <Button icon="pi pi-refresh" @click="refreshPrices" :loading="loading" rounded outlined />
            <Button :icon="isDark ? 'pi pi-sun' : 'pi pi-moon'" @click="toggleTheme" rounded text />
        </div>
    </header>

    <main class="main-grid">
        <div class="sidebar">
            <SkinManager @refresh="fetchHistory" />
        </div>
        <div class="charts-area">
            <PriceChart :history="history" :is-dark="isDark" :min-width="chartSize" @refresh="fetchHistory" @total-profit="updateTotalProfit" />
        </div>
    </main>
  </div>
</template>

<style>
/* Reset body margin */
body {
    margin: 0;
    font-family: var(--font-family);
    background-color: var(--p-surface-ground);
    transition: background-color 0.3s;
}

:root {
    --app-bg: #f8fafc;
    --card-bg: #ffffff;
    --item-bg: #f1f5f9;
    --text-color: #1e293b;
    --text-secondary: #64748b;
    --border-color: #e2e8f0;
    --header-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
}

:root.my-app-dark {
    --app-bg: #0f172a;
    --card-bg: #1e293b;
    --item-bg: #334155;
    --text-color: #f8fafc;
    --text-secondary: #94a3b8;
    --border-color: #475569;
    --header-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.5);
    
    /* PrimeVue Overrides */
    --p-surface-ground: var(--app-bg);
}
</style>

<style scoped>
.app-container {
    min-height: 100vh;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    background-color: var(--app-bg);
    color: var(--text-color);
    transition: background-color 0.3s, color 0.3s;
}

.header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background-color: var(--card-bg);
    padding: 1rem;
    border-radius: 0.75rem;
    box-shadow: var(--header-shadow);
    transition: background-color 0.3s;
}

.title {
    font-size: 1.5rem;
    font-weight: bold;
    color: var(--text-color);
    margin: 0;
}

.header-actions {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.slider-container {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-right: 1rem;
    width: 200px;
}

.status-text {
    font-size: 0.875rem;
    color: #64748b;
}

.main-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.5rem;
}

.sidebar {
    /* Mobile first: full width */
}

.charts-area {
    /* No card styling here, handled by PriceChart */
}

@media (min-width: 768px) {
    .main-grid {
        grid-template-columns: 300px 1fr;
        max-width: 100%; /* Ensure it uses full width */
    }
    .charts-area {
        grid-column: 2;
    }
    .sidebar {
        grid-column: 1;
    }
}

.total-profit {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: bold;
    font-size: 1.1rem;
    margin-right: 1.5rem;
    background: var(--item-bg);
    padding: 0.5rem 1rem;
    border-radius: 0.5rem;
}

.profit-label {
    color: var(--text-secondary);
}
</style>
