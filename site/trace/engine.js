// Image coordinates use the top-left corner as the origin and half-open boxes.
// Channels are display values, never calibrated sensor bands.
export function derive({width:w,height:h,data}, {field,colour,radius}) {
  const values = new Uint8Array(w*h), valid = new Uint8Array(w*h);
  for (let i=0, p=0; i<values.length; i++, p+=4) {
    if (!data[p+3]) continue;
    valid[i]=1;
    const r=data[p], g=data[p+1], b=data[p+2], hi=Math.max(r,g,b);
    let v;
    switch(field) {
      case 'chroma': v=hi ? 255*(hi-Math.min(r,g,b))/hi : 0; break;
      case 'colour': v=255-Math.hypot(r-colour[0],g-colour[1],b-colour[2])/Math.sqrt(3); break;
      case 'green': v=(2*g-r-b+510)/4; break;
      default: v=.2126*r+.7152*g+.0722*b;
    }
    values[i]=Math.round(v);
  }
  if (radius) {
    // Summed area of visible pixels, with no black padding at a transparency edge.
    const stride=w+1, sums=new Uint32Array(stride*(h+1)), counts=new Uint32Array(sums.length);
    for(let y=0;y<h;y++){
      let sum=0, count=0;
      for(let x=0;x<w;x++){
        const p=y*w+x, k=(y+1)*stride+x+1;
        sum+=values[p]; count+=valid[p];
        sums[k]=sums[k-stride]+sum; counts[k]=counts[k-stride]+count;
      }
    }
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const p=y*w+x;
      if(!valid[p]) continue;
      const l=Math.max(0,x-radius), r=Math.min(w,x+radius+1);
      const a=Math.max(0,y-radius)*stride, b=Math.min(h,y+radius+1)*stride;
      const area=t=>t[b+r]-t[b+l]-t[a+r]+t[a+l];
      values[p]=Math.round(area(sums)/area(counts));
    }
  }
  if(field==='edge'){
    const src=values.slice();
    for(let i=0;i<src.length;i++){
      if(!valid[i]) continue;
      const x=i%w, y=Math.floor(i/w);
      const at=(dx,dy)=>{
        const p=i+dx+w*dy;
        return x+dx<0||x+dx>=w||y+dy<0||y+dy>=h||!valid[p] ? src[i] : src[p];
      };
      const a=at(1,1)-at(-1,-1), b=at(1,-1)-at(-1,1);
      values[i]=Math.min(255,Math.round(.55*Math.hypot(a+b+2*(at(1,0)-at(-1,0)),a-b+2*(at(0,1)-at(0,-1)))));
    }
  }
  return {values,valid,w,h};
}

export function distribution({values,valid,w}, [x0,y0,x1,y1]){
  const bins=new Uint32Array(256);
  let n=0,sum=0,sq=0;
  for(let y=y0;y<y1;y++) for(let i=y*w+x0;i<y*w+x1;i++) if(valid[i]){
    const v=values[i]; bins[v]++; sum+=v; sq+=v*v; n++;
  }
  // Otsu: the high class includes the threshold itself. Centre equal-score plateaux.
  let best=-1, first=0, last=0, left=0, mass=0;
  for(let t=1;t<256;t++){
    left+=bins[t-1]; mass+=(t-1)*bins[t-1];
    if(!left || left===n) continue;
    const score=(sum*left-n*mass)**2/(left*(n-left));
    if(score>best){best=score;first=last=t;}
    else if(score===best) last=t;
  }
  const mean=n?sum/n:0;
  return {bins,n,mean,sd:n?Math.sqrt(Math.max(0,sq/n-mean*mean)):0,
    flat:best<0,cut:best<0?Math.round(mean):Math.round((first+last)/2)};
}

