const SH_COMMIT = '331b300a26e8e5dc5fe8f45ab091292c48c9d320';
  const raw = path => `https://raw.githubusercontent.com/sentinel-hub/custom-scripts/${SH_COMMIT}/${path}`;
  const page = path => `https://github.com/sentinel-hub/custom-scripts/blob/${SH_COMMIT}/${path}/README.md`;
  export const scenes = [
    {id:'delta',title:'Tidal flats · synthetic',description:'Generated test raster with braided tidal channels. No geographic scale.'},
    {
      id: 'gfw-s2', title: 'Sentinel-2 · Global preview', short: 'S2 / RGB', sensor: 'Sentinel-2', mode: 'true-color preview',
      description: 'Global Fishing Watch layer-library preview. Useful as a global abstraction sample, but intentionally low-detail.',
      src: new URL('../assets/lab/sentinel2.jpg', import.meta.url).href,
      page: 'https://github.com/GlobalFishingWatch/frontend/blob/d43ab35fa2ccff9e4b5e22729190defe30e03b72/apps/platform/public/images/layer-library/sentinel2.jpg',
      credit: 'GLOBAL FISHING WATCH / SENTINEL-2'
    },
    {
      id: 'l8-rgb', title: 'Landsat 8 · Rome · True color', short: 'L8 / RGB', sensor: 'Landsat 8', mode: 'true color',
      description: 'Optical Landsat 8 scene over Rome. A stronger default for tracing urban, coast and vegetation structure.',
      src: raw('landsat-8/true-color/fig/fig1.png'), page: page('landsat-8/true-color'),
      credit: 'SENTINEL HUB / LANDSAT 8 / TRUE COLOR'
    },
    {
      id: 'l8-swir', title: 'Landsat 8 · Rome · SWIR', short: 'L8 / SWIR', sensor: 'Landsat 8', mode: 'SWIR composite',
      description: 'Short-wave infrared composite over Rome. Water, vegetation and built surfaces separate differently from RGB.',
      src: raw('landsat-8/swir/fig/fig1.png'), page: page('landsat-8/swir'),
      credit: 'SENTINEL HUB / LANDSAT 8 / SWIR'
    },
    {
      id: 'l8-ndvi', title: 'Landsat 8 · Rome · NDVI', short: 'L8 / NDVI', sensor: 'Landsat 8', mode: 'NDVI visualization',
      description: 'Rendered NDVI visualization of Rome. This is a derived visualization, not raw NIR/red bands.',
      src: raw('landsat-8/ndvi/fig/fig1.png'), page: page('landsat-8/ndvi'),
      credit: 'SENTINEL HUB / LANDSAT 8 / NDVI'
    },
    {
      id: 's1-sar', title: 'Sentinel-1 · Grand Bahama · SAR', short: 'S1 / SAR', sensor: 'Sentinel-1', mode: 'SAR false color',
      description: 'Radar view of Grand Bahama. Geometry and texture differ sharply from optical imagery, making trace behavior easier to compare.',
      src: raw('sentinel-1/sar_false_color_visualization-2/fig/fig1.png'), page: page('sentinel-1/sar_false_color_visualization-2'),
      credit: 'SENTINEL HUB / SENTINEL-1 / SAR'
    }
  ];


// A deterministic, offline training raster. Distorted scalar bands form sand bars
// separated by narrow channels. It does not depict an observed location.
export function flats(){
  const w=1040,h=650, image=new ImageData(w,h);
  let seed=42;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=Float32Array.from({length:65536},()=>rand()-.5);
  const at=(x,y)=>noise[(x&255)+256*(y&255)];
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>t*t*(3-2*t);
  function n(x,y){
    const i=Math.floor(x),j=Math.floor(y),s=ease(x-i),t=ease(y-j);
    return mix(mix(at(i,j),at(i+1,j),s),mix(at(i,j+1),at(i+1,j+1),s),t);
  }
  function fb(x,y){
    let v=0;
    for(let a=1;a>.014;a*=.54){v+=a*n(x,y);x=x*2.06+8;y=y*2.06-1;}
    return v;
  }
  const ramp=[[0,10,33,51],[.18,15,67,83],[.39,36,114,123],[.49,101,163,158],
    [.52,207,202,159],[.62,210,184,133],[.73,155,140,93],[.84,92,107,74],[1,48,78,67]];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const u=(x+.38*y)/h, v=(y-.42*x)/h;
    const drift=fb(u*1.9,v*3.2), texture=fb(u*4+1,v*18+9);
    const a=u+drift*.14, b=v+.105*Math.sin(5*a)+.12*drift+.018*texture;
    const shelf=fb(a*2.6,b*10)+.27*texture;
    const tide=.52+.32*shelf+.16*Math.sin(b*39+3*a+1.6*drift)+.085*Math.cos(b*93+a*7)+.08*drift;
    const z=Math.min(1,Math.max(0,tide-.34*Math.exp(-120*b*b)));
    let i=1;while(z>ramp[i][0])i++;
    const lo=ramp[i-1],hi=ramp[i],f=(z-lo[0])/(hi[0]-lo[0]);
    const grain=(rand()-.5)*11+texture*14+Math.sin(z*160+drift*8)*2;
    const p=(y*w+x)*4;
    for(let c=0;c<3;c++)image.data[p+c]=mix(lo[c+1],hi[c+1],f)+grain;
    image.data[p+3]=255;
  }
  return image;
}
