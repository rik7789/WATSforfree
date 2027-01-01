import Image from "next/image";
export default function Brand() {
  return (
    <span className="brand">
      <Image src="/logo.png" alt="" width={42} height={42} />
      <span>
        <strong>WAT</strong>sForFree<span className="brand-period">.</span>
      </span>
    </span>
  );
}
