# Northstar Escapes — Nature Tour

A full-stack tour discovery and booking application built with **Node.js, Express, MongoDB, Pug, and vanilla JavaScript**.

Users can explore tours, filter and sort destinations, manage their accounts, write reviews, and book tours through Razorpay. The backend includes JWT authentication, role-based authorization, Redis caching, MongoDB indexing, image management, and payment verification.

## Live Application

- **Frontend:** https://nature-tour-19i3.onrender.com
- **Backend API:** https://nature-tour-api.onrender.com

## Key Features

- **Tour Discovery:** Browse, search, filter, and sort tours by price, duration, ratings, difficulty, and group size.
- **Authentication & Authorization:** JWT-based signup, login, password reset, and role-based access for User, Guide, Lead Guide, and Admin.
- **Tour Management:** Create, update, retrieve, and delete tours.
- **Reviews & Ratings:** Create and manage reviews, including tour-specific reviews.
- **Booking Management:** View personal bookings and manage booking records.
- **Razorpay Payments:** Order creation, checkout integration, server-side payment signature verification, and booking cancellation.
- **Redis Caching:** Cache frequently accessed tour API responses using Upstash Redis to reduce repeated MongoDB queries.
- **MongoDB Indexing:** Database indexes to support efficient data retrieval.
- **Image Management:** Process uploaded images using Sharp and store them in Cloudinary.
- **Email Integration:** Password reset emails using Nodemailer and Pug templates.
- **Security:** Helmet, CORS, HTTP parameter pollution protection, and API rate limiting.

## Tech Stack

| Area | Technology |
|---|---|
| Runtime | Node.js 20+ |
| Backend | Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT, bcryptjs |
| Frontend | HTML, CSS, Vanilla JavaScript |
| Templates | Pug |
| Payments | Razorpay |
| Caching | Upstash Redis |
| Image Processing | Sharp |
| Image Storage | Cloudinary |
| Email | Nodemailer |
| Deployment | Render |

## Backend Engineering Highlights

### 1. Redis Caching with Upstash

Integrated Redis caching into Express middleware to reduce database reads and improve API response times.

**Implementation:**
- Implemented reusable Express caching middleware.
- Checked Redis before executing MongoDB queries.
- Cached tour list and tour detail API responses.
- Configured a 30-minute TTL for cached responses.
- Added fallback handling so Redis failures do not interrupt API requests.

**Performance Benchmark**

Compared repeated requests with Redis caching bypassed against Redis cache-hit requests.

| Metric | Without Redis Cache | With Redis Cache |
|---|---:|---:|
| Average response time | 274.8 ms | 155.8 ms |
| Average response-time reduction | | **43.3%** |

The benchmark showed approximately **43% lower average API response time** for the tested tour-list endpoint.

*Results are based on repeated requests and may vary with network and service conditions.*

### 2. Razorpay Payment Integration

Implemented an end-to-end payment workflow using Razorpay.

**Payment flow:**

1. Create a Razorpay order from the backend.
2. Open Razorpay Checkout on the frontend.
3. Verify payment signatures on the backend.
4. Update booking payment status after successful verification.
5. Handle failed payment requests.

### 3. MongoDB Indexing

Used MongoDB indexing to support efficient database retrieval and improve query performance.

Indexes help MongoDB locate matching documents without unnecessarily scanning the entire collection.

## Project Structure

```text
Nature-Tour/
├── index.js                 # Express application and middleware
├── server.js                # Database connection and server startup
├── routes/                  # API route definitions
├── controllers/             # Request handlers and business logic
├── models/                  # Mongoose schemas and models
├── util/                    # Reusable utilities and integrations
├── public/                  # Frontend assets, CSS, and JavaScript
└── views/                   # Pug pages and email templates
```

## Getting Started

### Requirements

- Node.js 20.9 or newer
- npm
- MongoDB database (MongoDB Atlas recommended)
- Optional accounts for Upstash Redis, Razorpay, Cloudinary, and email services

### Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd Nature-Tour
```

Install dependencies:

```bash
npm install
```

### Environment Configuration

Create a `config.env` file in the project root.

```env
NODE_ENV=development
PORT=5000

# MongoDB
DATABASE=your_mongodb_connection_string
DATABASE_PASSWORD=your_database_password

# Authentication
JWT_SECRET=your_long_random_secret
JWT_EXPIRE=90d
JWT_COOKIES_EXPIRES_IN=90

