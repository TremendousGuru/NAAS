import { redirect } from "next/navigation";
export default async function CompleteAdminInvitation({searchParams}:{searchParams:Promise<{request_id?:string}>}) {
 const {request_id:requestId}=await searchParams;
 if(!requestId||!/^[0-9a-f-]{36}$/i.test(requestId)) redirect("/login?error=Invalid%20administrator%20invitation");
 redirect("/admin/invitation?request_id="+encodeURIComponent(requestId));
}
