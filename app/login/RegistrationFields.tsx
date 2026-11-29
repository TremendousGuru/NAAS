"use client";

import { useState } from "react";

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

type InstitutionOption = {
 id: string;
 institution_code: string;
 official_name: string;
 common_name: string | null;
 institution_category: string;
 state_name: string;
 city_town: string | null;
};

export default function RegistrationFields({ institutions }: { institutions: InstitutionOption[] }) {
 const [category,setCategory]=useState("student");
 const [institutionId,setInstitutionId]=useState("");
 const selected=institutionId ? institutions.find(item=>item.id===institutionId) ?? null : null;
 const institutionsByState=new Map(states.map(state=>[state,institutions.filter(item=>item.state_name===state)]));
 return <>
  <label>Membership category
   <select name="member_category" value={category} onChange={e=>{setCategory(e.target.value);setInstitutionId("");}} required>
    <option value="student">Student / ASF member</option>
    <option value="non_student">Non-student / participating member</option>
   </select>
  </label>
  {category==="student" ? <>
   <label>Approved institution / campus
    <select name="institution_id" required value={institutionId} onChange={e=>setInstitutionId(e.target.value)}>
     <option value="">Select your institution</option>
     {states.map(state=>{const items=institutionsByState.get(state)??[];return items.length>0?<optgroup key={state} label={state==="FCT"?"FCT (Abuja)":state}>{items.map(item=><option key={item.id} value={item.id}>{item.official_name}{item.city_town?" — "+item.city_town:""}</option>)}</optgroup>:null;})}
    </select>
   </label>
   {selected ? <>
    <input type="hidden" name="institution_name" value={selected.official_name}/>
    <input type="hidden" name="state" value={selected.state_name}/>
    <p className="auth-help-note">Your institution is in {selected.state_name==="FCT"?"FCT (Abuja)":selected.state_name}. Your Zone and Union will be assigned from this approved directory record.</p>
   </> : <p className="auth-help-note">{institutions.length ? "Choose your institution from the approved NAASCONNECT directory. If it is missing, contact the National administrator before completing student registration." : "The approved institution directory is temporarily unavailable. Please try again shortly."}</p>}
   <label>Course of study <span className="auth-field-optional">(optional)</span>
    <input name="course_of_study" placeholder="e.g. Computer Science"/>
   </label>
   <label>Current level <span className="auth-field-optional">(optional)</span>
    <select name="level_of_study" defaultValue=""><option value="">Select level (optional)</option><option>100 Level</option><option>200 Level</option><option>300 Level</option><option>400 Level</option><option>500 Level</option><option>600 Level</option><option>Postgraduate</option><option>Other</option></select>
   </label>
  </> : <>
   <label>State where you currently reside
    <select name="residential_state" required defaultValue=""><option value="" disabled>Select your state</option>{states.map(s=><option key={s} value={s}>{s==="FCT"?"FCT (Abuja)":s}</option>)}</select>
   </label>
   <label>Preferred NAAS region
    <select name="state" required defaultValue=""><option value="" disabled>Select your preferred region</option>{states.map(s=><option key={s} value={s}>{s==="FCT"?"FCT (Abuja)":s}</option>)}</select>
   </label>
   <p className="auth-help-note">Your regional classification is based on your preferred NAAS region. Church affiliation and administrator appointments remain separate approval processes.</p>
  </>}
 </>;
}
