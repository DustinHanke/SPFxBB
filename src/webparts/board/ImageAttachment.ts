// The only URLs allowed to resolve to raster previews are generated direct
// BBFiles paths in the current web, or the synthetic demo attachment origin.
export const maximumAttachmentBytes=5*1024*1024;
const generated=/^[0-9a-f]{32}\.(png|jpe?g)$/;
export function ownedImageName(href:string,scope:string):string|undefined {
 try {
  const url=new URL(href);
  if(url.protocol!=="https:"||url.username||url.password||url.port||url.search||url.hash)return;
  const path=decodeURIComponent(url.pathname),name=path.split("/").pop()||"";
  if(!generated.test(name))return;
  if(scope==="demo-reader"||scope==="demo-member")return url.origin==="https://spfxbb.invalid"&&path==="/"+name?name:undefined;
  const web=new URL(scope);
  if(web.protocol!=="https:"||url.origin!==web.origin)return;
  const root=decodeURIComponent(web.pathname).replace(/\/$/,"")+"/BBFiles/";
  if(path===root+name&&!/%2f|%5c/i.test(href))return name;
 }catch{return;}
}
export function mimeForImage(name:string):"image/png"|"image/jpeg"|undefined {
 if(!generated.test(name))return;
 return name.endsWith(".png")?"image/png":"image/jpeg";
}
export async function safeImageBlob(blob:Blob,name:string):Promise<Blob>{
 const mime=mimeForImage(name);if(!mime||blob.size>maximumAttachmentBytes||blob.size<8)throw Error("Unsupported preview image");
 const bytes=new Uint8Array(await blob.slice(0,8).arrayBuffer());
 const signature=mime==="image/png"?[137,80,78,71,13,10,26,10]:[255,216,255];
 if(!signature.every((v,i)=>bytes[i]===v))throw Error("Invalid preview image");
 const type=blob.type.toLowerCase().split(";")[0].trim();
 if(type&&type!==mime&&type!=="application/octet-stream")throw Error("Invalid preview media type");
 return new Blob([blob],{type:mime});
}
export function clipboardImage(data:DataTransfer):File|undefined{
 // A user-initiated paste event is the only clipboard access. Preserve normal text paste.
 const items=Array.from(data.items||[]);
 const source=items.find(i=>i.kind==="file"&&/^image\/(png|jpeg)$/i.test(i.type))?.getAsFile()||Array.from(data.files||[]).find(f=>/^image\/(png|jpeg)$/i.test(f.type));
 if(!source)return;
 const ext=source.type.toLowerCase()==="image/png"?"png":"jpg";
 return new File([source],"Screenshot."+ext,{type:source.type.toLowerCase()});
}
export function attachmentLink(label:string,url:string):string {
 const safe=label.replace(/[^\w. -]/g,"_").slice(-80)||"attachment";
 return "["+safe+"]("+url+")";
}
export function insertAttachment(body:string,link:string,selection?:{start:number;end:number}):string{
 const start=selection?Math.min(body.length,Math.max(0,selection.start)):body.length;
 const end=selection?Math.min(body.length,Math.max(start,selection.end)):body.length;
 const left=body.slice(0,start),right=body.slice(end);
 // Do not overwrite any selection: an image paste adds at the cursor and keeps existing text.
 return left+(left&&!left.endsWith("\n")?"\n\n":"")+link+"\n\n"+body.slice(start,end)+right;
}
