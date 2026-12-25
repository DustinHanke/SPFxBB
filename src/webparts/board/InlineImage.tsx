import * as React from 'react';
import {Button,Dialog,DialogSurface,DialogBody,DialogTitle,DialogContent,DialogActions,DialogTrigger,Spinner} from '@fluentui/react-components';
import {FileSource} from './Files';import {ownedImageName} from './ImageAttachment';import css from './Board.module.scss';
export function InlineImage({href,caption,german}:{href:string;caption:string;german:boolean}):React.ReactElement|null {
 const repo=React.useContext(FileSource),name=repo&&ownedImageName(href,repo.scope);
 const [url,set]=React.useState<string>(),[error,fail]=React.useState(false),[open,show]=React.useState(false);
 const t=(en:string,de:string)=>german?de:en;
 React.useEffect(()=>{let active=true,objectUrl:string|undefined;set(undefined);fail(false);show(false);
  if(name&&repo?.previewImage)void repo.previewImage(href).then(blob=>{if(active){objectUrl=URL.createObjectURL(blob);set(objectUrl);}}).catch(()=>{if(active)fail(true);});
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[repo,href,name]);
 if(!name||!repo?.previewImage)return null;
 const label=caption||name;
 return <span className={css.inlineAttachment}>
  {error?<small role="status">{t('Image preview unavailable. Open the attachment instead.','Bildvorschau nicht verfügbar. Öffne stattdessen den Anhang.')}</small>:!url?<Spinner size="tiny" label={t('Loading image preview…','Bildvorschau wird geladen…')}/>:<Dialog open={open} onOpenChange={(_,d)=>show(d.open)}><DialogTrigger disableButtonEnhancement><button className={css.imagePreview} type="button" aria-label={t('Enlarge image: ','Bild vergrößern: ')+label}><img src={url} alt={label} loading="lazy" onError={()=>fail(true)}/></button></DialogTrigger><DialogSurface style={{width:"min(94vw, 1200px)",maxWidth:"min(94vw, 1200px)"}}><DialogBody><DialogTitle>{label}</DialogTitle><DialogContent><img className={css.imageExpanded} src={url} alt={label}/></DialogContent><DialogActions><DialogTrigger disableButtonEnhancement><Button>{t('Close image','Bild schließen')}</Button></DialogTrigger></DialogActions></DialogBody></DialogSurface></Dialog>}
 </span>;
}
