import {createHash} from 'node:crypto';

export const MAX_SPONSOR_IMAGE_BYTES=1_500_000;
export type SponsorImage={id:string;content_type:string;body_base64:string};
export function sponsorImageURL(value:unknown):string|undefined {
  if(typeof value!=='string'||!value.trim()||value.length>2048)return undefined;
  try{
    const url=new URL(value,'https://chefoncalldelivery.com');
    if(url.protocol!=='https:'||url.hostname!=='chefoncalldelivery.com'||url.port||url.username||url.password
      ||!/^\/images\/student-offers\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(url.pathname))return undefined;
    url.hash='';return url.href;
  }catch{return undefined;}
}
export function sponsorImage(bytes:Uint8Array):SponsorImage {
  const body=Buffer.from(bytes);
  if(body.length<12||body.length>MAX_SPONSOR_IMAGE_BYTES)throw Error('sponsor_image_size');
  const content_type=body.subarray(0,3).equals(Buffer.from([255,216,255]))?'image/jpeg'
    :body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png'
    :body.toString('ascii',0,4)==='RIFF'&&body.toString('ascii',8,12)==='WEBP'?'image/webp':null;
  if(!content_type)throw Error('sponsor_image_format');
  return {id:createHash('sha256').update(body).digest('hex'),content_type,body_base64:body.toString('base64')};
}
