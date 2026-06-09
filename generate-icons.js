/**
 * generate-icons.js
 * Zero dependencies — uses only Node.js built-ins (fs, path).
 * Writes SVG icons into ./icons/  (browsers & Android accept SVG icons).
 *
 * Run with:  node generate-icons.js
 */

const fs   = require('fs');
const path = require('path');

const SIZES  = [72, 96, 128, 144, 152, 192, 384, 512];
const outDir = path.join(__dirname, 'icons');

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

function makeSVG(size) {
  const cx  = size / 2;
  const cy  = size / 2;
  const r   = size / 2;
  const ring     = (r * 0.82).toFixed(1);
  const ringW    = (size * 0.04).toFixed(1);
  const needleLen = (r * 0.55).toFixed(1);
  const dotR     = (r * 0.12).toFixed(1);
  const hubR     = (r * 0.07).toFixed(1);
  // Needle points toward ~10 o'clock (225° from right = -135° SVG)
  const angle = -Math.PI * 0.75;
  const nx = (cx + r * 0.55 * Math.cos(angle)).toFixed(1);
  const ny = (cy + r * 0.55 * Math.sin(angle)).toFixed(1);
  const fontSize = (size * 0.18).toFixed(1);
  const labelY   = (cy + r * 0.38).toFixed(1);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <!-- Background -->
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="#0a0e1a"/>
  <!-- Outer ring -->
  <circle cx="${cx}" cy="${cy}" r="${ring}" fill="none" stroke="#00ff9c" stroke-width="${ringW}"/>
  <!-- Speed arc hint (bottom half) -->
  <path d="M ${(cx - r*0.6).toFixed(1)} ${(cy + r*0.15).toFixed(1)} A ${(r*0.6).toFixed(1)} ${(r*0.6).toFixed(1)} 0 0 1 ${(cx + r*0.6).toFixed(1)} ${(cy + r*0.15).toFixed(1)}"
        fill="none" stroke="#1a2236" stroke-width="${(size*0.06).toFixed(1)}" stroke-linecap="round"/>
  <!-- Needle -->
  <line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}"
        stroke="#ff4d6a" stroke-width="${(size*0.045).toFixed(1)}" stroke-linecap="round"/>
  <!-- Center hub -->
  <circle cx="${cx}" cy="${cy}" r="${hubR}" fill="#00ff9c"/>
  <!-- "ST" label -->
  <text x="${cx}" y="${labelY}" text-anchor="middle" dominant-baseline="middle"
        font-family="monospace" font-weight="700" font-size="${fontSize}"
        fill="#e8edf5" letter-spacing="1">ST</text>
</svg>`;
}

SIZES.forEach(size => {
  const svg      = makeSVG(size);
  const filePath = path.join(outDir, `icon-${size}.svg`);
  fs.writeFileSync(filePath, svg, 'utf8');
  console.log(`✓ icons/icon-${size}.svg`);
});

console.log('\n✅ All SVG icons generated in ./icons/');
console.log('   Update manifest.json icon "type" to "image/svg+xml" if needed,');
console.log('   or use a tool like sharp/Squoosh to convert to PNG for maximum compatibility.');
