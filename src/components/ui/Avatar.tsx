import { useState } from "react"
import { BadgeCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import { resolveAvatar } from "@/constants/avatars"

const sizes = { sm: "h-8 w-8 text-[12px]", md: "h-10 w-10 text-[14px]", lg: "h-14 w-14 text-[18px]" }
const px = { sm: 64, md: 80, lg: 112 } // 2x the box, sharp on retina

// Ask Cloudinary / Google for a small copy instead of the full photo; other hosts and already-transformed URLs pass through.
const sized = (url: string, n: number) =>
  /res\.cloudinary\.com\/.+\/upload\/(?!.*\b[whcq]_)/.test(url) ? url.replace("/upload/", `/upload/w_${n},h_${n},c_fill,g_face,q_auto,f_auto/`)
  : /^https:\/\/lh\d\.googleusercontent\.com\//.test(url) ? url.replace(/=s\d+(-c)?$/, "") + `=s${n}-c`
  : url

interface AvatarProps {
  src?: string | null
  name: string
  size?: keyof typeof sizes
  verified?: boolean
}

export function Avatar({ src, name, size = "md", verified }: AvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "?"
  const [broken, setBroken] = useState<string | null>(null)
  const preset = resolveAvatar(src)
  const ok = src && /^(https?:|blob:|data:|\/)/.test(src) && broken !== src
  return (
    <span className={cn("relative inline-flex shrink-0", sizes[size])}>
      {preset ? (
        <span role="img" aria-label={name} className={cn("flex h-full w-full items-center justify-center rounded-full leading-none", preset.bg)} style={{ fontSize: px[size] * 0.28 }}>{preset.emoji}</span>
      ) : ok ? (
        <img src={sized(src, px[size])} alt={name} loading="lazy" decoding="async" onError={() => setBroken(src)} className="h-full w-full rounded-full bg-canvas object-cover" />
      ) : (
        <span role="img" aria-label={name} className="flex h-full w-full items-center justify-center rounded-full bg-brand-soft font-bold text-brand-hover">{initial}</span>
      )}
      {verified && <BadgeCheck aria-label="Verified" className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-surface text-highlight" />}
    </span>
  )
}
