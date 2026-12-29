import test from 'node:test';
import assert from 'node:assert/strict';
import {derive,analyse,transect} from '../../site/trace/engine.js';

function trace(lines,overrides={}){
  const width=lines[0].length,height=lines.length;
  const data=new Uint8ClampedArray(width*height*4);
  [...lines.join('')].forEach((v,i)=>data.set(v==='1'?[255,255,255,255]:[0,0,0,v==='-'?0:255],i*4));
  const settings={box:[0,0,width,height],cut:128,auto:true,levels:1,side:'high',field:'luma',radius:0,min:1,...overrides};
  const image={width,height,data}, grid=derive(image,settings);
  return {...analyse(grid,settings),image,grid};
}

test('Trace keeps holes, separates diagonal neighbours and counts original cells',()=>{
  const r=trace(['1110','1010','1110','0001']);
  assert.equal(r.cut,128);
  assert.equal(r.count,2);
  assert.equal(r.pixels,9);
  assert.equal(r.paths.size,2);
  assert.equal(r.paths.get(1).match(/Z/g).length,2);
  assert.deepEqual(r.regions[0],{id:1,pixels:8,x:1.5,y:1.5,box:[0,0,3,3],mean:255});
});
test('Trace respects boxes, polarity, minimum area and transparent cells',()=>{
  const r=trace(['11110','-0101','00101'],{box:[0,1,4,3],side:'low',min:3});
  assert.equal(r.stats.n,7);
  assert.equal(r.count,1);
  assert.equal(r.pixels,3);
  assert.deepEqual(r.regions[0].box,[0,1,2,3]);
  assert.equal(r.paths.get(1).endsWith('Z'),true);
  const blank=trace(['--']);
  assert.equal(blank.stats.n,0);assert.equal(blank.paths.size,0);
});
test('Trace returns valid A–B measurements for anisotropic resampling and no data',()=>{
  const r=trace(['100','0-0','001']);
  const points=transect(r.image,r.grid.values,r.grid.valid,r.labels,[0,0,2,2],3,4);
  assert.deepEqual(points.map(p=>p.v),[255,null,255]);
  assert.equal(points[2].d,10);
  assert.deepEqual([points[0].x,points[0].y],[1.5,2]);
});
test('Trace produces the expected boundary area for every 3 × 3 binary raster',()=>{
  for(let mask=0;mask<512;mask++){
    const r=trace(mask.toString(2).padStart(9,'0').match(/.../g),{auto:false});
    for(const region of r.regions){
      let x,y,x0,y0,area=0;
      for(const [,op,n,m] of r.paths.get(region.id).matchAll(/([MHVZ])(\d+)?(?: (\d+))?/g)){
        if(op==='M'){x0=x=+n;y0=y=+m;}
        if(op==='H')x=+n;
        if(op==='V'){area+=x*(+n-y);y=+n;}
        if(op==='Z'){assert.ok(x0===x||y0===y);area+=x*(y0-y);}
      }
      assert.equal(area,region.pixels,'mask '+mask);
    }
  }
});
test('Colour match, smoothing and flat fields have deterministic behaviour',()=>{
  assert.deepEqual([...trace(['01'],{field:'colour',colour:[0,0,0]}).grid.values],[255,0]);
  assert.deepEqual([...trace(['11-'],{radius:1}).grid.values],[255,255,0]);
  assert.equal(trace(['111'],{field:'edge'}).stats.flat,true);
});
