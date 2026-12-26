// 道具与界面图标：手画 SVG，粗墨线
const w = (b, v = '0 0 64 64') => `<svg viewBox="${v}" fill="none" stroke="#17110f" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${b}</svg>`;
const teeth = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283, b = a + 0.32, c = a + 0.628; return `${i ? 'L' : 'M'}${32 + Math.cos(a) * 20} ${32 + Math.sin(a) * 20}L${32 + Math.cos(b) * 28} ${32 + Math.sin(b) * 28}L${32 + Math.cos(c) * 20} ${32 + Math.sin(c) * 20}`; }).join('') + 'Z';
export const ICON = {
  nitro: w('<rect x="20" y="20" width="24" height="38" rx="8" fill="var(--r,#1fb5ff)"/><rect x="26" y="8" width="12" height="12" fill="#fff3d6"/><path d="M14 12h12M20 36h24" /><path d="M34 26l-8 14h8l-3 12 10-16h-8z" fill="#fff3d6" stroke-width="3"/>'),
  saw: w(`<path d="${teeth}" fill="#dfe5e6"/><circle cx="32" cy="32" r="8" fill="#e2323f"/>`),
  oil: w('<path d="M16 14h30v34H16z" fill="#e2323f"/><path d="M13 14h36M13 25h36M13 38h36"/><path d="M46 44c10 2 14 14 4 15H12c-9 0-8-9 4-11z" fill="#3a2f52"/>'),
  goo: w('<circle cx="31" cy="37" r="20" fill="#c6e03a"/><path d="M31 17v-6c0-5 9-6 12-2"/><circle cx="46" cy="9" r="4" fill="#ff5a1f"/><path d="M20 34c2-6 6-9 11-9" stroke="#fff"/>'),
  magnet: w('<path d="M12 12v22a20 20 0 0040 0V12H39v22a7 7 0 01-14 0V12z" fill="#e2323f"/><path d="M12 12h13v11H12zM39 12h13v11H39z" fill="#fff3d6"/>'),
  emp: w('<circle cx="32" cy="32" r="25" fill="#5b3ea6"/><path d="M36 10L19 36h12l-4 18 19-27H33z" fill="#ffe14d"/>'),
  shield: w('<path d="M32 6l23 8v17c0 15-11 23-23 27C20 54 9 46 9 31V14z" fill="#25d0bd"/><path d="M32 6v52M9 30h46" stroke-width="3"/><circle cx="20" cy="20" r="2" fill="#17110f"/><circle cx="44" cy="20" r="2" fill="#17110f"/>'),
  dust: w('<path d="M18 22h28l4 36H14z" fill="#d9a05a"/><path d="M22 10h20v12H22z" fill="#fff3d6"/><path d="M8 34c8-6 12 6 20 0s12 6 20 0 8 2 8 2M10 47c8-6 12 6 20 0s12 6 20 0" />'),
  rocket: w('<path d="M8 22h30c12 0 20 7 20 11s-8 11-20 11H8z" fill="#ff5a1f"/><path d="M42 23l6-14 5 15M42 43l6 13 5-14" fill="#fff3d6"/><circle cx="43" cy="31" r="4" fill="#fff3d6"/><path d="M8 24l-5 5 5 4-5 5 5 5" fill="#ffc21a"/>'),
  giant: w('<path d="M8 48V34l8-3 7-13h20l8 13 6 3v14z" fill="#e2323f"/><circle cx="19" cy="49" r="8" fill="#17110f"/><circle cx="46" cy="49" r="8" fill="#17110f"/><path d="M32 14V3M32 3l-6 6M32 3l6 6M24 30h17" stroke-width="5"/>'),
  swap: w('<path d="M12 24h30v-9l14 14-14 14v-9H12z" transform="translate(0 -9)" fill="#b05cff"/><path d="M52 40H22v-9L8 45l14 14v-9h30z" transform="translate(0 1)" fill="#ffc21a"/>'),
  fake: w('<path d="M10 14h44v42H10z" fill="#ff6a3a"/><path d="M17 21h30v28H17z" fill="#fff3d6" stroke-width="3"/><path d="M25 30c0-9 14-9 14 0 0 5-7 5-7 10M32 46v.5" stroke="#e2323f" stroke-width="6"/>'),
  strip: w('<path d="M5 44h54v9H5z" fill="#ffc21a"/><path d="M9 44l5-20 5 20M23 44l5-20 5 20M37 44l5-20 5 20" fill="#dfe5e6"/><path d="M32 4v12M32 16l-5-5M32 16l5-5" stroke-width="4"/>'),
  block: w('<path d="M5 20h54v18H5z" fill="#fff3d6"/><path d="M11 20h12L13 38H5v-8zM31 20h12L33 38H21zM51 20h8v6l-6 12H41z" fill="#e2323f" stroke-width="3"/><path d="M14 38v18M50 38v18M8 56h12M44 56h12"/><circle cx="14" cy="14" r="5" fill="#ff3b30"/><circle cx="50" cy="14" r="5" fill="#2f7bff"/>'),
  engine: w('<path d="M14 22h30v6h7v-5h7v24h-7v-5h-5l-6 8H22l-6-7h-4V31h2z" fill="var(--r,#8d959f)"/><path d="M22 22v-8h16v8M18 14h24M6 30v14M6 37h6"/><path d="M24 32h14M24 40h14" stroke="#fff3d6"/>'),
  turbo: w('<path d="M32 10h24v14H43a20 20 0 11-11-14z" fill="var(--r,#8d959f)"/><circle cx="29" cy="33" r="11" fill="#fff3d6"/><path d="M29 33V22M29 33l9 6M29 33l-10 5" stroke-width="5"/>'),
  tire: w('<circle cx="32" cy="32" r="26" fill="#3a3438"/><circle cx="32" cy="32" r="16" fill="var(--r,#8d959f)"/><path d="M32 16v32M18 24l28 16M46 24L18 40" stroke-width="4"/><circle cx="32" cy="32" r="4" fill="#fff3d6"/>'),
  bump: w('<path d="M4 26c8-8 48-8 56 0v14c-8 5-48 5-56 0z" fill="var(--r,#8d959f)"/><path d="M16 23v18M48 23v18M4 33h56"/><path d="M20 22V11h24v11" /><circle cx="26" cy="48" r="5" fill="#fff3d6"/><circle cx="38" cy="48" r="5" fill="#fff3d6"/>'),
  water: w('<path d="M4 38h22l4-8h8v26h-8l-4-8H4z" fill="#e2323f"/><path d="M42 40c6-2 10-10 18-10M42 45c6 0 12-2 18 2M42 50c5 2 8 8 16 8" stroke="#1f9fff" stroke-width="6"/><path d="M40 6c7 9 9 12 9 16a9 9 0 01-18 0c0-4 2-7 9-16z" fill="#6fd0ff"/>'),
  bomb: w('<circle cx="29" cy="38" r="20" fill="#3a3234"/><path d="M41 22l7-8M48 14c4-5 9-2 9 2" stroke-width="5"/><circle cx="56" cy="17" r="4" fill="#ffc21a"/><path d="M18 34c2-6 6-9 11-9" stroke="#fff"/>'),
  gear: w(`<path d="${teeth}" fill="#fff3d6"/><circle cx="32" cy="32" r="9" fill="#17110f"/>`),
  pause: w('<path d="M20 14v36M44 14v36" stroke-width="11"/>'), left: w('<path d="M42 10L16 32l26 22z" fill="#ffc21a"/>'), right: w('<path d="M22 10l26 22-26 22z" fill="#ffc21a"/>'),
};
