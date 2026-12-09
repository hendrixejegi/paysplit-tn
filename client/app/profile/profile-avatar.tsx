"use client";

import Image from "next/image";
import { useState } from "react";

export function ProfileAvatar({ url, size, className }: { url?: string; size: number; className?: string }) {
  const [failed, setFailed] = useState<string>();
  const source = url && url !== failed && /^https?:\/\//i.test(url) ? url : "/dashboard/profile-Avatar.png";
  return <Image src={source} width={size} height={size} alt="" className={className}
    style={{ borderRadius: "50%", objectFit: "cover", width: size, height: size }} unoptimized
    onError={() => setFailed(url)} />;
}
