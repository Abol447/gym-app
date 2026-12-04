import { authenticatedFetch } from '../utils/authStorage.js';
const API_URL=import.meta.env.VITE_API_URL||'http://localhost:4000/api';
const headers=()=>({'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('gym_token')}`});
async function request(path,options={}){const response=await authenticatedFetch(`${API_URL}${path}`,{...options,headers:headers()});const data=await response.json();if(!response.ok)throw new Error(data.message||'خطا در ارتباط با سرور');return data;}
export const getMembers=params=>{const clean=Object.fromEntries(Object.entries(params).filter(([,value])=>value!==''&&value!=null));return request(`/admin/members?${new URLSearchParams(clean)}`);};
export const getMemberStats=()=>request('/admin/members/stats');
export const getMember = id => request('/admin/members/' + id);
export const updateMember = (id, body) => request('/admin/members/' + id, { method: 'PUT', body: JSON.stringify(body) });
export const createMember=body=>request('/admin/members',{method:'POST',body:JSON.stringify(body)});
export const updateMemberStatus=(id,status)=>request(`/admin/members/${id}/status`,{method:'PATCH',body:JSON.stringify({status})});