# Email
EMAIL_HOST=sandbox.smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_USERNAME=your_email_username
EMAIL_PASSWORD=your_email_password
EMAIL_FROM=natours@example.com
FRONTEND_URL=http://localhost:5000

# Razorpay
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_CURRENCY=INR

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Upstash Redis
UPSTASH_REDIS_REST_URL=your_redis_rest_url
UPSTASH_REDIS_REST_TOKEN=your_redis_rest_token
BYPASS_REDIS=false

# CORS
CORS_ORIGINS=http://localhost:5000
```

For local development without Redis, set `BYPASS_REDIS=true`.

**Security:** Never commit `config.env` or expose database passwords, JWT secrets, payment credentials, or API tokens.

### Run the Application

Development mode:

```bash
npm run dev
```

Production-style mode:

```bash
npm start
```

The application runs at:

```text
http://localhost:5000
```

## API Overview

Base URL:

```text
/api/v1
```

### Tours

| Method | Endpoint | Access |
|---|---|---|
| GET | `/tours` | Public |
| GET | `/tours/:id` | Public |
| POST | `/tours` | Admin, Lead Guide |
| PATCH | `/tours/:id` | Admin, Lead Guide |
| DELETE | `/tours/:id` | Admin, Lead Guide |
| GET | `/tours/top-5-cheap` | Public |
| GET | `/tours/tour-stat` | Public |
| GET | `/tours/tours-within/:distance/center/:latlng/unit/:unit` | Public |
| GET | `/tours/distances/:latlng/unit/:unit` | Public |

### Users & Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/users/signup` | Public |
| POST | `/users/login` | Public |
| POST | `/users/forgotPassword` | Public |
| PATCH | `/users/resetPassword/:token` | Public |
| GET | `/users/me` | Logged in |
| PATCH | `/users/updateMe` | Logged in |
| PATCH | `/users/updateMyPassword` | Logged in |
| DELETE | `/users/deleteMe` | Logged in |

### Reviews

| Method | Endpoint | Access |
|---|---|---|
| GET | `/reviews` | Logged in |
| GET | `/reviews/my-reviews` | Logged in |
| POST | `/reviews` | User |
| PATCH | `/reviews/:id` | Review owner or Admin |
| DELETE | `/reviews/:id` | Review owner or Admin |

Reviews can also be accessed through nested tour routes:

```text
/api/v1/tours/:tourId/reviews
```

### Bookings & Payments

| Method | Endpoint | Access |
|---|---|---|
| POST | `/bookings/create-order/:tourId` | Logged in |
| POST | `/bookings/verify-payment` | Logged in |
| POST | `/bookings/payment-failed` | Logged in |
| GET | `/bookings/my-bookings` | Logged in |
| PATCH | `/bookings/my-bookings/:id/cancel` | Logged in |

Protected endpoints require a valid JWT:

```http
Authorization: Bearer <jwt>
```

## Important Implementation Details

- Tour list and detail API responses are cached for 30 minutes when Redis is enabled.
- Redis failures fall back to the normal API execution path.
- API requests are rate-limited to 100 requests per IP per hour.
- Password reset tokens expire after 10 minutes.
- Passwords must contain at least 8 characters.
- Users can submit only one review per tour.
- Paid bookings cannot be cancelled through the normal cancellation endpoint.

## Troubleshooting

**MongoDB connection issues**
- Verify the connection string and database credentials.
- Check MongoDB Atlas network access settings.

**Redis connection issues**
- Verify the Upstash REST URL and token.
- Ensure environment variables are loaded correctly.
- Use `BYPASS_REDIS=true` to run without Redis.

**Razorpay payment issues**
- Verify the Razorpay key ID and secret.
- Use Razorpay test credentials during development.

**Image upload issues**
- Verify Cloudinary environment variables and account configuration.

**Frontend API errors**
- Verify the backend API base URL.
- Ensure the frontend origin is included in `CORS_ORIGINS`.

## Scripts

| Command | Purpose |
|---|---|
| `npm start` | Start the server with Node.js |
| `npm run dev` | Start the server with Nodemon |

## License

No license has been declared for this project. Add a license before allowing reuse or redistribution.

---

**Northstar Escapes — Full-Stack Development | REST API Design | Payment Integration | Redis Caching | Database Optimization**