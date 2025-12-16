
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import axios from 'axios';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const port = 3001;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const csvPath = path.join(__dirname, '../prices.csv');

app.use(cors());
app.use(express.json());

// Initialize CSV if not exists
if (!fs.existsSync(csvPath)) {
    fs.writeFileSync(csvPath, 'date,name,wear,price,image\n');
}

const getCSFloatPrice = async (name, wear) => {
    try {
        const apiKey = process.env.CSFLOAT_API_KEY;
        const marketHashName = `${name.trim()} (${wear})`;

        console.log(`[DEBUG] Fetching price for: "${marketHashName}"`);

        const response = await axios.get('https://csfloat.com/api/v1/listings', {
            params: {
                market_hash_name: marketHashName,
                sort_by: 'lowest_price',
                limit: 1
            },
            headers: {
                Authorization: apiKey
            }
        });

        const data = response.data;
        let listings = [];
        if (Array.isArray(data)) {
            listings = data;
        } else if (data && Array.isArray(data.data)) {
            listings = data.data;
        } else if (data && Array.isArray(data.listings)) {
            listings = data.listings;
        }

        if (listings.length > 0) {
            const item = listings[0];
            const price = item.price / 100;
            // Detailed debug for image structure
            console.log("[DEBUG] CSFloat Item Structure:", JSON.stringify(item.item, null, 2));

            // image url is usually in item.item.icon_url
            const icon = item.item ? (item.item.icon_url || item.item.image_url) : null;
            const image = icon ? `https://community.cloudflare.steamstatic.com/economy/image/${icon}` : '';

            return { price, image };
        }
        return null;
    } catch (error) {
        console.error("Error fetching from CSFloat:", error.message);
        if (error.response) {
            const status = error.response.status;
            if (status === 401 || status === 403) {
                throw new Error("Invalid API Key or Unauthorized");
            }
        }
        throw error;
    }
};

app.get('/api/history', (req, res) => {
    try {
        if (!fs.existsSync(csvPath)) {
            return res.json([]);
        }
        const content = fs.readFileSync(csvPath);
        // Add bom: true just in case, and relax column matching
        const records = parse(content, {
            columns: true,
            cast: true,
            skip_empty_lines: true,
            bom: true,
            relax_column_count: true
        });
        res.json(records);
    } catch (err) {
        console.error("[ERROR] Failed to read history CSV:", err);
        res.status(500).json({
            error: err.message,
            stack: err.stack,
            path: csvPath
        });
    }
});

app.get('/api/tracked', (req, res) => {
    try {
        if (!fs.existsSync(csvPath)) {
            return res.json([]);
        }
        const content = fs.readFileSync(csvPath);
        const records = parse(content, {
            columns: true,
            skip_empty_lines: true,
            bom: true,
            relax_column_count: true
        });
        // extract unique name+wear combo
        const tracked = [];
        const seen = new Set();
        // Traverse backwards to get latest image
        for (let i = records.length - 1; i >= 0; i--) {
            const r = records[i];
            const key = `${r.name}|${r.wear}`;
            if (!seen.has(key)) {
                seen.add(key);
                tracked.push({
                    name: r.name,
                    wear: r.wear,
                    image: r.image || ''
                });
            }
        }
        res.json(tracked.reverse());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/track', async (req, res) => {
    const { name, wear } = req.body;
    if (!name || !wear) return res.status(400).send("Missing name or wear");

    try {
        const result = await getCSFloatPrice(name, wear);

        if (result !== null) {
            const record = {
                date: new Date().toISOString(),
                name: name.trim(),
                wear,
                price: result.price,
                image: result.image
            };
            const output = stringify([record], { header: false });
            fs.appendFileSync(csvPath, output);
            res.json({ success: true, price: result.price, image: result.image });
        } else {
            res.status(404).json({ error: "Item not found on CSFloat (No listings?)" });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/refresh', async (req, res) => {
    try {
        const content = fs.readFileSync(csvPath);
        const records = parse(content, {
            columns: true,
            skip_empty_lines: true,
            bom: true,
            relax_column_count: true
        });

        const uniqueItems = new Map();
        records.forEach(r => {
            uniqueItems.set(`${r.name}|${r.wear}`, { name: r.name, wear: r.wear });
        });

        const updates = [];
        for (const item of uniqueItems.values()) {
            const result = await getCSFloatPrice(item.name, item.wear);
            if (result !== null) {
                updates.push({
                    date: new Date().toISOString(),
                    name: item.name,
                    wear: item.wear,
                    price: result.price,
                    image: result.image
                });
            }
            // mild delay to avoid rate limits if many items
            await new Promise(r => setTimeout(r, 500));
        }

        if (updates.length > 0) {
            const output = stringify(updates, { header: false });
            fs.appendFileSync(csvPath, output);
        }

        res.json({ updated: updates.length });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/track', (req, res) => {
    const { name, wear } = req.body;
    if (!name || !wear) return res.status(400).send("Missing name or wear");

    try {
        if (!fs.existsSync(csvPath)) return res.json({ success: true });

        const content = fs.readFileSync(csvPath);
        const records = parse(content, {
            columns: true,
            skip_empty_lines: true,
            bom: true,
            relax_column_count: true
        });

        // Filter out the item to delete
        const newRecords = records.filter(r => !(r.name === name && r.wear === wear));

        const output = stringify(newRecords, { header: true });
        fs.writeFileSync(csvPath, output);

        res.json({ success: true });
    } catch (err) {
        console.error("Error deleting item:", err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/point', (req, res) => {
    const { date, name, wear, price } = req.body;
    if (!date || !name || !wear) return res.status(400).send("Missing record details");

    try {
        if (!fs.existsSync(csvPath)) return res.json({ success: true });

        const content = fs.readFileSync(csvPath);
        const records = parse(content, {
            columns: true,
            skip_empty_lines: true,
            bom: true,
            relax_column_count: true
        });

        // Filter out the specific record
        const newRecords = records.filter(r => {
            // Compare fields. Price in CSV is string, comparison might need care.
            // Using loose comparison for price or just matching date/name/wear
            const sameDate = r.date === date;
            const sameName = r.name === name;
            const sameWear = r.wear === wear;
            // Only remove if all match.
            return !(sameDate && sameName && sameWear);
        });

        const output = stringify(newRecords, { header: true });
        fs.writeFileSync(csvPath, output);

        res.json({ success: true });
    } catch (err) {
        console.error("Error deleting point:", err);
        res.status(500).json({ error: err.message });
    }
});

const inventoryPath = path.join(__dirname, '../inventory.json');

// Initialize Inventory if not exists
if (!fs.existsSync(inventoryPath)) {
    fs.writeFileSync(inventoryPath, '{}');
}

app.get('/api/inventory', (req, res) => {
    try {
        if (!fs.existsSync(inventoryPath)) {
            return res.json({});
        }
        const data = fs.readFileSync(inventoryPath, 'utf-8');
        res.json(JSON.parse(data));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/inventory', (req, res) => {
    try {
        console.log("[DEBUG] POST /api/inventory Payload:", req.body);
        const { key, purchasePrice } = req.body; // key = "Name (Wear)"
        if (!key) return res.status(400).send("Missing key");

        let inventory = {};
        if (fs.existsSync(inventoryPath)) {
            inventory = JSON.parse(fs.readFileSync(inventoryPath, 'utf-8'));
        }

        inventory[key] = { purchasePrice: parseFloat(purchasePrice) };

        fs.writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2));
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(port, () => {
    console.log(`[v9] Server running at http://localhost:${port}`);
});
