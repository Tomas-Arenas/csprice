const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, '../prices.csv');

if (fs.existsSync(csvPath)) {
    let content = fs.readFileSync(csvPath, 'utf-8');
    const lines = content.split(/\r?\n/);

    // Check first line
    if (lines.length > 0) {
        if (!lines[0].includes('image')) {
            console.log("Header missing image. Updating...");
            lines[0] = 'date,name,wear,price,image';
            fs.writeFileSync(csvPath, lines.join('\n'));
            console.log("Header updated.");
        } else {
            console.log("Header already correct.");
        }
    }
}
