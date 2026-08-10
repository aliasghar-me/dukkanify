/**
 * Verified storefront photography, by subject.
 *
 * Generated at development time and committed, never fetched at runtime. The
 * URLs are curated StockSnap photographs found through Openverse under a
 * commercial licence, and every one was confirmed to return an image when this
 * file was written.
 *
 * Why baked in rather than searched live: a keyword search against a general
 * photo index returns whatever amateurs tagged, which put a cow on a luxury
 * fragrance storefront during an earlier attempt. Curating once, verifying, and
 * committing the result makes the storefront deterministic, offline-friendly in
 * tests, free of an API key, and immune to a search engine's bad day.
 *
 * Regenerate with scripts/curate-photos.mjs when subjects are added.
 *
 * ## Every entry here has been looked at
 *
 * Nothing filters this list at runtime. The denylist and relevance checks in
 * `ImageSearchService` guard live Openverse results and never see these URLs, so
 * each one is a standing decision made by eye — and an opaque StockSnap id tells
 * you nothing about what it depicts.
 *
 * All 111 unique images were reviewed and 13 removed, on two grounds:
 *
 *   - the product is absent or is a different product — a rail of EMPTY hangers
 *     under `clothing`, a full-length portrait with no watch in frame under
 *     `watch`, a soap bubble in a street and a public washroom sink under
 *     `soap`, a wedding place setting under `tea`, a dining room under
 *     `ceramic`, a shop facade under `perfume`, an anklet on a bare foot under
 *     `bracelet`;
 *   - or the framing is about a body rather than a product — a sports-bra torso
 *     shot and a sensual beauty editorial, both under `necklace`.
 *
 * One more went for a reason worth naming separately: a temple shrine censer
 * under `oud`/`bukhoor`. It was on-subject and inoffensive, but a place of
 * worship is not a product photograph, and the search denylist already refuses
 * religious imagery for the same reason.
 *
 * Adding a URL here means opening it and asking two questions: can a shopper see
 * the thing being sold, and would you show it to anyone without warning. If the
 * answer to either is no, leave it out — "irrelevant is worse than absent"
 * applies to this file exactly as it applies to live search.
 */
