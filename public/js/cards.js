/*
 * Goods metadata, inline artwork, and card / token markup.
 *
 * The six goods of this bazaar: rubies, gold jewellery, silver utensils,
 * silk sarees, tea and embroidered shoes, plus camels. Internally they keep
 * the rulebook's ids (diamond, gold, silver, cloth, spice, leather) so the
 * engine, the tests and the wire protocol never change; only what a player
 * sees does. Each sits on a ground in its natural colour (an alternate
 * "Bazaar" set lives in styles.css). Two sets of custom properties drive
 * every piece of art:
 *
 *   --c1 --c2 --c3   the CARD / TOKEN ground (light -> mid -> shadow)
 *   --o1 --o2 --o3   the depicted OBJECT (highlight -> body -> shade)
 *   --o4             an accent (a gem table, a mound of spice)
 *
 * They live in styles.css under a single `.g-<good>` block so a card, its
 * token, its pile and its row in the rules table can never drift apart.
 */
(function (w) {
  'use strict';

  const GOODS = ['diamond', 'gold', 'silver', 'cloth', 'spice', 'leather'];

  const META = {
    diamond: { label: 'Rubies',          short: 'Ruby',     min: 2, ground: 'red' },
    gold:    { label: 'Jewellery',       short: 'Jewels',   min: 2, ground: 'yellow' },
    silver:  { label: 'Silver utensils', short: 'Utensils', min: 2, ground: 'blue' },
    cloth:   { label: 'Silk sarees',     short: 'Saree',    min: 1, ground: 'pink' },
    spice:   { label: 'Tea',             short: 'Tea',      min: 1, ground: 'green' },
    leather: { label: 'Shoes',           short: 'Shoes',    min: 1, ground: 'tan' },
    camel:   { label: 'Camels',          short: 'Camel',    min: 0, ground: 'sand' },
  };

  const TOKENS = {
    diamond: [5, 5, 5, 7, 7],
    gold:    [5, 5, 5, 6, 6],
    silver:  [5, 5, 5, 5, 5],
    cloth:   [1, 1, 2, 2, 3, 3, 5],
    spice:   [1, 1, 2, 2, 3, 3, 5],
    leather: [1, 1, 1, 1, 1, 1, 2, 3, 4],
  };
  const BONUS = { 3: [1, 1, 2, 2, 2, 3, 3], 4: [4, 4, 5, 5, 6, 6], 5: [8, 8, 9, 10, 10] };

  /* ───────────────────────────── drawing helpers ───────────────────────── */
  const svg = (inner) => `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;

  // A brilliant-cut stone: pavilion, crown facets and a bright table.
  function gem(cx, cy, s) {
    return `<g transform="translate(${cx} ${cy}) scale(${s})">
      <path d="M-11-3H11L0 14Z" class="o2"/>
      <path d="M0 14-11-3h4Z" class="o3"/>
      <path d="M0 14 11-3H7Z" class="o3" opacity=".55"/>
      <path d="M-11-3-6-11H6l5 8Z" class="o1"/>
      <path d="M-6-11H6l1 8H-7Z" class="o4"/>
      <path d="M-11-3H11M-7-3-6-11M7-3 6-11" class="lnx"/>
      <path d="M-11-3-6-11H6l5 8L0 14Z" class="rim"/>
    </g>`;
  }

  // A gold necklace: beads strung on a deep curve, a pendant set with a stone.
  function necklace() {
    let beads = '';
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, u = 1 - t;
      const x = u * u * 8 + 2 * u * t * 24 + t * t * 40;
      const y = u * u * 7 + 2 * u * t * 40 + t * t * 7;
      beads += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.3" class="o2"/>`
        + `<circle cx="${(x - 0.7).toFixed(1)}" cy="${(y - 0.7).toFixed(1)}" r="0.9" class="o1"/>`;
    }
    return `<path d="M8 7Q24 40 40 7" class="o3x" opacity=".5"/>${beads}
      <path d="M24 26C29.5 31 29.5 38.5 24 41.5 18.5 38.5 18.5 31 24 26Z" class="o2"/>
      <path d="M24 26C29.5 31 29.5 38.5 24 41.5 18.5 38.5 18.5 31 24 26Z" class="lnx"/>
      <circle cx="24" cy="35" r="3" class="o4"/>
      <circle cx="23" cy="34" r="1" class="o1"/>`;
  }

  // A lota on a thali, with a tumbler: polished white metal.
  function utensils() {
    return `<ellipse cx="22" cy="39" rx="19" ry="5.4" class="o3"/>
      <ellipse cx="22" cy="38" rx="18" ry="4.6" class="o2"/>
      <ellipse cx="22" cy="38" rx="13.5" ry="3.2" class="o1" opacity=".55"/>
      <path d="M17 18H27L26 22H18Z" class="o2"/>
      <ellipse cx="22" cy="17.4" rx="7.2" ry="2.2" class="o1"/>
      <ellipse cx="22" cy="17.4" rx="7.2" ry="2.2" class="lnx"/>
      <ellipse cx="22" cy="29" rx="11" ry="9" class="o2"/>
      <path d="M12 31.5Q22 40 32 31.5Q32 38 22 38Q12 38 12 31.5Z" class="o3" opacity=".6"/>
      <ellipse cx="17.5" cy="25.5" rx="3" ry="4.2" class="o1" transform="rotate(-25 17.5 25.5)"/>
      <path d="M11.5 29Q22 33 32.5 29" class="lnx"/>
      <path d="M35 24H45L43.5 38H36.5Z" class="o2"/>
      <path d="M36.2 27H38L37.6 36H37Z" class="o1"/>
      <ellipse cx="40" cy="24" rx="5" ry="1.6" class="o1"/>
      <path d="M36.5 38H43.5" class="lnx"/>`;
  }

  // A folded silk saree: the body, a fold, and a gold zari border.
  function saree(cx, cy, wd) {
    const x = cx - wd / 2;
    return `<rect x="${x}" y="${cy - 4.5}" width="${wd}" height="9" rx="2" class="o2"/>
      <path d="M${x + 2} ${cy - 4.5}H${x + wd - 2}" class="o1x"/>
      <rect x="${x}" y="${cy + 1.6}" width="${wd}" height="2.6" class="o4"/>
      <path d="M${x + 1} ${cy + 2.9}h${wd - 2}" stroke="rgba(0,0,0,.25)" stroke-width=".7" stroke-dasharray="1.2 1.4" fill="none"/>
      <path d="M${x + 6} ${cy - 4.5}V${cy + 4.5}" class="lnx"/>
      <path d="M${x} ${cy - 2.5}Q${x - 3} ${cy} ${x} ${cy + 4.5}" class="o3"/>`;
  }

  // A tea leaf with its midrib.
  function leaf(cx, cy, s, rot) {
    return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})">
      <path d="M0-10C6.5-5 6.5 5 0 10-6.5 5-6.5-5 0-10Z" class="o2"/>
      <path d="M0-10C3-6 3.6-1 3.2 3" class="o1x"/>
      <path d="M0-9V9" class="lnx"/>
    </g>`;
  }

  // A jutti: a curled toe, a stitched sole, gold embroidery on the vamp.
  function jutti(cx, cy, s) {
    return `<g transform="translate(${cx} ${cy}) scale(${s})">
      <path d="M-15 5L10 5Q14 5 16.5 2L16.5 3.6Q14.5 7.2 10 7.2H-14Q-16.4 7.2-15 5Z" class="o3"/>
      <path d="M-14-4Q-16.5 0-15 5L10 5Q15 4 17.5-2Q18.5-6 15.2-5.6Q14-2.4 11 0Q6-3.4 2-3.4Q-4 .8-9-2.2Q-12-4.2-14-4Z" class="o2"/>
      <path d="M-14-4Q-12-4.2-9-2.2Q-4 .8 2-3.4" class="o1x"/>
      <circle cx="4" cy="0" r="1.1" class="o4"/><circle cx="7.4" cy="-.6" r="1.1" class="o4"/>
      <circle cx="10.6" cy="-1.4" r="1.1" class="o4"/><circle cx="5.8" cy="2.6" r="1" class="o4"/>
      <circle cx="9" cy="2.2" r="1" class="o4"/>
      <path d="M-14 5.8H10" stroke="rgba(255,255,255,.35)" stroke-width=".7" stroke-dasharray="1.2 1.3" fill="none"/>
    </g>`;
  }

  /* ─────────────────────────────── the goods ───────────────────────────── */
  function icon(good) {
    switch (good) {
      // Rubies: a cut stone flanked by two smaller ones.
      case 'diamond':
        return svg(gem(24, 23, 1.08) + gem(11, 38, 0.5) + gem(37, 38, 0.5)
          + '<path d="M33 9.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" class="o4"/>');

      // Gold jewellery: a beaded necklace with a stone-set pendant.
      case 'gold':
        return svg(necklace());

      // Silver utensils: a lota standing on a thali, a tumbler beside it.
      case 'silver':
        return svg(utensils());

      // Silk sarees: three folded, stacked, zari borders facing out.
      case 'cloth':
        return svg(saree(25, 35, 32) + saree(23, 24.5, 30) + saree(25, 14, 26));

      // Tea: a woven basket heaped with fresh leaves.
      case 'spice':
        return svg(`<path d="M9 29H39L35.5 42H12.5Z" class="o4"/>
          <path d="M10.5 33.5H37.5M11.6 37.8H36.4M17 29 18 42M24 29V42M31 29 30 42" class="lnx"/>
          <path d="M8 29.5Q24 17 40 29.5Z" class="o3"/>`
          + leaf(15, 24, 0.8, -50) + leaf(33, 23, 0.85, 48) + leaf(24, 17, 1.05, 4)
          + leaf(19, 13, 0.7, -25) + leaf(29.5, 13.5, 0.7, 28));

      // Shoes: a pair of embroidered juttis, toes curled.
      case 'leather':
        return svg(jutti(23, 17, 1.22) + jutti(25, 33.5, 1.22));

      // Sand ground, a dromedary in a Rajasthani saddle blanket. Drawn back to
      // front so the near legs and the blanket sit over the body.
      case 'camel':
        return svg(`
          <path d="M11.5 26q-3.6 1.4-3 5.2" class="o3x"/>
          <rect x="13.1" y="29" width="2.9" height="11" rx="1.3" class="o3"/>
          <rect x="24.1" y="29" width="2.9" height="11" rx="1.3" class="o3"/>
          <path d="M13.5 28Q22 8.5 30.5 28Z" class="o2"/>
          <ellipse cx="22" cy="28" rx="11" ry="5.6" class="o2"/>
          <path d="M29 26.5 34.2 24 40 13.6 35 11.2Z" class="o2"/>
          <ellipse cx="38.6" cy="12" rx="4.2" ry="3.2" transform="rotate(-22 38.6 12)" class="o2"/>
          <ellipse cx="42.2" cy="13.6" rx="2.5" ry="1.8" transform="rotate(-18 42.2 13.6)" class="o1"/>
          <path d="M36.6 9.4 37.4 5.2 40.2 8.2Z" class="o3"/>
          <circle cx="39.4" cy="11.4" r=".95" class="lndot"/>
          <path d="M15.4 26.4 27.4 24 28.8 31 16.8 33Z" class="o4"/>
          <path d="M15.8 29.6 28.1 27.4" class="lnx"/>
          <path d="M16.8 33 28.8 31" class="o1x"/>
          <rect x="17.6" y="29" width="2.9" height="11" rx="1.3" class="o2"/>
          <rect x="28.6" y="29" width="2.9" height="11" rx="1.3" class="o2"/>
          <path d="M13.3 38.6h2.5M17.8 38.6h2.5M24.3 38.6h2.5M28.8 38.6h2.5" class="lnx"/>`);

      default:
        return svg('');
    }
  }

  /* ─────────────────────────── cards and tokens ────────────────────────── */
  // `card` = { id, good }; a null good renders the shared back.
  function cardEl(card, opts = {}) {
    const el = document.createElement('div');
    const good = card && card.good;
    el.className = 'card' + (good ? ' g-' + good : ' back') + (opts.cls ? ' ' + opts.cls : '');
    el.dataset.rect = 'card:' + (card ? card.id : 'back');
    if (card) el.dataset.id = card.id;
    if (good) el.dataset.good = good;
    if (opts.slot !== undefined) el.dataset.slot = opts.slot;
    el.innerHTML = good
      ? `<div class="cface">
           <div class="cart">${icon(good)}</div>
           <div class="cframe"></div>
           <div class="cpip tl">${icon(good)}</div>
           <div class="cpip br">${icon(good)}</div>
           <div class="cname">${META[good].short}</div>
           <div class="sheen"></div>
         </div>`
      : `<div class="cface cback">
           <div class="bmedallion"><i></i><b></b><span>${icon('camel')}</span></div>
           <div class="sheen"></div>
         </div>`;
    return el;
  }

  // Goods tokens are punched card discs: a milled rim, the goods art, the value.
  function tokenEl(good, value, opts = {}) {
    const el = document.createElement('div');
    el.className = 'token g-' + good + (opts.cls ? ' ' + opts.cls : '');
    el.dataset.good = good;
    el.title = `${META[good].label} — ${value} rupees`;
    el.innerHTML = `<span class="trim"></span><span class="tart">${icon(good)}</span>`
      + `<span class="tv">${value}</span>`;
    return el;
  }

  // Bonus tokens show their pile size on the back and their value on the face.
  function bonusEl(size, value, opts = {}) {
    const el = document.createElement('div');
    const faceUp = value != null;
    el.className = 'token bonus' + (faceUp ? ' up' : ' down') + (opts.cls ? ' ' + opts.cls : '');
    el.title = faceUp
      ? `Bonus token from the ${size}-card pile — ${value} rupees`
      : `A face-down bonus token from the ${size}-card pile`;
    el.innerHTML = faceUp
      ? `<span class="trim"></span><span class="tv">${value}</span><span class="tb">${size}</span>`
      : `<span class="trim"></span><span class="tv">${size}</span><span class="tdots"></span>`;
    return el;
  }

  // The camel token: 5 rupees to the largest herd.
  function camelTokenEl(opts = {}) {
    const el = document.createElement('div');
    el.className = 'token g-camel camelTok' + (opts.cls ? ' ' + opts.cls : '');
    el.title = 'Camel token — 5 rupees for the largest herd';
    el.innerHTML = `<span class="trim"></span><span class="tart">${icon('camel')}</span>`
      + `<span class="tv">5</span>`;
    return el;
  }

  w.Cards = { GOODS, META, TOKENS, BONUS, icon, cardEl, tokenEl, bonusEl, camelTokenEl };
})(window);
