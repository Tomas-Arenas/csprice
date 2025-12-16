
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const csvPath = path.join(__dirname, 'prices.csv');

try {
    console.log(`Reading from ${csvPath}`);
    const content = fs.readFileSync(csvPath);
    console.log('Raw content:');
    console.log(content.toString());

    console.log('Parsing...');
    const records = parse(content, {
        columns: true,
        cast: true,
        skip_empty_lines: true,
        bom: true
    });
    console.log('Success!');
    console.log(records);
} catch (err) {
    console.error('FAILED to parse:');
    console.error(err);
}
