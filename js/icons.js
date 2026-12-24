// 道具与界面图标：手画 SVG，粗墨线
const w = (b, v = '0 0 64 64') => `<svg viewBox="${v}" fill="none" stroke="#17110f" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${b}</svg>`;
const teeth = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283, b = a + 0.32, c = a + 0.628; return `${i ? 'L' : 'M'}${32 + Math.cos(a) * 20} ${32 + Math.sin(a) * 20}L${32 + Math.cos(b) * 28} ${32 + Math.sin(b) * 28}L${32 + Math.cos(c) * 20} ${32 + Math.sin(c) * 20}`; }).join('') + 'Z';
export const ICON = {
  nitro: w('<rect x="20" y="20" width="24" height="38" rx="8" fill="#1fb5ff"/><rect x="26" y="8" width="12" height="12" fill="#fff3d6"/><path d="M14 12h12M20 36h24" /><path d="M34 26l-8 14h8l-3 12 10-16h-8z" fill="#fff3d6" stroke-width="3"/>'),
  saw: w(`<path d="${teeth}" fill="#dfe5e6"/><circle cx="32" cy="32" r="8" fill="#e2323f"/>`),
  oil: w('<path d="M16 14h30v34H16z" fill="#e2323f"/><path d="M13 14h36M13 25h36M13 38h36"/><path d="M46 44c10 2 14 14 4 15H12c-9 0-8-9 4-11z" fill="#3a2f52"/>'),
  goo: w('<circle cx="31" cy="37" r="20" fill="#c6e03a"/><path d="M31 17v-6c0-5 9-6 12-2"/><circle cx="46" cy="9" r="4" fill="#ff5a1f"/><path d="M20 34c2-6 6-9 11-9" stroke="#fff"/>'),
  magnet: w('<path d="M12 12v22a20 20 0 0040 0V12H39v22a7 7 0 01-14 0V12z" fill="#e2323f"/><path d="M12 12h13v11H12zM39 12h13v11H39z" fill="#fff3d6"/>'),
  emp: w('<circle cx="32" cy="32" r="25" fill="#5b3ea6"/><path d="M36 10L19 36h12l-4 18 19-27H33z" fill="#ffe14d"/>'),
  shield: w('<path d="M32 6l23 8v17c0 15-11 23-23 27C20 54 9 46 9 31V14z" fill="#25d0bd"/><path d="M32 6v52M9 30h46" stroke-width="3"/><circle cx="20" cy="20" r="2" fill="#17110f"/><circle cx="44" cy="20" r="2" fill="#17110f"/>'),
  dust: w('<path d="M18 22h28l4 36H14z" fill="#d9a05a"/><path d="M22 10h20v12H22z" fill="#fff3d6"/><path d="M8 34c8-6 12 6 20 0s12 6 20 0 8 2 8 2M10 47c8-6 12 6 20 0s12 6 20 0" />'),
  rocket: w('<path d="M8 22h30c12 0 20 7 20 11s-8 11-20 11H8z" fill="#ff5a1f"/><path d="M42 23l6-14 5 15M42 43l6 13 5-14" fill="#fff3d6"/><circle cx="43" cy="31" r="4" fill="#fff3d6"/><path d="M8 24l-5 5 5 4-5 5 5 5" fill="#ffc21a"/>'),
  gear: w(`<path d="${teeth}" fill="#fff3d6"/><circle cx="32" cy="32" r="9" fill="#17110f"/>`),
  pause: w('<path d="M20 14v36M44 14v36" stroke-width="11"/>'), left: w('<path d="M42 10L16 32l26 22z" fill="#ffc21a"/>'), right: w('<path d="M22 10l26 22-26 22z" fill="#ffc21a"/>'),
};
