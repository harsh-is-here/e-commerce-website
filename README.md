# Fitra E-commerce

Fitra is an e-commerce application with a customer storefront, an administration panel, an Express API, MongoDB persistence, and product images stored in Cloudinary. Customers can browse products by category and subcategory, keep a cart with optional size selections, place orders, and pay by cash on delivery, Stripe, or Razorpay. A Groq-powered shopping assistant searches the live product catalog.

This document describes the implementation currently in this repository.

## Project layout

```text
ecommerceAPP/
├── admin/                 # Product and order administration (React + Vite)
├── backend/               # Express API, MongoDB models, payment integrations
└── frontend/              # Customer storefront (React + Vite)
```

Each application has its own `package.json`; there is no root-level npm workspace or start script.

### Backend

```text
backend/
├── config/                # Environment loader, MongoDB, Cloudinary
├── controllers/           # API handlers, order logic, product search assistant
├── middleware/            # Customer/admin token checks and multipart upload
├── models/                # User, product, and order schemas
├── routes/                # Express route definitions
├── tests/                 # Node.js tests
└── server.js              # API entry point
```

### Customer storefront

```text
frontend/src/
├── components/            # Navigation, product cards, assistant, home sections
├── context/ShopContext.jsx # Shared products, cart, auth, and API state
├── pages/                 # Home, collection, product, cart, checkout, orders
└── App.jsx                # Customer routes and shared layout
```

### Admin panel

```text
admin/src/
├── components/            # Admin login, navigation, sidebar
├── pages/                 # Add products, product list, order management
└── App.jsx                # Admin routes and token state
```

## Technology

- **Storefront and admin:** React, Vite, React Router, Axios, Tailwind CSS, React Toastify.
- **API:** Node.js, Express, JWT authentication, bcrypt password hashing.
- **Database:** MongoDB with Mongoose.
- **Product images:** Cloudinary, uploaded through Multer.
- **Payments:** Stripe Checkout and Razorpay Checkout; cash on delivery is also supported.
- **Shopping assistant:** Groq SDK with tool calls that search MongoDB products.

## Features

### Customer storefront

- Home page with a hero carousel, latest arrivals, best sellers, policy information, and newsletter UI.
- Product collection with search, category and subcategory filters, and price sorting.
- Product detail view with category breadcrumbs, image selection, optional sizes, related products, descriptions, and customer reviews.
- Customer reviews can include up to three verified JPG, PNG, or WebP photos.
- Size-specific cart quantities and order checkout.
- Customer registration, sign-in, order history, and per-order tracking timelines with delivery and payment details.
- Floating shopping assistant for natural-language catalog searches.

### Admin panel

- Admin sign-in using credentials configured on the backend.
- Create and edit products with up to four images, price, category, subcategory, optional sizes, and bestseller status.
- Manage categories and subcategories, filter/search/sort products, and view or remove products.
- View orders and update their fulfilment status.

### Shopping assistant

The assistant sends a customer message to `POST /api/assistant/chat`. The backend asks Groq to interpret product search intent and uses a `search_products` tool to query the real MongoDB catalog. It supports product keywords, audience/category, subcategory, size, price bounds and ranges, latest-arrival sorting, and cheapest/most-expensive sorting. Ordinary searches return up to four recommendations; cheapest/most-expensive requests return the single lowest/highest-priced match.

The API key is server-side (`GROQ_API_KEY`). `GROQ_MODEL` is optional and defaults to `openai/gpt-oss-20b`.

Set `CORS_ORIGINS` to a comma-separated list of the exact origins allowed to call the API. For Render, use the deployed storefront and admin URLs (for example, `https://store.example.com,https://admin.example.com`); do not include paths. `FRONTEND_URL` is also used for Stripe return links.

For the current Cloudflare deployments, set Render's `CORS_ORIGINS` to `https://e-commerce-frontend.harshmishrawork16.workers.dev,https://e-commerce-admin.harshmishrawork16.workers.dev`. The admin origin is required for admin API calls.

### Orders and payments

- **Cash on delivery:** creates an unpaid order and clears the customer's cart.
- **Stripe:** creates a Stripe Checkout session; the `/verify` page verifies the session before marking the order paid and clearing the cart.
- **Razorpay:** creates a Razorpay order, opens the hosted Checkout modal, verifies the returned signature on the backend, then marks the order paid and clears the cart.

