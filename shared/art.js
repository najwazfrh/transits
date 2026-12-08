// Ilustrasi untuk hero beranda (SVG, bergerak lewat CSS)

export const ilustrasiMotor = () => `
<svg viewBox="0 0 220 140" aria-hidden="true">
  <ellipse cx="112" cy="128" rx="86" ry="6" fill="#00134a" opacity=".35"/>
  <g class="bob">
    <!-- pengendara -->
    <circle cx="96" cy="22" r="12" fill="#ffc928"/>
    <path d="M84 22a12 12 0 0 1 24 0z" fill="#fff"/>
    <path d="M90 36h14l10 30H86z" fill="#3db8ff"/>
    <path d="M104 44l26 6" stroke="#3db8ff" stroke-width="8" stroke-linecap="round"/>
    <path d="M92 64l-8 26" stroke="#0c1838" stroke-width="9" stroke-linecap="round"/>
    <!-- badan motor -->
    <path d="M34 98c2-20 18-32 42-32h44l16 26c3 6-1 12-8 12H58c-14 0-24-2-24-6z" fill="#ffffff"/>
    <path d="M58 84h60" stroke="#dbe6ff" stroke-width="5" stroke-linecap="round"/>
    <rect x="60" y="56" width="46" height="13" rx="6.5" fill="#0c1838"/>
    <path d="M124 68l20-34h14" stroke="#0c1838" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M146 44l20 58" stroke="#0c1838" stroke-width="7" stroke-linecap="round"/>
    <path d="M152 32h18" stroke="#ffc928" stroke-width="6" stroke-linecap="round"/>
    <circle cx="162" cy="58" r="6" fill="#ffc928"/>
  </g>
  <g class="wheel"><circle cx="56" cy="106" r="21" fill="#0c1838"/><circle cx="56" cy="106" r="9" fill="#c9d6f2"/><path d="M56 88v36M38 106h36" stroke="#3a4a72" stroke-width="2"/></g>
  <g class="wheel"><circle cx="166" cy="106" r="21" fill="#0c1838"/><circle cx="166" cy="106" r="9" fill="#c9d6f2"/><path d="M166 88v36M148 106h36" stroke="#3a4a72" stroke-width="2"/></g>
</svg>`

export const ilustrasiBuggy = () => `
<svg viewBox="0 0 220 140" aria-hidden="true">
  <ellipse cx="110" cy="128" rx="92" ry="6" fill="#00134a" opacity=".35"/>
  <g class="bob">
    <rect x="30" y="18" width="160" height="12" rx="6" fill="#ffc928"/>
    <path d="M44 30v42M176 30v42" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <path d="M26 72h168c6 0 10 4 10 10v16c0 4-3 6-6 6H22c-3 0-6-2-6-6V84c0-7 4-12 10-12z" fill="#ffffff"/>
    <rect x="58" y="52" width="40" height="22" rx="6" fill="#3db8ff"/>
    <rect x="106" y="52" width="40" height="22" rx="6" fill="#3db8ff"/>
    <path d="M30 88h160" stroke="#dbe6ff" stroke-width="5" stroke-linecap="round"/>
    <circle cx="196" cy="86" r="5" fill="#ffc928"/>
  </g>
  <g class="wheel"><circle cx="58" cy="108" r="18" fill="#0c1838"/><circle cx="58" cy="108" r="7" fill="#c9d6f2"/><path d="M58 93v30M43 108h30" stroke="#3a4a72" stroke-width="2"/></g>
  <g class="wheel"><circle cx="164" cy="108" r="18" fill="#0c1838"/><circle cx="164" cy="108" r="7" fill="#c9d6f2"/><path d="M164 93v30M149 108h30" stroke="#3a4a72" stroke-width="2"/></g>
</svg>`
