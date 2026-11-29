"use client";

import { useState } from "react";

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

type InstitutionOption = {
 id: string; institution_code: string; official_name: string; common_name: string | null;
 institution_category: string; state_name: string; city_town: string | null;
};
type Profile = {
 display_name?: string | null; phone?: string | null; member_category?: string | null;
 institution_id?: string | null; institution_name?: string | null; course_of_study?: string | null;
 level_of_study?: string | null; state_of_admission?: string | null; residential_state?: string | null;
 preferred_region_state?: string | null; state_of_origin?: string | null;
};

export default function MemberProfileForm({ action, profile, displayName, metadata, institutions }: {
 action: (formData: FormData) => void | Promise<void>;
 profile: Profile | null;
 displayName: string;
 metadata: Record<string, unknown>;
 institutions: InstitutionOption[];
}) {
 const [category,setCategory] = useState(profile?.member_category === "non_student" ? "non_student" : profile?.member_category === "student" ? "student" : metadata.member_category === "non_student" ? "non_student" : metadata.member_category === "student" ? "student" : "");
 const meta = (key:string) => typeof metadata[key] === "string" ? metadata[key] as string : "";
 const existingInstitutionName = profile?.institution_name ?? meta("institution_name");
 const existingInstitution = institutions.find(item => item.id === profile?.institution_id)
  ?? institutions.find(item => item.official_name.toLowerCase() === existingInstitutionName.toLowerCase()
    || (item.common_name && item.common_name.toLowerCase() === existingInstitutionName.toLowerCase()));
 const [institutionId,setInstitutionId] = useState(existingInstitution?.id ?? (existingInstitutionName ? "not_listed" : ""));
 const selectedInstitution = institutions.find(item => item.id === institutionId) ?? null;
 const institutionsByState = new Map(states.map(state => [state,institutions.filter(item => item.state_name === state)]));
 return <form action={action} className="member-profile-form">
  <label>Full name<input name="display_name" required minLength={2} maxLength={120} defaultValue={profile?.display_name ?? displayName}/></label>
  <label>Phone number<input name="phone" type="tel" maxLength={32} defaultValue={profile?.phone ?? meta("phone")}/></label>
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
  <div className="profile-submit-row"><small>Your approved institution and regional assignment are linked to the national directory. Campus membership requests and administrator appointments remain separate processes.</small><button type="submit">Save profile</button></div>
 </form>;
}
