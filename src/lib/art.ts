/**
 * Procedural, illustrated placeholder art (never photos of real people).
 * Scenes stand in for the back camera, avatars for the front-camera inset.
 */

const enc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}

const SKIN = ["#F6D3B8", "#E8B48F", "#C98E64", "#A86B45", "#7A4A2E", "#5A3622"];
const HAIR = ["#2B1D16", "#5B3A26", "#A0522D", "#D9A45B", "#1F1F2E", "#8C8C99", "#B23A48"];
const SHIRT = ["#FF7A59", "#6C9A8B", "#5B7DB1", "#E9C46A", "#9C89B8", "#2A9D8F", "#F4A261"];

export function avatarSvg(seed: string): string {
  const r = rng(seed);
  const skin = SKIN[Math.floor(r() * SKIN.length)];
  const hair = HAIR[Math.floor(r() * HAIR.length)];
  const shirt = SHIRT[Math.floor(r() * SHIRT.length)];
  const bg = ["#FFE8DC", "#E6F2EE", "#E8ECF7", "#FFF3D6", "#F1E9F7"][Math.floor(r() * 5)];
  const style = Math.floor(r() * 4);
  const hairPath = [
    `<path d="M50 70 Q50 30 100 30 Q150 30 150 70 L150 95 Q140 60 100 58 Q60 60 50 95 Z" fill="${hair}"/>`,
    `<path d="M45 110 Q40 30 100 28 Q160 30 155 110 L150 160 L135 100 Q100 55 65 100 L50 160 Z" fill="${hair}"/>`,
    `<circle cx="100" cy="52" r="30" fill="${hair}"/><path d="M55 80 Q60 40 100 42 Q140 40 145 80 Q120 62 100 64 Q80 62 55 80Z" fill="${hair}"/>`,
    `<path d="M58 68 Q70 40 100 40 Q130 40 142 68 Q120 55 100 56 Q80 55 58 68Z" fill="${hair}"/>`,
  ][style];
  const glasses = r() > 0.7 ? `<g stroke="#2B2320" stroke-width="3" fill="none"><circle cx="82" cy="95" r="11"/><circle cx="118" cy="95" r="11"/><path d="M93 95h14"/></g>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${bg}"/>
<path d="M30 200 Q40 150 100 145 Q160 150 170 200Z" fill="${shirt}"/>
<rect x="88" y="120" width="24" height="30" rx="10" fill="${skin}"/>
<ellipse cx="100" cy="92" rx="45" ry="50" fill="${skin}"/>
${hairPath}
<circle cx="82" cy="96" r="4" fill="#2B2320"/><circle cx="118" cy="96" r="4" fill="#2B2320"/>
<path d="M86 116 Q100 126 114 116" stroke="#2B2320" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<circle cx="72" cy="110" r="6" fill="#FF7A59" opacity=".25"/><circle cx="128" cy="110" r="6" fill="#FF7A59" opacity=".25"/>
${glasses}</svg>`;
}

export type SceneKind =
  | "coffee"
  | "desk"
  | "park"
  | "kitchen"
  | "bike"
  | "books"
  | "plants"
  | "sunset"
  | "gym"
  | "music"
  | "beach"
  | "city";

