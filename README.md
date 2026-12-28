# Vela Store

Full-stack e-commerce storefront and REST API built as a monorepo with React (`frontend/`) and Node.js/Express (`backend/`).

## Repository Structure

- `frontend/` — React storefront, checkout flow, admin dashboard (including order delivery details and filters), and multi-language support (`en`, `ar`, `fr`).
- `backend/` — Node.js / Express API with JWT authentication, request validation, MongoDB persistence, and Cash on Delivery (COD) order fields.

## Local Setup

### Backend

```bash
cd backend
npm install
npm start
```
### Frontend
```bash
cd frontend
npm install
npm run dev
```

##Environment Variables
Configure .env files locally inside frontend/ and backend/ (ignored by Git via the root .gitignore).

##Git Workflow
```bash
git status
git add .
git commit -m "feat: describe change"
git push
```

## Cloudinary Media & Upload
- Endpoint: `POST /api/upload` for product images.
- Backend environment variables: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- Frontend URL optimization via `optimizeCloudinaryUrl` in `ProductCard.jsx` and `ProductDetailView.jsx`, plus automatic cleanup on product update/delete via `cloudinaryCleanup.js`.
