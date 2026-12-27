import {CONFIG} from './chunk.js';

export function buildSettings({seed,onReseed,onSeason}) {
  const el=document.getElementById('forest-form');
  el.innerHTML=`
    <label class="legend" for="season">Starting season</label>
    <select id="season">
      <option value="verano">Summer</option><option value="otono">Autumn</option>
      <option value="invierno">Winter</option><option value="primavera">Spring</option>
    </select>
    <label class="legend" for="world-key">Forest seed</label>
    <div class="row"><input id="world-key" type="number" min="0" max="2147483647" inputmode="numeric"><button id="reroll">New seed</button></div>
    <details><summary>Forest details</summary><section></section>
      <div class="row"><button id="random">Randomize</button><button id="reset">Defaults</button></div>
    </details>`;
  const input=el.querySelector('input'), season=el.querySelector('select');
  function setSeed(s){
    input.value=Math.max(0,Math.min(2147483647,Math.round(+s||0)));
    onReseed(+input.value);
  }
  setSeed(seed);
  input.onchange=()=>setSeed(input.value);
  el.querySelector('#reroll').onclick=()=>setSeed(Math.random()*2147483647);
  season.onchange=()=>onSeason(season.value);
  const ranges=[];
  function range(label,key,min,max,step=1,obj=CONFIG){
    const initial=obj[key];
    const row=document.createElement('label');
    row.innerHTML=`<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}"><output></output>`;
    const slider=row.querySelector('input');
    const set=v=>{
      slider.value=v;
      row.lastChild.value=slider.value;
      obj[key]=+slider.value;
    };
    slider.oninput=()=>set(slider.value);
    set(initial);ranges.push(random=>set(random?min+Math.random()*(max-min):initial));
    el.querySelector('section').append(row);
  }
  for(const key of Object.keys(CONFIG.speciesWeight)) range(key[0].toUpperCase()+key.slice(1),key,0,4,.1,CONFIG.speciesWeight);
  range('Clearing','densityMin',0,20);range('Thicket','densityMax',5,40);
  range('Zone size','densityZone',30,250,5);range('Grove size','groveZone',20,200,5);
  range('Mixing','offSpecies',0,.6,.01);range('Bushes','bushChance',0,.6,.01);
  range('Giants','giantChance',0,.1,.005);
  el.querySelector('#reset').onclick=()=>ranges.forEach(f=>f(false));
  el.querySelector('#random').onclick=()=>{
    ranges.forEach(f=>f(true));season.selectedIndex=Math.floor(Math.random()*4);
    season.onchange();el.querySelector('#reroll').click();
  };
  return {setSeed};
}
