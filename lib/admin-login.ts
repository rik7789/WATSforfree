import {timingSafeEqual} from 'node:crypto';

export type AdminLoginConfig = {username:string; password:string; email:string; providerPassword:string};

// Supabase keeps a separate random password and handles sessions and roles.
export function adminCredentials(identifier:string,password:string,config:AdminLoginConfig|null) {
  if(!config || identifier.trim()!==config.username) return null;
  const actual=Buffer.from(password),expected=Buffer.from(config.password);
  if(actual.length!==expected.length || !timingSafeEqual(actual,expected)) return null;
  return {email:config.email,password:config.providerPassword};
}
