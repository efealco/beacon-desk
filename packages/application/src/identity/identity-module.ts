import type { ApplicationDependencies } from '../dependencies'
import { Authenticate } from './authenticate'
import { GetCurrentUser } from './get-current-user'
import { SignIn } from './sign-in'
import { SignOut } from './sign-out'

export const createIdentityModule = (deps: ApplicationDependencies) => ({
  signIn: new SignIn(deps),
  signOut: new SignOut(deps),
  authenticate: new Authenticate(deps),
  getCurrentUser: new GetCurrentUser(deps),
})

export type IdentityModule = ReturnType<typeof createIdentityModule>
