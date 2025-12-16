
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const getPrice = async () => {
    try {
        const apiKey = process.env.CSFLOAT_API_KEY;
        const marketHashName = 'AK-47 | Redline (Field-Tested)';

        const response = await axios.get('https://csfloat.com/api/v1/listings', {
            params: { market_hash_name: marketHashName, limit: 1 },
            headers: { Authorization: apiKey }
        });

        // Handle inconsistent array wrapping
        let data = response.data;
        let listings = [];
        if (Array.isArray(data)) listings = data;
        else if (data.data) listings = data.data;

        if (listings.length > 0) {
            const item = listings[0].item;
            console.log("Item Keys:", Object.keys(item));
            console.log("Icon URL:", item.icon_url);
            console.log("Image URL:", item.image_url);
            console.log("Steam Image:", item.steam_image);
            console.log("Full Item:", JSON.stringify(item, null, 2));
        } else {
            console.log("No listings found");
        }

    } catch (err) {
        console.error(err);
    }
};

getPrice();
