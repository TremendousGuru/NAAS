"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

type InstitutionOption = {
 id: string; institution_code: string; official_name: string; common_name: string | null;
 institution_category: string; state_name: string; city_town: string | null;
};
type Profile = {
 display_name?: string | null; phone?: string | null; avatar_url?: string | null; member_category?: string | null;
 institution_id?: string | null; institution_name?: string | null; course_of_study?: string | null;
 level_of_study?: string | null; state_of_admission?: string | null; residential_state?: string | null;
 preferred_region_state?: string | null; state_of_origin?: string | null;
};

export default function MemberProfileForm({ action, profile, displayName, metadata, institutions, userId }: {
 action: (formData: FormData) => void | Promise<void>;
 profile: Profile | null;
 displayName: string;
 metadata: Record<string, unknown>;
 institutions: InstitutionOption[];
 userId: string;
}) {
 const [category,setCategory] = useState(profile?.member_category === "non_student" ? "non_student" : profile?.member_category === "student" ? "student" : metadata.member_category === "non_student" ? "non_student" : metadata.member_category === "student" ? "student" : "");
 const meta = (key:string) => typeof metadata[key] === "string" ? metadata[key] as string : "";
 const existingInstitutionName = profile?.institution_name ?? meta("institution_name");
 const existingInstitution = institutions.find(item => item.id === profile?.institution_id)
  ?? institutions.find(item => item.official_name.toLowerCase() === existingInstitutionName.toLowerCase()
    || (item.common_name && item.common_name.toLowerCase() === existingInstitutionName.toLowerCase()));
 const [institutionId,setInstitutionId] = useState(existingInstitution?.id ?? (existingInstitutionName ? "not_listed" : ""));
 const [avatarError,setAvatarError] = useState("");
 const [avatarProgress,setAvatarProgress] = useState<number | null>(null);
 const [stagedAvatarPath,setStagedAvatarPath] = useState("");
 const [stagedAvatarUrl,setStagedAvatarUrl] = useState("");
 const avatarUpload = useRef<XMLHttpRequest | null>(null);
 const stagedAvatar = useRef("");
 const avatarSelection = useRef(0);
 const localPreviewUrl = useRef("");
 const selectedInstitution = institutions.find(item => item.id === institutionId) ?? null;
 const institutionsByState = new Map(states.map(state => [state,institutions.filter(item => item.state_name === state)]));

 useEffect(() => () => {
  avatarUpload.current?.abort();
  if (stagedAvatar.current) void createClient().storage.from("profile-avatars").remove([stagedAvatar.current]);
  if (localPreviewUrl.current) URL.revokeObjectURL(localPreviewUrl.current);
 }, []);

 async function selectAvatar(event: ChangeEvent<HTMLInputElement>) {
  const file = event.target.files?.[0];
  if (!file) return;
  const selection = ++avatarSelection.current;
  const extensions: Record<string,string> = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) {
   setAvatarError("Choose a JPG, PNG or WebP image up to 5 MB.");
   event.target.value = "";
   return;
  }
  avatarUpload.current?.abort();
  if (stagedAvatar.current) {
   const previous = stagedAvatar.current;
   stagedAvatar.current = "";
   void createClient().storage.from("profile-avatars").remove([previous]);
  }
  setStagedAvatarPath("");
  setStagedAvatarUrl("");
  setAvatarError("");
  setAvatarProgress(0);
  const objectUrl = URL.createObjectURL(file);
  localPreviewUrl.current = objectUrl;
  setStagedAvatarUrl(objectUrl);
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const client = createClient();
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (selection !== avatarSelection.current) {
   URL.revokeObjectURL(objectUrl);
   return;
  }
  if (sessionError || !session) {
   URL.revokeObjectURL(objectUrl);
   localPreviewUrl.current = "";
   setStagedAvatarUrl("");
   setAvatarProgress(null);
   setAvatarError("Your session expired. Sign in again before uploading your profile picture.");
   return;
  }
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!projectUrl || !publishableKey) {
   URL.revokeObjectURL(objectUrl);
   localPreviewUrl.current = "";
   setStagedAvatarUrl("");
   setAvatarProgress(null);
   setAvatarError("Profile picture uploads are not configured in this environment.");
   return;
  }
  const request = new XMLHttpRequest();
  avatarUpload.current = request;
  request.open("POST", `${projectUrl.replace(/\/$/, "")}/storage/v1/object/profile-avatars/${path.split("/").map(encodeURIComponent).join("/")}`);
  request.setRequestHeader("apikey", publishableKey);
  request.setRequestHeader("authorization", `Bearer ${session.access_token}`);
  request.setRequestHeader("content-type", file.type);
  request.setRequestHeader("x-upsert", "false");
  request.upload.onprogress = progress => {
   if (selection === avatarSelection.current && progress.lengthComputable) setAvatarProgress(Math.min(99, Math.round(progress.loaded / progress.total * 100)));
  };
  request.onerror = () => {
   if (selection !== avatarSelection.current) return;
   URL.revokeObjectURL(objectUrl);
   localPreviewUrl.current = "";
   setStagedAvatarUrl("");
   setAvatarProgress(null);
   setAvatarError("The upload was interrupted. Check your connection and try again.");
  };
  request.onabort = () => {
   if (selection === avatarSelection.current) setAvatarProgress(null);
  };
  request.onload = () => {
   if (selection !== avatarSelection.current) {
    if (request.status >= 200 && request.status < 300) {
     void client.storage.from("profile-avatars").remove([path]);
    }
    return;
   }
   if (request.status >= 200 && request.status < 300) {
    URL.revokeObjectURL(objectUrl);
    localPreviewUrl.current = "";
    stagedAvatar.current = path;
    setStagedAvatarPath(path);
    setStagedAvatarUrl(client.storage.from("profile-avatars").getPublicUrl(path).data.publicUrl);
    setAvatarProgress(100);
    return;
   }
   let message = "";
   try {
    const body = JSON.parse(request.responseText) as { message?: string; error?: string };
    message = body.message ?? body.error ?? "";
   } catch {}
   URL.revokeObjectURL(objectUrl);
   localPreviewUrl.current = "";
   setStagedAvatarUrl("");
   setAvatarProgress(null);
   if (/bucket.*not found|not found.*bucket/i.test(message)) {
    setAvatarError("Profile picture storage has not been enabled for this environment yet.");
   } else if (request.status === 401 || request.status === 403 || /row-level security|permission denied/i.test(message)) {
    setAvatarError("Your account is not permitted to upload a profile picture. The storage permissions need to be enabled.");
   } else {
    setAvatarError("The upload failed. Please try again or contact support if it continues.");
   }
  };
  request.send(file);
 }

 async function discardStagedAvatar() {
  avatarUpload.current?.abort();
  const path = stagedAvatar.current;
  stagedAvatar.current = "";
  setStagedAvatarPath("");
  setAvatarProgress(null);
  setAvatarError("");
  setStagedAvatarUrl("");
  if (path) {
   const { error } = await createClient().storage.from("profile-avatars").remove([path]);
   if (error) setAvatarError("The uploaded image could not be removed. It was not saved to your profile.");
  }
 }

 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  setAvatarError("");
  const form = event.currentTarget;
  const data = new FormData(form);
  if (avatarProgress !== null && avatarProgress < 100) {
   setAvatarError("Wait for the profile picture upload to finish before saving.");
   return;
  }
  data.set("avatar_path",stagedAvatarPath);
  data.delete("avatar");
  stagedAvatar.current = "";
  await action(data);
 }
 return <form onSubmit={submit} className="member-profile-form">
  <label>Full name<input name="display_name" required minLength={2} maxLength={120} defaultValue={profile?.display_name ?? displayName}/></label>
  <label>Phone number<input name="phone" type="tel" maxLength={32} defaultValue={profile?.phone ?? meta("phone")}/></label>
  {(stagedAvatarUrl||profile?.avatar_url)&&<img src={stagedAvatarUrl||profile?.avatar_url||""} alt={stagedAvatarPath?"Uploaded profile picture preview":"Your current profile avatar"} width={88} height={88} style={{width:88,height:88,objectFit:"cover",borderRadius:"50%"}}/>}
  <label>Profile picture<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>void selectAvatar(event)}/></label>
  <small className="profile-help">Optional. JPG, PNG or WebP, up to 5 MB. Your chosen avatar is visible with your public member identity.</small>
  {avatarProgress!==null&&<div className="avatar-upload-status" role="status" aria-live="polite">
   <span>{avatarProgress===100?"Image uploaded. Save your profile to apply it.":`Uploading profile picture… ${avatarProgress}%`}</span>
   <progress value={avatarProgress} max="100" aria-label="Profile picture upload progress"/>
   {stagedAvatarPath&&<button type="button" onClick={()=>void discardStagedAvatar()}>Remove uploaded image</button>}
  </div>}
  {avatarError&&<p className="portal-inline-alert" role="alert">{avatarError}</p>}
  <label>Membership category<select name="member_category" required value={category} onChange={e=>{setCategory(e.target.value);setInstitutionId("");}}><option value="">Choose category</option><option value="student">Student</option><option value="non_student">Non-student</option></select></label>
  {category === "student" && <fieldset className="profile-fieldset"><legend>Student / institution (campus) details</legend>
   <label>Approved institution / campus
    <select name="institution_id" required value={institutionId} onChange={e=>setInstitutionId(e.target.value)}>
     <option value="">Choose your institution</option>
     {states.map(state => {const items=institutionsByState.get(state)??[];return items.length>0?<optgroup key={state} label={state==="FCT"?"FCT (Abuja)":state}>{items.map(item=><option key={item.id} value={item.id}>{item.official_name}{item.city_town?" — "+item.city_town:""}</option>)}</optgroup>:null;})}
     <option value="not_listed">My institution is not listed</option>
    </select>
   </label>
   {institutionId==="not_listed" ? <>
    <label>Institution name<input name="institution_name" required minLength={2} maxLength={240} defaultValue={existingInstitutionName} placeholder="Enter the official institution name"/></label>
    <label>Institution state<select name="institution_state" required defaultValue=""><option value="" disabled>Select state</option>{states.map(s=><option key={s} value={s}>{s==="FCT"?"FCT (Abuja)":s}</option>)}</select></label>
    <label>Institution category<select name="institution_category" required defaultValue=""><option value="" disabled>Select category</option><option>University</option><option>Polytechnic</option><option>College of Education</option><option>College of Health Technology</option><option>Monotechnic / Specialist institution</option><option>Other / not sure</option></select></label>
    <label>Ownership<select name="institution_ownership" required defaultValue=""><option value="" disabled>Select ownership</option><option>Federal Government</option><option>State Government</option><option>Private</option><option>Other / not sure</option></select></label>
    <label>City / town <span className="profile-help">(optional)</span><input name="institution_city" maxLength={120}/></label>
    <label>Additional information <span className="profile-help">(optional)</span><textarea name="institution_request_reason" rows={2} maxLength={1000}/></label>
    <p className="profile-help">This creates a separate verification request. The institution will not enter the approved directory until Zone, Union and National reviews are complete.</p>
   </> : selectedInstitution ? <div className="admin-live-scope"><b>{selectedInstitution.official_name}</b><span>{selectedInstitution.institution_category} · {selectedInstitution.state_name==="FCT"?"FCT (Abuja)":selectedInstitution.state_name}{selectedInstitution.city_town?" · "+selectedInstitution.city_town:""}</span><small>Your institution, state, Zone and Union are linked from the approved directory record.</small></div> : <p className="profile-help">Choose an approved institution or select “My institution is not listed” to request official verification.</p>}
   <label>Course of study<input name="course_of_study" maxLength={120} defaultValue={profile?.course_of_study ?? meta("course_of_study")}/></label>
   <label>Level of study<input name="level_of_study" maxLength={80} defaultValue={profile?.level_of_study ?? meta("level_of_study")}/></label>
  </fieldset>}
  {category === "non_student" && <fieldset className="profile-fieldset"><legend>Non-student / church details</legend>
   <label>Residential state<select name="residential_state" required defaultValue={profile?.residential_state ?? meta("residential_state")}><option value="">Choose state of residence</option>{states.map(s=><option key={s} value={s}>{s==="FCT"?"FCT (Abuja)":s}</option>)}</select></label>
   <label>Preferred NAAS region<select name="preferred_region_state" required defaultValue={profile?.preferred_region_state ?? meta("preferred_region_state")}><option value="">Choose preferred region</option>{states.map(s=><option key={s} value={s}>{s==="FCT"?"FCT (Abuja)":s}</option>)}</select></label>
   <p className="profile-help">Your residential state and preferred NAAS region are stored separately. Your Zone and Union are derived from the preferred region.</p>
  </fieldset>}
  <label>State of origin<input name="state_of_origin" maxLength={80} defaultValue={profile?.state_of_origin ?? meta("state_of_origin")}/></label>
  <div className="profile-submit-row"><small>Your approved institution and regional assignment are linked to the national directory. Campus membership requests and administrator appointments remain separate processes.</small><button type="submit" disabled={avatarProgress!==null&&avatarProgress<100}>Save profile</button></div>
 </form>;
}
