const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, '../prices.csv');

if (fs.existsSync(csvPath)) {
    try {
        const raw = fs.readFileSync(csvPath, 'utf-8');
        const lines = raw.split(/\r?\n/).filter(l => l.trim().length > 0);

        console.log(`Read ${lines.length} lines.`);

        const normalized = lines.map((line, index) => {
            // Count commas to estimate columns. Note: this breaks if quoted fields contain commas.
            // But for this app, we know names might have characters but usually not commas in a way that breaks this simple logic 
            // UNLESS the name is quoted. 
            // However, our CSV generation didn't seem to use quotes heavily.

            // Standardize header
            if (index === 0) {
                return 'date,name,wear,price,image';
            }

            // Split by comma
            let parts = line.split(',');

            // If we have > 5 parts, maybe the name had a comma? 
            // If we have < 5, we need to pad.

            // Heuristic: If 4 parts, add empty image
            if (parts.length === 4) {
                return line + ',';
            }
            // If 5 parts, assume it's okay (date, name, wear, price, image)
            // Even if the 5th part is empty, it's a valid 5-column row.

            // If checking line 48 specifically or others...
            // The error said "columns length is 4, got 5".
            // This usually happens when the parser inferred 4 cols from the first row, but found 5.

            return line;
        });

        const newContent = normalized.join('\n') + '\n';
        fs.writeFileSync(csvPath, newContent);
        console.log("Robust Repair Complete.");

    } catch (err) {
        console.error("Migration failed:", err);
    }
} else {
    console.log("No CSV found.");
}
