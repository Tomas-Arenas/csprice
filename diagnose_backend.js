const axios = require('axios');

const BASE_URL = 'http://localhost:3001/api';

async function runDiagnostics() {
    console.log("=== STARTING DIAGNOSTICS ===");

    // 1. Check Inventory GET
    try {
        console.log("1. Testing GET /api/inventory...");
        const res = await axios.get(`${BASE_URL}/inventory`);
        console.log("   [PASS] Status:", res.status, "Data:", res.data);
    } catch (e) {
        console.error("   [FAIL] GET /api/inventory:", e.message);
    }

    // 2. Check Inventory POST
    try {
        console.log("2. Testing POST /api/inventory...");
        const testData = { key: "Test Item (Factory New)", purchasePrice: 99.99 };
        const res = await axios.post(`${BASE_URL}/inventory`, testData);
        console.log("   [PASS] Status:", res.status, "Response:", res.data);
    } catch (e) {
        console.error("   [FAIL] POST /api/inventory:", e.message);
    }

    // 3. Verify Persistence (GET again)
    try {
        console.log("3. Verifying Persistence...");
        const res = await axios.get(`${BASE_URL}/inventory`);
        console.log("   [DEBUG] Full Inventory:", JSON.stringify(res.data, null, 2));

        const item = res.data["Test Item (Factory New)"];
        if (item && item.purchasePrice === 99.99) {
            console.log("   [PASS] Persistence working.");
        } else {
            console.error("   [FAIL] Persistence failed. Item missing or wrong value.");
        }
    } catch (e) {
        console.error("   [FAIL] Persistence check:", e.message);
    }

    // 4. Test Real Item Tracking (Images)
    try {
        console.log("4. Testing POST /api/track (Real Item)...");
        // Use a cheap, common skin
        const skin = { name: "AK-47 | Slate", wear: "Field-Tested" };
        const res = await axios.post(`${BASE_URL}/track`, skin);
        console.log("   [PASS] Track status:", res.status);
        if (res.data.image && res.data.image.startsWith("http")) {
            console.log("   [PASS] Got Image URL:", res.data.image);
        } else {
            console.error("   [FAIL] No Image URL returned:", res.data);
        }
    } catch (e) {
        console.error("   [FAIL] Track Item:", e.message);
    }

    console.log("=== DIAGNOSTICS COMPLETE ===");
}

runDiagnostics();