// Label each four-connected component. Flood queues double as lists for removing specks.
export function classify({values,valid,w,h},{box,cut,side,min}){
  const [x0,y0,x1,y1]=box;
  const labels=new Int32Array(w*h), queue=new Int32Array(w*h);
  for(let y=y0;y<y1;y++) for(let i=y*w+x0;i<y*w+x1;i++){
    if(valid[i] && (side==='high'?values[i]>=cut:values[i]<cut)) labels[i]=-1;
  }
  let count=0, pixels=0, tail=0;
  const regions=[];
  function push(i){ if(labels[i]===-1){labels[i]=count+1; queue[tail++]=i;} }
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
    const p=y*w+x;
    if(labels[p]!==-1) continue;
    let l=x,t=y,r=x,b=y,sx=0,sy=0,sum=0;
    tail=0; push(p);
    for(let head=0;head<tail;head++){
      const i=queue[head], u=i%w, v=Math.floor(i/w);
      sx+=u;sy+=v;sum+=values[i];
      l=Math.min(l,u); r=Math.max(r,u); b=Math.max(b,v);
      if(u>0)push(i-1);
      if(u<w-1)push(i+1);
      if(v>0)push(i-w);
      if(v<h-1)push(i+w);
    }
    if(tail<min){
      for(let i=0;i<tail;i++) labels[queue[i]]=0;
    }else{
      pixels+=tail; count++;
      if(count<=30000) regions.push({id:count,pixels:tail,x:sx/tail+.5,y:sy/tail+.5,mean:sum/tail,box:[l,t,r+1,b+1]});
    }
  }
  regions.sort((a,b)=>b.pixels-a.pixels);
  return {labels,pixels,count,regions:count===regions.length?regions:[]};
}

// Directed pixel boundaries with the selected cell on the right. Turn right
// at diagonal contacts to separate adjacent components. Opposite winding for holes.
export function outline(labels,w,h,budget){
  const s=w+1, edges=new Uint8Array(s*(h+1)), offsets=[1,s,-1,-s], inside=[0,-1,-s-1,-s];
  for(let i=0;i<labels.length;i++){
    if(!labels[i]) continue;
    const x=i%w, k=i+Math.floor(i/w);
    if(!labels[i-w]) edges[k]|=1;
    if(x===w-1||!labels[i+1]) edges[k+1]|=2;
    if(!labels[i+w]) edges[k+s+1]|=4;
    if(!x||!labels[i-1]) edges[k+s]|=8;
  }
  const paths=new Map();
  for(let k=0;k<edges.length;k++) while(edges[k]){
    let p=k, dir=31-Math.clz32(edges[k]);
    const cell=p+inside[dir], id=labels[cell-Math.floor(cell/s)];
    let path='M'+(p%s)+' '+Math.floor(p/s);
    do{
      edges[p]&=~(1<<dir);
      p+=offsets[dir];
      if(p===k) break;
      if(edges[p]&(1<<dir)) continue;
      if(--budget.left<0) return null;
      path+=dir%2?'V'+Math.floor(p/s):'H'+(p%s);
      dir=(edges[p]&(1<<((dir+1)%4)))?(dir+1)%4:(dir+3)%4;
    }while(p!==k);
    paths.set(id,(paths.get(id)||'')+path+'Z');
  }
  return paths;
}

export function analyse(grid,settings){
  const stats=distribution(grid,settings.box);
  const cut=settings.auto?stats.cut:settings.cut;
  const {labels,count,regions,pixels}=classify(grid,{...settings,cut});
  const budget={left:180000};
  const paths=outline(labels,grid.w,grid.h,budget), extra=[];
  let limited=!paths;
  if(paths && settings.levels>1){
    for(let d=1;d<=Math.floor(settings.levels/2);d++) for(const sign of [-1,1]){
      const t=cut+d*sign*settings.interval;
      if(t<1 || t>255 || limited) continue;
      const layer=classify(grid,{...settings,cut:t});
      const lines=outline(layer.labels,grid.w,grid.h,budget);
      if(!lines) limited=true;
      else if(lines.size) extra.push({cut:t,d:[...lines.values()].join('')});
    }
  }
  return {stats,cut,labels,count,regions,pixels,paths,extra,limited};
}

export function transect({width:w,data},values,valid,labels,[x0,y0,x1,y1],sx,sy){
  const dx=x1-x0,dy=y1-y0, steps=Math.max(Math.abs(dx),Math.abs(dy));
  const length=Math.hypot(dx*sx,dy*sy), samples=[];
  for(let j=0;j<=steps;j++){
    const f=steps?j/steps:0,x=Math.round(x0+f*dx),y=Math.round(y0+f*dy),i=y*w+x;
    samples.push({x:(x+.5)*sx,y:(y+.5)*sy,d:f*length,v:valid[i]?values[i]:null,
      rgb:[data[i*4],data[i*4+1],data[i*4+2]],id:labels[i]});
  }
  return samples;
}
