import {html,nothing} from 'lit'
import {unsafeSVG} from 'lit/directives/unsafe-svg.js'
import {
   Volume2,VolumeX,Monitor,Maximize,Minimize,Headphones,Settings2,Images,Tickets,Radio,Maximize2,Minimize2,
   Info,Play,Pause,RotateCw,RotateCcw,RefreshCcw,House,Film,AudioLines,Music2,Mic,FolderPlus,LockKeyhole,
   Download,Plus,Check,X,ChevronRight,ChevronLeft,ChevronDown,ChevronUp,OctagonAlert,CheckCheck,ChevronLast,
   ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Dices,Shuffle,UserRound,UsersRound,Box,Blocks,CircleHelp,Trash2,
   Sparkles,Eye,EyeOff,FileUp,Upload,SwitchCamera,Focus,Layers,Disc3,FlipHorizontal,PenLine,Copy,
   Replace,RotateCcwKey,History,MoreHorizontal,Save,SlidersHorizontal,Timer,TriangleAlert,FolderOpen,Smartphone,
   CirclePlus,ImagePlus,Clapperboard,PictureInPicture2,GalleryHorizontalEnd,GalleryVerticalEnd,Share2,ChartNoAxesColumn
} from 'lucide'
const symbols={Volume2,VolumeX,Monitor,Maximize,Minimize,Headphones,Settings2,Images,Tickets,Radio,Maximize2,Minimize2,
   Info,Play,Pause,RotateCw,RotateCcw,RefreshCcw,House,Film,AudioLines,Music2,Mic,FolderPlus,LockKeyhole,
   Download,Plus,Check,X,ChevronRight,ChevronLeft,ChevronDown,ChevronUp,OctagonAlert,CheckCheck,ChevronLast,
   ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Dices,Shuffle,UserRound,UsersRound,Box,Blocks,CircleHelp,Trash2,
   Sparkles,Eye,EyeOff,FileUp,Upload,SwitchCamera,Focus,Layers,Disc3,FlipHorizontal,PenLine,Copy,
   Replace,RotateCcwKey,History,MoreHorizontal,Save,SlidersHorizontal,Timer,TriangleAlert,FolderOpen,Smartphone,
   CirclePlus,ImagePlus,Clapperboard,PictureInPicture2,GalleryHorizontalEnd,GalleryVerticalEnd,Share2,ChartNoAxesColumn}
const built=new Map()
// Only Lucide's static paths reach unsafeSVG. Names and file data are always Lit text.
export function ic(key,size=20) {
  if(!symbols[key])return nothing
  if(!built.has(key))built.set(key,unsafeSVG(symbols[key].map(([type,attrs])=>'<'+type+' '+Object.entries(attrs).map(([n,v])=>n+'="'+v+'"').join(' ')+' />').join('')))
  return html`<svg aria-hidden="true" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">${built.get(key)}</svg>`
}
export const seconds=s=>Math.floor(s/60)+'∶'+String(Math.floor(s%60)).padStart(2,'0')
export const grade=g=>html`<b class="grade g${g}">${g}</b>`
export const chip=(icon,label,fn,tone='',attrs='')=>html`<button type="button" class="chip ${tone}" title=${attrs||label} @click=${fn}>${icon?ic(icon):nothing}${label}</button>`
export const round=(icon,label,fn,style='')=>html`<button type="button" class="round ${style}" title=${label} aria-label=${label} @click=${fn}>${ic(icon,21)}</button>`
