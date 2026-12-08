"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { saveOrganizationPublicProfile } from "../actions";

type PublicProfile = {
  org_id: string;
  slug: string;
  organization_name: string;
  org_type: string;
  is_published: boolean;
  about: string;
  contact_email: string | null;
  website_url: string | null;
  whatsapp_url: string | null;
  logo_path: string | null;
  cover_path: string | null;
};

export function OrganizationPublicProfileForm({
  profile,
  logoUrl,
  coverUrl,
}: {
  profile: PublicProfile;
  logoUrl: string | null;
  coverUrl: string | null;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    const logoInput = form.elements.namedItem("logo_file") as HTMLInputElement | null;
    const coverInput = form.elements.namedItem("cover_file") as HTMLInputElement | null;
    const selected = [
      { file: logoInput?.files?.[0], kind: "logo", field: "logo_path" },
      { file: coverInput?.files?.[0], kind: "cover", field: "cover_path" },
    ];
    const uploaded: string[] = [];
    const extensions: Record<string, string> = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp" };
    const supabase = createClient();
    for (const item of selected) {
      if (!item.file) continue;
      const extension = extensions[item.file.type];
      if (!extension || item.file.size > 10 * 1024 * 1024) {
        if (uploaded.length) await supabase.storage.from("organization-public-media").remove(uploaded);
        setError("Use a JPG, PNG or WebP image up to 10 MB.");
        setSaving(false);
        return;
      }
      const path = `${profile.org_id}/${item.kind}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("organization-public-media").upload(path, item.file, {
        contentType: item.file.type, upsert: false,
      });
      if (uploadError) {
        if (uploaded.length) await supabase.storage.from("organization-public-media").remove(uploaded);
        setError("The image could not be uploaded. Check your connection and try again.");
        setSaving(false);
        return;
      }
      uploaded.push(path);
      data.set(item.field, path);
    }
    data.delete("logo_file");
    data.delete("cover_file");
    try {
      await saveOrganizationPublicProfile(data);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="member-profile-form">
      <input type="hidden" name="org_id" value={profile.org_id}/>
      <input type="hidden" name="logo_path" value=""/>
      <input type="hidden" name="cover_path" value=""/>
      <h3>{profile.organization_name} public account</h3>
      <Link href={"/organizations/" + encodeURIComponent(profile.slug)} target="_blank" rel="noreferrer">Preview public profile →</Link>
      <small>{profile.org_type.replaceAll("_", " ")} · Official name and organizational hierarchy are managed centrally.</small>
      {logoUrl && <img src={logoUrl} alt={`${profile.organization_name} logo`} width={88} height={88} style={{width:88,height:88,objectFit:"cover",borderRadius:12}}/>}
      <label>Organization logo<input name="logo_file" type="file" accept="image/jpeg,image/png,image/webp"/></label>
      {coverUrl && <img src={coverUrl} alt={`${profile.organization_name} cover`} width={320} height={120} style={{width:"100%",maxWidth:320,height:120,objectFit:"cover",borderRadius:12}}/>}
      <label>Cover image<input name="cover_file" type="file" accept="image/jpeg,image/png,image/webp"/></label>
      <label>About this organization<textarea name="about" rows={5} maxLength={3000} defaultValue={profile.about}/></label>
      <label>Public contact email<input name="contact_email" type="email" maxLength={254} defaultValue={profile.contact_email ?? ""}/></label>
      <label>Website<input name="website_url" type="url" maxLength={2048} defaultValue={profile.website_url ?? ""} placeholder="https://"/></label>
      <label>WhatsApp link<input name="whatsapp_url" type="url" maxLength={2048} defaultValue={profile.whatsapp_url ?? ""} placeholder="https://wa.me/…"/></label>
      <label className="organization-profile-publish">
        <input name="is_published" type="checkbox" defaultChecked={profile.is_published}/>
        Show this public profile
      </label>
      <small>Only active administrators assigned to this organization can update its public profile. Publishing makes the profile and contact details visible to visitors.</small>
      {error && <p className="portal-inline-alert" role="alert">{error}</p>}
      <div className="profile-submit-row"><button type="submit" disabled={saving}>{saving ? "Saving…" : "Save public profile"}</button></div>
    </form>
  );
}
