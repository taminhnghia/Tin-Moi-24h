/**
 * VISTA24 / TIM Ecosystem — One ID Readiness Contract (Read-Only)
 *
 * Defines the explicit identity federation boundary across the TIM ecosystem
 * (VISTA24, TIM Tech Hub, SOCIVI) WITHOUT weakening existing Firebase Auth,
 * RBAC claims, or cross-project data isolation.
 */

export type OneIdEcosystemApp = 'vista24' | 'tim_tech_hub' | 'socivi';

export interface OneIdContract {
  version: '2027-01-readiness';
  status: 'contract_ready_not_federated';
  primaryIdentityProvider: 'firebase_auth_google_oauth';
  pinnedFirebaseProjectId: 'gen-lang-client-0963983235';
  pinnedFirestoreDatabaseId: 'ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f';
  tokenVerification: 'x509_jwt_rsa_sha256';
  issuer: string;
  audience: string;
  allowedApps: readonly OneIdEcosystemApp[];
  claimsPolicy: {
    preserveRbacRoles: true;
    requireCountryScopeForEditorial: true;
    autoMergeCrossProject: false;
    weakensFirebaseAuth: false;
    trustClientSubmittedRole: false;
  };
  revocation: {
    requiresIamServiceAccount: true;
    failsClosedOnRevocationErrorWhenEnabled: true;
  };
  dataIsolation: {
    xpAndNotebookPerUidScope: true;
    regionalEditionsScopedByCountryCode: true;
  };
  nextStepsForFederation: readonly string[];
}

export const ONE_ID_CONTRACT: OneIdContract = {
  version: '2027-01-readiness',
  status: 'contract_ready_not_federated',
  primaryIdentityProvider: 'firebase_auth_google_oauth',
  pinnedFirebaseProjectId: 'gen-lang-client-0963983235',
  pinnedFirestoreDatabaseId: 'ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f',
  tokenVerification: 'x509_jwt_rsa_sha256',
  issuer: 'https://securetoken.google.com/gen-lang-client-0963983235',
  audience: 'gen-lang-client-0963983235',
  allowedApps: ['vista24', 'tim_tech_hub', 'socivi'],
  claimsPolicy: {
    preserveRbacRoles: true,
    requireCountryScopeForEditorial: true,
    autoMergeCrossProject: false,
    weakensFirebaseAuth: false,
    trustClientSubmittedRole: false,
  },
  revocation: {
    requiresIamServiceAccount: true,
    failsClosedOnRevocationErrorWhenEnabled: true,
  },
  dataIsolation: {
    xpAndNotebookPerUidScope: true,
    regionalEditionsScopedByCountryCode: true,
  },
  nextStepsForFederation: [
    'Keep existing Firebase Auth project gen-lang-client-0963983235 as canonical IdP.',
    'Configure FIREBASE_CLIENT_EMAIL & FIREBASE_PRIVATE_KEY on server only to enable live token revocation checks.',
    'Approve explicit cross-app OAuth consent and signed server-to-server token exchange before enabling TIM Tech Hub / SOCIVI SSO.',
  ],
};
