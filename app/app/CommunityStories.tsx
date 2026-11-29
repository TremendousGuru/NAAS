"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type StoryStatus = {
  id: string;
  content: string;
  mediaUrl: string | null;
  createdAt: string;
  expiresAt: string;
  authorUserId: string;
  authorOrgId: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
};

type StoryGroup = {
  key: string;
  authorName: string;
  avatarUrl: string | null;
  isOrganization: boolean;
  latestAt: string;
  items: StoryStatus[];
};

type DeleteAction = (formData: FormData) => void | Promise<void>;

const initials = (name: string) => name.trim().split(/\s+/).slice(0,2).map(part=>part[0]??"").join("").toUpperCase() || "N";

export default function CommunityStories({ statuses, userId, deleteAction }: {
  statuses: StoryStatus[];
  userId: string;
  deleteAction: DeleteAction;
}) {
  const groups = useMemo<StoryGroup[]>(() => {
    const grouped = new Map<string, StoryStatus[]>();
    for (const status of statuses) {
      const key = status.authorOrgId ? "org:" + status.authorOrgId : "member:" + status.authorUserId;
      grouped.set(key,[...(grouped.get(key)??[]),status]);
    }
    return [...grouped.entries()].map(([key,items]) => {
      const ordered=[...items].sort((a,b)=>new Date(a.createdAt).getTime()-new Date(b.createdAt).getTime());
      const latest=ordered[ordered.length-1];
      return {
        key,
        authorName: latest.authorName || "NAAS member",
        avatarUrl: latest.authorAvatarUrl,
        isOrganization: Boolean(latest.authorOrgId),
        latestAt: latest.createdAt,
        items: ordered,
      };
    }).sort((a,b)=>new Date(b.latestAt).getTime()-new Date(a.latestAt).getTime());
  },[statuses]);

  const [activeGroup,setActiveGroup]=useState(-1);
  const [activeStory,setActiveStory]=useState(0);
  const [paused,setPaused]=useState(false);
  const currentGroup=activeGroup>=0?groups[activeGroup]:null;
  const current=currentGroup?.items[activeStory]??null;

  const close=useCallback(()=>{setActiveGroup(-1);setActiveStory(0);setPaused(false);},[]);
  const next=useCallback(()=>{
    if(!currentGroup) return;
    if(activeStory<currentGroup.items.length-1) setActiveStory(value=>value+1);
    else if(activeGroup<groups.length-1){setActiveGroup(value=>value+1);setActiveStory(0);}
    else close();
  },[currentGroup,activeStory,activeGroup,groups,close]);
  const previous=useCallback(()=>{
    if(!currentGroup) return;
    if(activeStory>0) setActiveStory(value=>value-1);
    else if(activeGroup>0){setActiveGroup(value=>value-1);setActiveStory(groups[activeGroup-1].items.length-1);}
  },[currentGroup,activeStory,activeGroup,groups]);

  useEffect(()=>{
    if(!current || paused) return;
    const timer=window.setTimeout(next,6500);
    return ()=>window.clearTimeout(timer);
  },[activeGroup,activeStory,paused,current?.id,next]);

  return <section className="community-stories" aria-label="Member stories">
    <div className="community-stories-heading"><div><span>24-HOUR UPDATES</span><h3>Stories</h3></div><small>Disappear after 24 hours</small></div>
    {groups.length===0 ? <p className="community-stories-empty">No active stories yet. Share the first update with the NAAS community.</p> :
      <div className="community-story-strip">
        {groups.map((group,index)=><button type="button" className="community-story-bubble" key={group.key} onClick={()=>{setActiveGroup(index);setActiveStory(0);setPaused(false);}}>
          <span className="community-story-ring"><span className="community-story-avatar">{group.avatarUrl?<img src={group.avatarUrl} alt=""/>:<b>{initials(group.authorName)}</b>}</span></span>
          <span className="community-story-name">{group.authorName}{group.key==="member:"+userId?" · You":""}</span>
        </button>)}
      </div>
    }
    {current && currentGroup && <div className="community-story-viewer" role="dialog" aria-modal="true" aria-label={currentGroup.authorName + " story"}>
      <div className="community-story-viewer-card">
        <div className="community-story-progress">
          {currentGroup.items.map((item,index)=><span className="community-story-progress-track" key={item.id}><i className={index<activeStory?"is-complete":index===activeStory?"is-current":""} style={index===activeStory?{animationPlayState:paused?"paused":"running"}:undefined}/></span>)}
        </div>
        <div className="community-story-viewer-top">
          <span className="community-story-viewer-avatar">{currentGroup.avatarUrl?<img src={currentGroup.avatarUrl} alt=""/>:<b>{initials(currentGroup.authorName)}</b>}</span>
          <span className="community-story-viewer-author"><b>{currentGroup.authorName}</b><small>{new Date(current.createdAt).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</small></span>
          <button type="button" className="community-story-pause" onClick={()=>setPaused(value=>!value)} aria-label={paused?"Resume story":"Pause story"}>{paused?"Play":"Pause"}</button>
          <button type="button" className="community-story-close" onClick={close} aria-label="Close stories">×</button>
        </div>
        <div className="community-story-stage">
          <button type="button" className="community-story-nav community-story-prev" onClick={previous} aria-label="Previous story"/>
          {current.mediaUrl ? (/\.(mp4|webm)(\?|$)/i.test(current.mediaUrl)
            ? <video key={current.id} src={current.mediaUrl} autoPlay muted playsInline loop/>
            : <img key={current.id} src={current.mediaUrl} alt={current.content || "Member story"}/>)
            : <div className="community-story-text">{current.content}</div>}
          <button type="button" className="community-story-nav community-story-next" onClick={next} aria-label="Next story"/>
        </div>
        {current.mediaUrl&&current.content&&<p className="community-story-caption">{current.content}</p>}
        <div className="community-story-viewer-bottom">
          <span>{activeStory+1} of {currentGroup.items.length}</span>
          {current.authorUserId===userId&&<form action={deleteAction}><input type="hidden" name="status_id" value={current.id}/><button type="submit">Delete story</button></form>}
        </div>
      </div>
    </div>}
  </section>;
}
