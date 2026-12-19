
const express = require("express");
const morgan = require("morgan");
const tourRouter = require("./routes/tourRoutes.js");
const userRouter = require("./routes/userRoutes.js");
const Errorgenerate = require("./controllers/Errorgenerate.js");
const AppError = require("./util/AppError.js");
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const xss = require('xss-clean');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const reviewRouter = require('./routes/reviewRoutes');
const bookingRouter = require('./routes/bookingRoutes');
const bookingController = require('./controllers/bookingController');
const path = require('path');

const app = express();

app.set('trust proxy', 1);

app.set('query parser', 'extended');
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// CORS configuration for the Vercel frontend and local development.
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  // CORS is needed for API requests, not ordinary static assets.
  if (!req.path.startsWith('/api/')) {
    return next();
  }

  const origin = req.get('Origin');

  // Requests without an Origin header are not browser cross-origin requests.
  if (!origin) {
    return next();
  }

  const isLocalDevelopmentOrigin =
    process.env.NODE_ENV !== 'production' &&
    /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(origin);

  const isConfiguredOrigin = configuredOrigins.includes(origin);

  if (!isLocalDevelopmentOrigin && !isConfiguredOrigin) {
    return next(new AppError('Origin is not allowed to access this API.', 403));
  }

  res.set('Access-Control-Allow-Origin', origin);
  res.vary('Origin');
  res.set(
    'Access-Control-Allow-Methods',
    'GET, POST, PATCH, PUT, DELETE, OPTIONS'
  );
  res.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization'
  );

  // Handle browser preflight requests.
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Razorpay webhook needs the raw request body.
app.post(
  '/api/v1/bookings/webhook',
  express.raw({ type: 'application/json' }),
  bookingController.webhook
);

app.use(express.json({ limit: '10kb' }));
app.use(helmet());

// Data sanitization against NoSQL query injection
// app.use(mongoSanitize());

// Data sanitization against XSS
// app.use(xss());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev', {
    skip: req => req.path.startsWith('/api/v1/users/resetPassword/')
  }));
}

app.use((req, res, next) => {
  req.time = new Date().toString();
  next();
});

const limiter = rateLimit({
  max: 100,
  windowMs: 60 * 60 * 1000,
  message: 'Too many requests from this IP, please try again in an hour!'
});

app.use('/api', limiter);

// Prevent HTTP Parameter Pollution.
app.use(
  hpp({
    whitelist: [
      'duration',
      'ratingsQuantity',
      'ratingsAverage',
      'maxGroupSize',
      'difficulty',
      'price'
    ]
  })
);

app.get('/', (req, res) => {
  res.status(200).render('base');
});

app.use('/api/v1/tours', tourRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/reviews', reviewRouter);
app.use('/api/v1/bookings', bookingRouter);

// Handle unknown routes.
app.use((req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Global error handler.
app.use(Errorgenerate);

module.exports = app;

