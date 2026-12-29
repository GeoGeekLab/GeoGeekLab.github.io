import { derive, analyse } from './engine.js?v=1';
let image, grid, previous;
self.onmessage = ({data:{id,source,settings}}) => {
  try {
    if(source){ image=source; grid=null; }
    const key=JSON.stringify([settings.field,settings.colour,settings.radius]);
    const changed=!grid || key!==previous;
    if(changed){ grid=derive(image,settings); previous=key; }
    const result=analyse(grid,settings);
    self.postMessage({id,result,grid},[result.labels.buffer]);
  } catch (error) {
    self.postMessage({id,error:error.message});
  }
};
