<script setup lang="ts">
import { ref, onMounted } from 'vue';
import InputText from 'primevue/inputtext';
import Button from 'primevue/button';
import Select from 'primevue/select';
import Card from 'primevue/card';
import axios from 'axios';

const emit = defineEmits(['refresh']);

const name = ref('');
const wear = ref<string | { name: string }>('');
const loading = ref(false);
const message = ref('');
const trackedSkins = ref<Array<{ name: string, wear: string }>>([]);

const wears = [
    { name: 'Factory New' },
    { name: 'Minimal Wear' },
    { name: 'Field-Tested' },
    { name: 'Well-Worn' },
    { name: 'Battle-Scarred' }
];

const fetchTracked = async () => {
    try {
        const res = await axios.get('/api/tracked');
        trackedSkins.value = res.data;
    } catch (e) {
        console.error("Failed to fetch tracked skins", e);
    }
};

const trackSkin = async () => {
    if (!name.value || !wear.value) return;
    loading.value = true;
    message.value = '';

    try {
        const w = wear.value;
        const wearVal = typeof w === 'object' && w !== null ? w.name : w;
        
        const res = await axios.post('/api/track', {
            name: name.value,
            wear: wearVal
        });
        
        if (res.data.success) {
            message.value = `Added! Current Price: $${res.data.price}`;
            emit('refresh');
            name.value = '';
            wear.value = '';
            await fetchTracked();
        }
    } catch (e: any) {
        message.value = 'Error: ' + (e.response?.data?.error || e.message);
    } finally {
        loading.value = false;
    }
};

const deleteSkin = async (item: { name: string, wear: string }) => {
    if (!confirm(`Stop tracking ${item.name} (${item.wear})? This will delete all history.`)) return;
    
    try {
        await axios.delete('/api/track', { data: item });
        await fetchTracked();
        emit('refresh');
    } catch (e: any) {
        alert('Error deleting: ' + (e.response?.data?.error || e.message));
    }
}

onMounted(() => {
    fetchTracked();
});
</script>

<template>
    <div class="flex flex-col gap-4">
        <Card>
            <template #title>Track New Skin</template>
            <template #content>
                <div class="form-container">
                    <div class="field-group">
                        <label for="skin-name">Skin Name (Market Hash Name)</label>
                        <InputText id="skin-name" v-model="name" placeholder="e.g. AK-47 | Redline" />
                    </div>
                    <div class="field-group">
                        <label for="skin-wear">Wear</label>
                        <Select v-model="wear" :options="wears" optionLabel="name" optionValue="name" placeholder="Select Wear" class="select-full" />
                    </div>
                    <Button label="Track" icon="pi pi-plus" @click="trackSkin" :loading="loading" />
                    <p v-if="message" class="message">{{ message }}</p>
                </div>
            </template>
        </Card>

        <Card v-if="trackedSkins.length > 0">
            <template #title>Tracked Skins</template>
            <template #content>
                <div class="tracked-list">
                    <div v-for="(skin, idx) in trackedSkins" :key="idx" class="tracked-item">
                        <div class="skin-info">
                            <span class="font-bold text-lg">{{ skin.name }}</span>
                            <span class="text-sm" style="color: var(--text-secondary)">{{ skin.wear }}</span>
                        </div>
                        <Button icon="pi pi-trash" severity="danger" text rounded aria-label="Delete" @click="deleteSkin(skin)" />
                        <!-- Icon only button as requested -->
                    </div>
                </div>
            </template>
        </Card>
    </div>
</template>

<style scoped>
.form-container {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.field-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.select-full {
    width: 100%;
}

.message {
    font-size: 0.875rem;
    font-weight: bold;
    margin-top: 0.5rem;
}

.tracked-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.tracked-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem;
    background-color: var(--item-bg); 
    border-radius: 0.5rem;
    border: 1px solid var(--border-color);
    color: var(--text-color); /* Ensure text inherits correctly */
}

.skin-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}
</style>
