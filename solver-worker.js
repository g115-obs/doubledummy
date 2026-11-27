importScripts("./engine/dds.js");
const ready=createDDS({
  locateFile: name => new URL("./engine/" + name, self.location.href).href
});
self.onmessage=async ({data:{id,pbn,trump,first,trick}})=>{
  try {
    const dds=await ready, ptr=dds._malloc(52*4);
    try {
      for(let i=0;i<52;i++) dds.setValue(ptr+i*4,-99,"i32");
      const slots=trick.flat();
      while(slots.length<6) slots.push(0,0);
      const status=dds.ccall("evaluate","number",["string",...Array(9).fill("number")],[pbn,trump,first,...slots,ptr]);
      if(status!==1) throw Error("DDS zwrócił błąd "+status+".");
      const scores=Array.from({length:52},(_,i)=>dds.getValue(ptr+i*4,"i32"));
      self.postMessage({id,scores});
    } finally {dds._free(ptr);}
  } catch(error) {self.postMessage({id,error:error.message});}
};
