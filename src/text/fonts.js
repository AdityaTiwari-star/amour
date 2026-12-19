/**
 * Loads every bundled font (all local, no CDN) as a FontFace so the browser's own
 * text engine (HarfBuzz) can shape Arabic, Indic, Thai, Khmer, CJK… when the atlas is built.
 */
const urls = import.meta.glob('../assets/fonts/*.woff', { eager: true, query: '?url', import: 'default' });

const fontUrl = (key) => urls[`../assets/fonts/${key}.woff`];

export const FONT_SCALE = {
  // Relative glyph size per script so that mixed rows keep a similar visual weight.
  roman: 1, italic: 1, serifText: 1,
  arabic: 0.86, Hebrew: 0.92, Georgian: 0.92, Armenian: 0.92, Ethiopic: 0.84,
  devanagari: 0.8, bengali: 0.8, tamil: 0.76, Telugu: 0.76, Kannada: 0.76, Malayalam: 0.74,
  Gujarati: 0.82, Gurmukhi: 0.82, Sinhala: 0.76, Thai: 0.8, Khmer: 0.74, Myanmar: 0.72,
  jp: 0.84, kr: 0.84, han: 0.84,
};
export const RTL_FONTS = new Set(['arabic', 'Hebrew']);

export async function loadFonts(keys) {
  const faces = [...new Set(keys)].map(async (key) => {
    const face = new FontFace(key, `url(${fontUrl(key)})`);
    await face.load();
    document.fonts.add(face);
  });
  await Promise.all(faces);
}

/** The display face used by the interface itself (header title and dedication). */
export function loadUiFont() {
  const face = new FontFace('Amour', `url(${fontUrl('italic')})`);
  return face.load().then((f) => document.fonts.add(f));
}
