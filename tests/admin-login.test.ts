import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adminCredentials} from '../lib/admin-login.ts';

const config={username:'FixtureAdmin',password:'fixture-login-password',email:'dedicated@example.com',providerPassword:'random-provider-secret'};
test('configured admin login exchanges only matching credentials for the provider account',()=>{
  assert.deepEqual(adminCredentials(config.username,config.password,config),{email:config.email,password:config.providerPassword});
  for(const [username,password] of [[config.username,'wrong'],['fixtureadmin',config.password],['OtherAdmin',config.password],[config.username,config.password+'extra']]){
    assert.equal(adminCredentials(username,password,config),null);
  }
  assert.equal(adminCredentials(config.username,config.password,null),null);
});
