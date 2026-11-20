const repositoryBase='https://github.com/fasiltadesse22/devops-platform-engineering-academy';

/** Normalize repository-relative paths without depending on the current app route. */
export function resolveSourcePath(sourceFile:string,href:string):string|null{
  const raw=href.split(/[?#]/,1)[0];
  if(!raw||raw.startsWith('/')||/^[a-z][a-z\d+.-]*:/i.test(raw))return null;
  const parts=sourceFile.split('/').slice(0,-1);
  for(const part of raw.split('/')){
    if(!part||part==='.')continue;
    if(part==='..'){if(!parts.length)return null;parts.pop();}
    else parts.push(part);
  }
  return parts.join('/');
}
export function resolveSourceHref(href:string|undefined,sourceFile?:string):string|undefined{
  if(!href)return href;
  if(href.startsWith('#'))return href;
  if(/^(https?:|mailto:)/i.test(href))return href;
  if(/^[a-z][a-z\d+.-]*:/i.test(href))return undefined;
  if(href.startsWith('/'))return href;
  if(!sourceFile)return href;
  const path=resolveSourcePath(sourceFile,href);
  if(!path)return undefined;
  const fragment=href.includes('#')?'#'+href.split('#').slice(1).join('#'):'';
  return repositoryBase+'/blob/main/'+path+fragment;
}
