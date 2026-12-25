# VISTA24 Role & Permission Matrix (V5.5)

Enforced server-side via Firebase ID Token verification (`server/vistaAuth.ts`) and tenant isolation (`ownerUid` checks).

| Capability / Route Group | Guest | User / Member | Advertiser | Editor | Analyst / Support | Commercial Mgr | Admin / Super Admin |
|---|---|---|---|---|---|---|---|
| Public News, `/intelligence`, `/original`, `/media-kit` | Allow | Allow | Allow | Allow | Allow | Allow | Allow |
| `/api/developer/keys` (own keys only) | 401 | Allow (own) | Allow (own) | Allow (own) | Allow (own) | Allow (own) | Allow (all) |
| `/api/advertiser/*` (own campaigns/invoices) | 401 | Allow (own) | Allow (own) | Allow (own) | Allow (own) | Allow (all) | Allow (all) |
| `/api/ops/crm` (own leads vs all) | 401 | Allow (own) | Allow (own) | Allow (own) | Allow (own) | Allow (all) | Allow (all) |
| `GET /api/ops/executive`, `/automation`, `/newsroom`, `/sources`, `/social`, `/agents` | 401 | 403 | 403 | Allow | Allow | Allow | Allow |
| `POST/PUT /api/ops/newsroom`, `/social` (draft/approve), `/agents/:id/run` | 401 | 403 | 403 | Allow | 403 | 403 | Allow |
| `GET /api/ops/finance`, `/api/commercial/*` | 401 | 403 | 403 | 403 | View (commercial) | Allow | Allow |
| `PUT /api/ops/automation/:id/toggle`, `POST /run`, `/sources`, `/social/:id/dispatch`, `/finance/entries` | 401 | 403 | 403 | 403 | 403 | 403 | Allow |
| `GET /api/ops/audience`, `/integrations`, `/cost-control`, `/security`, `/export` | 401 | 403 | 403 | 403 | 403 | 403 | Allow |
