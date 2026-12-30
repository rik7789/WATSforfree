"use client";

import Image from 'next/image';
import {useState} from 'react';

export default function EventImage({image}:{image:{url:string;alt:string}}) {
  const [failed,setFailed]=useState(false);
  if(failed)return null;
  return <div className="relative mb-5 aspect-[16/9] overflow-hidden rounded-xl bg-black/20">
    <Image src={image.url} alt={image.alt} fill unoptimized loading="lazy"
      referrerPolicy="no-referrer" className="object-contain" onError={()=>setFailed(true)} />
  </div>;
}
