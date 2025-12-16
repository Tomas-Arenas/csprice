const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, '../prices.csv');

if (fs.existsSync(csvPath)) {
    try {
        const raw = fs.readFileSync(csvPath, 'utf-8');
        const lines = raw.split(/\r?\n/);

        const normalized = lines.map((line, index) => {
            if (line.trim() === '') return line;

            const parts = line.split(',');
            // If it's the header row
            if (index === 0) {
                if (parts.length === 4) {
                    return 'date,name,wear,price,image';
                }
                if (parts.length === 5 && parts[4] === '') {
                    return 'date,name,wear,price,image';
                }
                return line;
            }

            // Data rows
            if (parts.length === 4) {
                return line + ',';
            }
            return line;
        });

        const newContent = normalized.join('\n');
        fs.writeFileSync(csvPath, newContent);
        console.log("CSV Repaired (Simple logic).");

    } catch (err) {
        console.error("Migration failed:", err);
    }
} else {
    console.log("No CSV found.");
}
