const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const csvPath = path.join(__dirname, 'prices.csv');

try {
    const content = fs.readFileSync(csvPath);
    console.log("File read successfully. Size:", content.length);

    // Simulate server/index.js logic
    const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        relax_column_count: true
    });

    console.log("Success! Records found:", records.length);
    if (records.length > 0) {
        console.log("Sample record:", records[0]);
    }
} catch (err) {
    console.error("PARSING ERROR:", err.message);
}
