function svgPhoto(label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" fill="#1c2330"/>
    <rect x="40" y="40" width="520" height="320" fill="#0a0e14" stroke="#00d0c2" stroke-width="2"/>
    <text x="300" y="180" font-family="JetBrains Mono, monospace" font-size="18" fill="#a8b3c0" text-anchor="middle">DRONE CAMERA · DROP CONFIRMATION</text>
    <text x="300" y="230" font-family="JetBrains Mono, monospace" font-size="22" fill="#e8eef5" text-anchor="middle">${label}</text>
    <circle cx="300" cy="290" r="36" fill="none" stroke="#00d0c2" stroke-width="3"/>
    <circle cx="300" cy="290" r="6" fill="#00d0c2"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const samplePhotos = {
  o1: svgPhoto('PARCEL 1 · PORCH DROP'),
  o2: svgPhoto('PARCEL 2 · DOORSTEP'),
  o3: svgPhoto('PARCEL 3 · BALCONY'),
  o4: svgPhoto('PARCEL 4 · MAILBOX'),
  o5: svgPhoto('PARCEL 5 · YARD'),
} as const;
