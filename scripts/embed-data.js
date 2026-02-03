const fs = require('fs');
const path = require('path');

// Usage: node scripts/embed-data.js <path-to-your-backup.json>
const jsonPath = process.argv[2];
const targetFile = path.join(__dirname, '../services/storageService.ts');

// 1. Validation
if (!jsonPath) {
    console.error('\x1b[31m%s\x1b[0m', 'Error: Please provide the path to your JSON backup file.');
    console.log('Usage: node scripts/embed-data.js ./my-backup.json');
    process.exit(1);
}

if (!fs.existsSync(jsonPath)) {
    console.error('\x1b[31m%s\x1b[0m', `Error: File not found at ${jsonPath}`);
    process.exit(1);
}

if (!fs.existsSync(targetFile)) {
    console.error('\x1b[31m%s\x1b[0m', `Error: Target file not found at ${targetFile}`);
    process.exit(1);
}

try {
    console.log('Reading data...');
    const jsonData = fs.readFileSync(jsonPath, 'utf-8');
    
    // Verify valid JSON
    const parsed = JSON.parse(jsonData);
    if (!Array.isArray(parsed)) {
        throw new Error("JSON file must contain an array of ArtPieces.");
    }
    
    // Prepare the content string (remove array brackets from JSON string since we inject inside existing brackets)
    // Actually, simpler strategy: We will inject individual objects separated by commas.
    // However, JSON.stringify(parsed) creates "[{...}, {...}]". 
    // We need the content *inside* the outer brackets.
    const jsonString = JSON.stringify(parsed, null, 2);
    const contentToInject = jsonString.substring(1, jsonString.length - 1); // Remove first [ and last ]

    console.log('Reading target file...');
    let targetContent = fs.readFileSync(targetFile, 'utf-8');

    // 2. Regex Replacement
    // Look for content between the markers
    const startMarker = '// __EMBED_DATA_START__';
    const endMarker = '// __EMBED_DATA_END__';
    
    const startIndex = targetContent.indexOf(startMarker);
    const endIndex = targetContent.indexOf(endMarker);

    if (startIndex === -1 || endIndex === -1) {
        throw new Error("Could not find insertion markers in services/storageService.ts");
    }

    const newContent = 
        targetContent.substring(0, startIndex + startMarker.length) + 
        '\n' + contentToInject + '\n' +
        targetContent.substring(endIndex);

    // 3. Write back
    fs.writeFileSync(targetFile, newContent, 'utf-8');
    
    console.log('\x1b[32m%s\x1b[0m', `Success! Embedded ${parsed.length} art pieces into services/storageService.ts`);
    console.log('You can now build or deploy your application.');

} catch (error) {
    console.error('\x1b[31m%s\x1b[0m', 'Failed to embed data:');
    console.error(error.message);
    process.exit(1);
}