export function sceneSvg(kind: SceneKind, seed: string = kind): string {
  const r = rng(seed);
  const tint = ["#FFE1D3", "#DDEFE8", "#E3E8F7", "#FFF0CC", "#EFE3F6"][Math.floor(r() * 5)];
  const accent = SHIRT[Math.floor(r() * SHIRT.length)];
  const scenes: Record<SceneKind, string> = {
    coffee: `<rect width="300" height="400" fill="${tint}"/><rect y="250" width="300" height="150" fill="#C9A27E"/><ellipse cx="150" cy="255" rx="70" ry="14" fill="#B08968"/><path d="M95 180h110l-12 80h-86z" fill="#fff"/><ellipse cx="150" cy="182" rx="55" ry="10" fill="#6F4E37"/><path d="M205 195q30 0 25 25t-30 20" stroke="#fff" stroke-width="10" fill="none"/><path d="M130 160q-10-20 5-35M160 160q-10-20 5-35" stroke="#fff" stroke-width="5" fill="none" opacity=".8" stroke-linecap="round"/>`,
    desk: `<rect width="300" height="400" fill="${tint}"/><rect y="270" width="300" height="130" fill="#D8C3A5"/><rect x="60" y="130" width="180" height="120" rx="10" fill="#2B2320"/><rect x="70" y="140" width="160" height="100" rx="4" fill="#8FB8DE"/><rect x="85" y="160" width="90" height="8" rx="4" fill="#fff" opacity=".8"/><rect x="85" y="178" width="120" height="8" rx="4" fill="#fff" opacity=".6"/><rect x="85" y="196" width="70" height="8" rx="4" fill="#fff" opacity=".6"/><rect x="130" y="250" width="40" height="22" fill="#2B2320"/><circle cx="245" cy="255" r="16" fill="${accent}"/>`,
    park: `<rect width="300" height="400" fill="#CFE8F5"/><circle cx="240" cy="70" r="30" fill="#FFD166"/><rect y="260" width="300" height="140" fill="#8BC48A"/><circle cx="70" cy="200" r="60" fill="#5E9E6B"/><rect x="62" y="230" width="16" height="50" fill="#7A5230"/><circle cx="210" cy="215" r="45" fill="#6FAF7B"/><rect x="204" y="240" width="12" height="40" fill="#7A5230"/><path d="M0 330 Q150 300 300 340" stroke="#E9D8A6" stroke-width="26" fill="none"/>`,
    kitchen: `<rect width="300" height="400" fill="${tint}"/><rect y="240" width="300" height="160" fill="#EADBC8"/><rect x="40" y="200" width="220" height="50" rx="8" fill="#fff"/><circle cx="110" cy="190" r="38" fill="#3A3A3A"/><circle cx="110" cy="190" r="28" fill="#FFF3D6"/><circle cx="102" cy="185" r="10" fill="#FFB703"/><rect x="148" y="185" width="70" height="10" rx="5" fill="#3A3A3A"/><circle cx="215" cy="160" r="18" fill="#E76F51"/><circle cx="195" cy="150" r="12" fill="#8AB17D"/>`,
    bike: `<rect width="300" height="400" fill="#FCE5CD"/><rect y="290" width="300" height="110" fill="#BFB5A8"/><circle cx="90" cy="260" r="45" stroke="#2B2320" stroke-width="7" fill="none"/><circle cx="215" cy="260" r="45" stroke="#2B2320" stroke-width="7" fill="none"/><path d="M90 260 L140 190 L200 190 L215 260 M140 190 L160 260 L90 260 M200 190 L195 170" stroke="${accent}" stroke-width="8" fill="none" stroke-linejoin="round"/><rect x="125" y="178" width="30" height="8" rx="4" fill="#2B2320"/>`,
    books: `<rect width="300" height="400" fill="${tint}"/><rect y="280" width="300" height="120" fill="#C2A383"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${50 + i * 34}" y="${150 + (i % 3) * 12}" width="28" height="${130 - (i % 3) * 12}" rx="3" fill="${SHIRT[(i + 2) % SHIRT.length]}"/>`).join("")}<rect x="40" y="278" width="220" height="10" fill="#7A5230"/>`,
    plants: `<rect width="300" height="400" fill="#F1F6EE"/><rect x="0" y="300" width="300" height="100" fill="#E2D4C1"/><path d="M150 300 L120 240 L180 240 Z" fill="#E07A5F"/><path d="M150 240 Q100 160 140 100 Q150 170 150 240" fill="#6A994E"/><path d="M150 240 Q210 170 190 110 Q160 170 150 240" fill="#81B29A"/><path d="M150 240 Q130 190 90 180 Q120 220 150 240" fill="#A7C957"/><rect x="40" y="260" width="50" height="40" rx="6" fill="${accent}"/><circle cx="65" cy="245" r="22" fill="#6A994E"/>`,
    sunset: `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4A261"/><stop offset="1" stop-color="#E76F51"/></linearGradient></defs><rect width="300" height="400" fill="url(#g)"/><circle cx="150" cy="250" r="55" fill="#FFD166"/><rect y="260" width="300" height="140" fill="#264653"/><path d="M0 300 Q75 285 150 300 T300 300" stroke="#FFD166" stroke-width="4" fill="none" opacity=".6"/>`,
    gym: `<rect width="300" height="400" fill="${tint}"/><rect y="290" width="300" height="110" fill="#5C677D"/><rect x="70" y="200" width="160" height="14" rx="7" fill="#2B2320"/><rect x="50" y="170" width="24" height="74" rx="6" fill="${accent}"/><rect x="226" y="170" width="24" height="74" rx="6" fill="${accent}"/><rect x="30" y="185" width="20" height="44" rx="5" fill="${accent}"/><rect x="250" y="185" width="20" height="44" rx="5" fill="${accent}"/>`,
    music: `<rect width="300" height="400" fill="#2B2D42"/><circle cx="150" cy="210" r="90" fill="#111"/><circle cx="150" cy="210" r="30" fill="${accent}"/><circle cx="150" cy="210" r="5" fill="#fff"/><circle cx="150" cy="210" r="65" stroke="#333" stroke-width="2" fill="none"/><path d="M250 90 L210 200" stroke="#ccc" stroke-width="6"/><circle cx="250" cy="90" r="10" fill="#ccc"/>`,
    beach: `<rect width="300" height="400" fill="#BDE0FE"/><circle cx="70" cy="80" r="28" fill="#FFD166"/><rect y="220" width="300" height="80" fill="#4D9DE0"/><path d="M0 230 Q40 220 80 230 T160 230 T240 230 T320 230" stroke="#fff" stroke-width="4" fill="none" opacity=".7"/><rect y="290" width="300" height="110" fill="#F2D0A4"/><path d="M200 330 L230 230" stroke="#7A5230" stroke-width="5"/><path d="M175 240 Q230 190 285 240 Z" fill="${accent}"/>`,
    city: `<rect width="300" height="400" fill="#E3E8F7"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${i * 62}" y="${140 + ((i * 37) % 90)}" width="56" height="${300 - ((i * 37) % 90)}" fill="${["#8D99AE", "#6D7A93", "#A3B1C6", "#7D8BA6", "#9AA7BD"][i]}"/>`).join("")}${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${12 + (i % 4) * 70}" y="${250 + Math.floor(i / 4) * 40}" width="14" height="18" fill="#FFE8A3"/>`).join("")}`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice">${scenes[kind]}</svg>`;
}

export const avatarUrl = (seed: string) => enc(avatarSvg(seed));
export const sceneUrl = (kind: SceneKind, seed?: string) => enc(sceneSvg(kind, seed));
