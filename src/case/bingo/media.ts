/** Asset links for the Bingo Champions case study (all hosted on Framer and Cloudinary, nothing in the repo). */

const FRAMER = 'https://framerusercontent.com/images/'

/** A Framer image, scaled down on their CDN to about the width it is shown at. */
export const img = (id: string, width: number) => `${FRAMER}${id}?scale-down-to=${width}`

/**
 * A Cloudinary video with automatic quality (smaller files for the same look). `ext` swaps the
 * container: Cloudinary converts on the fly, so the same clip is offered as WebM and as MP4 for
 * browsers that can't play WebM.
 */
export const vid = (path: string, ext: 'webm' | 'mp4') =>
  `https://res.cloudinary.com/jneg05aj/video/upload/q_auto/${path.replace(/\.(webm|mp4)$/, '')}.${ext}`

/** The 30 UI assets, in the order shown on the page. */
export const UI_ASSETS: [string, string][] = [
  ['Wallet', 'yRGo2jdXbPB2RIJ6Mz8kkfYb9M8.webp'],
  ['Failed Action', 'tEaYGymMtLomQTyVVk1vg263s.webp'],
  ['Successful', 'WiOECkbhiu0jTJxV1nBN9qRGx9g.webp'],
  ['Trust Shield', 'Mtfsy2gvJ2kRs3Dq922wfE20pE.webp'],
  ['Deposit Pending', 'VfShY4k9VE6nmoyTThqZWDNYeI.webp'],
  ['Stopwatch', 'mQAOddHjbP2mU0C9cYVkCgzLUUQ.webp'],
  ['Locked', 'bEsAcrfjgXP0KTGpd4JT7monhxA.webp'],
  ['Won Tables', 'vw7bvpeDoEXKmug68L6e5x0xI4.webp'],
  ['Software Upgrade', 'tJfTB5WeMCYtFJ1xnjNW1Cl59Q.webp'],
  ['Reward', 'ysDdKIEaDOScyQ5GLvPeONnfMc.webp'],
  ['Bingo', 'w3hbP9bth0lE5kc8rlujFariA.webp'],
  ['Refer', 'll4CDWwsUSpS7LoCtzcFdFILX8.webp'],
  ['Result', 'BLDpGig5t72r5xT3GyBYqnWTRo.webp'],
  ['Store', 'towm7wKihbLs2XRSVG815sRNPRU.webp'],
  ['Profile Trophy', 'iQturAdZTq5XrsijYhEtyVA179E.webp'],
  ['Money Deposited', 'xWXuspL2PrKdfVqspBpqVBj5eo.webp'],
  ['Broken Page', 'ycA7TuuVsMgIR3bjL29L3cVwkAI.webp'],
  ['Location Limitation', 'SYSFSuP3xMVLO9dwsK92aY2iExc.webp'],
  ['No Network', 'MTo0VMEq6FnYceO8Em0VU0xd3w.webp'],
  ['Maintenance', 'Tp1714HaoqwoQiL7NLm5pS9aoAQ.webp'],
  ['No Leaderboard', 'RwqHtQCY2El2s8AumD3HF27HVo.webp'],
  ['Tap / Daub', 'ggkAqeF8col0ewO31YMbRGIunN8.webp'],
  ['Blackout Bingo', '82fPrN5cR6cbYhHGrJTD1IULEr8.webp'],
  ['Wild Daub', '47E3qloGlIIpu1rsSjBe89pJ9ps.webp'],
  ['Multi-Wild Daub', 'URsKkCHjE7uYP1YCTnoMU5vgrfU.webp'],
  ['Double Score', 'W3dLbRdhnq7Nenzp2btTgyLmBo.webp'],
  ['Extra Time', 'lYDK2h1PTDNUf6vE4QCHMcFga0.webp'],
  ['Pick a Ball', 'S161PWcJ7tAkjNuckvZkqwwFwIU.webp'],
  ['Power Meter', 'UIIcEk8MEl6qtLxsj8spaMfbjC8.webp'],
  ['Wrong Daub', '2EHthICL9bzV6niHLgslLQu85Q.webp'],
]
