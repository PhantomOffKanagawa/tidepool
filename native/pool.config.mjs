// What goes onto the Cosmic Unicorn. After a change: npm run native
export default {
  // In button order; the first one shows at power-on. Each costs about 1 KB.
  areas: ['neon', 'pond', 'reef', 'ink', 'midnight', 'lagoon', 'river', 'mangrove', 'ancient', 'deepsea'],
  width: 32, height: 32, // LEDs; the engine takes any shape from 8 to 256 a side (the page and its QA page show them), a Cosmic Unicorn has 32x32
  view: 180,           // how much of the pool fits across the shorter side, in pool units; less makes animals bigger (a koi is about 60 long)
  vivid: true,         // the browser's "vivid" colors
  floor: .6,           // brightness of floor and light, 0..1: LEDs glow more than a screen does
  growth: .4,         // how tall plants are drawn (the browser's value at 50% humidity)
  crowd: 1.2,            // how full the pool is: 1 = as designed, .5 = half as many animals; kinds that don't fit in together take turns
  guests: '3d',        // how often a rare guest comes by, on average: never, 10min, 1h, 3h, 1d, 3d or 1w (src/app/panelFields.js)
  names: '5min',       // how often one animal is outlined with its name below: never, 30s, 1min, 5min, 15min or 1h (src/app/panelFields.js)
  nameFor: 15,         // for how many seconds its name shows, 3..60
  comfort: 18.3,       // the room temperature in °C at which nothing changes (18.3 is 65 °F; the page uses the same): colder is bluer and slower, warmer greener and livelier
  margin: .95,         // how far animals may swim past the edge, as a share of the shorter side: 0 stays in view, 1 leaves for a whole screen
  seed: 7,             // another number gives other plant positions
  seconds: 6, frames: 12,      // length of the plant and light loop, played forwards and back
  life: 1,             // 1 = lives of about 10 minutes, 6 = an hour, as in the browser
  rules: {}            // pool rules, e.g. { breeding: { rate: 2 }, bloom: { on: false } }
};