The current backend payment currency is `USD`, and the storefront displays `$`. The Razorpay account must support USD payments for this configuration.

## Routes

All API routes are mounted under `/api`. Customer and admin authenticated routes expect a JWT in the `token` request header.

### Customer and admin accounts

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/user/register` | Public | Register a customer |
| `POST` | `/api/user/login` | Public | Sign in a customer |
| `POST` | `/api/user/admin` | Public | Sign in an administrator |

### Categories

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/category/list` | Public | List active categories |
| `GET` | `/api/category/:categoryId/subcategories` | Public | List active subcategories for a category |
| `GET` | `/api/category/admin-list` | Admin | List all categories and their subcategories, including inactive records |
| `GET` | `/api/category/admin/:categoryId/subcategories` | Admin | List active and inactive subcategories for a category |
| `POST` | `/api/category/add` | Admin | Create a category |
| `POST` | `/api/category/update` | Admin | Update a category name or description |
| `POST` | `/api/category/status` | Admin | Activate/deactivate a category without removing product assignments |
| `POST` | `/api/category/subcategory/add` | Admin | Create a subcategory under an active category |
| `POST` | `/api/category/subcategory/update` | Admin | Update a subcategory name |
| `POST` | `/api/category/subcategory/status` | Admin | Activate/deactivate a subcategory without removing product assignments |

### Products

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/product/list` | Public | List active products; optional `categoryId` and `subcategoryId` query filters |
| `GET` | `/api/product/category/:categoryId` | Public | List active products in a category |
| `GET` | `/api/product/category/:categoryId/subcategory/:subcategoryId` | Public | List active products in a subcategory |
| `GET` | `/api/product/admin-list` | Admin | List all products, including products assigned to inactive taxonomy records |
| `GET` | `/api/product/admin/:productId` | Admin | Load a product for editing |
| `POST` | `/api/product/update/:productId` | Admin | Update product details and append images |
| `POST` | `/api/product/single` | Public | Fetch one product by `productId` |
| `POST` | `/api/product/review-upload-auth` | Customer | Get short-lived ImageKit upload credentials for one review photo |
| `POST` | `/api/product/review-upload-complete` | Customer | Verify an ImageKit upload before it can be attached to a review |
| `POST` | `/api/product/review-upload-cancel` | Customer | Remove an unused review photo upload |
| `POST` | `/api/product/review` | Customer | Submit a 1–5 star review, comment, and up to three verified photos |
| `POST` | `/api/product/add` | Admin | Add product and image files (`image1`–`image4`) |
| `POST` | `/api/product/remove` | Admin | Remove product by `id` |

### Cart

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/cart/get` | Customer | Load the signed-in customer's cart |
| `POST` | `/api/cart/add` | Customer | Add a product and size |
| `POST` | `/api/cart/update` | Customer | Set a product-size quantity |

### Orders and payments

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/order/place` | Customer | Place a cash-on-delivery order |
| `POST` | `/api/order/stripe` | Customer | Create a Stripe Checkout session |
| `POST` | `/api/order/verifyStripe` | Customer | Verify a Stripe session or handle cancellation |
| `POST` | `/api/order/razorpay` | Customer | Create a Razorpay order |
| `POST` | `/api/order/verifyRazorpay` | Customer | Verify the Razorpay payment signature |
| `POST` | `/api/order/userorders` | Customer | List the signed-in customer's orders |
| `POST` | `/api/order/list` | Admin | List all orders |
| `POST` | `/api/order/status` | Admin | Update an order's fulfilment status |

### Shopping assistant and health check

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/assistant/chat` | Public | Search the catalog using a natural-language request |
| `GET` | `/` | Public | Basic API health response |

## Data model overview

- **User:** name, unique email, bcrypt-hashed password, and cart data keyed by product ID and size.
- **Product:** name, description, numeric price, Cloudinary image URLs, category and subcategory ObjectId references, optional sizes, bestseller flag, creation date, and customer reviews (reviewer, rating, comment, date, and optional ImageKit photo URLs/file IDs).
- **Category:** unique name/slug, optional description/image, active status, and timestamps.
- **Subcategory:** unique name/slug within its parent category, active status, and timestamps.
- **Order:** user ID, purchased item snapshots, amount, delivery address, fulfilment status, payment method/state, payment provider IDs, and date.

