// =====================================================================
// MÉTÉO RÉELLE — conditions du moment sur le lieu (Open-Meteo, gratuit,
// sans clé). Vent, rafales, mer du vent, houle, courant, marée : repris
// tels quels, sans plafond (2 nds = 2 nds). Ne marche qu'une fois le jeu
// en ligne (l'aperçu Claude bloque les appels vers d'autres sites).
// =====================================================================
(function (G) {
  const ILCA = G.ILCA;
  const KMH_KN = 1 / 1.852;
  async function json(url) {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }
  // Renvoie { dir, force, rafales, vagues, houle, houleLongueur, houleDir, courant {dir, vitesse}, maree {marnage, heurePM}, heure, ciel, source }
  async function conditions(lieu) {
    if (lieu.lat == null) throw new Error("lieu sans coordonnées");
    const q = "latitude=" + lieu.lat + "&longitude=" + lieu.lon + "&timezone=auto";
    const vent = await json("https://api.open-meteo.com/v1/forecast?" + q + "&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,weather_code,visibility&wind_speed_unit=kn");
    const c = vent.current;
    const out = {
      dir: c.wind_direction_10m, force: c.wind_speed_10m,
      rafales: c.wind_speed_10m > 0.5 ? Math.max(0.08, Math.min(0.45, (c.wind_gusts_10m - c.wind_speed_10m) / c.wind_speed_10m * 0.6)) : 0.2,
      heure: (() => { const m = /T(\d\d):(\d\d)/.exec(c.time || ""); return m ? +m[1] + +m[2] / 60 : null; })(),
      ciel: c.cloud_cover != null ? c.cloud_cover / 100 : null,
      // brouillard (Charles : seulement s'il y en a vraiment) : visibilité en m ; codes 45/48 = brouillard
      visibilite: c.visibility != null ? c.visibility : c.weather_code === 45 || c.weather_code === 48 ? 500 : null,
      source: "Open-Meteo"
    };
    // nuages par couche (basse / moyenne / haute) et type de temps → stratus, stratocumulus ou cumulus
    if (c.cloud_cover_low != null) {
      const TC = ILCA.typesCiel || {}, bas = c.cloud_cover_low / 100;
      let conv = TC.convectionParCode && TC.convectionParCode[c.weather_code] != null ? TC.convectionParCode[c.weather_code] : 0.5;
      if (bas > 0.8) conv = Math.min(conv, TC.convectionCouvert != null ? TC.convectionCouvert : 0.3);
      out.nuages = { bas: c.weather_code === 45 || c.weather_code === 48 ? 1 : bas, moyen: (c.cloud_cover_mid || 0) / 100, haut: (c.cloud_cover_high || 0) / 100, convection: conv, code: c.weather_code };
    }
    // Mer : seulement en mer (pas sur un lac)
    if (lieu.relief !== "garda") {
      try {
        const mer = await json("https://marine-api.open-meteo.com/v1/marine?" + q +
          "&current=wind_wave_height,swell_wave_height,swell_wave_direction,swell_wave_period,ocean_current_velocity,ocean_current_direction" +
          "&hourly=sea_level_height_msl&forecast_days=2");
        const m = mer.current || {};
        if (m.wind_wave_height != null) out.vagues = m.wind_wave_height;
        if (m.swell_wave_height != null) { out.houle = m.swell_wave_height; out.houleDir = m.swell_wave_direction; out.houleLongueur = 1.56 * Math.pow(m.swell_wave_period || 8, 2); }
        if (m.ocean_current_velocity != null) out.courant = { dir: m.ocean_current_direction || 0, vitesse: m.ocean_current_velocity * KMH_KN };
        // marée : pleine mer la plus proche et marnage du jour, d'après la hauteur d'eau horaire
        const h = mer.hourly && mer.hourly.sea_level_height_msl, tt = mer.hourly && mer.hourly.time;
        if (h && h.length > 13 && out.heure != null) {
          const jour = h.slice(0, 24).filter(v => v != null);
          const marnage = Math.max(...jour) - Math.min(...jour);
          if (marnage > 0.4) {
            let best = null;
            for (let i = 1; i < h.length - 1; i++) if (h[i] != null && h[i] >= h[i - 1] && h[i] >= h[i + 1]) {
              const hr = +tt[i].slice(11, 13) + (i >= 24 ? 24 : 0);
              if (best == null || Math.abs(hr - out.heure) < Math.abs(best - out.heure)) best = hr;
            }
            if (best != null) out.maree = { marnage, heurePM: best };
          }
        }
      } catch (e) { out.erreurMer = String(e.message || e); }
    }
    return out;
  }
  ILCA.meteo = { conditions };
})(window);
