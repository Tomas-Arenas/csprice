const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');

const csvPath = path.join(__dirname, '../prices.csv');

if (fs.existsSync(csvPath)) {
    try {
        const raw = fs.readFileSync(csvPath, 'utf-8');
        // Split by lines to handle manually before parsing, 
        // because the parser throws error on inconsistent columns.
        const lines = raw.split(/\r?\n/).filter(l => l.trim() !== '');

        const normalized = lines.map((line, index) => {
            // Assume 5 columns: date,name,wear,price,image
            // If line has only 3 commas (4 columns), append a comma
            const commaCount = (line.match(/,/g) || []).length;
            if (commaCount === 3) {
                return line + ','; // Add empty image column
            }
            return line;
        });

        const newContent = normalized.join('\n') + '\n';
        fs.writeFileSync(csvPath, newContent);
        console.log("CSV Repaired. Normalized " + lines.length + " lines.");

    } catch (err) {
        console.error("Migration failed:", err);
    }
} else {
    console.log("No CSV found.");
}