Order fulfilment status defaults to `Order Placed`; the admin panel can set it to `Packing`, `Shipped`, `Out for Delivery`, or `Delivered`.

## Local setup

### 1. Configure the backend

Create `backend/.env` with the required service values:

```dotenv
PORT=4000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>
JWT_SECRET=<long-random-secret>

CLOUDINARY_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_SECRET_KEY=<api-secret>

IMAGEKIT_PUBLIC_KEY=<imagekit-public-key>
IMAGEKIT_PRIVATE_KEY=<imagekit-private-key>
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/<your-imagekit-id>

ADMIN_EMAIL=<admin-email>
ADMIN_PASSWORD=<admin-password>

STRIPE_SECRET_KEY=<stripe-secret-key>
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://localhost:5174

RAZORPAY_KEY_ID=rzp_test_<key-id>
RAZORPAY_KEY_SECRET=<razorpay-key-secret>

GROQ_API_KEY=<groq-api-key>
# Optional; defaults to openai/gpt-oss-20b
GROQ_MODEL=openai/gpt-oss-20b
```

Do not commit real credentials. The backend loads `backend/.env` relative to the backend source directory, regardless of the shell's working directory. MongoDB connects to the `e-commerce` database.

### Seed categories and migrate existing products

After configuring `backend/.env`, run the idempotent category seed/migration once for the target database:

```bash
cd backend
npm run seed:categories
```

This inserts the initial 10 categories and their subcategories without duplicating existing entries. It also migrates legacy products from string `category`/`subCategory` values to `categoryId`/`subcategoryId` references, preserving existing product records and mapping Men/Women/Kids into Fashion and Clothing. Back up the database before running it against production. The application does not run this migration automatically.

### ImageKit review photos

Create an ImageKit account and copy the public key, private key, and URL endpoint from the ImageKit dashboard into `backend/.env`. Keep `IMAGEKIT_PRIVATE_KEY` on the backend only; the authenticated upload-authorization endpoint returns only the public key and short-lived signed upload parameters.

Review photos upload directly from the browser to ImageKit. The backend checks the returned file ID, path, MIME type, and size before accepting the photo, and stores only its ImageKit URL and file ID in the product review. Each upload authorization expires after 10 minutes. Abandoned files are removed by a backend cleanup task that runs at startup and every five minutes; keep the API process running to perform cleanup.

### 2. Configure the frontends

Create both `frontend/.env` and `admin/.env`:

```dotenv
VITE_BACKEND_URL=http://localhost:4000
```

Production builds use the committed `.env.production` files to point to the Render API. Override `VITE_BACKEND_URL` in the frontend hosting build environment if the API URL changes.

The Razorpay **Key ID** is sent to Checkout by the backend; the Key Secret remains server-side. The Razorpay script is included in `frontend/index.html`.

### 3. Install dependencies and run

Run each app in its own terminal:

```bash
# Terminal 1: API
cd backend
npm install
npm run server
```

```bash
# Terminal 2: customer storefront
cd frontend
npm install
npm run dev
```

```bash
# Terminal 3: admin panel
cd admin
npm install
npm run dev
```

Vite prints the local URLs for the two frontends. The API defaults to port `4000`; set `PORT` to change it.

## Useful commands

| Directory | Command | Purpose |
|---|---|---|
| `backend` | `npm run server` | Start API with Nodemon |
| `backend` | `npm start` | Start API with Node |
| `backend` | `node --test tests/*.test.js` | Run backend Node.js tests |
| `frontend` | `npm run dev` | Start storefront development server |
| `frontend` | `npm run build` | Create production build |
| `frontend` | `npm run lint` | Run ESLint |
| `admin` | `npm run dev` | Start admin development server |
| `admin` | `npm run build` | Create production build |
| `admin` | `npm run lint` | Run Oxlint |

## Current implementation notes

- Frontend and admin Vite builds are separate; there is no combined root command.
- Customer and admin tokens are stored in browser `localStorage` and sent in the `token` header.
- The backend allows browser origins listed in `CORS_ORIGINS`; configure the deployed storefront and admin origins before public deployment.
- Checkout totals and item data are assembled by the storefront and submitted to the API. Before production use, the backend should recompute totals from trusted product records and validate stock/quantity.
- The newsletter section is present in the storefront; no newsletter API or subscription persistence is currently implemented.
- Payment configuration depends on valid provider credentials and matching test/live credentials. Restart the backend after changing `backend/.env`.