export const PHOTO_CATALOGUE: Record<string, readonly string[]> = {
  perfume: [
    "https://cdn.stocksnap.io/img-thumbs/960w/0BZ1W3NNQK.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/CV6AI5T3K5.jpg",
  ],
  oud: [
    "https://cdn.stocksnap.io/img-thumbs/960w/5C9084CBEA.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/SH7ZEUENNZ.jpg",
  ],
  bukhoor: [
    "https://cdn.stocksnap.io/img-thumbs/960w/5C9084CBEA.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/SH7ZEUENNZ.jpg",
  ],
  gift: [
    "https://cdn.stocksnap.io/img-thumbs/960w/MVXFOGU8DF.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/RIJZFSTJNH.jpg",
  ],
  jewellery: [
    "https://cdn.stocksnap.io/img-thumbs/960w/VHIX76K7EH.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/VHYI45MIFN.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/6UB9F6E2HT.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/KH7YRRTVTS.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/C1ZAW5IMSC.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/NLSP8TGHFM.jpg",
  ],
  ring: [
    "https://cdn.stocksnap.io/img-thumbs/960w/6UB9F6E2HT.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/KH7YRRTVTS.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/C1ZAW5IMSC.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/NLSP8TGHFM.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/V6XSRDWN2G.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/WZQVVNDMIQ.jpg",
  ],
  necklace: [
    "https://cdn.stocksnap.io/img-thumbs/960w/HTOTME2TTP.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/B3FWPBJURM.jpg",
  ],
  bracelet: [
    "https://cdn.stocksnap.io/img-thumbs/960w/UIOVMDUXOM.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/GMXEZCLUPC.jpg",
  ],
  watch: [
    "https://cdn.stocksnap.io/img-thumbs/960w/S6JWBGXSUM.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/IVZDQN85VY.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/XW2IM1GSYM.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/XYKQTOJVAL.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/FOSQTVLFGD.jpg",
  ],
  clothing: [
    "https://cdn.stocksnap.io/img-thumbs/960w/ZN97ZIF3ZU.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/DDAA823B04.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/JN0TSD4UG5.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/OIVWGYI0H5.jpg",
  ],
  // Two entries were removed here after looking at them rather than at their
  // filenames. T5ZR7KSJZQ was a cropped photograph of shoes and trouser hems at
  // a wedding — a picture of footwear standing in for a dress — and YSWBX4I5PP
  // was a sun-flared mood shot of two figures bent backwards in a meadow, in
  // which no garment is legible at all. Neither was unsafe; both failed the
  // simpler test, which is that a shopper should be able to see the thing being
  // sold. "Irrelevant is worse than absent" applies to the curated catalogue
  // exactly as it applies to live search, and this list has no filter in front
  // of it — every URL here is a standing decision that someone made by eye.
  dress: [
    "https://cdn.stocksnap.io/img-thumbs/960w/KDQ60E3BPD.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/11NMJKFJGK.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/1TWDKI0XXA.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/CAPUCYO4YB.jpg",
  ],
  scarf: [
    "https://cdn.stocksnap.io/img-thumbs/960w/2G3VPGYPBQ.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/DC17RTS8K9.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/WXYINWDULE.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/TST1HTSGMX.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/TNYTJ4YJBD.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/TDLN0K7OLA.jpg",
  ],
  bag: [
    "https://cdn.stocksnap.io/img-thumbs/960w/Z9ESJO45V5.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/BKSLYECRJN.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/WMA6XJ29UW.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/JFR5ISZCFB.jpg",
  ],
  coffee: [
    "https://cdn.stocksnap.io/img-thumbs/960w/X2JNLNHCT9.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/OTQJFKY0L7.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/RGTFS21RRA.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/X2HTBSJDKF.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/DAGKLM3VK1.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/LQ33FE82WJ.jpg",
  ],
  tea: [
    "https://cdn.stocksnap.io/img-thumbs/960w/YGNEZY5VY9.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/0ZS74TCOME.jpg",
  ],
  chocolate: [
    "https://cdn.stocksnap.io/img-thumbs/960w/7LZI1C9X75.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/ICYU9IFGSZ.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/Z7A3GBMGOX.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/9BD568520F.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/QONQWUGHON.jpg",
  ],
  honey: [
    "https://cdn.stocksnap.io/img-thumbs/960w/97LJAKWL36.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/TPZVAKR2HA.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/CX92JSDG32.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/54F76699E9.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/QP7ROBEJMB.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/NBCKVD5IDL.jpg",
  ],
  spice: [
    "https://cdn.stocksnap.io/img-thumbs/960w/6ASMNGB3YI.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/51DECOSTNQ.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/53ZTRBA84A.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/8PR3CK7M1Q.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/0UVUXADJQG.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/JKL8K7OBGX.jpg",
  ],
  skincare: [
    "https://cdn.stocksnap.io/img-thumbs/960w/LRSAT4NCLS.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/CC9TYE8VJY.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/U5MEPX1OVV.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/K1I6IIHM5M.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/PBIACLTCLJ.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/0Q23V7QFR8.jpg",
  ],
  soap: [
    "https://cdn.stocksnap.io/img-thumbs/960w/BAP2TUBT3D.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/BXMC5UNN4G.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/AULHEZDSCC.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/JTZVBAZR80.jpg",
  ],
  candle: [
    "https://cdn.stocksnap.io/img-thumbs/960w/EZ95OEOSLM.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/W1MD6OXURG.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/NXJ0DEK459.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/OVEFAJUOXU.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/IB1L0U71X9.jpg",
  ],
  water: ["https://cdn.stocksnap.io/img-thumbs/960w/EBUJNKRBLV.jpg"],
  ceramic: [
    "https://cdn.stocksnap.io/img-thumbs/960w/SWDR6XR7YS.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/UO4VC2M9HP.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/FRRB2WV88A.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/5AGZX1ZSDQ.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/YCQ48YHIVO.jpg",
  ],
  leather: [
    "https://cdn.stocksnap.io/img-thumbs/960w/DC246EC89C.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/TWZY88E7YH.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/I1GV6WICCT.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/DFDGN6Q757.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/93C91C28E5.jpg",
  ],
  flower: [
    "https://cdn.stocksnap.io/img-thumbs/960w/SHXKTYF3C9.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/YLFU9GDFC5.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/CNEX3ZDN3G.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/3RI84R6CYH.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/AMPI6YOIXM.jpg",
    "https://cdn.stocksnap.io/img-thumbs/960w/01SN8V4M9O.jpg",
  ],
};
