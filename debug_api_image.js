
import axios from 'axios';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

dotenv.config();

const getPrice = async () => {
    try {
        const apiKey = process.env.CSFLOAT_API_KEY;
        // Search for a common skin
        const marketHashName = 'AK-47 | Redline (Field-Tested)';

        console.log(`Fetching ${marketHashName}...`);

        const response = await axios.get('https://csfloat.com/api/v1/listings', {
            params: {
                market_hash_name: marketHashName,
                sort_by: 'lowest_price',
                limit: 1
            },
            headers: { Authorization: apiKey }
        });

        console.log("Status:", response.status);
        if (response.data && response.data.length > 0) {
            console.log("First Item Item Object:");
            console.log(JSON.stringify(response.data[0].item, null, 2));
        } else {
            console.log("No data found or structure unexpected", response.data);
        }

    } catch (err) {
        console.error(err.message);
    }
};

getPrice();
