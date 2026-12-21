// =====================================================================
// ENCODEUR GIF animé (pour partager un clip) : palette de 256 couleurs
// par coupe médiane sur tout le clip, puis compression LZW. Sans
// bibliothèque. Encode une image à la fois pour ne pas figer l'écran.
// =====================================================================
(function () {
  const ILCA = window.ILCA = window.ILCA || {};

  // octets qui grandissent tout seuls
  function Octets() {
    let b = new Uint8Array(1 << 20), n = 0;
    const place = k => { if (n + k <= b.length) return; let m = b.length * 2; while (m < n + k) m *= 2; const c = new Uint8Array(m); c.set(b.subarray(0, n)); b = c; };
    return {
      o(v) { place(1); b[n++] = v; },
      m(v) { place(2); b[n++] = v & 255; b[n++] = (v >> 8) & 255; },
      tab(a) { place(a.length); b.set(a, n); n += a.length; },
      txt(s) { for (let i = 0; i < s.length; i++) this.o(s.charCodeAt(i)); },
      fin() { return b.slice(0, n); }
    };
  }

  // palette : histogramme 15 bits (5 bits par canal) puis coupe médiane
  function palette(images) {
    const h = new Uint32Array(32768);
    const pasI = Math.max(1, Math.floor(images.length / 24));
    for (let f = 0; f < images.length; f += pasI) {
      const d = images[f].data;
      for (let i = 0; i < d.length; i += 12) h[((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)]++;
    }
    const bins = []; for (let i = 0; i < 32768; i++) if (h[i]) bins.push(i);
    const can = (b, c) => c === 0 ? b >> 10 : c === 1 ? (b >> 5) & 31 : b & 31;
    const boite = L => {
      let mn = [31, 31, 31], mx = [0, 0, 0], n = 0;
      for (const b of L) { for (let c = 0; c < 3; c++) { const v = can(b, c); if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v; } n += h[b]; }
      const r = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], c = r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2;
      return { L, n, c, poids: r[c] * Math.sqrt(n) };
    };
    const B = [boite(bins)];
    while (B.length < 256) {
      let k = -1, best = 0; B.forEach((x, i) => { if (x.L.length > 1 && x.poids > best) { best = x.poids; k = i; } });
      if (k < 0) break;
      const x = B[k]; x.L.sort((a, b) => can(a, x.c) - can(b, x.c));
      let s = 0, m = 0; for (; m < x.L.length - 1; m++) { s += h[x.L[m]]; if (s >= x.n / 2) break; }
      B.splice(k, 1, boite(x.L.slice(0, m + 1)), boite(x.L.slice(m + 1)));
    }
    const pal = new Uint8Array(768);
    B.forEach((x, i) => {
      let r = 0, g = 0, b = 0;
      for (const v of x.L) { const w = h[v]; r += can(v, 0) * w; g += can(v, 1) * w; b += can(v, 2) * w; }
      const n = x.n || 1; pal[i * 3] = Math.round(r / n * 8.226); pal[i * 3 + 1] = Math.round(g / n * 8.226); pal[i * 3 + 2] = Math.round(b / n * 8.226);
    });
    const nb = B.length, cache = new Int16Array(32768).fill(-1);
    const indice = q => {
      let v = cache[q]; if (v >= 0) return v;
      const r = (q >> 10) * 8.226, g = ((q >> 5) & 31) * 8.226, b = (q & 31) * 8.226;
      let d0 = 1e9; v = 0;
      for (let i = 0; i < nb; i++) { const dr = pal[i * 3] - r, dg = pal[i * 3 + 1] - g, db = pal[i * 3 + 2] - b, d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11; if (d < d0) { d0 = d; v = i; } }
      cache[q] = v; return v;
    };
    return { pal, indice };
  }

  // LZW du GIF, codes de 9 à 12 bits, en sous-blocs de 255 octets
  let TAB = null, GEN = null, gen = 1;   // tables créées au premier GIF (8 Mo)
  function lzw(idx, O) {
    if (!TAB) { TAB = new Int32Array(4096 * 256); GEN = new Int32Array(4096 * 256); }
    O.o(8);
    const bloc = new Uint8Array(255); let nb = 0, acc = 0, nbits = 0, taille = 9, suivant = 258;
    const ecrire = code => {
      acc |= code << nbits; nbits += taille;
      while (nbits >= 8) { bloc[nb++] = acc & 255; acc >>>= 8; nbits -= 8; if (nb === 255) { O.o(255); O.tab(bloc); nb = 0; } }
    };
    ecrire(256); gen++;
    let p = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i], cle = p * 256 + k;
      if (GEN[cle] === gen) { p = TAB[cle]; continue; }
      ecrire(p);
      if (suivant < 4096) { TAB[cle] = suivant; GEN[cle] = gen; if (suivant++ === (1 << taille) && taille < 12) taille++; }
      else { ecrire(256); gen++; taille = 9; suivant = 258; }
      p = k;
    }
    ecrire(p); ecrire(257);
    if (nbits > 0) { bloc[nb++] = acc & 255; if (nb === 255) { O.o(255); O.tab(bloc); nb = 0; } }
    if (nb) { O.o(nb); O.tab(bloc.subarray(0, nb)); }
    O.o(0);
  }

  // images : liste d'ImageData de même taille ; delai en centièmes de seconde
  function encoder(images, delai, progres) {
    return new Promise(res => {
      const w = images[0].width, hh = images[0].height, P = palette(images), O = Octets();
      O.txt("GIF89a"); O.m(w); O.m(hh); O.o(0xF7); O.o(0); O.o(0); O.tab(P.pal);
      O.o(0x21); O.o(0xFF); O.o(11); O.txt("NETSCAPE2.0"); O.o(3); O.o(1); O.m(0); O.o(0);   // boucle infinie
      const idx = new Uint8Array(w * hh);
      let f = 0;
      const une = () => {
        const t0 = performance.now();
        while (f < images.length && performance.now() - t0 < 30) {
          const d = images[f].data;
          for (let i = 0, j = 0; j < idx.length; i += 4, j++) idx[j] = P.indice(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3));
          O.o(0x21); O.o(0xF9); O.o(4); O.o(0x04); O.m(delai); O.o(0); O.o(0);
          O.o(0x2C); O.m(0); O.m(0); O.m(w); O.m(hh); O.o(0);
          lzw(idx, O);
          f++;
        }
        if (progres) progres(f / images.length);
        if (f < images.length) setTimeout(une, 0);
        else { O.o(0x3B); res(new Blob([O.fin()], { type: "image/gif" })); }
      };
      setTimeout(une, 0);
    });
  }

  ILCA.gif = { encoder };
})();
