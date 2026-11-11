/**
 * The NiveshGhar mark: the Gujarati ઘ (ghar, home) under a roof line. ઘ is an outline traced from Noto Sans
 * Gujarati 800 (SIL Open Font License), so no font is needed. The source and the other options are in
 * docs/brand.
 */
export const LOGO_VIEWBOX = "0 0 64 64";
export const LOGO_ROOF = "M8 28.5 L32 7 L56 28.5";
export const LOGO_GHA_TRANSFORM = "translate(15.0 29.87) scale(0.05329)";
export const LOGO_GHA = "M244 507Q185 507 139.5 487.5Q94 468 68.0 431.0Q42 394 42 344Q42 296 68.5 261.0Q95 226 140.0 206.5Q185 187 242 187Q263 187 283.0 189.0Q303 191 319 195L301 309Q293 307 280.5 305.5Q268 304 253 304Q223 304 207.5 314.0Q192 324 192 344Q192 366 210.5 375.5Q229 385 259 385Q305 385 351.5 362.5Q398 340 434 302V455Q398 479 354.5 493.0Q311 507 244 507ZM107 297Q74 278 50.0 254.5Q26 231 13.0 203.0Q0 175 0 143Q0 99 23.5 67.0Q47 35 90.5 17.5Q134 0 193 0Q224 0 253.0 3.5Q282 7 304 12L280 124Q264 121 248.5 119.5Q233 118 215 118Q184 118 168.0 128.5Q152 139 152 158Q152 179 168.0 193.0Q184 207 214 218ZM594 603Q536 603 501.0 591.0Q466 579 446 557Q427 535 418.0 502.5Q409 470 409 418V0L563 11V406Q563 428 566.0 442.0Q569 456 577 464Q586 472 599.5 475.0Q613 478 638 478L627 603Z";

/** The mark as a standalone SVG document in one colour, for the favicon and share images. */
export const logoSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}"><path d="${LOGO_ROOF}" fill="none" stroke="${color}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path fill="${color}" transform="${LOGO_GHA_TRANSFORM}" d="${LOGO_GHA}"/></svg>`;
