import { NextRequest, NextResponse } from "next/server";
import { parseSession } from "./auth";
import { DomainError, isTuHeadRole, type Actor, type Role } from "./workflow";

/** Role yang boleh membuka ruang kerja TU (surat, laporan, keuangan). Admin IT (super admin) dan Kepala Sekolah memiliki akses penuh lintas modul. */
export const WORKSPACE_ROLES: readonly Role[] = ["tu_staff", "tu_head", "tu_verifier", "principal", "admin"];

function session(req:NextRequest):Actor{const a=parseSession(req.cookies.get("tu_session")?.value);if(!a)throw new DomainError(401,"Sesi diperlukan");return a;}
/** Aktor ruang kerja TU. Admin ditolak 403 karena hanya berwenang atas data master. */
export function actor(req:NextRequest):Actor{const a=session(req);if(!WORKSPACE_ROLES.includes(a.role))throw new DomainError(403,"Akses ditolak");return a;}
/** Aktor data master: admin, Kepala TU, dan Kepala Sekolah mengelola; peran lain hanya membaca pada mode read. */
export function masterDataActor(req:NextRequest,mode:"read"|"write"):Actor{const a=session(req);if(a.role==="admin"||isTuHeadRole(a.role)||a.role==="principal")return a;if(mode==="read"&&WORKSPACE_ROLES.includes(a.role))return a;throw new DomainError(403,"Akses ditolak");}
export function csrf(req:NextRequest){const origin=req.headers.get("origin");if(!origin||origin!==new URL(req.url).origin)throw new DomainError(403,"Origin tidak cocok");}
export function respond(e:unknown){return NextResponse.json({error:e instanceof DomainError?e.message:"Kesalahan server"},{status:e instanceof DomainError?e.status:500});}
export async function guard(req:NextRequest,fn:()=>Promise<unknown>){try{if(req.method!=="GET")csrf(req);return NextResponse.json(await fn());}catch(e){return respond(e);}}
