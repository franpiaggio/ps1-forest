// A roll visits four distinct sites. Mix the site into the seed, never into
// user settings, so starting directly in winter gives the same forest.
export const habitats = {
  verano: {
    title:'Sunlit creek', hint:'Catch the stag grazing on the bank',
    detail:'Tilt down to frame the ripples in the creek',
    salt:0x142f02, density:1, bush:1.05, weights:{oak:2.6,ash:1,aspen:.6,pine:.45},
    ground:1, height:1.12, breeze:.085, sun:[.34,.64,-.86], cloud:.24, shafts:.135,
    animal:'Stag', behavior:'Grazing', distance:9.3,
  },
  otono: {
    title:'Copper hollow', hint:'Catch the fox following a scent',
    detail:'Crouch beside the fallen log to find mushrooms',
    salt:0x781fa2, density:1.08, bush:.62, weights:{oak:1.8,ash:.5,aspen:3,pine:.14},
    ground:2, height:.47, breeze:.09, sun:[-.38,.155,-1], cloud:.42, shafts:.105,
    animal:'Red fox', behavior:'On the scent', distance:6.1,
  },
  invierno: {
    title:'Blue hour', hint:'Follow hare tracks under the northern lights',
    detail:'Look up above the pines for the northern lights',
    salt:0x3992da, density:.74, bush:.32, weights:{oak:.52,ash:.18,aspen:1.35,pine:6.4},
    ground:3, height:.24, breeze:.013, sun:[.39,.31,-1], cloud:.08, shafts:0,
    animal:'Snow hare', behavior:'Ears up', distance:3.45,
  },
  primavera: {
    title:'Orchard meadow', hint:'Look for a spotted fawn among the blooms',
    detail:'Zoom in on a butterfly over the flowers',
    salt:0x5d12cb, density:.66, bush:1.35, weights:{oak:1.5,ash:1.4,aspen:1,pine:.14},
    ground:4, height:.79, breeze:.055, sun:[-.56,.47,-.82], cloud:.57, shafts:.065,
    animal:'Spotted fawn', behavior:'Nibbling', distance:7.2,
  },
};
export const hasWater = site => site?.ground === 1 || site?.ground === 3;
